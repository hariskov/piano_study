import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { HARDEST, levelName } from "./levels";
import { CHORD_STYLES, LEFT_HAND_PATTERNS } from "./chordStyles";
// Each type with its notes when built on C, which is how a beginner learns what it is.
export const CHORD_TYPES = [
    ["maj", "Major", "C E G"],
    ["min", "Minor", "C E♭ G"],
    ["dim", "Diminished", "C E♭ G♭"],
    ["aug", "Augmented", "C E G♯"],
    ["maj7", "Major 7th", "C E G B"],
    ["min7", "Minor 7th", "C E♭ G B♭"],
    ["dom7", "Dominant 7th", "C E G B♭"],
    ["5", "Power chord", "C G · rock"],
    ["6", "6th", "C E G A · boogie, swing"],
    ["min6", "Minor 6th", "C E♭ G A · jazz"],
    ["sus2", "Suspended 2nd", "C D G · pop"],
    ["sus4", "Suspended 4th", "C F G · pop, rock"],
    ["dom9", "9th", "C E G B♭ D · blues, funk"],
    ["maj9", "Major 9th", "C E G B D · jazz"],
    ["min9", "Minor 9th", "C E♭ G B♭ D · jazz"],
    ["m7b5", "Half-diminished", "C E♭ G♭ B♭ · jazz"],
    ["dim7", "Diminished 7th", "C E♭ G♭ A · ragtime, jazz"],
];
const LEVELS = [
    "1 · steps of a 2nd or 3rd",
    "2 · jumps up to an octave",
    "3 · some two-note intervals",
    "4 · intervals and chords",
    "5 · both hands together",
];
export function HandsSelect({ value, onChange }) {
    return (_jsxs("label", { className: "field", children: [_jsx("span", { children: "Hands" }), _jsxs("select", { "aria-label": "Hands", value: value, onChange: (event) => onChange(event.target.value), children: [_jsx("option", { value: "right", children: "Right hand" }), _jsx("option", { value: "left", children: "Left hand" }), _jsx("option", { value: "both", children: "Both hands" })] })] }));
}
export function LevelSelect({ value, onChange }) {
    return (_jsxs("label", { className: "field", children: [_jsx("span", { children: "Pattern" }), _jsx("select", { "aria-label": "Pattern", value: value, onChange: (event) => onChange(Number(event.target.value)), children: LEVELS.map((description, index) => (_jsx("option", { value: index + 1, children: description }, description))) })] }));
}
export function AccidentalsCheck({ checked, onChange }) {
    return (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": "Sharps and flats", checked: checked, onChange: (event) => onChange(event.target.checked) }), "Sharps and flats ", _jsx("small", { className: "muted", children: "(pattern 4+)" })] }));
}
export function MixedCheck({ checked, onChange }) {
    return (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": "Mixed note values", checked: checked, onChange: (event) => onChange(event.target.checked) }), "Mixed note values ", _jsx("small", { className: "muted", children: "(pattern 3+)" })] }));
}
export function ChordTypeChecks({ value, onChange }) {
    const toggle = (code) => {
        if (!value.includes(code)) {
            onChange([...value, code]);
        }
        else if (value.length > 1) {
            onChange(value.filter((type) => type !== code));
        }
    };
    return (_jsxs("fieldset", { className: "plain chord-types", children: [_jsx("legend", { children: "Chord types" }), CHORD_TYPES.map(([code, name, notes]) => (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": name, checked: value.includes(code), onChange: () => toggle(code) }), name, " ", _jsx("small", { className: "muted", children: notes })] }, code)))] }));
}
export function ChordLabelSelect({ value, onChange }) {
    return (_jsxs("label", { className: "field", children: [_jsx("span", { children: "Show" }), _jsxs("select", { "aria-label": "Show", value: value, onChange: (event) => onChange(event.target.value), children: [_jsx("option", { value: "both", children: "Chord name and notes" }), _jsx("option", { value: "name", children: "Chord name only" }), _jsx("option", { value: "notes", children: "Notes only" })] })] }));
}
export function DisplaySelect({ value, onChange }) {
    return (_jsxs("label", { className: "field", children: [_jsx("span", { children: "Display" }), _jsxs("select", { "aria-label": "Display", value: value, onChange: (event) => onChange(event.target.value), children: [_jsx("option", { value: "staff", children: "Notes on the staff" }), _jsx("option", { value: "lanes", children: "Note lanes" })] })] }));
}
export function DifficultyChoice({ value, onChange }) {
    return (_jsxs("label", { className: "difficulty", children: [_jsx("span", { className: "difficulty-title", children: "Level" }), _jsx("input", { type: "range", "aria-label": "Level", min: 0, max: HARDEST, step: 1, value: value, onChange: (event) => onChange(Number(event.target.value)) }), _jsxs("span", { className: "difficulty-value", children: [_jsx("strong", { children: value }), " ", _jsx("span", { className: "muted", children: levelName(value) })] })] }));
}
export function ChordStyleSelect({ value, onChange }) {
    const style = CHORD_STYLES.find((candidate) => candidate.code === value);
    return (_jsxs("div", { className: "field", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Style" }), _jsxs("select", { "aria-label": "Style", value: value, onChange: (event) => onChange(event.target.value), children: [_jsx("option", { value: "", children: "Random chords" }), CHORD_STYLES.map((candidate) => (_jsx("option", { value: candidate.code, children: candidate.name }, candidate.code)))] })] }), style && (_jsxs("p", { className: "style-note", children: [_jsx("strong", { children: style.progression }), _jsx("br", {}), _jsxs("span", { className: "muted", children: [style.explanation, " The chords come in this order, again and again."] })] }))] }));
}
export function LeftHandSelect({ style, value, onChange }) {
    const suits = CHORD_STYLES.find((candidate) => candidate.code === style)?.patterns ?? [];
    const chosen = LEFT_HAND_PATTERNS.find((pattern) => pattern.code === value);
    return (_jsxs("div", { className: "field", children: [_jsxs("label", { className: "field", children: [_jsx("span", { children: "Left hand" }), _jsxs("select", { "aria-label": "Left hand", value: value, onChange: (event) => onChange(event.target.value), children: [_jsx("option", { value: "", children: "Play the chords" }), LEFT_HAND_PATTERNS.map((pattern) => (_jsxs("option", { value: pattern.code, children: [pattern.name, suits.includes(pattern.code) ? " ★ suits this style" : ""] }, pattern.code)))] })] }), chosen && _jsxs("p", { className: "style-note muted", children: [chosen.explanation, " With both hands, the right hand holds each bar's chord."] })] }));
}
