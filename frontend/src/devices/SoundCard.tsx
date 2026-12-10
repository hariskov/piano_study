import { Icon } from "../icons/Icon";
import type { SettingsUpdate, SettingsView } from "../api/protocol";
import { InstrumentSelect } from "./InstrumentSelect";

interface Props {
  settings: SettingsView;
  onSave: (update: SettingsUpdate) => void;
  onTry: (instrument: number) => void;
}

export function SoundCard({ settings, onSave, onTry }: Props) {
  const noOutput = settings.output === undefined;
  return (
    <div className="card sound-card">
      <h3>Sound</h3>
      <label className="field">
        <span>Instrument</span>
        <InstrumentSelect label="Instrument" value={settings.instrument} onChange={(instrument) => onSave({ instrument })} />
      </label>
      <label className="check">
        <input
          type="checkbox"
          aria-label="Play my keys through the output"
          checked={settings.keySound}
          disabled={noOutput}
          onChange={(event) => onSave({ keySound: event.target.checked })}
        />
        Play my keys through the output
      </label>
      <div className="sound-try">
        <button type="button" disabled={noOutput} onClick={() => onTry(settings.instrument)}>
          <Icon name="speaker" />
          Try it
        </button>
        <small className="muted">
          {noOutput
            ? "Choose an output above to hear the instruments."
            : "A digital piano still plays its own sound too; turn its volume down to hear only this instrument."}
        </small>
      </div>
    </div>
  );
}
