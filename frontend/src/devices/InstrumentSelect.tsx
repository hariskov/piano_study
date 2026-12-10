import { INSTRUMENT_GROUPS, OWN_SOUND } from "./instruments";

interface Props {
  label: string;
  value: number;
  onChange: (instrument: number) => void;
}

export function InstrumentSelect({ label, value, onChange }: Props) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(Number(event.target.value))}>
      <option value={OWN_SOUND}>The piano's own sound</option>
      {INSTRUMENT_GROUPS.map((group) => (
        <optgroup key={group.name} label={group.name}>
          {group.instruments.map(([program, name]) => (
            <option key={program} value={program}>
              {name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
