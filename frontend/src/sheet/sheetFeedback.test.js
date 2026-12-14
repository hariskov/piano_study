import { describe, expect, it } from "vitest";
import { SheetFeedback } from "./sheetFeedback";
import { STAFF_COLOURS } from "./staffMusicXml";
function cursorOver(midis) {
    const colours = new Map();
    const ghosts = new Map();
    return {
        index: 0,
        colours,
        ghosts,
        timestamp() {
            return this.index / 4;
        },
        atEnd() {
            return this.index >= midis.length - 1;
        },
        next() {
            this.index++;
        },
        reset() {
            this.index = 0;
        },
        notes() {
            const index = this.index;
            return [
                {
                    midi: midis[index],
                    paint: (colour) => colours.set(index, colour),
                    ghost: (midi, colour, aside) => {
                        const key = `${midis[index]}:${midi}${aside ? " aside" : ""}`;
                        ghosts.set(key, colour);
                        return () => ghosts.delete(key);
                    },
                },
            ];
        },
    };
}
const SCORE = [60, 64, 67, 72];
describe("SheetFeedback", () => {
    it("colours a note by its result as the cursor moves on", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0, undefined, new Set());
        feedback.update(cursor, 0.25, { position: 0, state: "correct", midis: [60] }, new Set());
        feedback.update(cursor, 0.5, { position: 0.25, state: "missed", midis: [64] }, new Set());
        expect(cursor.colours.get(0)).toBe(STAFF_COLOURS.correct);
        expect(cursor.colours.get(1)).toBe(STAFF_COLOURS.missed);
        expect(cursor.colours.get(2)).toBeUndefined();
    });
    it("leaves the other notes under the cursor alone", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0.25, { position: 0, state: "correct", midis: [48] }, new Set());
        expect(cursor.colours.get(0)).toBeUndefined();
    });
    it("shows a held key of the current note until it is let go", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0, undefined, new Set([60]));
        expect(cursor.colours.get(0)).toBe(STAFF_COLOURS.correct);
        feedback.update(cursor, 0, undefined, new Set());
        expect(cursor.colours.get(0)).toBeUndefined();
    });
    it("clears the colours when the cursor goes back for the next pass", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0.25, { position: 0, state: "correct", midis: [60] }, new Set());
        feedback.update(cursor, 0.5, { position: 0.25, state: "correct", midis: [64] }, new Set());
        feedback.update(cursor, 0, { position: 0.5, state: "correct", midis: [67] }, new Set());
        expect([...cursor.colours.values()].every((colour) => colour === undefined)).toBe(true);
    });
    it("colours a note only once, however often the screen draws", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        const mark = { position: 0, state: "correct", midis: [60] };
        feedback.update(cursor, 0.25, mark, new Set());
        cursor.colours.clear();
        feedback.update(cursor, 0.25, mark, new Set());
        expect(cursor.colours.size).toBe(0);
    });
    it("shows a held wrong key beside the note to play until it is let go", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0, undefined, new Set(), new Set([57]));
        expect([...cursor.ghosts]).toEqual([["60:57", STAFF_COLOURS.played]]);
        feedback.update(cursor, 0, undefined, new Set(), new Set());
        expect(cursor.ghosts.size).toBe(0);
    });
    it("moves a held wrong key along with the cursor", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0, undefined, new Set(), new Set([57]));
        feedback.update(cursor, 0.25, undefined, new Set(), new Set([57]));
        expect([...cursor.ghosts.keys()]).toEqual(["64:57"]);
    });
    it("moves a held key aside when it is a second from the note or from another held key", () => {
        const cursor = cursorOver(SCORE);
        const feedback = new SheetFeedback();
        feedback.update(cursor, 0, undefined, new Set(), new Set([62, 50, 52, 55]));
        expect([...cursor.ghosts.keys()].sort()).toEqual(["60:50", "60:52 aside", "60:55", "60:62 aside"]);
    });
});
