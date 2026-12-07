import { followTo, type StepCursor } from "./scorePosition";
import { STAFF_COLOURS } from "./staffMusicXml";

const EPSILON = 1e-9;

export interface CursorNote {
  readonly midi: number;
  paint(colour: string | undefined): void;
  // Draws another key's note head beside this one; the returned function takes it away.
  ghost(midi: number, colour: string, aside: boolean): () => void;
}

export interface NoteCursor extends StepCursor {
  notes(): CursorNote[];
}

export interface SheetMark {
  readonly position: number;
  readonly state: "correct" | "missed";
  readonly midis: readonly number[];
}

// Paints the drawn notes in place: drawing the score again with coloured notes takes up to a second on a large score.
export class SheetFeedback {
  private marked: CursorNote[] = [];
  private held: CursorNote[] = [];
  private ghosts: (() => void)[] = [];
  private lastMark?: SheetMark;

  update(
    cursor: NoteCursor,
    position: number,
    mark: SheetMark | undefined,
    pressed: ReadonlySet<number>,
    wrong: ReadonlySet<number> = new Set(),
  ): void {
    this.held.forEach((note) => note.paint(undefined));
    this.held = [];
    this.ghosts.forEach((remove) => remove());
    this.ghosts = [];
    if (mark && mark !== this.lastMark && Math.abs(cursor.timestamp() - mark.position) < EPSILON) {
      this.lastMark = mark;
      const played = cursor.notes().filter((note) => mark.midis.includes(note.midi));
      played.forEach((note) => note.paint(STAFF_COLOURS[mark.state]));
      this.marked.push(...played);
    }
    const before = cursor.timestamp();
    followTo(cursor, position);
    if (cursor.timestamp() < before - EPSILON) {
      this.marked.forEach((note) => note.paint(undefined));
      this.marked = [];
    }
    this.held = cursor.notes().filter((note) => pressed.has(note.midi));
    this.held.forEach((note) => note.paint(STAFF_COLOURS.correct));
    const notes = cursor.notes();
    if (notes.length > 0) {
      let lastInLine: number | undefined;
      this.ghosts = [...wrong]
        .sort((a, b) => a - b)
        .map((midi) => {
          const note = nearest(notes, midi);
          const aside = isSecond(midi, note.midi) || (lastInLine !== undefined && isSecond(midi, lastInLine));
          if (!aside) {
            lastInLine = midi;
          }
          return note.ghost(midi, STAFF_COLOURS.played, aside);
        });
    }
  }
}

// Keys up to two semitones apart sit on neighbouring lines and spaces (or the same one), so one would cover the other.
function isSecond(a: number, b: number): boolean {
  return Math.abs(a - b) <= 2;
}

// The nearest note is most likely on the staff the player is reading.
function nearest(notes: CursorNote[], midi: number): CursorNote {
  return notes.reduce((best, note) => (Math.abs(note.midi - midi) < Math.abs(best.midi - midi) ? note : best));
}
