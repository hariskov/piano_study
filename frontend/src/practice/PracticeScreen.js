import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useSpaceKey } from "../app/spaceKey";
import { Icon } from "../icons/Icon";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useBackend } from "../app/backendContext";
import { PianoKeyboard } from "../keyboard/PianoKeyboard";
import { keyboardRange } from "../keyboard/presets";
import { pitchName } from "../music/pitch";
import { TempoControl } from "../tempo/TempoControl";
import { InstrumentSelect } from "../devices/InstrumentSelect";
import { midiForKey } from "./computerKeys";
import { AccidentalsCheck, ChordLabelSelect, ChordTypeChecks, DisplaySelect, HandsSelect, LevelSelect, MixedCheck } from "./exerciseControls";
import { NoteLanes } from "./NoteLanes";
import { SheetMusic } from "../sheet/SheetMusic";
import { fraction, scorePosition } from "../sheet/scorePosition";
import { staffMusicXml } from "../sheet/staffMusicXml";
import { targetLabel } from "./chordLabel";
import { initialPractice, practiceReducer } from "./practiceState";
import { ResultsView } from "./ResultsView";
import { SongPlayControls } from "./SongPlayControls";
import { switchedParams } from "./songSwitch";
const VIRTUAL_KEYBOARD = "virtual:keyboard";
const EVENTS = [
    "session.state",
    "session.target",
    "eval",
    "input",
    "beat",
    "session.summary",
    "session.inputLost",
    "session.inputRestored",
];
const STAFF_HISTORY = 7;
const SWITCH_WAIT_MS = 2000;
// Held keys show on the current note, or, with no note to show (as when guessing it), on a note of their own.
function staffItems(history, target, pressed) {
    const played = history.slice(-STAFF_HISTORY).map((item) => ({ target: item.target, state: item.result }));
    if (target) {
        return [...played, { target, state: "current", pressed }];
    }
    return pressed.size > 0 ? [...played, { target: { start: "", notes: [] }, state: "played", pressed }] : played;
}
export function PracticeScreen({ params: given, setup, onSetupChange, onChangeSettings, active = true }) {
    const client = useBackend();
    // A change of hands or follow mode during a song goes on in a new session; new params from outside start afresh.
    const [switched, setSwitched] = useState();
    const params = switched?.from === given ? switched.to : given;
    const switching = useRef(false);
    const [twoHands, setTwoHands] = useState(false);
    const [run, setRun] = useState(0);
    const [practice, dispatch] = useReducer((state, action) => action === "reset" ? initialPractice : practiceReducer(state, action), initialPractice);
    const [tempo, setTempo] = useState(params.tempo ?? 90);
    const [current, setCurrent] = useState(setup);
    const [songTempo, setSongTempo] = useState();
    const [notices, setNotices] = useState([]);
    const [section, setSection] = useState({});
    const [bars, setBars] = useState();
    const [sheet, setSheet] = useState();
    const [history, setHistory] = useState([]);
    const [problem, setProblem] = useState();
    const [range, setRange] = useState(keyboardRange(undefined));
    const [hidden, setHidden] = useState([]);
    const [keySound, setKeySound] = useState();
    const virtual = params.input === VIRTUAL_KEYBOARD;
    useEffect(() => {
        const listening = params.mode === "listen" || params.mode === "play-along";
        if (!practice.summary || listening) {
            return;
        }
        const key = params.exercise === "song" ? { songId: params.songId } : { exercise: params.exercise };
        void client.request("progress.history", key).then((result) => setHistory(result.sessions), () => setHistory([]));
    }, [client, practice.summary, params.exercise, params.mode, params.songId]);
    useEffect(() => {
        if (params.exercise === "song" && params.songId) {
            void client.request("library.musicXml", { id: params.songId }).then((result) => setSheet(result.xml), () => setSheet(undefined));
            void client.request("library.open", { id: params.songId }).then((song) => setTwoHands((song?.parts.find((part) => part.id === params.part) ?? song?.parts[0])?.staffCount === 2), () => setTwoHands(false));
        }
    }, [client, params.exercise, params.songId, params.part]);
    useEffect(() => {
        void client.request("settings.get", {}).then((settings) => {
            setHidden(settings.hidden.filter((part) => part === "keyboard" || part === "sheet"));
            const heard = (settings.keySound && params.keysOutput !== undefined) || params.playback !== undefined;
            setKeySound(heard ? settings.instrument : undefined);
            try {
                setRange(keyboardRange(params.input ? settings.keyboards[params.input] : undefined));
            }
            catch {
                setRange(keyboardRange(undefined));
            }
        });
    }, [client, params.input, params.keysOutput, params.playback]);
    useEffect(() => {
        dispatch("reset");
        setProblem(undefined);
        switching.current = false;
        const unsubscribes = EVENTS.map((event) => client.on(event, (eventParams) => {
            if (!switching.current) {
                dispatch({ event, params: eventParams });
            }
        }));
        let finished = false;
        const stopOnSummary = client.on("session.summary", () => (finished = true));
        client.request("session.start", params).then((started) => {
            setTempo(started.tempo);
            setSongTempo(started.songTempo);
            setNotices(started.notices);
            setSection({ start: started.sectionStart, passLength: started.passLength });
            setBars(started.barStarts?.map(fraction));
        }, (error) => {
            finished = true;
            setProblem(error.message);
        });
        return () => {
            unsubscribes.forEach((unsubscribe) => unsubscribe());
            stopOnSummary();
            if (!finished) {
                void client.request("session.stop", {}).catch(() => undefined);
            }
        };
    }, [client, params, run]);
    // The session waits in the background while another screen is open; a count-in still running is paused once it ends.
    useEffect(() => {
        if (!active && practice.state === "RUNNING") {
            void client.request("session.pause", {}).catch(() => undefined);
        }
    }, [client, active, practice.state]);
    useSpaceKey(() => {
        if (active && !practice.summary) {
            void client.request(practice.state === "PAUSED" ? "session.resume" : "session.pause", {}).catch(() => undefined);
        }
    });
    useEffect(() => {
        if (!virtual || !active) {
            return;
        }
        const isTyping = (event) => event.target instanceof HTMLInputElement;
        const down = (event) => {
            const midi = midiForKey(event.key);
            if (midi !== undefined && !event.repeat && !isTyping(event)) {
                void client.request("keyboard.press", { pitch: pitchName(midi) });
            }
        };
        const up = (event) => {
            const midi = midiForKey(event.key);
            if (midi !== undefined && !isTyping(event)) {
                void client.request("keyboard.release", { pitch: pitchName(midi) });
            }
        };
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
        };
    }, [client, virtual, active]);
    const lastPlayed = practice.history.at(-1);
    const sheetMark = useMemo(() => lastPlayed && {
        position: scorePosition(lastPlayed.target.start, section.start, section.passLength),
        state: lastPlayed.result,
        midis: lastPlayed.target.notes.map((note) => note.midi),
    }, [lastPlayed, section]);
    const [heldTargetKeys, heldWrongKeys] = useMemo(() => {
        const wanted = new Set(practice.target?.notes.map((note) => note.midi));
        const pressed = [...practice.pressed];
        return [new Set(pressed.filter((midi) => wanted.has(midi))), new Set(pressed.filter((midi) => !wanted.has(midi)))];
    }, [practice.pressed, practice.target]);
    if (problem) {
        return (_jsxs("section", { className: "screen", children: [_jsx("p", { role: "alert", className: "problem", children: problem }), _jsxs("button", { type: "button", onClick: onChangeSettings, children: [_jsx(Icon, { name: "settings" }), "Change settings"] })] }));
    }
    if (practice.summary) {
        return _jsx(ResultsView, { summary: practice.summary, history: history, onAgain: () => setRun(run + 1), onChangeSettings: onChangeSettings });
    }
    const adjust = (change) => {
        if (current === undefined) {
            return;
        }
        const next = { ...current, ...change };
        setCurrent(next);
        onSetupChange?.(next);
        void client.request("session.adjust", change).catch((error) => setProblem(error.message));
    };
    const showDifferently = (change) => {
        if (current !== undefined) {
            const next = { ...current, ...change };
            setCurrent(next);
            onSetupChange?.(next);
        }
    };
    const changeTempo = (bpm) => {
        setTempo(bpm);
        void client.request("session.changeTempo", { bpm }).catch(() => undefined);
    };
    // The stopped session's summary must not show as results: the song goes on from the same bar.
    const switchSong = async (change) => {
        const position = target ? scorePosition(target.start, section.start, section.passLength) : undefined;
        const next = switchedParams(params, change, position, bars ?? []);
        switching.current = true;
        const stopped = new Promise((resolve) => {
            const done = () => {
                stopSummary();
                clearTimeout(timer);
                resolve();
            };
            const stopSummary = client.on("session.summary", done);
            const timer = setTimeout(done, SWITCH_WAIT_MS);
        });
        await client.request("session.stop", {}).catch(() => undefined);
        await stopped;
        setSwitched({ from: given, to: next });
    };
    const changeInstrument = (instrument) => {
        setKeySound(instrument);
        void client.request("session.changeInstrument", { instrument }).catch(() => undefined);
    };
    const toggle = (part) => {
        const next = hidden.includes(part) ? hidden.filter((shown) => shown !== part) : [...hidden, part].sort();
        setHidden(next);
        void client.request("settings.update", { hidden: [...next] }).catch(() => undefined);
    };
    const showNotes = !hidden.includes("sheet");
    const showKeyboard = !hidden.includes("keyboard");
    const target = practice.target;
    // Guess the note keeps the note to find hidden; notes already found are shown as usual.
    const guessing = params.playTargets === true;
    const shownTarget = guessing ? undefined : target;
    const targets = new Set(shownTarget?.notes.map((note) => note.midi) ?? []);
    const nowPlaying = target ? (guessing ? "?" : targetLabel(target, current?.chordLabels ?? "both")) : "";
    const onStaff = params.exercise !== "song" && (current?.display ?? "staff") === "staff";
    return (_jsxs("section", { className: "screen practice", children: [_jsxs("div", { className: "practice-bar", children: [_jsx("span", { className: practice.beat.accent ? "beat accent" : "beat", "aria-hidden": "true" }, practice.beat.count), _jsxs("div", { className: "practice-tempo", children: [_jsx(TempoControl, { value: tempo, onChange: changeTempo }), songTempo !== undefined && _jsxs("span", { className: "muted", children: [Math.round((tempo * 100) / songTempo), "% of the song"] })] }), _jsxs("div", { className: "practice-buttons", children: [keySound !== undefined && (_jsxs("label", { className: "practice-sound", children: [_jsx(Icon, { name: "speaker" }), _jsx(InstrumentSelect, { label: "Instrument", value: keySound, onChange: changeInstrument })] })), params.exercise === "song" && (_jsx(SongPlayControls, { hands: params.hands ?? "right", mode: params.mode ?? "wait", twoHands: twoHands, canListen: params.playback !== undefined, onChange: (change) => void switchSong(change) })), _jsxs("button", { type: "button", className: "toggle", "aria-pressed": showNotes, onClick: () => toggle("sheet"), children: [_jsx(Icon, { name: "sheet" }), "Notes"] }), _jsxs("button", { type: "button", className: "toggle", "aria-pressed": showKeyboard, onClick: () => toggle("keyboard"), children: [_jsx(Icon, { name: "devices" }), "Keyboard"] }), guessing && (_jsxs("button", { type: "button", className: "primary", onClick: () => void client.request("session.replay", {}).catch(() => undefined), children: [_jsx(Icon, { name: "speaker" }), "Play again"] })), practice.state === "PAUSED" ? (_jsxs("button", { type: "button", className: "primary", onClick: () => void client.request("session.resume", {}), children: [_jsx(Icon, { name: "play" }), "Resume"] })) : (_jsxs("button", { type: "button", onClick: () => void client.request("session.pause", {}), children: [_jsx(Icon, { name: "pause" }), "Pause"] })), _jsxs("button", { type: "button", onClick: () => void client.request("session.stop", {}), children: [_jsx(Icon, { name: "stop" }), "Stop"] })] })] }), notices.length > 0 && (_jsx("ul", { className: "notices", children: notices.map((notice) => (_jsx("li", { children: notice }, notice))) })), sheet !== undefined && showNotes && (_jsx(SheetMusic, { xml: sheet, position: target ? scorePosition(target.start, section.start, section.passLength) : undefined, mark: sheetMark, held: heldTargetKeys, wrong: heldWrongKeys, bars: bars })), _jsxs("div", { className: "practice-main", children: [_jsxs("div", { className: "stage card", children: [_jsx("div", { className: "now-playing", "aria-label": "Now playing", children: nowPlaying || "…" }), practice.lastGrade && (_jsxs("div", { className: `grade ${practice.lastGrade.grade.toLowerCase()}`, children: [practice.lastGrade.grade.toLowerCase(), " ", _jsx("small", { children: practice.lastGrade.offsetMs === 0
                                            ? "on time"
                                            : `${Math.abs(practice.lastGrade.offsetMs)} ms ${practice.lastGrade.offsetMs < 0 ? "early" : "late"}` })] })), showNotes &&
                                (onStaff ? _jsx(SheetMusic, { xml: staffMusicXml(staffItems(practice.history, shownTarget, practice.pressed)) }) : _jsx(NoteLanes, { history: practice.history, target: shownTarget })), practice.state === "COUNT_IN" && _jsx("div", { className: "overlay", children: "Get ready\u2026" }), practice.state === "PAUSED" && _jsx("div", { className: "overlay", children: "Paused" }), practice.inputLost && (_jsx("div", { className: "overlay problem", children: "The piano was disconnected. Plug it back in, then resume." }))] }), current && params.exercise !== "song" && (_jsxs("aside", { className: "card adjust", "aria-label": "Adjust while playing", children: [_jsx("h3", { children: "Adjust while playing" }), current.pattern === "" && _jsx(HandsSelect, { value: current.hands, onChange: (hands) => adjust({ hands }) }), current.exercise !== "chords" ? (_jsxs(_Fragment, { children: [_jsx(LevelSelect, { value: current.level, onChange: (level) => adjust({ level }) }), _jsx(AccidentalsCheck, { checked: current.accidentals, onChange: (accidentals) => adjust({ accidentals }) }), _jsx(MixedCheck, { checked: current.mixed, onChange: (mixed) => adjust({ mixed }) })] })) : (_jsxs(_Fragment, { children: [current.style === "" && _jsx(ChordTypeChecks, { value: current.chordTypes, onChange: (chordTypes) => adjust({ chordTypes }) }), _jsx(ChordLabelSelect, { value: current.chordLabels, onChange: (chordLabels) => showDifferently({ chordLabels }) })] })), _jsx(DisplaySelect, { value: current.display, onChange: (display) => showDifferently({ display }) }), _jsx("p", { className: "muted small", children: "Changes apply from the next bar." })] }))] }), showKeyboard && (_jsxs("div", { className: "card keyboard-card", children: [_jsx(PianoKeyboard, { low: range.low, high: range.high, pressed: practice.pressed, targets: targets, marks: practice.marks, onPress: virtual ? (midi) => void client.request("keyboard.press", { pitch: pitchName(midi) }) : undefined, onRelease: virtual ? (midi) => void client.request("keyboard.release", { pitch: pitchName(midi) }) : undefined }), virtual && _jsx("p", { className: "muted hint", children: "Computer keys: A S D F G H J K L ; play C4\u2013E5, W E T Y U O P the black keys." })] }))] }));
}
