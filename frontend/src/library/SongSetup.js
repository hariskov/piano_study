import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { practiceDevices } from "../devices/practiceDevices";
import { useBackend } from "../app/backendContext";
import { SheetMusic } from "../sheet/SheetMusic";
import { useSpaceKey } from "../app/spaceKey";
import { fraction } from "../sheet/scorePosition";
import { describeSpot, pickNote, wholeNotes } from "../sheet/sectionPick";
const SLOWEST_PERCENT = 25;
const MOST_REPEATS = 99;
function clamp(value, lowest, highest) {
    return Math.min(highest, Math.max(lowest, Number.isFinite(value) ? Math.round(value) : lowest));
}
const FASTEST_PERCENT = 150;
const DEFAULT_VOLUME = 60;
export function SongSetup({ song, onStart, onBack }) {
    const client = useBackend();
    const [settings, setSettings] = useState();
    const [chosen, setChosen] = useState();
    const [part, setPart] = useState(song.parts[0]?.id ?? "");
    const [hands, setHands] = useState("right");
    const [mode, setMode] = useState("wait");
    const [percent, setPercent] = useState(100);
    const [countIn, setCountIn] = useState(1);
    const [metronome, setMetronome] = useState(true);
    const [outOfRange, setOutOfRange] = useState("shift");
    const [accompany, setAccompany] = useState(true);
    const [otherHand, setOtherHand] = useState(true);
    const [volume, setVolume] = useState(DEFAULT_VOLUME);
    const [fromBar, setFromBar] = useState(1);
    const [toBar, setToBar] = useState(song.measureCount);
    const [repeats, setRepeats] = useState(1);
    const [xml, setXml] = useState();
    const [picking, setPicking] = useState(false);
    const [stretch, setStretch] = useState();
    const barStarts = useMemo(() => song.barStarts.map(fraction), [song.barStarts]);
    useEffect(() => {
        void client.request("library.musicXml", { id: song.id }).then((result) => setXml(result.xml));
    }, [client, song.id]);
    useEffect(() => {
        void Promise.all([client.request("settings.get", {}), client.request("devices.list", {})]).then(([saved, devices]) => {
            setSettings(saved);
            setChosen(practiceDevices(saved, { inputs: devices.inputs.map((device) => device.id), outputs: devices.outputs.map((device) => device.id) }));
        });
    }, [client]);
    const startRef = useRef(undefined);
    useSpaceKey(() => startRef.current?.());
    const chosenPart = song.parts.find((candidate) => candidate.id === part);
    const twoStaves = (chosenPart?.staffCount ?? 1) === 2;
    const choosePart = (id) => {
        setPart(id);
        if ((song.parts.find((candidate) => candidate.id === id)?.staffCount ?? 1) < 2) {
            setHands("right");
        }
    };
    if (!settings || !chosen) {
        return _jsx("p", { className: "muted", children: "Loading\u2026" });
    }
    const section = () => {
        const times = clamp(repeats, 1, MOST_REPEATS);
        if (stretch?.complete) {
            return { from: wholeNotes(stretch.from), to: wholeNotes(stretch.to), repeats: times };
        }
        const first = clamp(fromBar, 1, song.measureCount);
        return { fromBar: first, toBar: clamp(toBar, first, song.measureCount), repeats: times };
    };
    const spot = (position) => describeSpot(position, barStarts, song.timeSignature);
    const chooseBars = (change) => {
        setPicking(false);
        setStretch(undefined);
        change();
    };
    const togglePicking = () => {
        setPicking(!picking);
        setStretch(undefined);
    };
    const start = (chosenMode = mode) => {
        const params = {
            input: chosen.input,
            exercise: "song",
            songId: song.id,
            part,
            hands,
            mode: chosenMode,
            tempoPercent: percent,
            countIn,
            outOfRange,
            ...section(),
        };
        if (chosen.output) {
            params.keysOutput = chosen.output;
        }
        if (metronome && chosen.output) {
            params.metronome = chosen.output;
        }
        if ((accompany || chosenMode === "listen") && chosen.output) {
            params.playback = chosen.output;
            params.playbackVolume = volume;
            if (!otherHand) {
                params.playOtherHand = false;
            }
        }
        onStart(params);
    };
    startRef.current = () => start();
    return (_jsxs("section", { className: "screen setup", children: [_jsx("h2", { children: song.title }), _jsxs("p", { className: "muted", children: [song.key, " \u00B7 ", song.timeSignature, " \u00B7 ", song.measureCount, " ", song.measureCount === 1 ? "bar" : "bars"] }), chosen.notice && _jsx("p", { className: "notice banner", children: chosen.notice }), _jsxs("div", { className: "columns", children: [_jsxs("div", { className: "card form-grid", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Part" }), _jsx("select", { "aria-label": "Part", value: part, onChange: (event) => choosePart(event.target.value), children: song.parts.map((candidate) => (_jsx("option", { value: candidate.id, children: candidate.name }, candidate.id))) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Hands" }), _jsxs("select", { "aria-label": "Hands", value: hands, onChange: (event) => setHands(event.target.value), children: [_jsx("option", { value: "right", children: "Right hand" }), twoStaves && _jsx("option", { value: "left", children: "Left hand" }), twoStaves && _jsx("option", { value: "both", children: "Both hands" })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Follow" }), _jsxs("select", { "aria-label": "Follow mode", value: mode, onChange: (event) => setMode(event.target.value), children: [_jsx("option", { value: "wait", children: "Wait for me" }), _jsx("option", { value: "tempo", children: "Keep tempo" }), _jsx("option", { value: "listen", children: "Listen" }), _jsx("option", { value: "play-along", children: "Play along (no scoring)" })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Count-in" }), _jsxs("select", { "aria-label": "Count-in", value: countIn, onChange: (event) => setCountIn(Number(event.target.value)), children: [_jsx("option", { value: 0, children: "Off" }), _jsx("option", { value: 1, children: "1 bar" }), _jsx("option", { value: 2, children: "2 bars" })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Notes outside your keyboard" }), _jsxs("select", { "aria-label": "Notes outside your keyboard", value: outOfRange, onChange: (event) => setOutOfRange(event.target.value), children: [_jsx("option", { value: "shift", children: "Move them by an octave" }), _jsx("option", { value: "skip", children: "Skip them" })] })] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: metronome && chosen.output !== undefined, disabled: chosen.output === undefined, onChange: (event) => setMetronome(event.target.checked) }), "Metronome"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: accompany && chosen.output !== undefined, disabled: chosen.output === undefined || mode === "listen", onChange: (event) => setAccompany(event.target.checked) }), "Play the other parts"] }), twoStaves && hands !== "both" && (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": "Play the other hand", checked: otherHand && accompany && chosen.output !== undefined, disabled: chosen.output === undefined || !accompany || mode === "listen", onChange: (event) => setOtherHand(event.target.checked) }), "Play the other hand"] })), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Accompaniment volume" }), _jsxs("span", { className: "inline", children: [_jsx("input", { type: "range", "aria-label": "Accompaniment volume", min: 10, max: 100, step: 5, value: volume, disabled: chosen.output === undefined || (!accompany && mode !== "listen"), onChange: (event) => setVolume(Number(event.target.value)) }), _jsxs("span", { className: "muted", children: [volume, "%"] })] })] })] }), _jsxs("div", { className: "card", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Tempo" }), _jsxs("span", { className: "inline", children: [_jsx("input", { type: "range", "aria-label": "Tempo percent", min: SLOWEST_PERCENT, max: FASTEST_PERCENT, step: 5, value: percent, onChange: (event) => setPercent(Number(event.target.value)) }), _jsxs("strong", { children: [percent, "%"] }), _jsxs("span", { className: "muted", children: [Math.round((song.tempo * percent) / 100), " BPM"] })] })] }), _jsxs("p", { className: "muted", children: ["The song is written at ", song.tempo, " BPM. Start slower and speed up as it gets easier."] }), _jsxs("fieldset", { className: "section-picker", children: [_jsx("legend", { children: "Section" }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "From bar" }), _jsx("input", { type: "number", "aria-label": "From bar", min: 1, max: song.measureCount, value: fromBar, onChange: (event) => chooseBars(() => setFromBar(Number(event.target.value))) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "To bar" }), _jsx("input", { type: "number", "aria-label": "To bar", min: 1, max: song.measureCount, value: toBar, onChange: (event) => chooseBars(() => setToBar(Number(event.target.value))) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Play it" }), _jsx("select", { "aria-label": "Play it", value: repeats, onChange: (event) => setRepeats(Number(event.target.value)), children: [1, 2, 3, 5, 10, 20, MOST_REPEATS].map((count) => (_jsx("option", { value: count, children: count === 1 ? "once" : count === MOST_REPEATS ? "until I stop" : `${count} times` }, count))) })] }), _jsxs("button", { type: "button", onClick: () => chooseBars(() => { setFromBar(1); setToBar(song.measureCount); }), children: [_jsx(Icon, { name: "songs" }), "Whole song"] })] })] })] }), _jsxs("div", { className: "actions", children: [_jsxs("button", { type: "button", onClick: onBack, children: [_jsx(Icon, { name: "back" }), "Back"] }), _jsxs("button", { type: "button", className: "primary big", onClick: () => start(), children: [_jsx(Icon, { name: "play" }), "Start"] })] }), _jsxs("div", { className: "stretch-picker", children: [_jsxs("button", { type: "button", className: "pick-toggle", "aria-pressed": picking, onClick: togglePicking, children: [_jsx(Icon, { name: "sheet" }), "Pick a part"] }), _jsxs("p", { "aria-live": "polite", children: [!picking && _jsx("span", { className: "muted", children: "To play only part of the song, press Pick a part, then click its first and last note." }), picking && !stretch && _jsx(_Fragment, { children: "Click the note to start on." }), stretch && !stretch.complete && _jsxs(_Fragment, { children: ["From ", spot(stretch.from), ": now click the last note."] }), stretch?.complete && _jsxs("strong", { children: ["From ", spot(stretch.from), " to the end of ", spot(stretch.last)] })] }), stretch?.complete && chosen.output && (_jsxs("button", { type: "button", onClick: () => start("listen"), children: [_jsx(Icon, { name: "speaker" }), "Listen to this part"] }))] }), xml !== undefined && (_jsx(SheetMusic, { xml: xml, bars: barStarts, stretch: stretch, onPick: picking ? (note) => setStretch((current) => pickNote(current, note)) : undefined }))] }));
}
