import type { CursorNote, NoteCursor } from "./sheetFeedback";

const EPSILON = 1e-6;
const MOST_PARTS_OF_A_WHOLE_NOTE = 3840;

export interface PickedNote {
  start: number;
  end: number;
}

// A stretch of the song in whole notes; it is complete once both its first and its last note are picked.
export interface Stretch {
  from: number;
  to: number;
  // Where the last note picked starts, to name it.
  last: number;
  complete: boolean;
}

export function pickNote(current: Stretch | undefined, note: PickedNote): Stretch {
  if (!current || current.complete) {
    return { from: note.start, to: note.end, last: note.start, complete: false };
  }
  return {
    from: Math.min(current.from, note.start),
    to: Math.max(current.to, note.end),
    last: Math.max(current.last, note.start),
    complete: true,
  };
}

// The sheet gives places as decimals; the backend takes them as exact fractions.
export function wholeNotes(position: number): string {
  for (let denominator = 1; denominator <= MOST_PARTS_OF_A_WHOLE_NOTE; denominator++) {
    const numerator = Math.round(position * denominator);
    if (Math.abs(numerator / denominator - position) < EPSILON) {
      return denominator === 1 ? String(numerator) : `${numerator}/${denominator}`;
    }
  }
  return `${Math.round(position * MOST_PARTS_OF_A_WHOLE_NOTE)}/${MOST_PARTS_OF_A_WHOLE_NOTE}`;
}

export function describeSpot(position: number, barStarts: readonly number[], timeSignature: string): string {
  let bar = 0;
  while (bar + 1 < barStarts.length && barStarts[bar + 1] <= position + EPSILON) {
    bar++;
  }
  const beat = 1 / Number(timeSignature.split("/")[1] ?? 4);
  const beats = (position - (barStarts[bar] ?? 0)) / beat;
  const whole = Math.floor(beats + EPSILON);
  const half = beats - whole >= 0.5 - EPSILON ? "½" : "";
  return `bar ${bar + 1}, beat ${whole + 1}${half}`;
}

// Positions here are the sheet's own.
export function paintStretch(cursor: NoteCursor, from: number, to: number, colour: string): () => void {
  const painted: CursorNote[] = [];
  cursor.reset();
  while (!cursor.atEnd() && cursor.timestamp() < to - EPSILON) {
    if (cursor.timestamp() >= from - EPSILON) {
      cursor.notes().forEach((note) => {
        note.paint(colour);
        painted.push(note);
      });
    }
    cursor.next();
  }
  return () => painted.forEach((note) => note.paint(undefined));
}
