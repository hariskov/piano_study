import { followTo, type StepCursor } from "./scorePosition";
import { STAFF_COLOURS } from "./staffMusicXml";

const EPSILON = 1e-9;

export interface CursorNote {
  readonly midi: number;
  paint(colour: string | undefined): void;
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
  private lastMark?: SheetMark;

  update(cursor: NoteCursor, position: number, mark: SheetMark | undefined, pressed: ReadonlySet<number>): void {
    this.held.forEach((note) => note.paint(undefined));
    this.held = [];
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
  }
}
