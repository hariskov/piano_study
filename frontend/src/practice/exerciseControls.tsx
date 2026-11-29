import type { ChordLabels } from "./chordLabel";
import type { Display, Hands } from "./setupForm";
import { HARDEST, levelName } from "./levels";
import { CHORD_STYLES, LEFT_HAND_PATTERNS } from "./chordStyles";

// Each type with its notes when built on C, which is how a beginner learns what it is.
export const CHORD_TYPES = [
  ["maj", "Major", "C E G"],
  ["min", "Minor", "C E♭ G"],
  ["dim", "Diminished", "C E♭ G♭"],
  ["aug", "Augmented", "C E G♯"],
  ["maj7", "Major 7th", "C E G B"],
  ["min7", "Minor 7th", "C E♭ G B♭"],
  ["dom7", "Dominant 7th", "C E G B♭"],
  ["5", "Power chord", "C G · rock"],
  ["6", "6th", "C E G A · boogie, swing"],
  ["min6", "Minor 6th", "C E♭ G A · jazz"],
  ["sus2", "Suspended 2nd", "C D G · pop"],
  ["sus4", "Suspended 4th", "C F G · pop, rock"],
  ["dom9", "9th", "C E G B♭ D · blues, funk"],
  ["maj9", "Major 9th", "C E G B D · jazz"],
  ["min9", "Minor 9th", "C E♭ G B♭ D · jazz"],
  ["m7b5", "Half-diminished", "C E♭ G♭ B♭ · jazz"],
  ["dim7", "Diminished 7th", "C E♭ G♭ A · ragtime, jazz"],
] as const;

const LEVELS = [
  "1 · steps of a 2nd or 3rd",
  "2 · jumps up to an octave",
  "3 · some two-note intervals",
  "4 · intervals and chords",
  "5 · both hands together",
];

export function HandsSelect({ value, onChange }: { value: Hands; onChange: (hands: Hands) => void }) {
  return (
    <label className="field">
      <span>Hands</span>
      <select aria-label="Hands" value={value} onChange={(event) => onChange(event.target.value as Hands)}>
        <option value="right">Right hand</option>
        <option value="left">Left hand</option>
        <option value="both">Both hands</option>
      </select>
    </label>
  );
}

export function LevelSelect({ value, onChange }: { value: number; onChange: (level: number) => void }) {
  return (
    <label className="field">
      <span>Pattern</span>
      <select aria-label="Pattern" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {LEVELS.map((description, index) => (
          <option key={description} value={index + 1}>
            {description}
          </option>
        ))}
      </select>
    </label>
  );
}

interface CheckProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function AccidentalsCheck({ checked, onChange }: CheckProps) {
  return (
    <label className="check">
      <input type="checkbox" aria-label="Sharps and flats" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      Sharps and flats <small className="muted">(pattern 4+)</small>
    </label>
  );
}

export function MixedCheck({ checked, onChange }: CheckProps) {
  return (
    <label className="check">
      <input type="checkbox" aria-label="Mixed note values" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      Mixed note values <small className="muted">(pattern 3+)</small>
    </label>
  );
}

export function ChordTypeChecks({ value, onChange }: { value: readonly string[]; onChange: (types: string[]) => void }) {
  const toggle = (code: string) => {
    if (!value.includes(code)) {
      onChange([...value, code]);
    } else if (value.length > 1) {
      onChange(value.filter((type) => type !== code));
    }
  };
  return (
    <fieldset className="plain chord-types">
      <legend>Chord types</legend>
      {CHORD_TYPES.map(([code, name, notes]) => (
        <label key={code} className="check">
          <input type="checkbox" aria-label={name} checked={value.includes(code)} onChange={() => toggle(code)} />
          {name} <small className="muted">{notes}</small>
        </label>
      ))}
    </fieldset>
  );
}

export function ChordLabelSelect({ value, onChange }: { value: ChordLabels; onChange: (labels: ChordLabels) => void }) {
  return (
    <label className="field">
      <span>Show</span>
      <select aria-label="Show" value={value} onChange={(event) => onChange(event.target.value as ChordLabels)}>
        <option value="both">Chord name and notes</option>
        <option value="name">Chord name only</option>
        <option value="notes">Notes only</option>
      </select>
    </label>
  );
}

export function DisplaySelect({ value, onChange }: { value: Display; onChange: (display: Display) => void }) {
  return (
    <label className="field">
      <span>Display</span>
      <select aria-label="Display" value={value} onChange={(event) => onChange(event.target.value as Display)}>
        <option value="staff">Notes on the staff</option>
        <option value="lanes">Note lanes</option>
      </select>
    </label>
  );
}

export function DifficultyChoice({ value, onChange }: { value: number; onChange: (difficulty: number) => void }) {
  return (
    <label className="difficulty">
      <span className="difficulty-title">Level</span>
      <input
        type="range"
        aria-label="Level"
        min={0}
        max={HARDEST}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="difficulty-value">
        <strong>{value}</strong> <span className="muted">{levelName(value)}</span>
      </span>
    </label>
  );
}

export function ChordStyleSelect({ value, onChange }: { value: string; onChange: (style: string) => void }) {
  const style = CHORD_STYLES.find((candidate) => candidate.code === value);
  return (
    <div className="field">
      <label className="field">
        <span>Style</span>
        <select aria-label="Style" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Random chords</option>
          {CHORD_STYLES.map((candidate) => (
            <option key={candidate.code} value={candidate.code}>
              {candidate.name}
            </option>
          ))}
        </select>
      </label>
      {style && (
        <p className="style-note">
          <strong>{style.progression}</strong>
          <br />
          <span className="muted">{style.explanation} The chords come in this order, again and again.</span>
        </p>
      )}
    </div>
  );
}

export function LeftHandSelect({ style, value, onChange }: { style: string; value: string; onChange: (pattern: string) => void }) {
  const suits = CHORD_STYLES.find((candidate) => candidate.code === style)?.patterns ?? [];
  const chosen = LEFT_HAND_PATTERNS.find((pattern) => pattern.code === value);
  return (
    <div className="field">
      <label className="field">
        <span>Left hand</span>
        <select aria-label="Left hand" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Play the chords</option>
          {LEFT_HAND_PATTERNS.map((pattern) => (
            <option key={pattern.code} value={pattern.code}>
              {pattern.name}
              {suits.includes(pattern.code) ? " ★ suits this style" : ""}
            </option>
          ))}
        </select>
      </label>
      {chosen && <p className="style-note muted">{chosen.explanation} With both hands, the right hand holds each bar's chord.</p>}
    </div>
  );
}
