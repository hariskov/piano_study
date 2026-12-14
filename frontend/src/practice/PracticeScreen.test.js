import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PracticeScreen } from "./PracticeScreen";
import { BackendContext } from "../app/backendContext";
import { FakeBackend } from "../testing/fakeBackend";
import { osmdInstances } from "../testing/osmdMock";
import { defaultSetup } from "./setupForm";
import { STAFF_COLOURS } from "../sheet/staffMusicXml";
const PARAMS = { input: "virtual:keyboard", exercise: "random", mode: "wait", tempo: 80 };
function backend() {
    return new FakeBackend()
        .answer("session.start", () => ({ seed: 42, tempo: 80, notices: [] }))
        .answer("progress.history", () => ({ sessions: [] }))
        .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
}
const SETUP = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), tempo: 80 };
function show(fake, onSettings = vi.fn(), setup = SETUP, onSetupChange = vi.fn()) {
    const view = render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: PARAMS, setup: setup, onSetupChange: onSetupChange, onChangeSettings: onSettings }) }));
    return { ...view, onSettings, onSetupChange };
}
describe("PracticeScreen", () => {
    it("starts the session and shows what to play", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toEqual([PARAMS]));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        expect(screen.getByLabelText("Now playing").textContent).toContain("E4");
    });
    it("pauses and resumes with the space bar", async () => {
        const fake = backend().answer("session.pause", () => null).answer("session.resume", () => null);
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.state", { state: "RUNNING" }));
        fireEvent.keyDown(window, { key: " ", code: "Space" });
        act(() => fake.emit("session.state", { state: "PAUSED" }));
        fireEvent.keyDown(window, { key: " ", code: "Space" });
        expect(fake.callsOf("session.pause")).toHaveLength(1);
        expect(fake.callsOf("session.resume")).toHaveLength(1);
    });
    it("pauses when another screen is opened and leaves the space bar to it", async () => {
        const fake = backend().answer("session.pause", () => null).answer("session.resume", () => null);
        const { rerender } = show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.state", { state: "COUNT_IN" }));
        rerender(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: PARAMS, setup: SETUP, active: false, onChangeSettings: vi.fn() }) }));
        act(() => fake.emit("session.state", { state: "RUNNING" }));
        await waitFor(() => expect(fake.callsOf("session.pause")).toHaveLength(1));
        act(() => fake.emit("session.state", { state: "PAUSED" }));
        fireEvent.keyDown(window, { key: " ", code: "Space" });
        fireEvent.keyDown(window, { key: "a" });
        expect(fake.callsOf("session.resume")).toHaveLength(0);
        expect(fake.callsOf("keyboard.press")).toHaveLength(0);
        expect(fake.callsOf("session.stop")).toHaveLength(0);
    });
    it("switches the instrument while playing", async () => {
        const fake = backend()
            .answer("settings.get", () => ({ output: "jdk:Piano", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: true, hidden: [] }))
            .answer("session.changeInstrument", () => null);
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { ...PARAMS, keysOutput: "jdk:Gervill" }, setup: SETUP, onChangeSettings: vi.fn() }) }));
        const instrument = (await screen.findByLabelText("Instrument"));
        expect(instrument.value).toBe("0");
        fireEvent.change(instrument, { target: { value: "40" } });
        await waitFor(() => expect(fake.callsOf("session.changeInstrument")).toEqual([{ instrument: 40 }]));
        expect(instrument.value).toBe("40");
    });
    it("offers no instrument menu while nothing is played through an output", async () => {
        show(backend());
        await screen.findByRole("button", { name: "Stop" });
        await act(async () => undefined);
        expect(screen.queryByLabelText("Instrument")).toBeNull();
    });
    it("offers the instrument menu while a song plays along, even with key sound off", async () => {
        const fake = backend();
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { ...PARAMS, playback: "jdk:Gervill" }, setup: SETUP, onChangeSettings: vi.fn() }) }));
        expect(await screen.findByLabelText("Instrument")).toBeTruthy();
    });
    it("switches hands and follow mode during a song, going on from the bar being played", async () => {
        const fake = backend()
            .answer("library.musicXml", () => ({ xml: "<score-partwise/>" }))
            .answer("library.open", () => ({
            id: "moon", title: "Moon", file: "", measureCount: 3, timeSignature: "4/4", key: "C major", tempo: 60, warnings: [], barStarts: ["0", "1", "2"],
            parts: [{ id: "P1", name: "Piano", staffCount: 2, noteCount: 9, lowest: "C3", highest: "C5" }],
        }))
            .answer("session.start", () => ({ seed: 0, tempo: 60, notices: [], sectionStart: "0", passLength: "3", barStarts: ["0", "1", "2"] }))
            .answer("session.stop", () => null);
        const song = { input: "virtual:keyboard", exercise: "song", songId: "moon", part: "P1", hands: "right", mode: "wait", fromBar: 1, toBar: 3, playback: "jdk:Gervill" };
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: song, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "5/4", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        fireEvent.change(await screen.findByLabelText("Hands"), { target: { value: "both" } });
        await waitFor(() => expect(fake.callsOf("session.stop")).toHaveLength(1));
        act(() => fake.emit("session.summary", { accuracyPercent: 100, timed: false, completedTargets: 1, correctNotes: 0, elapsedMs: 0, wrongKeys: 0, perfect: 0, good: 0, ok: 0, missed: 0, passes: [] }));
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(2));
        expect(fake.callsOf("session.start")[1]).toMatchObject({ hands: "both", mode: "wait", from: "1" });
        expect(screen.queryByLabelText("Accuracy")).toBeNull();
        expect(screen.getByLabelText("Hands").value).toBe("both");
        fireEvent.change(screen.getByLabelText("Follow"), { target: { value: "tempo" } });
        await waitFor(() => expect(fake.callsOf("session.stop")).toHaveLength(2));
        act(() => fake.emit("session.summary", { accuracyPercent: 100, timed: false, completedTargets: 0, correctNotes: 0, elapsedMs: 0, wrongKeys: 0, perfect: 0, good: 0, ok: 0, missed: 0, passes: [] }));
        await waitFor(() => expect(fake.callsOf("session.start")[2]).toMatchObject({ hands: "both", mode: "tempo", from: "1" }));
    });
    it("names chords", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", {
            start: "0",
            name: "Dm/F",
            notes: [
                { pitch: "F4", midi: 65, hand: "RIGHT" },
                { pitch: "A4", midi: 69, hand: "RIGHT" },
                { pitch: "D5", midi: 74, hand: "RIGHT" },
            ],
        }));
        expect(screen.getByLabelText("Now playing").textContent).toContain("Dm/F");
    });
    it("switches between chord names and notes while playing, without telling the backend", async () => {
        const fake = backend();
        const { onSetupChange } = show(fake, vi.fn(), { ...SETUP, exercise: "chords", chordLabels: "name" });
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", {
            start: "0",
            name: "C",
            notes: [
                { pitch: "C4", midi: 60, hand: "RIGHT" },
                { pitch: "E4", midi: 64, hand: "RIGHT" },
                { pitch: "G4", midi: 67, hand: "RIGHT" },
            ],
        }));
        expect(screen.getByLabelText("Now playing").textContent).toBe("C");
        fireEvent.change(screen.getByLabelText("Show"), { target: { value: "notes" } });
        expect(screen.getByLabelText("Now playing").textContent).toBe("C4 E4 G4");
        expect(fake.callsOf("session.adjust")).toEqual([]);
        expect(onSetupChange).toHaveBeenCalledWith(expect.objectContaining({ chordLabels: "notes" }));
    });
    it("shows the notes on a staff, coloured by how they were played", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        act(() => fake.emit("eval", { result: "CORRECT", pitch: "E4" }));
        act(() => fake.emit("session.target", { start: "1/4", notes: [{ pitch: "G4", midi: 67, hand: "RIGHT" }] }));
        expect(screen.getByLabelText("Sheet music")).toBeTruthy();
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toContain(`<step>G</step>`));
        expect(osmdInstances.at(-1)?.loaded).toContain(`color="${STAFF_COLOURS.correct}"`);
        expect(osmdInstances.at(-1)?.loaded).toContain(`color="${STAFF_COLOURS.current}"`);
    });
    it("hides and shows the keyboard and the notes, and remembers it", async () => {
        const fake = backend().answer("settings.update", (update) => ({
            keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: update.hidden ?? [],
        }));
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        expect(await screen.findByLabelText(/^Keyboard /)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Keyboard" }));
        expect(screen.queryByLabelText(/^Keyboard /)).toBeNull();
        expect(screen.getByRole("button", { name: "Keyboard" }).getAttribute("aria-pressed")).toBe("false");
        expect(fake.callsOf("settings.update")).toEqual([{ hidden: ["keyboard"] }]);
        fireEvent.click(screen.getByRole("button", { name: "Notes" }));
        expect(screen.queryByLabelText("Sheet music")).toBeNull();
        expect(fake.callsOf("settings.update").at(-1)).toEqual({ hidden: ["keyboard", "sheet"] });
        fireEvent.click(screen.getByRole("button", { name: "Keyboard" }));
        expect(screen.getByLabelText(/^Keyboard /)).toBeTruthy();
    });
    it("starts with what was hidden last time", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 42, tempo: 80, notices: [] }))
            .answer("settings.get", () => ({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: ["sheet"] }));
        show(fake);
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        await waitFor(() => expect(screen.getByRole("button", { name: "Notes" }).getAttribute("aria-pressed")).toBe("false"));
        expect(screen.queryByLabelText("Sheet music")).toBeNull();
        expect(screen.getByLabelText(/^Keyboard /)).toBeTruthy();
    });
    it("shows the key being held on the staff", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        act(() => fake.emit("input", { type: "NOTE_ON", pitch: "F4", midi: 65, velocity: 70, t: 1 }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toContain(`color="${STAFF_COLOURS.played}"`));
        expect(osmdInstances.at(-1)?.loaded).toContain(`<step>F</step>`);
        act(() => fake.emit("input", { type: "NOTE_OFF", pitch: "F4", midi: 65, velocity: 0, t: 2 }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).not.toContain(`color="${STAFF_COLOURS.played}"`));
    });
    it("switches to note lanes while playing, without telling the backend", async () => {
        const fake = backend();
        const { onSetupChange } = show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        fireEvent.change(screen.getByLabelText("Display"), { target: { value: "lanes" } });
        expect(screen.queryByLabelText("Sheet music")).toBeNull();
        expect(document.querySelector(".lanes")).not.toBeNull();
        expect(onSetupChange).toHaveBeenCalledWith(expect.objectContaining({ display: "lanes" }));
        expect(fake.callsOf("session.adjust")).toEqual([]);
    });
    it("pauses, resumes and stops", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.state", { state: "RUNNING" }));
        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        act(() => fake.emit("session.state", { state: "PAUSED" }));
        fireEvent.click(screen.getByRole("button", { name: "Resume" }));
        fireEvent.click(screen.getByRole("button", { name: "Stop" }));
        expect(fake.calls.map((call) => call.method)).toEqual(expect.arrayContaining(["session.pause", "session.resume", "session.stop"]));
    });
    it("changes the tempo while playing", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        fireEvent.click(screen.getByRole("button", { name: "Faster" }));
        expect(fake.callsOf("session.changeTempo")).toEqual([{ bpm: 81 }]);
    });
    it("plays the virtual keyboard from the computer keyboard", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        fireEvent.keyDown(window, { key: "d" });
        fireEvent.keyUp(window, { key: "d" });
        expect(fake.callsOf("keyboard.press")).toEqual([{ pitch: "E4" }]);
        expect(fake.callsOf("keyboard.release")).toEqual([{ pitch: "E4" }]);
    });
    it("shows the results and offers to practise again", async () => {
        const fake = backend();
        const { onSettings } = show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.summary", {
            timed: false, completedTargets: 50, correctNotes: 57, wrongKeys: 3, perfect: 0, good: 0, ok: 0, missed: 0,
            accuracyPercent: 95, elapsedMs: 83000, passes: [],
        }));
        expect(screen.getByLabelText("Accuracy").textContent).toBe("95%");
        expect(screen.getByText("1:23")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Practise again" }));
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(2));
        fireEvent.click(screen.getByRole("button", { name: "Stop" }));
        act(() => fake.emit("session.summary", {
            timed: true, completedTargets: 0, correctNotes: 0, wrongKeys: 1, perfect: 5, good: 2, ok: 1, missed: 2,
            accuracyPercent: 80, elapsedMs: 9000, passes: [],
        }));
        expect(screen.getByText("Perfect")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Change settings" }));
        expect(onSettings).toHaveBeenCalled();
    });
    it("adjusts a random-notes session while playing", async () => {
        const fake = backend();
        const { onSetupChange } = show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        fireEvent.change(screen.getByLabelText("Hands"), { target: { value: "left" } });
        fireEvent.change(screen.getByLabelText("Pattern"), { target: { value: "2" } });
        fireEvent.click(screen.getByLabelText("Sharps and flats"));
        fireEvent.click(screen.getByLabelText("Mixed note values"));
        expect(fake.callsOf("session.adjust")).toEqual([
            { hands: "left" },
            { level: 2 },
            { accidentals: true },
            { mixed: true },
        ]);
        expect(onSetupChange).toHaveBeenLastCalledWith(expect.objectContaining({ hands: "left", level: 2, mixed: true }));
        expect(screen.queryByLabelText("Dominant 7th")).toBeNull();
    });
    it("adjusts the hands and chord types of a chord session", async () => {
        const fake = backend();
        show(fake, vi.fn(), { ...SETUP, exercise: "chords", chordTypes: ["maj"] });
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        expect(screen.queryByLabelText("Pattern")).toBeNull();
        fireEvent.click(screen.getByLabelText("Dominant 7th"));
        fireEvent.change(screen.getByLabelText("Hands"), { target: { value: "both" } });
        expect(fake.callsOf("session.adjust")).toEqual([{ chordTypes: ["maj", "dom7"] }, { hands: "both" }]);
    });
    it("keeps at least one chord type", async () => {
        const fake = backend();
        show(fake, vi.fn(), { ...SETUP, exercise: "chords", chordTypes: ["maj"] });
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        fireEvent.click(screen.getByLabelText("Major"));
        expect(fake.callsOf("session.adjust")).toEqual([]);
        expect(screen.getByLabelText("Major").checked).toBe(true);
    });
    it("shows a song's tempo as a share of the song and its notices, without adjusting", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 0, tempo: 84, songTempo: 120, notices: ["3 notes outside your keyboard were moved by an octave"] }))
            .answer("library.musicXml", () => ({ xml: "<score-partwise/>" }))
            .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { input: "virtual:keyboard", exercise: "song", songId: "x" }, onChangeSettings: vi.fn() }) }));
        expect(await screen.findByText("70% of the song")).toBeTruthy();
        expect(screen.getByText("3 notes outside your keyboard were moved by an octave")).toBeTruthy();
        expect(screen.queryByLabelText("Adjust while playing")).toBeNull();
    });
    it("follows the song on its sheet music, through repeats of a section", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 0, tempo: 120, songTempo: 120, notices: [], sectionStart: "1/4", passLength: "1/2" }))
            .answer("library.musicXml", () => ({ xml: "<score-partwise>song</score-partwise>" }))
            .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { input: "virtual:keyboard", exercise: "song", songId: "duet" }, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>song</score-partwise>"));
        const osmd = osmdInstances.at(-1);
        act(() => fake.emit("session.target", { start: "1/4", notes: [{ pitch: "G4", midi: 67, hand: "RIGHT" }] }));
        await waitFor(() => expect(osmd.cursor.position).toBe(0.5));
        act(() => fake.emit("session.target", { start: "1/2", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        await waitFor(() => expect(osmd.cursor.position).toBe(0.25));
    });
    it("follows the song bar by bar where the sheet's bars are shorter than the song's", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 0, tempo: 120, songTempo: 120, notices: [], sectionStart: "0", passLength: "3/2", barStarts: ["0", "3/4"] }))
            .answer("library.musicXml", () => ({ xml: "<score-partwise>bars</score-partwise>" }))
            .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { input: "virtual:keyboard", exercise: "song", songId: "duet" }, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>bars</score-partwise>"));
        const osmd = osmdInstances.at(-1);
        osmd.Sheet = {
            SourceMeasures: [
                { AbsoluteTimestamp: { RealValue: 0 }, Duration: { RealValue: 0.5 } },
                { AbsoluteTimestamp: { RealValue: 0.5 }, Duration: { RealValue: 0.75 } },
            ],
        };
        act(() => fake.emit("session.target", { start: "1", notes: [{ pitch: "G4", midi: 67, hand: "RIGHT" }] }));
        await waitFor(() => expect(osmd.cursor.position).toBe(0.75));
    });
    it("colours the played notes on a song's sheet music", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 0, tempo: 120, songTempo: 120, notices: [] }))
            .answer("library.musicXml", () => ({ xml: "<score-partwise>colours</score-partwise>" }))
            .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { input: "virtual:keyboard", exercise: "song", songId: "x" }, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>colours</score-partwise>"));
        const osmd = osmdInstances.at(-1);
        const head = document.createElement("span");
        osmd.cursor.under = [{ sourceNote: { halfTone: 55, isRest: () => false }, getNoteheadSVGs: () => [head] }];
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "G4", midi: 67, hand: "RIGHT" }] }));
        act(() => fake.emit("input", { type: "NOTE_ON", pitch: "G4", midi: 67, velocity: 70, t: 1 }));
        await waitFor(() => expect(head.style.fill).toBe(STAFF_COLOURS.correct));
        act(() => fake.emit("eval", { result: "CORRECT", pitch: "G4" }));
        act(() => fake.emit("input", { type: "NOTE_OFF", pitch: "G4", midi: 67, velocity: 0, t: 2 }));
        act(() => fake.emit("session.target", { start: "1/4", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        await waitFor(() => expect(osmd.cursor.position).toBe(0.25));
        expect(head.style.fill).toBe(STAFF_COLOURS.correct);
    });
    it("shows a wrong held key on a song's sheet music beside the note to play", async () => {
        const fake = new FakeBackend()
            .answer("session.start", () => ({ seed: 0, tempo: 120, songTempo: 120, notices: [] }))
            .answer("library.musicXml", () => ({ xml: "<score-partwise>wrong</score-partwise>" }))
            .answer("settings.get", () => ({ input: "virtual:keyboard", keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }));
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { input: "virtual:keyboard", exercise: "song", songId: "x" }, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>wrong</score-partwise>"));
        const osmd = osmdInstances.at(-1);
        const staff = document.createElementNS("http://www.w3.org/2000/svg", "g");
        const head = document.createElementNS("http://www.w3.org/2000/svg", "g");
        staff.appendChild(head);
        osmd.cursor.under = [
            { sourceNote: { halfTone: 55, isRest: () => false, Pitch: { FundamentalNote: 7, Octave: 1 } }, getNoteheadSVGs: () => [head] },
        ];
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "G4", midi: 67, hand: "RIGHT" }] }));
        act(() => fake.emit("input", { type: "NOTE_ON", pitch: "B4", midi: 71, velocity: 70, t: 1 }));
        await waitFor(() => expect(staff.querySelector(".wrong-key")).not.toBeNull());
        expect(staff.querySelector(".wrong-key > g")?.getAttribute("transform")).toBe("translate(0 -10)");
        expect(staff.querySelector(".wrong-key > g > g").style.fill).toBe(STAFF_COLOURS.played);
        act(() => fake.emit("input", { type: "NOTE_OFF", pitch: "B4", midi: 71, velocity: 0, t: 2 }));
        await waitFor(() => expect(staff.querySelector(".wrong-key")).toBeNull());
    });
    it("loads the exercise's history for the results", async () => {
        const fake = backend();
        show(fake);
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.summary", {
            timed: false, completedTargets: 5, correctNotes: 5, wrongKeys: 0, perfect: 0, good: 0, ok: 0, missed: 0,
            accuracyPercent: 100, elapsedMs: 1000, passes: [],
        }));
        await waitFor(() => expect(fake.callsOf("progress.history")).toEqual([{ exercise: "random" }]));
    });
    it("explains a failed start", async () => {
        const fake = backend().fail("session.start", -32002, "MIDI device unavailable: jdk:Piano");
        show(fake);
        expect((await screen.findByRole("alert")).textContent).toContain("MIDI device unavailable");
    });
    it("hides the note in Guess the note and plays it again when asked", async () => {
        const fake = backend().answer("session.replay", () => null);
        render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(PracticeScreen, { params: { ...PARAMS, playTargets: true, playback: "jdk:Gervill" }, setup: { ...SETUP, exercise: "guess" }, onChangeSettings: vi.fn() }) }));
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        expect(screen.getByLabelText("Now playing").textContent).toBe("?");
        expect(document.querySelector(".key.target")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Play again" }));
        await waitFor(() => expect(fake.callsOf("session.replay")).toEqual([{}]));
    });
});
