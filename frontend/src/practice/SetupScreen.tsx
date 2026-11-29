import { Icon, type IconName } from "../icons/Icon";
import { useEffect, useState } from "react";
import { useBackend } from "../app/backendContext";
import type { SessionStartParams, SettingsView } from "../api/protocol";
import { TempoControl } from "../tempo/TempoControl";
import { AccidentalsCheck, ChordLabelSelect, ChordStyleSelect, LeftHandSelect, ChordTypeChecks, DifficultyChoice, DisplaySelect, HandsSelect, LevelSelect, MixedCheck } from "./exerciseControls";
import { applyLevel } from "./levels";
import { practiceDevices, type PracticeDevices } from "../devices/practiceDevices";
import { defaultSetup, savedTempo, toStartParams, type Exercise, type Mode, type Setup } from "./setupForm";

interface Props {
  onStart: (params: SessionStartParams, setup: Setup) => void;
  onChooseDevice: () => void;
  previous?: Setup;
}

const KEYS = ["C", "G", "D", "A", "E", "B", "F#", "F", "Bb", "Eb", "Ab", "Db", "Am", "Em", "Bm", "Dm", "Gm", "Cm"];
const INVERSIONS = ["Root position", "1st inversion", "2nd inversion", "3rd inversion (7ths)"];

const EXERCISES: readonly { exercise: Exercise; label: string; icon: IconName }[] = [
  { exercise: "random", label: "Random notes", icon: "note" },
  { exercise: "chords", label: "Chords", icon: "chord" },
  { exercise: "guess", label: "Guess the note", icon: "speaker" },
];

