import { describe, expect, it } from "vitest";
import { switchedParams } from "./songSwitch";
const SONG = { input: "jdk:Piano", exercise: "song", songId: "moon", hands: "right", mode: "wait", fromBar: 2, toBar: 3, repeats: 5 };
const BARS = [0, 1, 2, 3];
describe("switchedParams", () => {
    it("goes on from the start of the bar being played, to the end of the section, with the change", () => {
        expect(switchedParams(SONG, { hands: "both" }, 2.25, BARS)).toEqual({
            input: "jdk:Piano",
            exercise: "song",
            songId: "moon",
            hands: "both",
            mode: "wait",
            from: "2",
            to: "3",
        });
    });
    it("starts the section again when nothing has been played yet", () => {
        expect(switchedParams(SONG, { mode: "tempo" }, undefined, BARS)).toMatchObject({ mode: "tempo", from: "1", to: "3" });
    });
    it("keeps a stretch picked on the notes, and plays to the song's end when no end was chosen", () => {
        expect(switchedParams({ ...SONG, fromBar: undefined, toBar: undefined, from: "1/4", to: "13/4" }, { hands: "left" }, 1.5, BARS))
            .toMatchObject({ hands: "left", from: "1", to: "13/4" });
        const whole = switchedParams({ ...SONG, fromBar: undefined, toBar: undefined }, { hands: "left" }, 0.5, BARS);
        expect(whole.from).toBe("0");
        expect(whole.to).toBeUndefined();
    });
});
