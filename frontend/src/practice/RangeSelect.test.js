import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RangeSelect } from "./RangeSelect";
function choices() {
    return [...screen.getByLabelText("Range").options].map((option) => option.textContent ?? "");
}
describe("RangeSelect", () => {
    it("offers ranges from one octave to the whole piano, by number of keys", () => {
        render(_jsx(RangeSelect, { value: "", onChange: () => undefined }));
        expect(choices()).toEqual([
            "Automatic (2 octaves a hand)",
            "1 octave · 13 keys (easiest)",
            "25 keys",
            "37 keys",
            "49 keys",
            "61 keys",
            "73 keys",
            "76 keys",
            "88 keys · the whole piano (hardest)",
            "Custom…",
        ]);
        expect(screen.queryByLabelText("Custom range")).toBeNull();
    });
    it("sends the chosen range as its lowest and highest note", () => {
        const onChange = vi.fn();
        render(_jsx(RangeSelect, { value: "", onChange: onChange }));
        fireEvent.change(screen.getByLabelText("Range"), { target: { value: "A0-C8" } });
        expect(onChange).toHaveBeenCalledWith("A0-C8");
    });
    it("shows a level's own range as a choice of its own", () => {
        render(_jsx(RangeSelect, { value: "C4-G4", onChange: () => undefined }));
        expect(screen.getByLabelText("Range").value).toBe("C4-G4");
        expect(choices()).toContain("C4–G4 · 8 keys");
    });
    it("lets the user type any range", () => {
        const onChange = vi.fn();
        const { rerender } = render(_jsx(RangeSelect, { value: "", onChange: onChange }));
        fireEvent.change(screen.getByLabelText("Range"), { target: { value: "custom" } });
        expect(onChange).toHaveBeenLastCalledWith("C4-C6");
        rerender(_jsx(RangeSelect, { value: "C4-C6", onChange: onChange }));
        fireEvent.change(screen.getByLabelText("Custom range"), { target: { value: "D4-D5" } });
        expect(onChange).toHaveBeenLastCalledWith("D4-D5");
    });
});
