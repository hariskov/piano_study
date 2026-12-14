import { describe, expect, it } from "vitest";
import { describeSpot, paintStretch, pickNote, wholeNotes } from "./sectionPick";
import { songPosition } from "./barPosition";
describe("pickNote", () => {
    it("starts on the first note picked and ends after the second", () => {
        const first = pickNote(undefined, { start: 1, end: 1.25 });
        expect(first).toEqual({ from: 1, to: 1.25, last: 1, complete: false });
        expect(pickNote(first, { start: 2, end: 2.5 })).toEqual({ from: 1, to: 2.5, last: 2, complete: true });
    });
    it("takes the notes either way round, and starts afresh after a whole stretch", () => {
        const first = pickNote(undefined, { start: 2, end: 2.5 });
        const both = pickNote(first, { start: 1, end: 1.25 });
        expect(both).toEqual({ from: 1, to: 2.5, last: 2, complete: true });
        expect(pickNote(both, { start: 3, end: 3.25 })).toEqual({ from: 3, to: 3.25, last: 3, complete: false });
    });
});
describe("wholeNotes", () => {
    it("writes a position as a fraction for the backend", () => {
        expect(wholeNotes(0)).toBe("0");
        expect(wholeNotes(3)).toBe("3");
        expect(wholeNotes(3.25)).toBe("13/4");
        expect(wholeNotes(1 / 3)).toBe("1/3");
        expect(wholeNotes(0.0625 + 1e-12)).toBe("1/16");
    });
});
describe("describeSpot", () => {
    it("names the bar and beat", () => {
        expect(describeSpot(0, [0, 1, 2], "4/4")).toBe("bar 1, beat 1");
        expect(describeSpot(1.5, [0, 1, 2], "4/4")).toBe("bar 2, beat 3");
        expect(describeSpot(1.625, [0, 1, 2], "4/4")).toBe("bar 2, beat 3½");
        expect(describeSpot(0.375, [0, 0.75], "3/4")).toBe("bar 1, beat 2½");
    });
});
describe("songPosition", () => {
    it("finds the song's place for a place on the sheet, bar by bar", () => {
        const sheet = [
            { start: 0, length: 0.5 },
            { start: 0.5, length: 0.75 },
        ];
        expect(songPosition(0.25, [0, 0.75], sheet)).toBe(0.25);
        expect(songPosition(0.75, [0, 0.75], sheet)).toBe(1);
        expect(songPosition(0.75, [], sheet)).toBe(0.75);
    });
});
describe("paintStretch", () => {
    it("paints the notes from the start up to the end, and takes the paint off again", () => {
        const stops = [0, 0.25, 0.5, 0.75];
        const painted = new Map();
        let index = 0;
        const note = (at) => ({ midi: 60, paint: (colour) => painted.set(at, colour), ghost: () => () => undefined });
        const cursor = {
            timestamp: () => stops[index],
            atEnd: () => index >= stops.length,
            next: () => {
                index++;
            },
            reset: () => {
                index = 0;
            },
            notes: () => [note(stops[index])],
        };
        const clear = paintStretch(cursor, 0.25, 0.75, "blue");
        expect([...painted.entries()]).toEqual([
            [0.25, "blue"],
            [0.5, "blue"],
        ]);
        clear();
        expect(painted.get(0.25)).toBeUndefined();
        expect(painted.get(0.5)).toBeUndefined();
    });
});
