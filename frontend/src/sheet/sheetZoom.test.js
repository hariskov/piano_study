import { describe, expect, it } from "vitest";
import { sheetZoom } from "./sheetZoom";
describe("sheetZoom", () => {
    it("keeps the normal size in a small window", () => {
        expect(sheetZoom(0)).toBe(1);
        expect(sheetZoom(700)).toBe(1);
    });
    it("grows with the width of the sheet", () => {
        expect(sheetZoom(1200)).toBe(1.5);
        expect(sheetZoom(1440)).toBe(1.8);
    });
    it("stops growing on very wide screens", () => {
        expect(sheetZoom(3000)).toBe(2.4);
    });
});
