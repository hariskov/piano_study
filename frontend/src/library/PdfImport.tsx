import { useEffect, useState } from "react";
import { Icon } from "../icons/Icon";
import { useBackend } from "../app/backendContext";
import type { PdfRead, SongSummary } from "../api/protocol";
import { SheetMusic } from "../sheet/SheetMusic";

interface Props {
  path: string;
  onImported: (song: SongSummary) => void;
  onCancel: () => void;
}

type Stage =
  | { kind: "checking" }
  | { kind: "offer"; downloadBytes: number }
  | { kind: "downloading"; percent: number }
  | { kind: "reading" }
  | { kind: "review"; read: PdfRead }
  | { kind: "failed"; message: string; retry: "install" | "read" };

const MEGABYTE = 1_000_000;

export function isPdfFile(path: string): boolean {
  return /\.pdf$/i.test(path);
}

export function PdfImport({ path, onImported, onCancel }: Props) {
  const client = useBackend();
  const [stage, setStage] = useState<Stage>({ kind: "checking" });
  const [busy, setBusy] = useState(false);

  const read = () => {
    setStage({ kind: "reading" });
    client.request("pdf.read", { path }).catch((error: Error) => setStage({ kind: "failed", message: error.message, retry: "read" }));
  };

  const install = () => {
    setStage({ kind: "downloading", percent: 0 });
    client.request("pdf.install", {}).catch((error: Error) => setStage({ kind: "failed", message: error.message, retry: "install" }));
  };

  useEffect(() => {
    const stops = [
      client.on("pdf.installProgress", ({ bytes, total }) =>
        setStage({ kind: "downloading", percent: total > 0 ? Math.floor((bytes * 100) / total) : 0 }),
      ),
      client.on("pdf.installed", ({ error }) => {
        if (error) {
          setStage({ kind: "failed", message: error, retry: "install" });
        } else {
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
    void client.request("pdf.status", {}).then(
      (status) => (status.installed ? read() : setStage({ kind: "offer", downloadBytes: status.downloadBytes })),
      (error: Error) => setStage({ kind: "failed", message: error.message, retry: "read" }),
    );
    return () => stops.forEach((stop) => stop());
  }, [client, path]);

  const keep = async (musicXmlPath: string) => {
    setBusy(true);
    try {
      onImported(await client.request("library.import", { path: musicXmlPath }));
    } catch (error) {
      setStage({ kind: "failed", message: (error as Error).message, retry: "read" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card pdf-import" aria-label="Import a PDF">
      <h3>Import {path.split("/").pop()}</h3>
      {stage.kind === "offer" && (
        <p>
          To read the notes in a PDF, Piano Player needs its note reader (Audiveris). It is downloaded once, about{" "}
          {Math.round(stage.downloadBytes / MEGABYTE)} MB, and works offline after that.
        </p>
      )}
      {stage.kind === "downloading" && (
        <div className="pdf-progress">
          <span>Downloading the note reader…</span>
          <progress max={100} value={stage.percent} aria-label="Download" />
          <span>{stage.percent}%</span>
        </div>
      )}
      {stage.kind === "reading" && <p className="muted">Reading the notes… This takes about 20 seconds a page.</p>}
      {stage.kind === "failed" && (
        <p role="alert" className="problem">
          {stage.message}
        </p>
      )}
      {stage.kind === "review" && (
        <>
          <p className="muted">The note reader can make mistakes: compare the notes with the PDF before you keep them.</p>
          {stage.read.warnings.length > 0 && (
            <ul className="warnings">
              {stage.read.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          {stage.read.xml && <SheetMusic xml={stage.read.xml} />}
        </>
      )}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          <Icon name="cancel" />
          {stage.kind === "review" ? "Discard" : "Cancel"}
        </button>
        {stage.kind === "offer" && (
          <button type="button" className="primary" onClick={install}>
            <Icon name="import" />
            Download
          </button>
        )}
        {stage.kind === "failed" && (
          <button type="button" className="primary" onClick={stage.retry === "install" ? install : read}>
            <Icon name="again" />
            Try again
          </button>
        )}
        {stage.kind === "review" && stage.read.musicXmlPath && (
          <button type="button" className="primary" disabled={busy} onClick={() => void keep(stage.read.musicXmlPath!)}>
            <Icon name="ok" />
            Keep
          </button>
        )}
      </div>
    </div>
  );
}
