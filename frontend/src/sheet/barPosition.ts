export interface SheetBar {
  start: number;
  length: number;
}

const EPSILON = 1e-9;

// The song's bars can be longer than the sheet's: a bar whose notes don't fill its time signature is played full
// length, while the sheet makes it as long as its notes. So a place is found bar by bar.
export function sheetPosition(position: number, songBars: readonly number[], sheetBars: readonly SheetBar[]): number {
  let bar = -1;
  while (bar + 1 < songBars.length && songBars[bar + 1] <= position + EPSILON) {
    bar++;
  }
  const sheet = sheetBars[bar];
  if (sheet === undefined) {
    return position;
  }
  return sheet.start + Math.min(position - songBars[bar], sheet.length);
}

// The other way round: where a place picked on the sheet is in the song.
export function songPosition(position: number, songBars: readonly number[], sheetBars: readonly SheetBar[]): number {
  let bar = -1;
  while (bar + 1 < sheetBars.length && sheetBars[bar + 1].start <= position + EPSILON) {
    bar++;
  }
  const song = songBars[bar];
  if (song === undefined) {
    return position;
  }
  return song + (position - sheetBars[bar].start);
}
