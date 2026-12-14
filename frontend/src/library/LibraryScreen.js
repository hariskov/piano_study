import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { useCallback, useEffect, useState } from "react";
import { useBackend } from "../app/backendContext";
import { SheetMusic } from "../sheet/SheetMusic";
import { isMidiFile, MidiImport } from "./MidiImport";
import { isPdfFile, PdfImport } from "./PdfImport";
import { KEY_CHOICES, keyChoice, keyShift } from "./keys";
import { addedOn, sortSongs } from "./songTable";
const COLUMNS = [
    { column: "title", label: "Name" },
    { column: "format", label: "Type" },
    { column: "partCount", label: "Parts" },
    { column: "measureCount", label: "Bars" },
    { column: "importedAt", label: "Added" },
    { column: "sourceFile", label: "From file" },
];
export function LibraryScreen({ chooseFile, onPractise }) {
    const client = useBackend();
    const [songs, setSongs] = useState();
    const [search, setSearch] = useState("");
    const [order, setOrder] = useState({ column: "title", ascending: true });
    const [details, setDetails] = useState();
    const [imported, setImported] = useState();
    const [problem, setProblem] = useState();
    const [busy, setBusy] = useState(false);
    const [midiFile, setMidiFile] = useState();
    const [pdfFile, setPdfFile] = useState();
    const refresh = useCallback(() => client.request("library.list", {}).then((list) => setSongs(list.songs)), [client]);
    useEffect(() => {
        void refresh();
    }, [refresh]);
    const open = async (id) => {
        setProblem(undefined);
        setDetails(await client.request("library.open", { id }));
    };
    const importSong = async () => {
        const path = await chooseFile();
        if (path === undefined) {
            return;
        }
        setProblem(undefined);
        setImported(undefined);
        if (isMidiFile(path)) {
            setMidiFile(path);
            return;
        }
        if (isPdfFile(path)) {
            setPdfFile(path);
            return;
        }
        setBusy(true);
        try {
            await showImported(await client.request("library.import", { path }));
        }
        catch (error) {
            setProblem(error.message);
        }
        finally {
            setBusy(false);
        }
    };
    const showImported = async (song) => {
        setMidiFile(undefined);
        setPdfFile(undefined);
        setImported(song);
        await refresh();
        await open(song.id);
    };
    const star = async (song) => {
        await client.request("library.favourite", { id: song.id, favourite: !song.favourite });
        await refresh();
    };
    const remove = async (song) => {
        if (!window.confirm(`Delete "${song.title}"? Its MusicXML and MIDI files will be removed.`)) {
            return;
        }
        await client.request("library.delete", { id: song.id });
        setDetails(undefined);
        setImported(undefined);
        await refresh();
    };
    const wanted = search.trim().toLowerCase();
    const shown = sortSongs((songs ?? []).filter((song) => song.title.toLowerCase().includes(wanted) || song.sourceFile.toLowerCase().includes(wanted)), order);
    const sortBy = (column) => setOrder({ column, ascending: order.column === column ? !order.ascending : column !== "importedAt" });
    return (_jsxs("section", { className: "screen library", children: [_jsxs("div", { className: "library-head", children: [_jsx("h2", { children: "Library" }), _jsx("input", { type: "search", "aria-label": "Search songs", placeholder: "Search by name\u2026", value: search, onChange: (event) => setSearch(event.target.value) }), _jsxs("button", { type: "button", className: "primary", disabled: busy, onClick: () => void importSong(), children: [_jsx(Icon, { name: "import" }), "Import\u2026"] })] }), problem && (_jsx("p", { role: "alert", className: "problem", children: problem })), imported && (_jsxs("div", { className: "card notice", children: [_jsxs("strong", { children: ["Imported \"", imported.title, "\""] }), " as ", imported.fileName, imported.warnings.length > 0 && (_jsx("ul", { children: imported.warnings.map((warning) => (_jsx("li", { children: warning }, warning))) }))] })), _jsxs("div", { className: "library-body", children: [_jsx("div", { className: "card song-table", children: _jsxs("table", { "aria-label": "Songs", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "star-column", children: _jsx("span", { className: "sr-only", children: "Favourite" }) }), COLUMNS.map(({ column, label }) => (_jsx("th", { "aria-sort": order.column === column ? (order.ascending ? "ascending" : "descending") : undefined, children: _jsxs("button", { type: "button", className: "sort", onClick: () => sortBy(column), children: [label, _jsx("span", { "aria-hidden": "true", className: "sort-mark", children: order.column === column ? (order.ascending ? "▲" : "▼") : "↕" })] }) }, column)))] }) }), _jsxs("tbody", { children: [songs !== undefined && songs.length === 0 && (_jsx("tr", { children: _jsx("td", { colSpan: COLUMNS.length + 1, className: "muted", children: "No songs yet. Import a MIDI, MusicXML or PDF file to start." }) })), shown.map((song) => (_jsxs("tr", { "aria-label": song.title, "aria-selected": details?.id === song.id, className: details?.id === song.id ? "active" : undefined, onClick: () => void open(song.id), children: [_jsx("td", { className: "star-column", children: _jsx("button", { type: "button", className: song.favourite ? "star on" : "star", "aria-label": `Favourite: ${song.title}`, "aria-pressed": song.favourite, onClick: (event) => {
                                                            event.stopPropagation();
                                                            void star(song);
                                                        }, children: _jsx(Icon, { name: "star" }) }) }), _jsx("td", { children: _jsxs("button", { type: "button", className: "song-name", onClick: (event) => {
                                                            event.stopPropagation();
                                                            void open(song.id);
                                                        }, children: [_jsx(Icon, { name: "note" }), song.title] }) }), _jsx("td", { children: song.format }), _jsx("td", { className: "number", children: song.partCount }), _jsx("td", { className: "number", children: song.measureCount }), _jsx("td", { children: addedOn(song.importedAt) }), _jsx("td", { className: "muted", children: song.sourceFile })] }, song.id)))] })] }) }), pdfFile ? (_jsx(PdfImport, { path: pdfFile, onImported: (song) => void showImported(song), onCancel: () => setPdfFile(undefined) }, pdfFile)) : midiFile ? (_jsx(MidiImport, { path: midiFile, onImported: (song) => void showImported(song), onCancel: () => setMidiFile(undefined) }, midiFile)) : details ? (_jsx(SongView, { song: details, onChanged: () => void refresh().then(() => open(details.id)), onDelete: () => void remove(details), onPractise: () => onPractise(details) }, details.id)) : (_jsx("div", { className: "card muted song-details", children: "Choose a song to see its details." }))] })] }));
}
function SongView({ song, onChanged, onDelete, onPractise }) {
    const client = useBackend();
    const [newTitle, setNewTitle] = useState();
    const [newKey, setNewKey] = useState();
    const [xml, setXml] = useState();
    const [problem, setProblem] = useState();
    const [sessions, setSessions] = useState([]);
    useEffect(() => {
        void client.request("progress.history", { songId: song.id }).then((result) => setSessions(result.sessions), () => setSessions([]));
    }, [client, song.id]);
    const rename = async (title) => {
        try {
            await client.request("library.rename", { id: song.id, title });
            setNewTitle(undefined);
            onChanged();
        }
        catch (error) {
            setProblem(error.message);
        }
    };
    const changeKey = async (key) => {
        try {
            await client.request("library.changeKey", { id: song.id, key });
            setNewKey(undefined);
            onChanged();
        }
        catch (error) {
            setProblem(error.message);
        }
    };
    const showSheet = () => void client.request("library.musicXml", { id: song.id }).then((result) => setXml(result.xml), (error) => setProblem(error.message));
    return (_jsxs("div", { className: "card song-details", children: [newTitle === undefined ? (_jsxs("div", { className: "song-heading", children: [_jsx("h3", { children: song.title }), _jsxs("button", { type: "button", onClick: () => setNewTitle(song.title), children: [_jsx(Icon, { name: "pencil" }), "Rename"] })] })) : (_jsxs("form", { className: "song-heading", onSubmit: (event) => {
                    event.preventDefault();
                    void rename(newTitle);
                }, children: [_jsx("input", { "aria-label": "New title", autoFocus: true, value: newTitle, onChange: (event) => setNewTitle(event.target.value) }), _jsxs("button", { type: "submit", className: "primary", disabled: newTitle.trim() === "", children: [_jsx(Icon, { name: "ok" }), "Save"] }), _jsxs("button", { type: "button", onClick: () => setNewTitle(undefined), children: [_jsx(Icon, { name: "cancel" }), "Cancel"] })] })), song.composer && _jsx("p", { className: "muted", children: song.composer }), _jsxs("dl", { className: "facts", children: [_jsxs("div", { children: [_jsx("dt", { children: "Bars" }), _jsx("dd", { children: song.measureCount })] }), _jsxs("div", { children: [_jsx("dt", { children: "Time" }), _jsx("dd", { children: song.timeSignature })] }), _jsxs("div", { children: [_jsx("dt", { children: "Key" }), _jsx("dd", { children: song.key })] }), _jsxs("div", { children: [_jsx("dt", { children: "Tempo" }), _jsxs("dd", { children: [song.tempo, " BPM"] })] })] }), newKey === undefined ? (_jsxs("button", { type: "button", onClick: () => setNewKey(keyChoice(song.key)?.value ?? "C"), children: [_jsx(Icon, { name: "wand" }), "Change key"] })) : (_jsx(KeyChange, { from: song.key, value: newKey, onChoose: setNewKey, onChange: () => void changeKey(newKey), onCancel: () => setNewKey(undefined) })), _jsxs("table", { className: "parts", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Part" }), _jsx("th", { children: "Staves" }), _jsx("th", { children: "Notes" }), _jsx("th", { children: "Range" })] }) }), _jsx("tbody", { children: song.parts.map((part) => (_jsxs("tr", { children: [_jsx("td", { children: part.name }), _jsx("td", { children: part.staffCount }), _jsx("td", { children: part.noteCount }), _jsx("td", { children: part.lowest && part.highest ? `${part.lowest}–${part.highest}` : "—" })] }, part.id))) })] }), _jsxs("p", { className: "file", children: [_jsx("span", { className: "muted", children: "MusicXML file" }), _jsx("code", { children: song.file })] }), song.midiFile && (_jsxs("p", { className: "file", children: [_jsx("span", { className: "muted", children: "Original MIDI" }), _jsx("code", { children: song.midiFile })] })), song.warnings.length > 0 && (_jsxs("div", { className: "warnings", children: [_jsx("span", { className: "muted", children: "Import notes" }), _jsx("ul", { children: song.warnings.map((warning) => (_jsx("li", { children: warning }, warning))) })] })), _jsxs("div", { className: "actions", children: [_jsxs("button", { type: "button", onClick: onDelete, children: [_jsx(Icon, { name: "trash" }), "Delete"] }), xml === undefined && (_jsxs("button", { type: "button", onClick: showSheet, children: [_jsx(Icon, { name: "sheet" }), "Show sheet music"] })), _jsxs("button", { type: "button", className: "primary", onClick: onPractise, children: [_jsx(Icon, { name: "play" }), "Practise"] })] }), sessions.length > 0 && _jsx(SessionHistory, { sessions: sessions, measureCount: song.measureCount }), problem && _jsx("p", { className: "problem", children: problem }), xml !== undefined && _jsx(SheetMusic, { xml: xml })] }));
}
const SHOWN_SESSIONS = 10;
const HANDS = { right: "Right hand", left: "Left hand", both: "Both hands" };
function SessionHistory({ sessions, measureCount }) {
    const recent = sessions.slice(-SHOWN_SESSIONS).reverse();
    return (_jsxs("table", { className: "parts history", children: [_jsx("caption", { children: "Your sessions" }), _jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Date" }), _jsx("th", { children: "Hands" }), _jsx("th", { children: "Section" }), _jsx("th", { children: "Tempo" }), _jsx("th", { children: "Accuracy" })] }) }), _jsx("tbody", { children: recent.map((session) => (_jsxs("tr", { children: [_jsx("td", { children: new Date(session.finishedAt).toLocaleDateString() }), _jsx("td", { children: HANDS[session.hands] ?? session.hands }), _jsx("td", { children: session.fromBar === undefined || (session.fromBar === 1 && session.toBar === measureCount)
                                ? "Whole song"
                                : `Bars ${session.fromBar}–${session.toBar}` }), _jsxs("td", { children: [session.tempoPercent ?? 100, "%"] }), _jsx("td", { children: _jsxs("strong", { children: [session.accuracyPercent, "%"] }) })] }, session.finishedAt))) })] }));
}
function KeyChange({ from, value, onChoose, onChange, onCancel }) {
    const fromFifths = keyChoice(from)?.fifths ?? 0;
    const chosen = KEY_CHOICES.find((choice) => choice.value === value);
    const shift = chosen ? keyShift(fromFifths, chosen.fifths) : 0;
    const unchanged = chosen?.label === keyChoice(from)?.label;
    return (_jsxs("div", { className: "key-change", children: [_jsxs("label", { className: "field inline", children: [_jsx("span", { children: "New key" }), _jsx("select", { "aria-label": "New key", value: value, onChange: (event) => onChoose(event.target.value), children: KEY_CHOICES.map((choice) => (_jsx("option", { value: choice.value, children: choice.label }, choice.value))) })] }), _jsx("p", { className: "muted", children: unchanged
                    ? "That is the song's key now."
                    : shift === 0
                        ? "Same notes: only the key's name changes."
                        : `Every note moves ${shift > 0 ? "up" : "down"} ${Math.abs(shift)} ${Math.abs(shift) === 1 ? "semitone" : "semitones"}.` }), _jsxs("button", { type: "button", className: "primary", disabled: unchanged, onClick: onChange, children: [_jsx(Icon, { name: "ok" }), "Change"] }), _jsxs("button", { type: "button", onClick: onCancel, children: [_jsx(Icon, { name: "cancel" }), "Cancel"] })] }));
}
