import { describe, expect, it } from "vitest";
import { CHORD_LEVELS, EAR_LEVELS, NOTE_LEVELS, applyLevel, levelName } from "./levels";
import { defaultSetup } from "./setupForm";
const SETTINGS = { keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] };
describe("levels", () => {
    it("has levels 0 to 10 for random notes and for chords", () => {
        expect(NOTE_LEVELS).toHaveLength(11);
        expect(CHORD_LEVELS).toHaveLength(11);
    });
    it("starts with a few slow notes next to each other", () => {
        const easiest = applyLevel(defaultSetup(SETTINGS), 0);
        expect(easiest).toEqual(expect.objectContaining({ level: 1, range: "C4-G4", hands: "right", accidentals: false, mixed: false, notes: 10, tempo: 50 }));
    });
    it("starts chords with major chords in root position", () => {
        const easiest = applyLevel({ ...defaultSetup(SETTINGS), exercise: "chords" }, 0);
        expect(easiest.chordTypes).toEqual(["maj"]);
        expect(easiest.inversions).toEqual([0]);
        expect(easiest.hands).toBe("right");
    });
    it("never makes a harder level easier", () => {
        for (const levels of [NOTE_LEVELS, CHORD_LEVELS]) {
            for (let level = 1; level < levels.length; level++) {
                expect(levels[level].tempo).toBeGreaterThanOrEqual(levels[level - 1].tempo);
                expect(levels[level].notes).toBeGreaterThanOrEqual(levels[level - 1].notes);
            }
        }
        for (let level = 1; level < NOTE_LEVELS.length; level++) {
            expect(NOTE_LEVELS[level].level).toBeGreaterThanOrEqual(NOTE_LEVELS[level - 1].level);
        }
        for (let level = 1; level < CHORD_LEVELS.length; level++) {
            expect(CHORD_LEVELS[level].chordTypes.length).toBeGreaterThanOrEqual(CHORD_LEVELS[level - 1].chordTypes.length);
        }
    });
    it("ends with both hands, fast, with sharps and flats", () => {
        const hardest = applyLevel(defaultSetup(SETTINGS), 10);
        expect(hardest).toEqual(expect.objectContaining({ level: 5, hands: "both", accidentals: true, mixed: true }));
        expect(hardest.tempo).toBeGreaterThanOrEqual(110);
    });
    it("keeps what a level doesn't decide and remembers the level", () => {
        const before = { ...defaultSetup(SETTINGS), mode: "tempo", countIn: 2, key: "G" };
        const after = applyLevel(before, 4);
        expect(after).toEqual(expect.objectContaining({ mode: "tempo", countIn: 2, key: "G", difficulty: 4 }));
    });
    it("names the levels from very easy to hardest", () => {
        expect(levelName(0)).toBe("very easy");
        expect(levelName(10)).toBe("hardest");
    });
    it("starts Guess the note with three neighbouring notes and never gets easier", () => {
        expect(EAR_LEVELS).toHaveLength(11);
        expect(applyLevel({ ...defaultSetup(SETTINGS), exercise: "guess" }, 0)).toEqual(expect.objectContaining({ level: 1, range: "C4-E4", hands: "right", accidentals: false }));
        for (let level = 1; level < EAR_LEVELS.length; level++) {
            expect(EAR_LEVELS[level].level).toBeGreaterThanOrEqual(EAR_LEVELS[level - 1].level);
            expect(EAR_LEVELS[level].notes).toBeGreaterThanOrEqual(EAR_LEVELS[level - 1].notes);
        }
    });
});
