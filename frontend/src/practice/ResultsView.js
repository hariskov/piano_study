import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { previousOf, troubleBars } from "../progress/history";
export function formatTime(milliseconds) {
    const seconds = Math.round(milliseconds / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
export function ResultsView({ summary, history = [], onAgain, onChangeSettings }) {
    const previous = previousOf(history);
    const latest = history.at(-1);
    const bars = latest ? troubleBars(latest) : [];
    const stats = summary.timed
        ? [
            ["Perfect", summary.perfect],
            ["Good", summary.good],
            ["OK", summary.ok],
            ["Missed", summary.missed],
            ["Wrong keys", summary.wrongKeys],
            ["Time", formatTime(summary.elapsedMs)],
        ]
        : [
            ["Notes and chords", summary.completedTargets],
            ["Wrong keys", summary.wrongKeys],
            ["Time", formatTime(summary.elapsedMs)],
        ];
    return (_jsxs("section", { className: "screen results", children: [_jsxs("h2", { className: "with-icon", children: [_jsx(Icon, { name: "star" }), "Well played"] }), _jsxs("div", { className: "card results-card", children: [_jsxs("div", { className: "accuracy", children: [_jsxs("span", { "aria-label": "Accuracy", children: [summary.accuracyPercent, "%"] }), _jsx("small", { children: "accuracy" })] }), _jsx("dl", { className: "stats", children: stats.map(([label, value]) => (_jsxs("div", { children: [_jsx("dt", { children: label }), _jsx("dd", { children: value })] }, label))) })] }), (previous || bars.length > 0) && (_jsxs("div", { className: "card progress-note", children: [previous && (_jsxs("p", { children: ["Last time ", previous.accuracyPercent, "% \u00B7 now ", summary.accuracyPercent, "%"] })), bars.length > 0 && _jsxs("p", { children: ["Most mistakes in ", bars.length === 1 ? "bar" : "bars", " ", bars.join(", ")] })] })), summary.passes.length > 1 && (_jsx("ol", { className: "card passes", "aria-label": "Passes", children: summary.passes.map((accuracy, index) => (_jsxs("li", { children: [_jsxs("span", { children: ["Pass ", index + 1] }), _jsx("span", { className: "pass-bar", style: { width: `${accuracy}%` } }), _jsxs("strong", { children: [accuracy, "%"] })] }, index))) })), _jsxs("div", { className: "actions", children: [_jsxs("button", { type: "button", onClick: onChangeSettings, children: [_jsx(Icon, { name: "settings" }), "Change settings"] }), _jsxs("button", { type: "button", className: "primary big", onClick: onAgain, children: [_jsx(Icon, { name: "again" }), "Practise again"] })] })] }));
}
