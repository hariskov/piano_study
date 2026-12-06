import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PdfImport } from "./PdfImport";
import { BackendContext } from "../app/backendContext";
import { FakeBackend } from "../testing/fakeBackend";
import { osmdInstances } from "../testing/osmdMock";
import type { SongSummary } from "../api/protocol";

const PDF = "/home/me/minuet.pdf";
const SONG: SongSummary = {
  id: "minuet", title: "minuet", fileName: "minuet.musicxml", partCount: 1, measureCount: 32, sourceFile: "minuet.mxl",
  format: "MusicXML (compressed)", importedAt: "2026-12-06T10:00:00Z", warnings: [],
};

function show(fake: FakeBackend) {
  const onImported = vi.fn();
  const onCancel = vi.fn();
  render(
    <BackendContext.Provider value={fake.client}>
      <PdfImport path={PDF} onImported={onImported} onCancel={onCancel} />
    </BackendContext.Provider>,
  );
  return { onImported, onCancel };
}

function backend(installed: boolean): FakeBackend {
  return new FakeBackend()
    .answer("pdf.status", () => ({ installed, downloadBytes: 78_048_872 }))
    .answer("library.import", () => SONG);
}

describe("PdfImport", () => {
  it("offers to download the note reader, then reads the PDF and keeps it", async () => {
    const fake = backend(false);
    const { onImported } = show(fake);

    expect(await screen.findByText(/78 MB/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(fake.callsOf("pdf.install")).toHaveLength(1));
    act(() => fake.emit("pdf.installProgress", { bytes: 39_024_436, total: 78_048_872 }));
    expect(screen.getByText("50%")).toBeTruthy();

    act(() => fake.emit("pdf.installed", {}));
    await waitFor(() => expect(fake.callsOf("pdf.read")).toEqual([{ path: PDF }]));
    expect(screen.getByText(/Reading the notes/)).toBeTruthy();

    act(() => fake.emit("pdf.read", {
      pdf: PDF, musicXmlPath: "/tmp/pdf-1/minuet.mxl", xml: "<score-partwise>minuet</score-partwise>",
      warnings: ["Repeats are played straight through"],
    }));
    await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>minuet</score-partwise>"));
    expect(screen.getByText("Repeats are played straight through")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Keep" }));

    await waitFor(() => expect(onImported).toHaveBeenCalledWith(SONG));
    expect(fake.callsOf("library.import")).toEqual([{ path: "/tmp/pdf-1/minuet.mxl" }]);
  });

  it("reads straight away when the note reader is there", async () => {
    const fake = backend(true);
    show(fake);

    await waitFor(() => expect(fake.callsOf("pdf.read")).toEqual([{ path: PDF }]));
    expect(fake.callsOf("pdf.install")).toEqual([]);
  });

  it("says why reading failed and lets the user try again or give up", async () => {
    const fake = backend(true);
    const { onCancel } = show(fake);
    await waitFor(() => expect(fake.callsOf("pdf.read")).toHaveLength(1));

    act(() => fake.emit("pdf.read", { pdf: PDF, warnings: [], error: "No music could be read from minuet.pdf" }));

    expect(await screen.findByText("No music could be read from minuet.pdf")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fake.callsOf("pdf.read")).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("ignores the result of another PDF", async () => {
    const fake = backend(true);
    show(fake);
    await waitFor(() => expect(fake.callsOf("pdf.read")).toHaveLength(1));

    act(() => fake.emit("pdf.read", { pdf: "/home/me/other.pdf", warnings: [], error: "No music" }));

    expect(screen.queryByText("No music")).toBeNull();
    expect(screen.getByText(/Reading the notes/)).toBeTruthy();
  });

  it("says when the download fails", async () => {
    const fake = backend(false);
    show(fake);
    fireEvent.click(await screen.findByRole("button", { name: "Download" }));

    act(() => fake.emit("pdf.installed", { error: "The download of the note reader was damaged; please try again" }));

    expect(await screen.findByText(/damaged/)).toBeTruthy();
    expect(fake.callsOf("pdf.read")).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fake.callsOf("pdf.install")).toHaveLength(2));
  });
});
