import { Icon } from "../icons/Icon";
import { useCallback, useEffect, useState } from "react";
import { useBackend } from "../app/backendContext";
import { SheetMusic } from "../sheet/SheetMusic";
import type { PastSession, SongDetails, SongSummary } from "../api/protocol";
import { isMidiFile, MidiImport } from "./MidiImport";
import { isPdfFile, PdfImport } from "./PdfImport";
import { KEY_CHOICES, keyChoice, keyShift } from "./keys";
import { addedOn, sortSongs, type SongColumn, type SongOrder } from "./songTable";

const COLUMNS: { column: SongColumn; label: string }[] = [
  { column: "title", label: "Name" },
  { column: "format", label: "Type" },
  { column: "partCount", label: "Parts" },
  { column: "measureCount", label: "Bars" },
  { column: "importedAt", label: "Added" },
  { column: "sourceFile", label: "From file" },
];

interface Props {
  chooseFile: () => Promise<string | undefined>;
  onPractise: (song: SongDetails) => void;
}

export function LibraryScreen({ chooseFile, onPractise }: Props) {
  const client = useBackend();
  const [songs, setSongs] = useState<SongSummary[]>();
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<SongOrder>({ column: "title", ascending: true });
  const [details, setDetails] = useState<SongDetails>();
  const [imported, setImported] = useState<SongSummary>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [midiFile, setMidiFile] = useState<string>();
  const [pdfFile, setPdfFile] = useState<string>();

  const refresh = useCallback(
    () => client.request("library.list", {}).then((list) => setSongs(list.songs)),
    [client],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const open = async (id: string) => {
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
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const showImported = async (song: SongSummary) => {
    setMidiFile(undefined);
    setPdfFile(undefined);
    setImported(song);
    await refresh();
    await open(song.id);
  };

  const star = async (song: SongSummary) => {
    await client.request("library.favourite", { id: song.id, favourite: !song.favourite });
    await refresh();
  };

  const remove = async (song: SongDetails) => {
    if (!window.confirm(`Delete "${song.title}"? Its MusicXML and MIDI files will be removed.`)) {
      return;
    }
    await client.request("library.delete", { id: song.id });
    setDetails(undefined);
    setImported(undefined);
    await refresh();
  };

  const wanted = search.trim().toLowerCase();
  const shown = sortSongs(
    (songs ?? []).filter((song) => song.title.toLowerCase().includes(wanted) || song.sourceFile.toLowerCase().includes(wanted)),
    order,
  );
  const sortBy = (column: SongColumn) =>
    setOrder({ column, ascending: order.column === column ? !order.ascending : column !== "importedAt" });

  return (
    <section className="screen library">
      <div className="library-head">
        <h2>Library</h2>
        <input
          type="search"
          aria-label="Search songs"
          placeholder="Search by name…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="button" className="primary" disabled={busy} onClick={() => void importSong()}>
          <Icon name="import" />
          Import…
        </button>
      </div>
      {problem && (
        <p role="alert" className="problem">
          {problem}
        </p>
      )}
      {imported && (
        <div className="card notice">
          <strong>Imported "{imported.title}"</strong> as {imported.fileName}
          {imported.warnings.length > 0 && (
            <ul>
              {imported.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="library-body">
        <div className="card song-table">
          <table aria-label="Songs">
            <thead>
              <tr>
                <th className="star-column">
                  <span className="sr-only">Favourite</span>
                </th>
                {COLUMNS.map(({ column, label }) => (
                  <th
                    key={column}
                    aria-sort={order.column === column ? (order.ascending ? "ascending" : "descending") : undefined}
                  >
                    <button type="button" className="sort" onClick={() => sortBy(column)}>
                      {label}
                      <span aria-hidden="true" className="sort-mark">
                        {order.column === column ? (order.ascending ? "▲" : "▼") : "↕"}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {songs !== undefined && songs.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className="muted">
                    No songs yet. Import a MIDI, MusicXML or PDF file to start.
                  </td>
                </tr>
              )}
              {shown.map((song) => (
                <tr
                  key={song.id}
                  aria-label={song.title}
                  aria-selected={details?.id === song.id}
                  className={details?.id === song.id ? "active" : undefined}
                  onClick={() => void open(song.id)}
                >
                  <td className="star-column">
                    <button
                      type="button"
                      className={song.favourite ? "star on" : "star"}
                      aria-label={`Favourite: ${song.title}`}
                      aria-pressed={song.favourite}
                      onClick={(event) => {
                        event.stopPropagation();
                        void star(song);
                      }}
                    >
                      <Icon name="star" />
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="song-name"
                      onClick={(event) => {
                        event.stopPropagation();
                        void open(song.id);
                      }}
                    >
                      <Icon name="note" />
                      {song.title}
                    </button>
                  </td>
                  <td>{song.format}</td>
                  <td className="number">{song.partCount}</td>
                  <td className="number">{song.measureCount}</td>
                  <td>{addedOn(song.importedAt)}</td>
                  <td className="muted">{song.sourceFile}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pdfFile ? (
          <PdfImport key={pdfFile} path={pdfFile} onImported={(song) => void showImported(song)} onCancel={() => setPdfFile(undefined)} />
        ) : midiFile ? (
          <MidiImport key={midiFile} path={midiFile} onImported={(song) => void showImported(song)} onCancel={() => setMidiFile(undefined)} />
        ) : details ? (
          <SongView
            key={details.id}
            song={details}
            onChanged={() => void refresh().then(() => open(details.id))}
            onDelete={() => void remove(details)}
            onPractise={() => onPractise(details)}
          />
        ) : (
          <div className="card muted song-details">Choose a song to see its details.</div>
        )}
      </div>
    </section>
  );
}

interface SongViewProps {
  song: SongDetails;
  onChanged: () => void;
  onDelete: () => void;
  onPractise: () => void;
}

function SongView({ song, onChanged, onDelete, onPractise }: SongViewProps) {
  const client = useBackend();
  const [newTitle, setNewTitle] = useState<string>();
  const [newKey, setNewKey] = useState<string>();
  const [xml, setXml] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [sessions, setSessions] = useState<PastSession[]>([]);
  useEffect(() => {
    void client.request("progress.history", { songId: song.id }).then(
      (result) => setSessions(result.sessions),
      () => setSessions([]),
    );
  }, [client, song.id]);
  const rename = async (title: string) => {
    try {
      await client.request("library.rename", { id: song.id, title });
      setNewTitle(undefined);
      onChanged();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const changeKey = async (key: string) => {
    try {
      await client.request("library.changeKey", { id: song.id, key });
      setNewKey(undefined);
      onChanged();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const showSheet = () =>
    void client.request("library.musicXml", { id: song.id }).then(
      (result) => setXml(result.xml),
      (error: Error) => setProblem(error.message),
    );
  return (
    <div className="card song-details">
      {newTitle === undefined ? (
        <div className="song-heading">
          <h3>{song.title}</h3>
          <button type="button" onClick={() => setNewTitle(song.title)}>
            <Icon name="pencil" />
            Rename
          </button>
        </div>
      ) : (
        <form
          className="song-heading"
          onSubmit={(event) => {
            event.preventDefault();
            void rename(newTitle);
          }}
        >
          <input aria-label="New title" autoFocus value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
          <button type="submit" className="primary" disabled={newTitle.trim() === ""}>
            <Icon name="ok" />
            Save
          </button>
          <button type="button" onClick={() => setNewTitle(undefined)}>
            <Icon name="cancel" />
            Cancel
          </button>
        </form>
      )}
      {song.composer && <p className="muted">{song.composer}</p>}
      <dl className="facts">
        <div>
          <dt>Bars</dt>
          <dd>{song.measureCount}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{song.timeSignature}</dd>
        </div>
        <div>
          <dt>Key</dt>
          <dd>{song.key}</dd>
        </div>
        <div>
          <dt>Tempo</dt>
          <dd>{song.tempo} BPM</dd>
        </div>
      </dl>
      {newKey === undefined ? (
        <button type="button" onClick={() => setNewKey(keyChoice(song.key)?.value ?? "C")}>
          <Icon name="wand" />
          Change key
        </button>
      ) : (
        <KeyChange from={song.key} value={newKey} onChoose={setNewKey} onChange={() => void changeKey(newKey)} onCancel={() => setNewKey(undefined)} />
      )}
      <table className="parts">
        <thead>
          <tr>
            <th>Part</th>
            <th>Staves</th>
            <th>Notes</th>
            <th>Range</th>
          </tr>
        </thead>
        <tbody>
          {song.parts.map((part) => (
            <tr key={part.id}>
              <td>{part.name}</td>
              <td>{part.staffCount}</td>
              <td>{part.noteCount}</td>
              <td>{part.lowest && part.highest ? `${part.lowest}–${part.highest}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="file">
        <span className="muted">MusicXML file</span>
        <code>{song.file}</code>
      </p>
      {song.midiFile && (
        <p className="file">
          <span className="muted">Original MIDI</span>
          <code>{song.midiFile}</code>
        </p>
      )}
      {song.warnings.length > 0 && (
        <div className="warnings">
          <span className="muted">Import notes</span>
          <ul>
            {song.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="actions">
        <button type="button" onClick={onDelete}>
          <Icon name="trash" />
          Delete
        </button>
        {xml === undefined && (
          <button type="button" onClick={showSheet}>
            <Icon name="sheet" />
            Show sheet music
          </button>
        )}
        <button type="button" className="primary" onClick={onPractise}>
          <Icon name="play" />
          Practise
        </button>
      </div>
      {sessions.length > 0 && <SessionHistory sessions={sessions} measureCount={song.measureCount} />}
      {problem && <p className="problem">{problem}</p>}
      {xml !== undefined && <SheetMusic xml={xml} />}
    </div>
  );
}

const SHOWN_SESSIONS = 10;
const HANDS: Record<string, string> = { right: "Right hand", left: "Left hand", both: "Both hands" };

function SessionHistory({ sessions, measureCount }: { sessions: readonly PastSession[]; measureCount: number }) {
  const recent = sessions.slice(-SHOWN_SESSIONS).reverse();
  return (
    <table className="parts history">
      <caption>Your sessions</caption>
      <thead>
        <tr>
          <th>Date</th>
          <th>Hands</th>
          <th>Section</th>
          <th>Tempo</th>
          <th>Accuracy</th>
        </tr>
      </thead>
      <tbody>
        {recent.map((session) => (
          <tr key={session.finishedAt}>
            <td>{new Date(session.finishedAt).toLocaleDateString()}</td>
            <td>{HANDS[session.hands] ?? session.hands}</td>
            <td>
              {session.fromBar === undefined || (session.fromBar === 1 && session.toBar === measureCount)
                ? "Whole song"
                : `Bars ${session.fromBar}–${session.toBar}`}
            </td>
            <td>{session.tempoPercent ?? 100}%</td>
            <td>
              <strong>{session.accuracyPercent}%</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface KeyChangeProps {
  from: string;
  value: string;
  onChoose: (key: string) => void;
  onChange: () => void;
  onCancel: () => void;
}

function KeyChange({ from, value, onChoose, onChange, onCancel }: KeyChangeProps) {
  const fromFifths = keyChoice(from)?.fifths ?? 0;
  const chosen = KEY_CHOICES.find((choice) => choice.value === value);
  const shift = chosen ? keyShift(fromFifths, chosen.fifths) : 0;
  const unchanged = chosen?.label === keyChoice(from)?.label;
  return (
    <div className="key-change">
      <label className="field inline">
        <span>New key</span>
        <select aria-label="New key" value={value} onChange={(event) => onChoose(event.target.value)}>
          {KEY_CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        {unchanged
          ? "That is the song's key now."
          : shift === 0
            ? "Same notes: only the key's name changes."
            : `Every note moves ${shift > 0 ? "up" : "down"} ${Math.abs(shift)} ${Math.abs(shift) === 1 ? "semitone" : "semitones"}.`}
      </p>
      <button type="button" className="primary" disabled={unchanged} onClick={onChange}>
        <Icon name="ok" />
        Change
      </button>
      <button type="button" onClick={onCancel}>
        <Icon name="cancel" />
        Cancel
      </button>
    </div>
  );
}
