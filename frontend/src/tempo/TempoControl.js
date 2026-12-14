import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { FASTEST_BPM, SLOWEST_BPM, TEMPO_MARKINGS, clampBpm, markingFor } from "./tempoMarking";
const BIG_STEP = 5;
export function TempoControl({ value, onChange }) {
    const [draft, setDraft] = useState(String(value));
    useEffect(() => setDraft(String(value)), [value]);
    const marking = markingFor(value);
    const commitDraft = () => {
        const bpm = clampBpm(Number(draft));
        setDraft(String(bpm));
        onChange(bpm);
    };
    const step = (direction) => (event) => onChange(clampBpm(value + direction * (event.shiftKey ? BIG_STEP : 1)));
    return (_jsxs("div", { className: "tempo-control", children: [_jsx("div", { className: "tempo-presets", children: TEMPO_MARKINGS.map((preset) => (_jsxs("button", { type: "button", "aria-label": `${preset.name} ${preset.preset}`, className: preset === marking ? "preset active" : "preset", onClick: () => onChange(preset.preset), children: [_jsx("span", { children: preset.name }), _jsx("small", { children: preset.preset })] }, preset.name))) }), _jsxs("div", { className: "tempo-row", children: [_jsx("button", { type: "button", "aria-label": "Slower", title: "Slower (Shift: 5 BPM)", onClick: step(-1), children: "\u2212" }), _jsx("input", { type: "range", "aria-label": "Tempo slider", min: SLOWEST_BPM, max: FASTEST_BPM, value: value, onChange: (event) => onChange(clampBpm(Number(event.target.value))) }), _jsx("button", { type: "button", "aria-label": "Faster", title: "Faster (Shift: 5 BPM)", onClick: step(1), children: "+" }), _jsx("input", { className: "tempo-number", type: "number", "aria-label": "Tempo in BPM", min: SLOWEST_BPM, max: FASTEST_BPM, value: draft, onChange: (event) => setDraft(event.target.value), onBlur: commitDraft, onKeyDown: (event) => event.key === "Enter" && commitDraft() }), _jsx("span", { className: "tempo-unit", children: "BPM" }), _jsx("output", { className: "tempo-marking", "aria-label": "Tempo marking", children: marking.name })] })] }));
}
