import type { SongChange } from "./songSwitch";

interface Props {
  hands: string;
  mode: string;
  twoHands: boolean;
  // Listening needs an output to play the song on.
  canListen: boolean;
  onChange: (change: SongChange) => void;
}

export function SongPlayControls({ hands, mode, twoHands, canListen, onChange }: Props) {
  return (
    <>
      {twoHands && (
        <select aria-label="Hands" value={hands} onChange={(event) => onChange({ hands: event.target.value })}>
          <option value="right">Right hand</option>
          <option value="left">Left hand</option>
          <option value="both">Both hands</option>
        </select>
      )}
      <select aria-label="Follow" value={mode} onChange={(event) => onChange({ mode: event.target.value })}>
        <option value="wait">Wait for me</option>
        <option value="tempo">Keep tempo</option>
        {canListen && <option value="listen">Listen</option>}
        {canListen && <option value="play-along">Play along</option>}
      </select>
    </>
  );
}
