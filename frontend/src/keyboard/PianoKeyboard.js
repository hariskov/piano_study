import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { layoutKeys, BLACK_KEY_WIDTH } from "./layout";
const WHITE_WIDTH = 24;
const WHITE_HEIGHT = 120;
const BLACK_HEIGHT = 76;
const NO_KEYS = new Set();
export function PianoKeyboard({ low, high, pressed = NO_KEYS, targets = NO_KEYS, marks, onPress, onRelease }) {
    const layout = layoutKeys(low, high);
    const classesOf = (midi, black) => [
        "key",
        black ? "black" : "white",
        pressed.has(midi) ? "pressed" : "",
        targets.has(midi) ? "target" : "",
        marks?.get(midi) ?? "",
    ]
        .filter(Boolean)
        .join(" ");
    const handlers = (midi) => ({
        onPointerDown: () => onPress?.(midi),
        onPointerUp: () => onRelease?.(midi),
        onPointerLeave: (event) => {
            if (event.buttons > 0) {
                onRelease?.(midi);
            }
        },
    });
    const whites = layout.keys.filter((key) => !key.black);
    const blacks = layout.keys.filter((key) => key.black);
    return (_jsxs("svg", { className: onPress ? "piano-keyboard playable" : "piano-keyboard", viewBox: `0 0 ${layout.whiteKeyCount * WHITE_WIDTH} ${WHITE_HEIGHT}`, preserveAspectRatio: "xMidYMid meet", role: "img", "aria-label": `Keyboard ${layout.keys[0]?.name}–${layout.keys[layout.keys.length - 1]?.name}`, children: [whites.map((key) => (_jsxs("g", { children: [_jsx("rect", { "data-midi": key.midi, className: classesOf(key.midi, false), x: key.x * WHITE_WIDTH, y: 0, width: WHITE_WIDTH, height: WHITE_HEIGHT, rx: 3, ...handlers(key.midi) }), key.name.startsWith("C") && !key.name.startsWith("C#") && (_jsx("text", { className: "key-label", x: (key.x + 0.5) * WHITE_WIDTH, y: WHITE_HEIGHT - 8, children: key.name }))] }, key.midi))), blacks.map((key) => (_jsx("rect", { "data-midi": key.midi, className: classesOf(key.midi, true), x: key.x * WHITE_WIDTH, y: 0, width: BLACK_KEY_WIDTH * WHITE_WIDTH, height: BLACK_HEIGHT, rx: 2, ...handlers(key.midi) }, key.midi)))] }));
}
