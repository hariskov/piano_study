import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
const LIMIT_MS = 500;
export function LatencyOffsetField({ value, onSave }) {
    const [text, setText] = useState(String(value));
    const [problem, setProblem] = useState();
    const apply = () => {
        const offset = Number(text);
        if (text.trim() === "" || !Number.isInteger(offset) || Math.abs(offset) > LIMIT_MS) {
            setProblem(`Use a whole number from -${LIMIT_MS} to ${LIMIT_MS}`);
            return;
        }
        setProblem(undefined);
        if (offset !== value) {
            onSave(offset);
        }
    };
    return (_jsxs("div", { className: "field", children: [_jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Latency offset" }), _jsx("input", { type: "number", "aria-label": "Latency offset in ms", min: -LIMIT_MS, max: LIMIT_MS, step: 5, value: text, onChange: (event) => setText(event.target.value), onBlur: apply, onKeyDown: (event) => event.key === "Enter" && apply() }), _jsx("span", { className: "muted", children: "ms" })] }), _jsx("small", { className: "muted", children: "For Tempo mode. If notes you play on the beat are graded late, raise it by that many milliseconds." }), problem && _jsx("span", { className: "problem", children: problem })] }));
}
