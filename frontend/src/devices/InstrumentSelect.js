import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { INSTRUMENT_GROUPS, OWN_SOUND } from "./instruments";
export function InstrumentSelect({ label, value, onChange }) {
    return (_jsxs("select", { "aria-label": label, value: value, onChange: (event) => onChange(Number(event.target.value)), children: [_jsx("option", { value: OWN_SOUND, children: "The piano's own sound" }), INSTRUMENT_GROUPS.map((group) => (_jsx("optgroup", { label: group.name, children: group.instruments.map(([program, name]) => (_jsx("option", { value: program, children: name }, program))) }, group.name)))] }));
}
