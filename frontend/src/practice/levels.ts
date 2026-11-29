import type { Hands, NoteValue, Setup } from "./setupForm";

export interface NoteLevel {
  readonly level: number;
  readonly range: string;
  readonly hands: Hands;
  readonly accidentals: boolean;
  readonly mixed: boolean;
  readonly noteValue: NoteValue;
  readonly notes: number;
  readonly tempo: number;
}

export interface ChordLevel {
  readonly chordTypes: string[];
  readonly inversions: number[];
  readonly hands: Hands;
  readonly notes: number;
  readonly tempo: number;
}

function note(level: number, range: string, hands: Hands, accidentals: boolean, mixed: boolean, noteValue: NoteValue, notes: number, tempo: number): NoteLevel {
  return { level, range, hands, accidentals, mixed, noteValue, notes, tempo };
}

function chord(chordTypes: string[], inversions: number[], hands: Hands, notes: number, tempo: number): ChordLevel {
  return { chordTypes, inversions, hands, notes, tempo };
}

const TRIADS = ["maj", "min", "dim", "aug"];
const ALL_CHORDS = [...TRIADS, "maj7", "min7", "dom7"];

// Level 0 is five neighbouring notes, slow and short, for a small child; each level adds one difficulty.
// "level" here is the generator's note pattern (1 steps, 2 jumps, 3 intervals, 4 chords, 5 both hands).
export const NOTE_LEVELS: readonly NoteLevel[] = [
  note(1, "C4-G4", "right", false, false, "half", 10, 50),
  note(1, "C4-C5", "right", false, false, "half", 12, 55),
  note(2, "C4-C5", "right", false, false, "quarter", 15, 60),
  note(2, "C4-G5", "right", false, false, "quarter", 20, 65),
  note(3, "C4-G5", "right", false, false, "quarter", 20, 70),
  note(3, "C4-C6", "right", false, true, "quarter", 25, 75),
  note(4, "C4-C6", "right", true, true, "quarter", 30, 80),
  note(4, "", "right", true, true, "quarter", 30, 90),
  note(5, "", "both", true, true, "quarter", 40, 100),
  note(5, "", "both", true, true, "quarter", 45, 110),
  note(5, "", "both", true, true, "eighth", 50, 120),
];

export const CHORD_LEVELS: readonly ChordLevel[] = [
  chord(["maj"], [0], "right", 10, 50),
  chord(["maj"], [0], "right", 12, 55),
  chord(["maj", "min"], [0], "right", 15, 60),
  chord(["maj", "min"], [0, 1], "right", 20, 65),
  chord(["maj", "min"], [0, 1, 2], "right", 20, 70),
  chord(["maj", "min", "dim"], [0, 1, 2], "right", 25, 75),
  chord(TRIADS, [0, 1, 2], "right", 25, 80),
  chord([...TRIADS, "maj7", "min7"], [0, 1, 2], "right", 30, 85),
  chord(ALL_CHORDS, [0, 1, 2, 3], "right", 30, 90),
  chord(ALL_CHORDS, [0, 1, 2, 3], "both", 35, 100),
  chord(ALL_CHORDS, [0, 1, 2, 3], "both", 40, 120),
];

// Guess the note: notes are found by ear, so the levels start with three neighbouring notes and widen slowly.
export const EAR_LEVELS: readonly NoteLevel[] = [
  note(1, "C4-E4", "right", false, false, "half", 8, 50),
  note(1, "C4-G4", "right", false, false, "half", 10, 50),
  note(1, "C4-C5", "right", false, false, "half", 12, 55),
  note(2, "C4-C5", "right", false, false, "half", 15, 55),
  note(2, "C4-G5", "right", false, false, "half", 15, 60),
  note(2, "C4-C6", "right", false, false, "half", 20, 60),
  note(3, "C4-C5", "right", false, false, "half", 20, 65),
  note(3, "C4-C6", "right", false, false, "half", 25, 65),
  note(4, "C4-C6", "right", true, false, "half", 25, 70),
  note(4, "", "right", true, false, "half", 30, 70),
  note(4, "", "right", true, false, "half", 40, 75),
];

export const HARDEST = NOTE_LEVELS.length - 1;

const NAMES = ["very easy", "very easy", "easy", "easy", "a little harder", "medium", "medium", "harder", "hard", "very hard", "hardest"];

export function levelName(difficulty: number): string {
  return NAMES[difficulty];
}

export function applyLevel(setup: Setup, difficulty: number): Setup {
  if (setup.exercise === "random") {
    return { ...setup, ...NOTE_LEVELS[difficulty], difficulty };
  }
  if (setup.exercise === "guess") {
    return { ...setup, ...EAR_LEVELS[difficulty], mode: "wait", difficulty };
  }
  // A chord needs more room than a note level's range, so chords use the default range.
  return { ...setup, ...CHORD_LEVELS[difficulty], range: "", difficulty };
}
