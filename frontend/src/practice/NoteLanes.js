import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const HANDS = [
    { hand: "RIGHT", label: "Right hand" },
    { hand: "LEFT", label: "Left hand" },
];
function notesFor(target, hand) {
    return target.notes
        .filter((note) => note.hand === hand)
        .map((note) => note.pitch)
        .join(" ");
}
export function NoteLanes({ history, target }) {
    const usedHands = HANDS.filter(({ hand }) => [...history.map((played) => played.target), ...(target ? [target] : [])].some((item) => item.notes.some((note) => note.hand === hand)));
    const lanes = usedHands.length > 0 ? usedHands : HANDS.slice(0, 1);
    return (_jsx("div", { className: "lanes", children: lanes.map(({ hand, label }) => (_jsxs("div", { className: "lane", children: [_jsx("span", { className: "lane-label", children: label }), _jsxs("div", { className: "lane-track", children: [history.map((played, index) => (_jsx("span", { className: `block ${played.result}`, children: notesFor(played.target, hand) }, `${played.target.start}-${index}`))), _jsx("span", { className: "now-line" }), target && _jsx("span", { className: "block current", children: notesFor(target, hand) })] })] }, hand))) }));
}
