import { useState } from "react";
import { KEYBOARD_PRESETS } from "../keyboard/presets";
import { midiOf } from "../music/pitch";

const CUSTOM = "custom";
const FIRST_CUSTOM = "C4-C6";

// From easiest to hardest: one octave, then the usual keyboard sizes up to the whole piano.
const RANGES: readonly { value: string; label: string }[] = [
  { value: "", label: "Automatic (2 octaves a hand)" },
  { value: "C4-C5", label: "1 octave · 13 keys (easiest)" },
  ...[...KEYBOARD_PRESETS]
    .sort((a, b) => a.keys - b.keys)
    .map((preset) => ({
      value: `${preset.lowest}-${preset.highest}`,
      label: preset.keys === 88 ? "88 keys · the whole piano (hardest)" : `${preset.keys} keys`,
    })),
];

function ownLabel(range: string): string {
  const [lowest, highest] = range.split(/-(?=[A-Ga-g])/);
  try {
    return `${lowest}–${highest} · ${midiOf(highest) - midiOf(lowest) + 1} keys`;
  } catch {
    return range;
  }
}

export function RangeSelect({ value, onChange }: { value: string; onChange: (range: string) => void }) {
  const [typing, setTyping] = useState(false);
  const known = RANGES.some((range) => range.value === value);
  return (
    <label className="field">
      <span>Range</span>
      <select
        aria-label="Range"
        value={typing ? CUSTOM : value}
        onChange={(event) => {
          const chosen = event.target.value;
          setTyping(chosen === CUSTOM);
          onChange(chosen === CUSTOM ? value || FIRST_CUSTOM : chosen);
        }}
      >
        {RANGES.map((range) => (
          <option key={range.value} value={range.value}>
            {range.label}
          </option>
        ))}
        {!known && !typing && <option value={value}>{ownLabel(value)}</option>}
        <option value={CUSTOM}>Custom…</option>
      </select>
      {typing && <input aria-label="Custom range" placeholder="e.g. C4-C6" value={value} onChange={(event) => onChange(event.target.value)} />}
    </label>
  );
}
