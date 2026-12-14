import { describe, expect, it } from "vitest";
import { ledgerLines, staffStepsBetween } from "./staffSteps";
describe("staffStepsBetween", () => {
    it("counts the lines and spaces from a written note to a key", () => {
        expect(staffStepsBetween({ letter: 0, octave: 4 }, 60)).toBe(0);
        expect(staffStepsBetween({ letter: 0, octave: 4 }, 64)).toBe(2);
        expect(staffStepsBetween({ letter: 9, octave: 4 }, 60)).toBe(-5);
        expect(staffStepsBetween({ letter: 0, octave: 4 }, 72)).toBe(7);
    });
    it("puts a black key on the line or space of the white key below it", () => {
        expect(staffStepsBetween({ letter: 0, octave: 4 }, 61)).toBe(0);
        expect(staffStepsBetween({ letter: 11, octave: 4 }, 70)).toBe(-1);
    });
});
describe("ledgerLines", () => {
    const treble = { sign: 0, line: 2 };
    const bass = { sign: 1, line: 4 };
    const b4 = { letter: 11, octave: 4 };
    it("needs none on the staff or just next to it", () => {
        expect(ledgerLines(b4, treble, 62)).toEqual([]);
        expect(ledgerLines(b4, treble, 79)).toEqual([]);
    });
    it("gives the lines between the staff and a key below or above it, counted from the written note", () => {
        expect(ledgerLines(b4, treble, 61)).toEqual([-6]);
        expect(ledgerLines(b4, treble, 84)).toEqual([6, 8]);
    });
    it("reads the bass clef too", () => {
        expect(ledgerLines({ letter: 7, octave: 2 }, bass, 60)).toEqual([10]);
        expect(ledgerLines({ letter: 7, octave: 2 }, bass, 40)).toEqual([-2]);
    });
});
