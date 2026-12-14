import { describe, expect, it } from "vitest";
import { sheetPosition } from "./barPosition";
// The song's bars start at 0, 3/4 and 3/2, but the sheet's first bar holds only half a bar of notes.
const SONG_BARS = [0, 0.75, 1.5];
const SHEET_BARS = [
    { start: 0, length: 0.5 },
    { start: 0.5, length: 0.75 },
    { start: 1.25, length: 0.75 },
];
describe("sheetPosition", () => {
    it("finds the same place in the same bar of the sheet", () => {
        expect(sheetPosition(0.25, SONG_BARS, SHEET_BARS)).toBe(0.25);
        expect(sheetPosition(0.75, SONG_BARS, SHEET_BARS)).toBe(0.5);
        expect(sheetPosition(1, SONG_BARS, SHEET_BARS)).toBe(0.75);
        expect(sheetPosition(1.75, SONG_BARS, SHEET_BARS)).toBe(1.5);
    });
    it("goes no further than the end of a sheet bar shorter than the song's", () => {
        expect(sheetPosition(0.6, SONG_BARS, SHEET_BARS)).toBe(0.5);
    });
    it("keeps the position when the bars aren't known or don't match", () => {
        expect(sheetPosition(1, [], SHEET_BARS)).toBe(1);
        expect(sheetPosition(1, SONG_BARS, [])).toBe(1);
    });
});
