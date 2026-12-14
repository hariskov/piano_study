import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../icons/Icon";
import { useBackend } from "../app/backendContext";
import { SheetMusic } from "../sheet/SheetMusic";
import { fraction, scorePosition } from "../sheet/scorePosition";
import { practiceDevices } from "../devices/practiceDevices";
const MEGABYTE = 1_000_000;
export function isPdfFile(path) {
    return /\.pdf$/i.test(path);
}
export function PdfImport({ path, onImported, onCancel }) {
    const client = useBackend();
    const [stage, setStage] = useState({ kind: "checking" });
    const [busy, setBusy] = useState(false);
    const [devices, setDevices] = useState();
    const [bars, setBars] = useState();
    const [listening, setListening] = useState(false);
    const [position, setPosition] = useState();
    const playing = useRef(false);
    const read = () => {
        setStage({ kind: "reading" });
        client.request("pdf.read", { path }).catch((error) => setStage({ kind: "failed", message: error.message, retry: "read" }));
    };
    const install = () => {
        setStage({ kind: "downloading", percent: 0 });
        client.request("pdf.install", {}).catch((error) => setStage({ kind: "failed", message: error.message, retry: "install" }));
    };
    useEffect(() => {
        const stops = [
            client.on("pdf.installProgress", ({ bytes, total }) => setStage({ kind: "downloading", percent: total > 0 ? Math.floor((bytes * 100) / total) : 0 })),
            client.on("pdf.installed", ({ error }) => {
                if (error) {
                    setStage({ kind: "failed", message: error, retry: "install" });
                }
                else {
                    read();
                }
            }),
            // Another window's import could finish meanwhile; only this file's result belongs here.
            client.on("pdf.read", (result) => {
                if (result.pdf !== path) {
                    return;
                }
                setStage(result.error ? { kind: "failed", message: result.error, retry: "read" } : { kind: "review", read: result });
            }),
        ];
        void client.request("pdf.status", {}).then((status) => (status.installed ? read() : setStage({ kind: "offer", downloadBytes: status.downloadBytes })), (error) => setStage({ kind: "failed", message: error.message, retry: "read" }));
        return () => stops.forEach((stop) => stop());
    }, [client, path]);
    const reviewing = stage.kind === "review";
    useEffect(() => {
        if (!reviewing) {
            return;
        }
        void Promise.all([client.request("settings.get", {}), client.request("devices.list", {})]).then(([saved, connected]) => setDevices(practiceDevices(saved, {
            inputs: connected.inputs.map((device) => device.id),
            outputs: connected.outputs.map((device) => device.id),
        })));
        const stops = [
            client.on("session.target", (target) => playing.current && setPosition(scorePosition(target.start, undefined, undefined))),
            client.on("session.summary", () => {
                playing.current = false;
                setListening(false);
                setPosition(undefined);
            }),
        ];
        return () => {
            stops.forEach((stop) => stop());
            if (playing.current) {
                void client.request("session.stop", {});
            }
        };
    }, [client, reviewing]);
    const listen = async (musicXmlPath) => {
        if (!devices?.output) {
            return;
        }
        try {
            const started = await client.request("session.start", {
                input: devices.input, exercise: "song", songFile: musicXmlPath, mode: "listen", countIn: 0, playback: devices.output,
            });
            setBars(started.barStarts?.map(fraction));
            playing.current = true;
            setListening(true);
        }
        catch (error) {
            setStage({ kind: "failed", message: error.message, retry: "read" });
        }
    };
    const stopListening = async () => {
        if (playing.current) {
            playing.current = false;
            setListening(false);
            setPosition(undefined);
            await client.request("session.stop", {});
        }
    };
    const discard = () => {
        void stopListening();
        onCancel();
    };
    const keep = async (musicXmlPath) => {
        setBusy(true);
        await stopListening();
        try {
            onImported(await client.request("library.import", { path: musicXmlPath }));
        }
        catch (error) {
            setStage({ kind: "failed", message: error.message, retry: "read" });
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("div", { className: "card pdf-import", "aria-label": "Import a PDF", children: [_jsxs("h3", { children: ["Import ", path.split("/").pop()] }), stage.kind === "offer" && (_jsxs("p", { children: ["To read the notes in a PDF, Piano Player needs its note reader (Audiveris). It is downloaded once, about", " ", Math.round(stage.downloadBytes / MEGABYTE), " MB, and works offline after that."] })), stage.kind === "downloading" && (_jsxs("div", { className: "pdf-progress", children: [_jsx("span", { children: "Downloading the note reader\u2026" }), _jsx("progress", { max: 100, value: stage.percent, "aria-label": "Download" }), _jsxs("span", { children: [stage.percent, "%"] })] })), stage.kind === "reading" && _jsx("p", { className: "muted", children: "Reading the notes\u2026 This takes about 20 seconds a page." }), stage.kind === "failed" && (_jsx("p", { role: "alert", className: "problem", children: stage.message })), stage.kind === "review" && (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", children: "The note reader can make mistakes: compare the notes with the PDF before you keep them." }), stage.read.warnings.length > 0 && (_jsx("ul", { className: "warnings", children: stage.read.warnings.map((warning) => (_jsx("li", { children: warning }, warning))) })), devices && !devices.output && (_jsx("p", { className: "muted", children: "To listen first, choose a sound output on the Devices screen." })), stage.read.xml && _jsx(SheetMusic, { xml: stage.read.xml, position: position, bars: bars })] })), _jsxs("div", { className: "actions", children: [_jsxs("button", { type: "button", onClick: discard, children: [_jsx(Icon, { name: "cancel" }), stage.kind === "review" ? "Discard" : "Cancel"] }), stage.kind === "review" && stage.read.musicXmlPath && (listening ? (_jsxs("button", { type: "button", onClick: () => void stopListening(), children: [_jsx(Icon, { name: "stop" }), "Stop"] })) : (_jsxs("button", { type: "button", disabled: !devices?.output, onClick: () => void listen(stage.read.musicXmlPath), children: [_jsx(Icon, { name: "speaker" }), "Listen"] }))), stage.kind === "offer" && (_jsxs("button", { type: "button", className: "primary", onClick: install, children: [_jsx(Icon, { name: "import" }), "Download"] })), stage.kind === "failed" && (_jsxs("button", { type: "button", className: "primary", onClick: stage.retry === "install" ? install : read, children: [_jsx(Icon, { name: "again" }), "Try again"] })), stage.kind === "review" && stage.read.musicXmlPath && (_jsxs("button", { type: "button", className: "primary", disabled: busy, onClick: () => void keep(stage.read.musicXmlPath), children: [_jsx(Icon, { name: "ok" }), "Keep"] }))] })] }));
}
