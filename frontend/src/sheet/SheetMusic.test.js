import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SheetMusic } from "./SheetMusic";
import { osmdInstances } from "../testing/osmdMock";
import { STAFF_COLOURS } from "./staffMusicXml";
describe("SheetMusic", () => {
    it("draws the score and shows the cursor at the position", async () => {
        const { rerender } = render(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0.5 }));
        await waitFor(() => expect(osmdInstances).toHaveLength(1));
        const osmd = osmdInstances[0];
        await waitFor(() => expect(osmd.rendered).toBe(true));
        expect(osmd.loaded).toBe("<score-partwise/>");
        expect(osmd.cursor.shown).toBe(true);
        await waitFor(() => expect(osmd.cursor.position).toBe(0.5));
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 1 }));
        await waitFor(() => expect(osmd.cursor.position).toBe(1));
        expect(screen.getByLabelText("Sheet music")).toBeTruthy();
    });
    it("scrolls only the sheet to keep the cursor in view, so the page stays where it is", async () => {
        const { rerender } = render(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0 }));
        await waitFor(() => expect(osmdInstances.at(-1)?.rendered).toBe(true));
        const osmd = osmdInstances.at(-1);
        await waitFor(() => expect(osmd.cursor.shown).toBe(true));
        expect(osmd.options.followCursor).toBe(false);
        const sheet = screen.getByLabelText("Sheet music");
        Object.defineProperty(sheet, "clientHeight", { value: 400 });
        sheet.getBoundingClientRect = () => ({ top: 100, height: 400 });
        osmd.cursor.cursorElement.getBoundingClientRect = () => ({ top: 600, height: 100 });
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 1 }));
        await waitFor(() => expect(sheet.scrollTop).toBe(350));
    });
    it("follows the song bar by bar where the sheet's bars are shorter", async () => {
        const xml = "<score-partwise>short bar</score-partwise>";
        const { rerender } = render(_jsx(SheetMusic, { xml: xml, bars: [0, 0.75] }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe(xml));
        const osmd = osmdInstances.at(-1);
        osmd.Sheet = {
            SourceMeasures: [
                { AbsoluteTimestamp: { RealValue: 0 }, Duration: { RealValue: 0.5 } },
                { AbsoluteTimestamp: { RealValue: 0.5 }, Duration: { RealValue: 0.75 } },
            ],
        };
        rerender(_jsx(SheetMusic, { xml: xml, bars: [0, 0.75], position: 1 }));
        await waitFor(() => expect(osmd.cursor.position).toBe(0.75));
    });
    it("draws a changed score in the same display", async () => {
        const { rerender } = render(_jsx(SheetMusic, { xml: "<score-partwise>one</score-partwise>" }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>one</score-partwise>"));
        const before = osmdInstances.length;
        rerender(_jsx(SheetMusic, { xml: "<score-partwise>two</score-partwise>" }));
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>two</score-partwise>"));
        expect(osmdInstances).toHaveLength(before);
    });
    it("beams notes the file leaves unbeamed, as converted MIDI files are", async () => {
        render(_jsx(SheetMusic, { xml: "<score-partwise/>" }));
        await waitFor(() => expect(osmdInstances.at(-1)?.rendered).toBe(true));
        expect(osmdInstances.at(-1)?.options.autoBeam).toBe(true);
    });
    it("draws larger in a wider space and again when the window is resized", async () => {
        const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1200);
        const before = osmdInstances.length;
        render(_jsx(SheetMusic, { xml: "<score-partwise/>" }));
        await waitFor(() => expect(osmdInstances.length).toBeGreaterThan(before));
        const osmd = osmdInstances.at(-1);
        await waitFor(() => expect(osmd.rendered).toBe(true));
        expect(osmd.zoom).toBe(1.5);
        expect(osmd.options.autoResize).toBe(false);
        width.mockReturnValue(1440);
        osmd.rendered = false;
        window.dispatchEvent(new Event("resize"));
        await waitFor(() => expect(osmd.rendered).toBe(true));
        expect(osmd.zoom).toBe(1.8);
        width.mockRestore();
    });
    it("colours the played note and the held key on the sheet", async () => {
        const before = osmdInstances.length;
        const head = document.createElement("span");
        const { rerender } = render(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0 }));
        await waitFor(() => expect(osmdInstances.length).toBeGreaterThan(before));
        const osmd = osmdInstances.at(-1);
        await waitFor(() => expect(osmd.cursor.shown).toBe(true));
        osmd.cursor.under = [{ sourceNote: { halfTone: 48, isRest: () => false }, getNoteheadSVGs: () => [head] }];
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0, held: new Set([60]) }));
        await waitFor(() => expect(head.style.fill).toBe(STAFF_COLOURS.correct));
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0, held: new Set() }));
        await waitFor(() => expect(head.style.fill).toBe(""));
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", position: 0.25, mark: { position: 0, state: "missed", midis: [60] } }));
        await waitFor(() => expect(head.style.fill).toBe(STAFF_COLOURS.missed));
    });
    it("hides the cursor without a position", async () => {
        render(_jsx(SheetMusic, { xml: "<score-partwise/>" }));
        await waitFor(() => expect(osmdInstances.at(-1)?.rendered).toBe(true));
        expect(osmdInstances.at(-1)?.cursor.shown).toBe(false);
    });
    it("says when the score can't be drawn", async () => {
        vi.stubGlobal("__osmdFailNextLoad", true);
        render(_jsx(SheetMusic, { xml: "broken" }));
        expect(await screen.findByText(/couldn't be drawn/)).toBeTruthy();
        vi.unstubAllGlobals();
    });
    it("tells which note was clicked, from its start to the end of its shortest note", async () => {
        const onPick = vi.fn();
        render(_jsx(SheetMusic, { xml: "<score-partwise/>", onPick: onPick }));
        await waitFor(() => expect(osmdInstances.at(-1)?.rendered).toBe(true));
        const osmd = osmdInstances.at(-1);
        const note = (length, rest = false) => ({ sourceNote: { Length: { RealValue: length }, isRest: () => rest } });
        osmd.GraphicSheet.nearest = {
            getAbsoluteTimestamp: () => ({ RealValue: 0.5 }),
            graphicalVoiceEntries: [{ notes: [note(0.5), note(0.0625, true)] }, { notes: [note(0.25)] }],
        };
        fireEvent.click(screen.getByLabelText("Sheet music").lastElementChild, { clientX: 10, clientY: 20 });
        expect(onPick).toHaveBeenCalledWith({ start: 0.5, end: 0.75 });
    });
    it("marks out the chosen stretch", async () => {
        const { rerender } = render(_jsx(SheetMusic, { xml: "<score-partwise/>", stretch: { from: 0.25, to: 0.75 } }));
        await waitFor(() => expect(osmdInstances.at(-1)?.rendered).toBe(true));
        const osmd = osmdInstances.at(-1);
        const head = document.createElement("div");
        osmd.cursor.under = [{ sourceNote: { halfTone: 48, isRest: () => false }, getNoteheadSVGs: () => [head] }];
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>", stretch: { from: 0.25, to: 0.5 } }));
        await waitFor(() => expect(head.style.fill).not.toBe(""));
        rerender(_jsx(SheetMusic, { xml: "<score-partwise/>" }));
        await waitFor(() => expect(head.style.fill).toBe(""));
    });
});
