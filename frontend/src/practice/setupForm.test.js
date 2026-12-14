import { describe, expect, it } from "vitest";
import { defaultSetup, toStartParams } from "./setupForm";
describe("setup form", () => {
    it("starts from the backend's defaults with the saved tempo", () => {
        const setup = defaultSetup({ keyboards: {}, tempos: { wait: 72 }, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] });
        expect(setup).toMatchObject({ exercise: "random", mode: "wait", tempo: 72, hands: "right", level: 1, key: "C" });
    });
    it("uses level 0's slow tempo when nothing is saved", () => {
        expect(defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }).tempo).toBe(50);
    });
    it("turns a random-notes setup into session.start params", () => {
        const setup = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), level: 4, accidentals: true };
        expect(toStartParams(setup, "jdk:Piano", "jdk:Gervill")).toEqual({
            input: "jdk:Piano",
            exercise: "random",
            mode: "wait",
            tempo: 50,
            key: "C",
            hands: "right",
            noteValue: "half",
            time: "4/4",
            notes: 10,
            countIn: 1,
            metronome: "jdk:Gervill",
            keysOutput: "jdk:Gervill",
            range: "C4-G4",
            level: 4,
            accidentals: true,
            mixed: false,
        });
    });
    it("sends chord settings only for chords and leaves out an empty range", () => {
        const setup = {
            ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }),
            exercise: "chords",
            chordTypes: ["maj", "dom7"],
            inversions: [0, 1],
            range: "  ",
            metronome: false,
            endless: true,
        };
        const params = toStartParams(setup, "virtual:keyboard", "jdk:Gervill");
        expect(params).toMatchObject({ exercise: "chords", chordTypes: ["maj", "dom7"], inversions: [0, 1], notes: 0 });
        expect(params).not.toHaveProperty("level");
        expect(params).not.toHaveProperty("range");
        expect(params).not.toHaveProperty("metronome");
    });
    it("passes a chosen range", () => {
        const setup = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), range: "C4-G5" };
        expect(toStartParams(setup, "x", undefined)).toMatchObject({ range: "C4-G5" });
    });
    it("turns Guess the note into a Wait-mode random notes session that plays its notes", () => {
        const setup = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), exercise: "guess", mode: "tempo" };
        expect(toStartParams(setup, "jdk:Piano", "jdk:Gervill")).toEqual(expect.objectContaining({ exercise: "random", mode: "wait", playTargets: true, playback: "jdk:Gervill", level: 1 }));
        expect(toStartParams(setup, "jdk:Piano", "jdk:Gervill").metronome).toBeUndefined();
    });
    it("sends a chord style as its progression instead of chord types", () => {
        const setup = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), exercise: "chords", style: "blues" };
        const params = toStartParams(setup, "jdk:Piano", undefined);
        expect(params.progression).toBe("blues");
        expect(params.chordTypes).toBeUndefined();
        expect(params.inversions).toBeUndefined();
    });
    it("plays a left-hand pattern with the left hand in 4/4", () => {
        const setup = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), exercise: "chords", style: "boogie", pattern: "boogie", hands: "right", time: "3/4" };
        expect(toStartParams(setup, "jdk:Piano", undefined)).toEqual(expect.objectContaining({ progression: "boogie", pattern: "boogie", hands: "left", time: "4/4" }));
        expect(toStartParams({ ...setup, hands: "both" }, "jdk:Piano", undefined).hands).toBe("both");
    });
});
