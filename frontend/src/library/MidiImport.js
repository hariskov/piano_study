import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { useEffect, useState } from "react";
import { useBackend } from "../app/backendContext";
import { KEY_CHOICES } from "./keys";
const DEFAULT_OPTIONS = { grid: 16, triplets: false, splitPoint: "C4" };
function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
}
// Upbeats in half beats of the time signature, up to just under a bar, as lengths in whole notes ("1/8").
export function upbeats(timeSignature) {
    const [beats, beatUnit] = timeSignature.split("/").map(Number);
    const choices = [{ value: "", label: "None" }];
    for (let halves = 1; halves < beats * 2; halves++) {
        const divisor = gcd(halves, beatUnit * 2);
        const whole = Math.floor(halves / 2);
        const label = `${whole > 0 ? whole : ""}${halves % 2 === 1 ? "½" : ""} ${halves <= 2 ? "beat" : "beats"}`;
        choices.push({ value: `${halves / divisor}/${(beatUnit * 2) / divisor}`, label });
    }
    return choices;
}
export function isMidiFile(path) {
    return /\.midi?$/i.test(path);
}
export function MidiImport({ path, onImported, onCancel }) {
    const client = useBackend();
    const [options, setOptions] = useState(DEFAULT_OPTIONS);
    const [preview, setPreview] = useState();
    const [title, setTitle] = useState();
    const [excluded, setExcluded] = useState(new Set());
    const [problem, setProblem] = useState();
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        let current = true;
        client.request("library.preview", { path, ...options }).then((result) => {
            if (current) {
                setPreview(result);
                setProblem(undefined);
            }
        }, (error) => current && setProblem(error.message));
        return () => {
            current = false;
        };
    }, [client, path, options]);
    const change = (update) => setOptions({ ...options, ...update });
    const toggle = (id) => {
        const next = new Set(excluded);
        if (!next.delete(id)) {
            next.add(id);
        }
        setExcluded(next);
    };
    const included = preview?.parts.filter((part) => !excluded.has(part.id)).length ?? 0;
    const importFile = async () => {
        setBusy(true);
        setProblem(undefined);
        const params = {
            path,
            ...options,
            ...(excluded.size > 0 && { exclude: [...excluded] }),
            ...(title !== undefined && { title }),
        };
        try {
            onImported(await client.request("library.import", params));
        }
        catch (error) {
            setProblem(error.message);
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("div", { className: "card midi-import", "aria-label": "Import a MIDI file", children: [_jsxs("h3", { children: ["Import ", preview?.title ?? path.split("/").pop()] }), _jsx("p", { className: "muted file", children: _jsx("code", { children: path }) }), _jsxs("div", { className: "midi-options", children: [_jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Title" }), _jsx("input", { "aria-label": "Title", value: title ?? preview?.title ?? "", onChange: (event) => setTitle(event.target.value) })] }), _jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Key" }), _jsxs("select", { "aria-label": "Key", value: options.key ?? "", onChange: (event) => change({ key: event.target.value || undefined }), children: [_jsx("option", { value: "", children: "As in the file" }), KEY_CHOICES.map((choice) => (_jsx("option", { value: choice.value, children: choice.label }, choice.value)))] })] }), _jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Snap notes to" }), _jsx("select", { "aria-label": "Grid", value: options.grid, onChange: (event) => change({ grid: Number(event.target.value) }), children: [4, 8, 16, 32].map((grid) => (_jsxs("option", { value: grid, children: ["1/", grid] }, grid))) })] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", "aria-label": "Triplets", checked: options.triplets, onChange: (event) => change({ triplets: event.target.checked }) }), "Triplets"] }), preview && (_jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Upbeat" }), _jsx("select", { "aria-label": "Upbeat", value: options.pickup ?? "", onChange: (event) => change({ pickup: event.target.value || undefined }), children: upbeats(preview.timeSignature).map((choice) => (_jsx("option", { value: choice.value, children: choice.label }, choice.value))) })] })), _jsxs("label", { className: "field inline", children: [_jsx("span", { children: "Split hands at" }), _jsx("input", { "aria-label": "Split hands at", value: options.splitPoint, onChange: (event) => change({ splitPoint: event.target.value }) })] })] }), problem && (_jsx("p", { role: "alert", className: "problem", children: problem })), preview && (_jsxs(_Fragment, { children: [_jsxs("dl", { className: "facts", children: [_jsxs("div", { children: [_jsx("dt", { children: "Bars" }), _jsx("dd", { children: preview.measureCount })] }), _jsxs("div", { children: [_jsx("dt", { children: "Time" }), _jsx("dd", { children: preview.timeSignature })] }), _jsxs("div", { children: [_jsx("dt", { children: "Key" }), _jsx("dd", { children: preview.key })] }), _jsxs("div", { children: [_jsx("dt", { children: "Tempo" }), _jsxs("dd", { children: [preview.tempo, " BPM"] })] })] }), _jsxs("table", { className: "parts", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Import" }), _jsx("th", { children: "Part" }), _jsx("th", { children: "Instrument" }), _jsx("th", { children: "Staves" }), _jsx("th", { children: "Notes" }), _jsx("th", { children: "Range" })] }) }), _jsx("tbody", { children: preview.parts.map((part) => (_jsxs("tr", { "aria-label": part.name, children: [_jsx("td", { children: _jsx("input", { type: "checkbox", "aria-label": `Include ${part.name}`, checked: !excluded.has(part.id), onChange: () => toggle(part.id) }) }), _jsx("td", { children: part.name }), _jsx("td", { children: part.instrument }), _jsx("td", { children: part.staffCount }), _jsx("td", { children: part.noteCount }), _jsx("td", { children: part.lowest && part.highest ? `${part.lowest}–${part.highest}` : "—" })] }, part.id))) })] }), preview.warnings.length > 0 && (_jsxs("div", { className: "warnings", children: [_jsx("span", { className: "muted", children: "Import notes" }), _jsx("ul", { children: preview.warnings.map((warning) => (_jsx("li", { children: warning }, warning))) })] }))] })), _jsxs("div", { className: "actions", children: [_jsxs("button", { type: "button", onClick: onCancel, children: [_jsx(Icon, { name: "cancel" }), "Cancel"] }), _jsxs("button", { type: "button", className: "primary", disabled: busy || included === 0, onClick: () => void importFile(), children: [_jsx(Icon, { name: "import" }), "Import ", included, " ", included === 1 ? "part" : "parts"] })] })] }));
}
