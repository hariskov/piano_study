import { Icon } from "../icons/Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { practiceDevices, type PracticeDevices } from "../devices/practiceDevices";
import { useBackend } from "../app/backendContext";
import { SheetMusic } from "../sheet/SheetMusic";
import { useSpaceKey } from "../app/spaceKey";
import { fraction } from "../sheet/scorePosition";
import { describeSpot, pickNote, wholeNotes, type Stretch } from "../sheet/sectionPick";
import type { SessionStartParams, SettingsView, SongDetails } from "../api/protocol";

interface Props {
  song: SongDetails;
  onStart: (params: SessionStartParams) => void;
  onBack: () => void;
}

const SLOWEST_PERCENT = 25;
const MOST_REPEATS = 99;

function clamp(value: number, lowest: number, highest: number): number {
  return Math.min(highest, Math.max(lowest, Number.isFinite(value) ? Math.round(value) : lowest));
}
const FASTEST_PERCENT = 150;

const DEFAULT_VOLUME = 60;

export function SongSetup({ song, onStart, onBack }: Props) {
  const client = useBackend();
  const [settings, setSettings] = useState<SettingsView>();
  const [chosen, setChosen] = useState<PracticeDevices>();
  const [part, setPart] = useState(song.parts[0]?.id ?? "");
  const [hands, setHands] = useState("right");
  const [mode, setMode] = useState("wait");
  const [percent, setPercent] = useState(100);
  const [countIn, setCountIn] = useState(1);
  const [metronome, setMetronome] = useState(true);
  const [outOfRange, setOutOfRange] = useState("shift");
  const [accompany, setAccompany] = useState(true);
  const [otherHand, setOtherHand] = useState(true);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [fromBar, setFromBar] = useState(1);
  const [toBar, setToBar] = useState(song.measureCount);
  const [repeats, setRepeats] = useState(1);
  const [xml, setXml] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [stretch, setStretch] = useState<Stretch>();
  const barStarts = useMemo(() => song.barStarts.map(fraction), [song.barStarts]);

  useEffect(() => {
    void client.request("library.musicXml", { id: song.id }).then((result) => setXml(result.xml));
  }, [client, song.id]);

  useEffect(() => {
    void Promise.all([client.request("settings.get", {}), client.request("devices.list", {})]).then(([saved, devices]) => {
      setSettings(saved);
      setChosen(practiceDevices(saved, { inputs: devices.inputs.map((device) => device.id), outputs: devices.outputs.map((device) => device.id) }));
    });
  }, [client]);

  const startRef = useRef<() => void>(undefined);
  useSpaceKey(() => startRef.current?.());

  const chosenPart = song.parts.find((candidate) => candidate.id === part);
  const twoStaves = (chosenPart?.staffCount ?? 1) === 2;
  const choosePart = (id: string) => {
    setPart(id);
    if ((song.parts.find((candidate) => candidate.id === id)?.staffCount ?? 1) < 2) {
      setHands("right");
    }
  };

  if (!settings || !chosen) {
    return <p className="muted">Loading…</p>;
  }
  const section = () => {
    const times = clamp(repeats, 1, MOST_REPEATS);
    if (stretch?.complete) {
      return { from: wholeNotes(stretch.from), to: wholeNotes(stretch.to), repeats: times };
    }
    const first = clamp(fromBar, 1, song.measureCount);
    return { fromBar: first, toBar: clamp(toBar, first, song.measureCount), repeats: times };
  };
  const spot = (position: number) => describeSpot(position, barStarts, song.timeSignature);
  const chooseBars = (change: () => void) => {
    setPicking(false);
    setStretch(undefined);
    change();
  };
  const togglePicking = () => {
    setPicking(!picking);
    setStretch(undefined);
  };
  const start = (chosenMode = mode) => {
    const params: SessionStartParams = {
      input: chosen.input,
      exercise: "song",
      songId: song.id,
      part,
      hands,
      mode: chosenMode,
      tempoPercent: percent,
      countIn,
      outOfRange,
      ...section(),
    };
    if (chosen.output) {
      params.keysOutput = chosen.output;
    }
    if (metronome && chosen.output) {
      params.metronome = chosen.output;
    }
    if ((accompany || chosenMode === "listen") && chosen.output) {
      params.playback = chosen.output;
      params.playbackVolume = volume;
      if (!otherHand) {
        params.playOtherHand = false;
      }
    }
    onStart(params);
  };
  startRef.current = () => start();

  return (
    <section className="screen setup">
      <h2>{song.title}</h2>
      <p className="muted">
        {song.key} · {song.timeSignature} · {song.measureCount} {song.measureCount === 1 ? "bar" : "bars"}
      </p>
      {chosen.notice && <p className="notice banner">{chosen.notice}</p>}
      <div className="columns">
        <div className="card form-grid">
          <label className="field">
            <span>Part</span>
            <select aria-label="Part" value={part} onChange={(event) => choosePart(event.target.value)}>
              {song.parts.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Hands</span>
            <select aria-label="Hands" value={hands} onChange={(event) => setHands(event.target.value)}>
              <option value="right">Right hand</option>
              {twoStaves && <option value="left">Left hand</option>}
              {twoStaves && <option value="both">Both hands</option>}
            </select>
          </label>
          <label className="field">
            <span>Follow</span>
            <select aria-label="Follow mode" value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="wait">Wait for me</option>
              <option value="tempo">Keep tempo</option>
              <option value="listen">Listen</option>
              <option value="play-along">Play along (no scoring)</option>
            </select>
          </label>
          <label className="field">
            <span>Count-in</span>
            <select aria-label="Count-in" value={countIn} onChange={(event) => setCountIn(Number(event.target.value))}>
              <option value={0}>Off</option>
              <option value={1}>1 bar</option>
              <option value={2}>2 bars</option>
            </select>
          </label>
          <label className="field">
            <span>Notes outside your keyboard</span>
            <select aria-label="Notes outside your keyboard" value={outOfRange} onChange={(event) => setOutOfRange(event.target.value)}>
              <option value="shift">Move them by an octave</option>
              <option value="skip">Skip them</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={metronome && chosen.output !== undefined}
              disabled={chosen.output === undefined}
              onChange={(event) => setMetronome(event.target.checked)}
            />
            Metronome
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={accompany && chosen.output !== undefined}
              disabled={chosen.output === undefined || mode === "listen"}
              onChange={(event) => setAccompany(event.target.checked)}
            />
            Play the other parts
          </label>
          {twoStaves && hands !== "both" && (
            <label className="check">
              <input
                type="checkbox"
                aria-label="Play the other hand"
                checked={otherHand && accompany && chosen.output !== undefined}
                disabled={chosen.output === undefined || !accompany || mode === "listen"}
                onChange={(event) => setOtherHand(event.target.checked)}
              />
              Play the other hand
            </label>
          )}
          <label className="field">
            <span>Accompaniment volume</span>
            <span className="inline">
              <input
                type="range"
                aria-label="Accompaniment volume"
                min={10}
                max={100}
                step={5}
                value={volume}
                disabled={chosen.output === undefined || (!accompany && mode !== "listen")}
                onChange={(event) => setVolume(Number(event.target.value))}
              />
              <span className="muted">{volume}%</span>
            </span>
          </label>
        </div>
        <div className="card">
          <label className="field">
            <span>Tempo</span>
            <span className="inline">
              <input
                type="range"
                aria-label="Tempo percent"
                min={SLOWEST_PERCENT}
                max={FASTEST_PERCENT}
                step={5}
                value={percent}
                onChange={(event) => setPercent(Number(event.target.value))}
              />
              <strong>{percent}%</strong>
              <span className="muted">{Math.round((song.tempo * percent) / 100)} BPM</span>
            </span>
          </label>
          <p className="muted">The song is written at {song.tempo} BPM. Start slower and speed up as it gets easier.</p>
          <fieldset className="section-picker">
            <legend>Section</legend>
            <label className="field">
              <span>From bar</span>
              <input type="number" aria-label="From bar" min={1} max={song.measureCount} value={fromBar}
                onChange={(event) => chooseBars(() => setFromBar(Number(event.target.value)))} />
            </label>
            <label className="field">
              <span>To bar</span>
              <input type="number" aria-label="To bar" min={1} max={song.measureCount} value={toBar}
                onChange={(event) => chooseBars(() => setToBar(Number(event.target.value)))} />
            </label>
            <label className="field">
              <span>Play it</span>
              <select aria-label="Play it" value={repeats} onChange={(event) => setRepeats(Number(event.target.value))}>
                {[1, 2, 3, 5, 10, 20, MOST_REPEATS].map((count) => (
                  <option key={count} value={count}>
                    {count === 1 ? "once" : count === MOST_REPEATS ? "until I stop" : `${count} times`}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => chooseBars(() => { setFromBar(1); setToBar(song.measureCount); })}>
              <Icon name="songs" />
              Whole song
            </button>
          </fieldset>
        </div>
      </div>
      <div className="actions">
        <button type="button" onClick={onBack}>
          <Icon name="back" />
          Back
        </button>
        <button type="button" className="primary big" onClick={() => start()}>
          <Icon name="play" />
          Start
        </button>
      </div>
      <div className="stretch-picker">
        <button type="button" className="pick-toggle" aria-pressed={picking} onClick={togglePicking}>
          <Icon name="sheet" />
          Pick a part
        </button>
        <p aria-live="polite">
          {!picking && <span className="muted">To play only part of the song, press Pick a part, then click its first and last note.</span>}
          {picking && !stretch && <>Click the note to start on.</>}
          {stretch && !stretch.complete && <>From {spot(stretch.from)}: now click the last note.</>}
          {stretch?.complete && <strong>From {spot(stretch.from)} to the end of {spot(stretch.last)}</strong>}
        </p>
        {stretch?.complete && chosen.output && (
          <button type="button" onClick={() => start("listen")}>
            <Icon name="speaker" />
            Listen to this part
          </button>
        )}
      </div>
      {xml !== undefined && (
        <SheetMusic
          xml={xml}
          bars={barStarts}
          stretch={stretch}
          onPick={picking ? (note) => setStretch((current) => pickNote(current, note)) : undefined}
        />
      )}
    </section>
  );
}
