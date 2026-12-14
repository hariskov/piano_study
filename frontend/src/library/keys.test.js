import { describe, expect, it } from "vitest";
import { KEY_CHOICES, keyChoice, keyShift } from "./keys";
describe("keys", () => {
    it("offers the 30 keys with the names the backend takes", () => {
        expect(KEY_CHOICES).toHaveLength(30);
        expect(KEY_CHOICES.find((choice) => choice.value === "Gm")).toEqual({ value: "Gm", label: "G minor", fifths: -2 });
        expect(KEY_CHOICES.find((choice) => choice.value === "F#")?.label).toBe("F♯ major");
    });
    it("finds the choice for a key the backend names", () => {
        expect(keyChoice("A minor")?.fifths).toBe(0);
        expect(keyChoice("Bb major")?.value).toBe("Bb");
        expect(keyChoice("nonsense")).toBeUndefined();
    });
    it("moves the nearer way, and not at all to the relative key", () => {
        expect(keyShift(0, -2)).toBe(-2);
        expect(keyShift(-2, -2)).toBe(0);
        expect(keyShift(0, 1)).toBe(-5);
        expect(keyShift(0, -5)).toBe(1);
    });
});
