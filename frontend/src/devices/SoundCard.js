import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { InstrumentSelect } from "./InstrumentSelect";
export function SoundCard({ settings, onSave, onTry }) {
    const noOutput = settings.output === undefined;
    return (_jsxs("div", { className: "card sound-card", children: [_jsx("h3", { children: "Sound" }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Instrument" }), _jsx(InstrumentSelect, { label: "Instrument", value: settings.instrument, onChange: (instrument) => onSave({ instrument }) })] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": "Play my keys through the output", checked: settings.keySound, disabled: noOutput, onChange: (event) => onSave({ keySound: event.target.checked }) }), "Play my keys through the output"] }), _jsxs("div", { className: "sound-try", children: [_jsxs("button", { type: "button", disabled: noOutput, onClick: () => onTry(settings.instrument), children: [_jsx(Icon, { name: "speaker" }), "Try it"] }), _jsx("small", { className: "muted", children: noOutput
                            ? "Choose an output above to hear the instruments."
                            : "A digital piano still plays its own sound too; turn its volume down to hear only this instrument." })] })] }));
}
