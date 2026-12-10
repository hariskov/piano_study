export interface KeyChoice {
  value: string;
  label: string;
  fifths: number;
}

const MAJOR_BY_FIFTHS = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR_BY_FIFTHS = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
const FLATTEST = -7;

function shown(tonic: string): string {
  return tonic.replace("#", "♯").replace("b", "♭");
}

// The values are the names library.preview, library.import and library.changeKey take ("Bb", "F#m").
export const KEY_CHOICES: KeyChoice[] = [
  ...MAJOR_BY_FIFTHS.map((tonic, index) => ({ value: tonic, label: `${shown(tonic)} major`, fifths: index + FLATTEST })),
  ...MINOR_BY_FIFTHS.map((tonic, index) => ({ value: `${tonic}m`, label: `${shown(tonic)} minor`, fifths: index + FLATTEST })),
].sort((a, b) => a.label.localeCompare(b.label));

// The backend's key names ("B♭ major" is written "Bb major") back to a choice.
export function keyChoice(name: string): KeyChoice | undefined {
  return KEY_CHOICES.find((choice) => choice.label === shown(name.split(" ")[0]) + " " + name.split(" ")[1]);
}

// Semitones every note moves to go from one key to the other the nearer way; 0 for a relative key.
export function keyShift(fromFifths: number, toFifths: number): number {
  const up = (((toFifths - fromFifths) * 7) % 12 + 12) % 12;
  return up <= 6 ? up : up - 12;
}
