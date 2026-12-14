import { configure, fireEvent, screen, waitFor } from "@testing-library/dom";
import { log, runAll, screenshot, test } from "./runner";
import expectedNotation from "./notation.json";
configure({ asyncUtilTimeout: 10_000 });
const COMPUTER_KEYS = {
    60: "a", 61: "w", 62: "s", 63: "e", 64: "d", 65: "f", 66: "t", 67: "g",
    68: "y", 69: "h", 70: "u", 71: "j", 72: "k", 73: "o", 74: "l", 75: "p", 76: ";",
};
// The page updates asynchronously after each event, so every lookup waits for its element.
async function choose(label, value) {
    fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}
async function click(role, name) {
    fireEvent.click(await screen.findByRole(role, { name }));
}
function nowPlaying() {
    return screen.getByLabelText("Now playing").textContent.trim();
}
async function waitForTarget() {
    await waitFor(() => {
        if (nowPlaying() === "…")
            throw new Error("no target shown");
    });
    return nowPlaying();
}
function targetKeys() {
    return [...document.querySelectorAll(".key.target")].map((key) => Number(key.getAttribute("data-midi")));
}
function playTargetsOnComputerKeys() {
    const keys = targetKeys();
    keys.forEach((midi) => fireEvent.keyDown(window, { key: COMPUTER_KEYS[midi] }));
    keys.forEach((midi) => fireEvent.keyUp(window, { key: COMPUTER_KEYS[midi] }));
}
// The computer keys only reach C4-E5, so other targets are clicked.
function playTargetsOnComputerKeysOrByClicking() {
    if (targetKeys().every((midi) => COMPUTER_KEYS[midi] !== undefined)) {
        playTargetsOnComputerKeys();
    }
    else {
        playTargetsByClicking();
    }
}
function playTargetsByClicking() {
    for (const midi of targetKeys()) {
        const key = document.querySelector(`[data-midi="${midi}"]`);
        fireEvent.pointerDown(key);
        fireEvent.pointerUp(key);
    }
}
async function expectText(label, text) {
    await waitFor(() => {
        const shown = screen.getByLabelText(label).textContent;
        if (shown !== text)
            throw new Error(`${label} shows "${shown}", expected "${text}"`);
    });
}
async function expectSheetMusic() {
    await waitFor(() => {
        if (!screen.getByLabelText("Sheet music").querySelector("svg"))
            throw new Error("no sheet music drawn");
    });
}
test("sets up the virtual keyboard on the Devices screen", async () => {
    fireEvent.click(await screen.findByLabelText("Virtual keyboard"));
    await choose("Keyboard size", "61");
    await waitFor(() => {
        const count = document.querySelectorAll("[data-midi]").length;
        if (count !== 61)
            throw new Error(`${count} keys shown`);
    });
    await screenshot("1-devices");
});
const LATENCY_PRESSES = 40;
const LATENCY_BUDGET_MS = 20;
function shownPressed(midi, pressed) {
    const key = document.querySelector(`[data-midi="${midi}"]`);
    return new Promise((resolve) => {
        const check = () => {
            if (key.classList.contains("pressed") === pressed) {
                observer.disconnect();
                resolve();
            }
        };
        const observer = new MutationObserver(check);
        observer.observe(key, { attributes: true, attributeFilter: ["class"] });
        check();
    });
}
// NF-1: a press goes to the backend like one from the virtual keyboard and comes back as an input event. The time
// until the page shows the key pressed covers both directions of the bridge, so it bounds the backend-to-UI delay.
// The screen's next refresh (at most one frame) comes on top, as for any app.
test("shows a pressed black key even when it is the one to play", async () => {
    const black = document.querySelector(".key.black");
    black.style.transition = "none";
    const fillWith = (classes) => {
        black.setAttribute("class", classes);
        return getComputedStyle(black).fill;
    };
    const marks = { pressed: fillWith("key white pressed"), correct: fillWith("key white correct"), wrong: fillWith("key white wrong") };
    for (const [mark, fill] of Object.entries(marks)) {
        const shown = fillWith(`key black target ${mark}`);
        if (shown !== fill)
            throw new Error(`a ${mark} black target key is ${shown}, expected ${fill}`);
    }
    fillWith("key black");
    black.style.transition = "";
});
test("draws a key press within the latency budget", async () => {
    const times = [];
    for (let press = 0; press < LATENCY_PRESSES; press++) {
        const start = performance.now();
        window.backend.send(JSON.stringify({ jsonrpc: "2.0", id: `latency-${press}`, method: "keyboard.press", params: { pitch: "C4" } }));
        await shownPressed(60, true);
        times.push(performance.now() - start);
        window.backend.send(JSON.stringify({ jsonrpc: "2.0", id: `latency-${press}-up`, method: "keyboard.release", params: { pitch: "C4" } }));
        await shownPressed(60, false);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const p95 = times[Math.floor(times.length * 0.95)];
    log(`    key press shown on the page, round trip: median ${median.toFixed(1)} ms, 95th percentile ${p95.toFixed(1)} ms`);
    if (median > LATENCY_BUDGET_MS)
        throw new Error(`median ${median.toFixed(1)} ms is over ${LATENCY_BUDGET_MS} ms`);
});
test("plays a short random-notes session to the results", async () => {
    await click("button", "Practice");
    await choose("Count-in", "0");
    await choose("Number of notes", "3");
    await choose("Display", "lanes");
    await screenshot("2-setup");
    await click("button", "Start");
    for (let played = 0; played < 3; played++) {
        await waitForTarget();
        if (played === 1) {
            await screenshot("3-practice");
        }
        playTargetsByClicking();
        if (played < 2) {
            await waitFor(() => {
                if (document.querySelectorAll(".block.correct").length !== played + 1)
                    throw new Error("not marked correct");
            });
        }
    }
    await expectText("Accuracy", "100%");
    await screenshot("4-results");
});
test("plays a chord session with the computer keyboard", async () => {
    await click("button", "Change settings");
    fireEvent.click(await screen.findByText("Chords", { exact: true }));
    await choose("Range", "custom");
    await choose("Custom range", "C4-E5");
    await choose("Number of notes", "1");
    await choose("Display", "staff");
    await click("button", "Start");
    await waitForTarget();
    await expectSheetMusic();
    await screenshot("5-chord");
    playTargetsOnComputerKeys();
    await expectText("Accuracy", "100%");
});
test("imports a song into the library and opens it", async () => {
    window.backend.chooseSongFile = async () => SONG_FILE;
    await click("button", "Library");
    await screen.findByText(/No songs yet/);
    await click("button", "Import…");
    await screen.findByText('Imported "Two Hands"');
    await screen.findByText("G major");
    await waitFor(() => {
        if (!document.querySelector("code")?.textContent?.includes("musicFiles/xml/Two Hands.musicxml"))
            throw new Error("no path");
    });
    await screenshot("6-library");
});
test("practises the imported song to the results", async () => {
    await click("button", "Show sheet music");
    await expectSheetMusic();
    await screenshot("6b-library-sheet");
    await click("button", "Practise");
    await choose("Count-in", "0");
    await choose("Play it", "2");
    const heads = () => [...screen.getByLabelText("Sheet music").querySelectorAll(".vf-notehead")];
    await waitFor(() => {
        if (heads().length < 3)
            throw new Error("the setup's sheet music isn't drawn");
    });
    const clickHead = (head) => {
        const box = head.getBoundingClientRect();
        fireEvent.click(head, { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 });
    };
    // The sheet takes clicks once React has the drawn sheet, a moment after it appears.
    await click("button", "Pick a part");
    await nextFrame();
    await nextFrame();
    clickHead(heads()[0]);
    await nextFrame();
    clickHead(heads().reduce((right, head) => (head.getBoundingClientRect().x > right.getBoundingClientRect().x ? head : right)));
    await nextFrame();
    await screen.findByText("From bar 1, beat 1 to the end of bar 1, beat 2");
    await waitFor(() => {
        if (!heads().some((head) => head.style.fill === "rgb(30, 111, 217)"))
            throw new Error("the picked stretch isn't marked");
    });
    await screenshot("7a-song-stretch");
    await click("button", "Pick a part");
    await screenshot("7-song-setup");
    await click("button", "Start");
    for (let played = 0; played < 4; played++) {
        const shown = await waitForTarget();
        if (played === 0) {
            await expectSheetMusic();
            await screenshot("8-song-practice");
        }
        playTargetsOnComputerKeys();
        if (played < 3) {
            await waitFor(() => {
                if (nowPlaying() === shown)
                    throw new Error("target did not move on");
            });
        }
        if (played === 0) {
            await waitFor(() => {
                const heads = [...screen.getByLabelText("Sheet music").querySelectorAll("svg *")];
                if (!heads.some((head) => head.style.fill === "rgb(46, 158, 91)"))
                    throw new Error("the played note isn't green on the sheet");
            });
            await screenshot("8b-song-played");
        }
    }
    await expectText("Accuracy", "100%");
    await waitFor(() => {
        if (!screen.getByRole("list", { name: "Passes" }).textContent?.includes("Pass 2"))
            throw new Error("no second pass");
    });
    await screenshot("9-song-results");
});
test("imports a MIDI file, leaving out a part", async () => {
    window.backend.chooseSongFile = async () => MIDI_FILE;
    await click("button", "Library");
    await click("button", "Import…");
    await screen.findByRole("row", { name: "Melody" });
    await screen.findByText("Flute");
    await screenshot("10-midi-import");
    fireEvent.click(screen.getByLabelText("Include Melody"));
    await click("button", "Import 1 part");
    await screen.findByText('Imported "Little Tune"');
    await waitFor(() => {
        if (!document.querySelector(".song-details table.parts")?.textContent?.includes("Piano"))
            throw new Error("no piano part");
        if (document.querySelector(".song-details table.parts")?.textContent?.includes("Melody"))
            throw new Error("melody imported");
    });
    await screenshot("11-midi-imported");
});
const LARGE_SCORE_STEPS = 40;
const STEP_BUDGET_MS = 100;
function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}
// Moving the cursor once repainted the whole 3,000-note score, up to a second per note; the sheet now has its own
// compositing layer, which this checks. Frame times depend on whether the window is on screen and in front (WebKit
// slows hidden or covered windows to a frame a second), so they are printed but only the page's own time is checked.
test("practises a large score smoothly", async () => {
    window.backend.chooseSongFile = async () => LARGE_SCORE;
    await click("button", "Library");
    await click("button", "Import…");
    await click("button", "Import 1 part");
    await screen.findByText(/Imported "chopin/i);
    await screen.findByRole("heading", { name: /chopin/i });
    await click("button", "Practise");
    await choose("Count-in", "0");
    await click("button", "Start");
    await expectSheetMusic();
    const sheet = screen.getByLabelText("Sheet music").querySelector("svg");
    if (getComputedStyle(sheet).willChange !== "transform")
        throw new Error("the sheet music has no compositing layer of its own");
    const steps = [];
    const frames = [];
    for (let step = 0; step < LARGE_SCORE_STEPS; step++) {
        const shown = await waitForTarget();
        const start = performance.now();
        playTargetsOnComputerKeysOrByClicking();
        await waitFor(() => {
            if (nowPlaying() === shown)
                throw new Error("target did not move on");
        });
        steps.push(performance.now() - start);
        await nextFrame();
        frames.push(performance.now() - start);
    }
    const percentile = (times, share) => [...times].sort((a, b) => a - b)[Math.floor(times.length * share)];
    log(`    large score, press to next note on the page: median ${percentile(steps, 0.5).toFixed(1)} ms, 95th percentile ${percentile(steps, 0.95).toFixed(1)} ms`);
    log(`    (to the next frame: median ${percentile(frames, 0.5).toFixed(1)} ms, 95th percentile ${percentile(frames, 0.95).toFixed(1)} ms)`);
    if (percentile(steps, 0.95) > STEP_BUDGET_MS)
        throw new Error(`95th percentile over ${STEP_BUDGET_MS} ms`);
    await click("button", "Stop");
});
const NOTATION_PARTS = [
    "vf-measure", "vf-stavebarline", "vf-clef", "vf-keysignature", "vf-timesignature", "vf-stavenote", "vf-notehead",
    "vf-stem", "vf-beam", "vf-modifiers",
];
function drawnNotation() {
    const sheet = screen.getByLabelText("Sheet music");
    const counts = Object.fromEntries(NOTATION_PARTS.map((part) => [part, sheet.querySelectorAll(`.${part}`).length]));
    // Ties, slurs and tuplet numbers have no class of their own, so all paths and texts are counted too.
    return { ...counts, paths: sheet.querySelectorAll("svg path").length, texts: sheet.querySelectorAll("svg text").length };
}
async function importAndDraw(file, title, midi) {
    window.backend.chooseSongFile = async () => file;
    await click("button", "Library");
    await click("button", "Import…");
    if (midi) {
        await click("button", "Import 1 part");
    }
    await screen.findByText(new RegExp(`Imported "${title.source}`, "i"));
    await screen.findByRole("heading", { name: title });
    await click("button", "Show sheet music");
    await expectSheetMusic();
    await new Promise((resolve) => setTimeout(resolve, 300));
    return drawnNotation();
}
// Counts of what OSMD draws for known scores (note heads, stems, beams, and all paths and texts for ties and tuplets): a change to the import,
// the MusicXML writer or the drawing shows up here. After checking a change by eye, paste the printed counts into
// e2e/notation.json.
test("draws known scores as before", async () => {
    const scores = [
        ["melody", `${GOLDEN_SCORES}/melody.musicxml`, /Simple Melody/, false],
        ["piano", `${GOLDEN_SCORES}/piano.musicxml`, /Two Hands/, false],
        ["ties-and-triplets", `${GOLDEN_SCORES}/ties-and-triplets.musicxml`, /ties-and-triplets/, false],
        ["changes", `${GOLDEN_SCORES}/changes.musicxml`, /changes/, false],
        ["bach-minuet-from-midi", GOLDEN_MIDI, /Menuet in G/, true],
    ];
    const drawn = {};
    for (const [name, file, title, midi] of scores) {
        drawn[name] = await importAndDraw(file, title, midi);
    }
    if (JSON.stringify(drawn) !== JSON.stringify(expectedNotation)) {
        log(JSON.stringify(drawn, null, 2));
        throw new Error("the drawn notation differs from e2e/notation.json; the counts drawn now are printed above");
    }
});
void runAll();