export function SetupScreen({ onStart, onChooseDevice, previous }: Props) {
  const client = useBackend();
  const [settings, setSettings] = useState<SettingsView>();
  const [setup, setSetup] = useState<Setup>();
  const [chosen, setChosen] = useState<PracticeDevices>();

  useEffect(() => {
    void Promise.all([client.request("settings.get", {}), client.request("devices.list", {})]).then(([saved, devices]) => {
      setSettings(saved);
      setChosen(practiceDevices(saved, { inputs: devices.inputs.map((device) => device.id), outputs: devices.outputs.map((device) => device.id) }));
      setSetup(previous ?? defaultSetup(saved));
    });
  }, [client, previous]);

  if (!settings || !setup || !chosen) {
    return <p className="muted">Loading…</p>;
  }

  const change = (update: Partial<Setup>) => setSetup({ ...setup, ...update });
  const chooseMode = (mode: Mode) => change({ mode, tempo: savedTempo(settings, mode) });
  const toggle = <T,>(values: T[], value: T) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  const random = setup.exercise !== "chords";
  const guess = setup.exercise === "guess";

  return (
    <section className="screen setup">
      <h2>Practice</h2>
      <div className="exercise-tabs" role="tablist" aria-label="Exercise">
        {EXERCISES.map(({ exercise, label, icon }) => (
          <label key={exercise} className={setup.exercise === exercise ? "tab active" : "tab"}>
            <input
              type="radio"
              checked={setup.exercise === exercise}
              onChange={() => setSetup(applyLevel({ ...setup, exercise }, setup.difficulty))}
              aria-label={label}
            />
            <span className="with-icon">
              <Icon name={icon} />
              {label}
            </span>
          </label>
        ))}
      </div>
      {guess && chosen.output === undefined && (
        <p className="notice banner">
          Guess the note plays each note, so it needs a sound output: choose one on the Devices screen.{" "}
          <button type="button" onClick={onChooseDevice}>
            <Icon name="devices" />
            Devices
          </button>
        </p>
      )}
      {chosen.notice && (
        <p className="notice banner">
          {chosen.notice}{" "}
          <button type="button" onClick={onChooseDevice}>
            <Icon name="devices" />
            Devices
          </button>
        </p>
      )}
      <div className="card">
        <DifficultyChoice value={setup.difficulty} onChange={(difficulty) => setSetup(applyLevel(setup, difficulty))} />
      </div>
      <div className="columns">
        {!guess && (
        <div className="card">
          <div className="segmented" role="radiogroup" aria-label="Follow mode">
            <label>
              <input type="radio" checked={setup.mode === "wait"} onChange={() => chooseMode("wait")} aria-label="Wait mode" />
              <span>Wait for me</span>
            </label>
            <label>
              <input type="radio" checked={setup.mode === "tempo"} onChange={() => chooseMode("tempo")} aria-label="Tempo mode" />
              <span>Keep tempo</span>
            </label>
          </div>
          <TempoControl value={setup.tempo} onChange={(tempo) => change({ tempo })} />
        </div>
        )}
        <div className="card form-grid">
          <HandsSelect value={setup.hands} onChange={(hands) => change({ hands })} />
          {random && <LevelSelect value={setup.level} onChange={(level) => change({ level })} />}
          <label className="field">
            <span>Key</span>
            <select aria-label="Key" value={setup.key} onChange={(event) => change({ key: event.target.value })}>
              {KEYS.map((key) => (
                <option key={key} value={key}>
                  {key.endsWith("m") ? `${key.slice(0, -1)} minor` : `${key} major`}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Note value</span>
            <select aria-label="Note value" value={setup.noteValue} onChange={(event) => change({ noteValue: event.target.value as Setup["noteValue"] })}>
              <option value="whole">Whole notes</option>
              <option value="half">Half notes</option>
              <option value="quarter">Quarter notes</option>
              <option value="eighth">Eighth notes</option>
            </select>
          </label>
          <label className="field">
            <span>Time signature</span>
            <select aria-label="Time signature" value={setup.time} onChange={(event) => change({ time: event.target.value })}>
              {["2/4", "3/4", "4/4", "6/8"].map((time) => (
                <option key={time}>{time}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Count-in</span>
            <select aria-label="Count-in" value={setup.countIn} onChange={(event) => change({ countIn: Number(event.target.value) })}>
              <option value={0}>Off</option>
              <option value={1}>1 bar</option>
              <option value={2}>2 bars</option>
            </select>
          </label>
          <label className="field">
            <span>Length</span>
            <span className="inline">
              <input
                type="number"
                aria-label="Number of notes"
                min={1}
                value={setup.notes}
                disabled={setup.endless}
                onChange={(event) => change({ notes: Math.max(1, Number(event.target.value)) })}
              />
              <label className="check">
                <input type="checkbox" checked={setup.endless} onChange={(event) => change({ endless: event.target.checked })} />
                Endless
              </label>
            </span>
          </label>
          <label className="field">
            <span>Range (optional)</span>
            <input aria-label="Range" placeholder="e.g. C4-C6" value={setup.range} onChange={(event) => change({ range: event.target.value })} />
          </label>
          <div className="checks">
            {!guess && (
            <label className="check">
              <input
                type="checkbox"
                checked={setup.metronome && chosen.output !== undefined}
                disabled={chosen.output === undefined}
                onChange={(event) => change({ metronome: event.target.checked })}
              />
              Metronome {chosen.output === undefined && <small className="muted">(choose an output on Devices)</small>}
            </label>
            )}
            <DisplaySelect value={setup.display} onChange={(display) => change({ display })} />
            {random && (
              <>
                <AccidentalsCheck checked={setup.accidentals} onChange={(accidentals) => change({ accidentals })} />
                <MixedCheck checked={setup.mixed} onChange={(mixed) => change({ mixed })} />
              </>
            )}
          </div>
        </div>
        {!random && (
          <div className="card">
            <ChordStyleSelect value={setup.style} onChange={(style) => change({ style, pattern: style === "" ? "" : setup.pattern })} />
            {setup.style !== "" && <LeftHandSelect
                style={setup.style}
                value={setup.pattern}
                onChange={(pattern) => change({ pattern, hands: pattern !== "" && setup.hands === "right" ? "left" : setup.hands })}
              />}
            {setup.style === "" && <ChordTypeChecks value={setup.chordTypes} onChange={(chordTypes) => change({ chordTypes })} />}
            <ChordLabelSelect value={setup.chordLabels} onChange={(chordLabels) => change({ chordLabels })} />
            {setup.style === "" && (
            <fieldset className="plain">
              <legend>Inversions</legend>
              {INVERSIONS.map((name, inversion) => (
                <label key={name} className="check">
                  <input
                    type="checkbox"
                    aria-label={name}
                    checked={setup.inversions.includes(inversion)}
                    onChange={() => change({ inversions: toggle(setup.inversions, inversion) })}
                  />
                  {name}
                </label>
              ))}
            </fieldset>
            )}
          </div>
        )}
      </div>
      <div className="actions">
        <button
          type="button"
          className="primary big"
          disabled={(!random && setup.style === "" && (setup.chordTypes.length === 0 || setup.inversions.length === 0)) || (guess && chosen.output === undefined)}
          onClick={() => onStart(toStartParams(setup, chosen.input, chosen.output), setup)}
        >
          <Icon name="play" />
          Start
        </button>
      </div>
    </section>
  );
}
