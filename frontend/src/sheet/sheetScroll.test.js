import { describe, expect, it } from "vitest";
import { sheetScrollTop } from "./sheetScroll";
const view = { top: 100, height: 400, scrollTop: 0 };
describe("sheetScrollTop", () => {
    it("leaves the sheet alone while the cursor is in view", () => {
        expect(sheetScrollTop(view, { top: 150, height: 120 })).toBeUndefined();
    });
    it("brings a cursor below the view to the middle", () => {
        expect(sheetScrollTop(view, { top: 600, height: 100 })).toBe(350);
    });
    it("brings a cursor above the view back to the middle, not past the top", () => {
        expect(sheetScrollTop({ ...view, scrollTop: 800 }, { top: 0, height: 100 })).toBe(550);
        expect(sheetScrollTop({ ...view, scrollTop: 50 }, { top: 0, height: 100 })).toBe(0);
    });
});
