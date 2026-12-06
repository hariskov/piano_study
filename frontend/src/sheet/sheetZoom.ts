// OSMD's normal size suits a sheet about 800 px wide; wider, it stays that size and leaves the notes small.
const NORMAL_WIDTH = 800;
const LARGEST = 2.4;

export function sheetZoom(width: number): number {
  return Math.round(Math.min(Math.max(width / NORMAL_WIDTH, 1), LARGEST) * 10) / 10;
}
