// The written note's letter as semitones above C (0, 2, 4, 5, 7, 9, 11) and its octave (4 for middle C).
export interface WrittenNote {
  letter: number;
  octave: number;
}

const LETTERS = [0, 2, 4, 5, 7, 9, 11];
// A black key is read as the sharp of the white key below it.
const STEP_OF_SEMITONE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];

// OSMD's clef: its sign (0 G, 1 F, 2 C) and the staff line it sits on, counted from the bottom.
export interface Clef {
  sign: number;
  line: number;
}

// The steps of the notes the G, F and C clefs name: G4, F3 and middle C.
const CLEF_STEPS = [39, 31, 35];

function stepOfWritten(written: WrittenNote): number {
  return (written.octave + 1) * 7 + LETTERS.indexOf(written.letter);
}

function stepOfKey(midi: number): number {
  return Math.floor(midi / 12) * 7 + STEP_OF_SEMITONE[midi % 12];
}

export function staffStepsBetween(written: WrittenNote, midi: number): number {
  return stepOfKey(midi) - stepOfWritten(written);
}

export function ledgerLines(written: WrittenNote, clef: Clef, midi: number): number[] {
  const clefStep = CLEF_STEPS[clef.sign];
  if (clefStep === undefined) {
    return [];
  }
  const bottom = clefStep - (clef.line - 1) * 2;
  const top = bottom + 8;
  const key = stepOfKey(midi);
  const lines: number[] = [];
  for (let line = bottom - 2; line >= key; line -= 2) {
    lines.push(line);
  }
  for (let line = top + 2; line <= key; line += 2) {
    lines.push(line);
  }
  const from = stepOfWritten(written);
  return lines.map((line) => line - from);
}
