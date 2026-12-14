import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { useEffect, useRef, useState } from "react";
import { useBackend } from "../app/backendContext";
import { PianoKeyboard } from "../keyboard/PianoKeyboard";
import { KEYBOARD_PRESETS, keyboardRange, presetFor } from "../keyboard/presets";
import { pitchName } from "../music/pitch";
import { START_DETECTION, detectStep } from "../keyboard/rangeDetection";
import { LatencyOffsetField } from "./LatencyOffsetField";
import { SoundCard } from "./SoundCard";
const VIRTUAL_KEYBOARD = "virtual:keyboard";
const CUSTOM = "custom";
export function DevicesScreen() {
    const client = useBackend();
    const [devices, setDevices] = useState();
    const [settings, setSettings] = useState();
    const [input, setInput] = useState();
    const [customRange, setCustomRange] = useState("");
    const [rangeProblem, setRangeProblem] = useState();
    const [pressed, setPressed] = useState(new Set());
    const [rescanning, setRescanning] = useState(false);
    const [detection, setDetection] = useState();
    const detectionRef = useRef(undefined);
    detectionRef.current = detection;
    useEffect(() => {
        void Promise.all([client.request("devices.list", {}), client.request("settings.get", {})]).then(([list, saved]) => {
            setDevices(list);
            setSettings(saved);
            const shown = saved.input ?? list.inputs[0]?.id;
            setInput(shown);
            if (saved.input === undefined && shown !== undefined) {
                void client.request("settings.update", { input: shown }).then(setSettings);
            }
        });
        return client.on("devices.changed", setDevices);
    }, [client]);
    // The backend reads the sound settings when monitoring starts, so a change of sound starts it again.
    const sound = settings && `${settings.output}|${settings.instrument}|${settings.keySound}`;
    useEffect(() => {
        if (input === undefined) {
            return;
        }
        setPressed(new Set());
        void client.request("devices.monitor", { input });
        const unsubscribe = client.on("input", (event) => {
            if (event.midi === undefined) {
                return;
            }
            const midi = event.midi;
            if (event.type === "NOTE_ON" && detectionRef.current !== undefined) {
                setDetection(detectStep(detectionRef.current, midi));
            }
            setPressed((current) => {
                const next = new Set(current);
                if (event.type === "NOTE_ON") {
                    next.add(midi);
                }
                else {
                    next.delete(midi);
                }
                return next;
            });
        });
        return () => {
            unsubscribe();
            void client.request("devices.stopMonitor", {}).catch(() => undefined);
        };
    }, [client, input, sound]);
    useEffect(() => {
        if (detection?.step === "done" && input !== undefined) {
            setDetection(undefined);
            setCustomRange(detection.range);
            void client.request("settings.update", { keyboards: { [input]: detection.range } }).then(setSettings);
        }
    }, [client, detection, input]);
    const saved = input ? settings?.keyboards[input] : undefined;
    const range = safeRange(saved);
    // The backend gives a saved size back as its range ("C2-C7"), so presets are matched by range.
    const preset = saved === undefined ? undefined : presetFor(range);
    const isPreset = saved === undefined || preset !== undefined;
    const save = async (update) => setSettings(await client.request("settings.update", update));
    const rescan = async () => {
        setRescanning(true);
        try {
            setDevices(await client.request("devices.rescan", {}));
        }
        finally {
            setRescanning(false);
        }
    };
    const chooseInput = (id) => {
        setInput(id);
        void save({ input: id });
    };
    const chooseKeyboard = (value) => {
        if (input === undefined) {
            return;
        }
        if (value === CUSTOM) {
            setCustomRange(saved && !isPreset ? saved : "");
            setSettings((current) => current && { ...current, keyboards: { ...current.keyboards, [input]: CUSTOM } });
            return;
        }
        void save({ keyboards: { [input]: value } });
    };
    const applyCustomRange = () => {
        if (input === undefined) {
            return;
        }
        try {
            keyboardRange(customRange);
            setRangeProblem(undefined);
            void save({ keyboards: { [input]: customRange } });
        }
        catch {
            setRangeProblem("Enter a range like F1-F7");
        }
    };
    if (!devices || !settings) {
        return _jsx("p", { className: "muted", children: "Looking for MIDI devices\u2026" });
    }
    return (_jsxs("section", { className: "screen devices", children: [_jsx("h2", { children: "Devices" }), _jsxs("div", { className: "columns", children: [_jsxs("fieldset", { className: "card", children: [_jsx("legend", { children: "Piano (input)" }), _jsxs("button", { type: "button", className: "rescan", disabled: rescanning, onClick: () => void rescan(), children: [_jsx(Icon, { name: "again" }), rescanning ? "Looking…" : "Rescan"] }), devices.inputs.length === 0 && (_jsx("p", { className: "muted", children: "No MIDI input found. Plug in the piano, then press Rescan." })), devices.inputs.map((device) => (_jsxs("label", { className: "choice", children: [_jsx("input", { type: "radio", name: "input", checked: device.id === input, onChange: () => chooseInput(device.id), "aria-label": device.name }), _jsxs("span", { children: [_jsx("strong", { children: device.name }), _jsx("small", { children: device.description })] })] }, device.id)))] }), _jsxs("div", { className: "card", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Sound and metronome (output)" }), _jsxs("select", { value: settings.output ?? "", onChange: (event) => void save({ output: event.target.value }), children: [_jsx("option", { value: "", disabled: true, children: "Choose an output" }), devices.outputs.map((device) => (_jsx("option", { value: device.id, children: device.name }, device.id)))] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Keyboard size" }), _jsxs("select", { "aria-label": "Keyboard size", value: preset ? String(preset.keys) : isPreset ? "88" : CUSTOM, onChange: (event) => chooseKeyboard(event.target.value), children: [KEYBOARD_PRESETS.map((preset) => (_jsxs("option", { value: String(preset.keys), children: [preset.keys, " keys (", preset.lowest, "\u2013", preset.highest, ")"] }, preset.keys))), _jsx("option", { value: CUSTOM, children: "Custom range\u2026" })] })] }), _jsxs("div", { className: "field inline", children: [_jsxs("button", { type: "button", onClick: () => setDetection(detection ? undefined : START_DETECTION), children: [_jsx(Icon, { name: detection ? "cancel" : "wand" }), detection ? "Cancel" : "Detect from the piano"] }), detection?.step === "lowest" && _jsx("span", { className: "prompt", children: "Press the lowest key on your piano." }), detection?.step === "highest" && _jsx("span", { className: "prompt", children: "Now press the highest key." })] }), _jsx(LatencyOffsetField, { value: settings.latencyOffsetMs, onSave: (latencyOffsetMs) => void save({ latencyOffsetMs }) }), !isPreset && (_jsxs("div", { className: "field inline", children: [_jsx("input", { "aria-label": "Custom range", placeholder: "F1-F7", value: customRange, onChange: (event) => setCustomRange(event.target.value), onKeyDown: (event) => event.key === "Enter" && applyCustomRange() }), _jsxs("button", { type: "button", onClick: applyCustomRange, children: [_jsx(Icon, { name: "ok" }), "Use range"] }), rangeProblem && _jsx("span", { className: "problem", children: rangeProblem })] }))] })] }), _jsx(SoundCard, { settings: settings, onSave: (update) => void save(update), onTry: (instrument) => void client.request("sound.test", { instrument }).catch(() => undefined) }), _jsxs("div", { className: "card keyboard-card", children: [_jsx("p", { className: "muted", children: input === VIRTUAL_KEYBOARD
                            ? "Click the keys to play the virtual keyboard."
                            : "Press some keys on your piano: they light up here." }), _jsx(PianoKeyboard, { low: range.low, high: range.high, pressed: pressed, onPress: input === VIRTUAL_KEYBOARD ? (midi) => void press(client, midi) : undefined, onRelease: input === VIRTUAL_KEYBOARD ? (midi) => void release(client, midi) : undefined })] })] }));
}
function safeRange(saved) {
    try {
        return keyboardRange(saved === CUSTOM ? undefined : saved);
    }
    catch {
        return keyboardRange(undefined);
    }
}
function press(client, midi) {
    return client.request("keyboard.press", { pitch: pitchName(midi) });
}
function release(client, midi) {
    return client.request("keyboard.release", { pitch: pitchName(midi) });
}
