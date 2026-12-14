import { describe, expect, it } from "vitest";
import { ownHead } from "./ownHead";
describe("ownHead", () => {
    it("takes the only head of a single note", () => {
        expect(ownHead(["a"], [60], 60)).toBe("a");
    });
    it("picks a chord note's head by its place from the bottom, as the heads are drawn", () => {
        expect(ownHead(["low", "middle", "high"], [67, 60, 64], 64)).toBe("middle");
        expect(ownHead(["low", "middle", "high"], [67, 60, 64], 67)).toBe("high");
    });
    it("falls back to the first head when the chord doesn't match the heads", () => {
        expect(ownHead(["a", "b"], [60, 64, 67], 67)).toBe("a");
    });
});
