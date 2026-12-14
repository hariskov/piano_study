import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LibraryScreen } from "./LibraryScreen";
import { BackendContext } from "../app/backendContext";
import { FakeBackend } from "../testing/fakeBackend";
import { osmdInstances } from "../testing/osmdMock";
const MELODY = {
    id: "simple-melody",
    title: "Simple Melody",
    fileName: "Simple Melody.musicxml",
    partCount: 1,
    measureCount: 8,
    sourceFile: "melody.musicxml",
    format: "MusicXML",
    importedAt: "2026-11-28T08:00:00Z",
    warnings: [],
    favourite: false,
};
const SONATINA = { ...MELODY, id: "sonatina", title: "Sonatina", fileName: "Sonatina.musicxml", format: "MIDI" };
function backend(songs = [MELODY, SONATINA]) {
    return new FakeBackend()
        .answer("library.list", () => ({ songs }))
        .answer("progress.history", () => ({ sessions: [] }))
        .answer("library.open", (params) => ({
        id: params.id,
        title: "Simple Melody",
        composer: "Anon",
        file: "/home/me/musicFiles/xml/Simple Melody.musicxml",
        measureCount: 8,
        timeSignature: "3/4",
        key: "G major",
        tempo: 96,
        parts: [{ id: "P1", name: "Piano", staffCount: 2, noteCount: 120, lowest: "G2", highest: "D6" }],
        warnings: ["Repeats are played straight through"],
        barStarts: ["0", "3/4"],
    }));
}
const PREVIEW = {
    title: "Sonatina",
    measureCount: 24,
    timeSignature: "3/4",
    key: "C major",
    tempo: 100,
    parts: [
        { id: "P1", name: "Piano", instrument: "Acoustic Grand Piano", staffCount: 2, noteCount: 210, lowest: "A2", highest: "E5" },
        { id: "P2", name: "Flute", instrument: "Flute", staffCount: 1, noteCount: 31, lowest: "C5", highest: "G6" },
    ],
    warnings: ["Key estimated as C major"],
};
function midiBackend() {
    return backend([]).answer("library.preview", () => PREVIEW).answer("library.import", () => SONATINA);
}
function show(fake, chooseFile = vi.fn(async () => undefined), onPractise = vi.fn()) {
    render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(LibraryScreen, { chooseFile: chooseFile, onPractise: onPractise }) }));
    return chooseFile;
}
describe("LibraryScreen", () => {
    it("lists the songs", async () => {
        show(backend());
        expect(await screen.findByText("Simple Melody")).toBeTruthy();
        expect(screen.getByText("Sonatina")).toBeTruthy();
    });
    it("lists the songs in a table that sorts by a column", async () => {
        show(backend([{ ...MELODY, measureCount: 8 }, { ...SONATINA, measureCount: 3 }]));
        await screen.findByText("Simple Melody");
        const titles = () => screen.getAllByRole("row").slice(1).map((row) => row.querySelector("td:nth-child(2)")?.textContent);
        expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(expect.arrayContaining([expect.stringContaining("Name"), expect.stringContaining("Bars"), expect.stringContaining("Added")]));
        expect(titles()).toEqual(["Simple Melody", "Sonatina"]);
        expect(screen.getByRole("row", { name: /Sonatina/ }).textContent).toContain("MIDI");
        fireEvent.click(screen.getByRole("button", { name: /Bars/ }));
        expect(titles()).toEqual(["Sonatina", "Simple Melody"]);
        fireEvent.click(screen.getByRole("button", { name: /Bars/ }));
        expect(titles()).toEqual(["Simple Melody", "Sonatina"]);
    });
    it("stars a favourite song", async () => {
        const fake = backend().answer("library.favourite", (params) => ({ ...SONATINA, favourite: params.favourite }));
        show(fake);
        await screen.findByText("Simple Melody");
        fireEvent.click(screen.getByRole("button", { name: "Favourite: Sonatina" }));
        await waitFor(() => expect(fake.callsOf("library.favourite")).toEqual([{ id: "sonatina", favourite: true }]));
        await waitFor(() => expect(fake.callsOf("library.list")).toHaveLength(2));
        expect(fake.callsOf("library.open")).toEqual([]);
    });
    it("finds songs by name", async () => {
        show(backend());
        await screen.findByText("Simple Melody");
        fireEvent.change(screen.getByLabelText("Search songs"), { target: { value: "sona" } });
        expect(screen.queryByText("Simple Melody")).toBeNull();
        expect(screen.getByText("Sonatina")).toBeTruthy();
    });
    it("opens a song to show its details", async () => {
        const fake = backend();
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        expect(await screen.findByText("/home/me/musicFiles/xml/Simple Melody.musicxml")).toBeTruthy();
        expect(screen.getByText("G major")).toBeTruthy();
        expect(screen.getByText("Repeats are played straight through")).toBeTruthy();
        expect(screen.getByText("G2–D6")).toBeTruthy();
        expect(fake.callsOf("library.open")).toEqual([{ id: "simple-melody" }]);
    });
    it("imports a MusicXML file straight away", async () => {
        const fake = backend([]).answer("library.import", () => ({ ...MELODY, warnings: ["Repeats are played straight through"] }));
        const chooseFile = show(fake, vi.fn(async () => "/home/me/melody.musicxml"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await waitFor(() => expect(fake.callsOf("library.import")).toEqual([{ path: "/home/me/melody.musicxml" }]));
        expect(chooseFile).toHaveBeenCalled();
        expect(await screen.findByText(/Imported "Simple Melody"/)).toBeTruthy();
        expect(fake.callsOf("library.preview")).toEqual([]);
    });
    it("reads a PDF with the note reader before importing it", async () => {
        const fake = backend([]).answer("pdf.status", () => ({ installed: true, downloadBytes: 78_048_872 }));
        show(fake, vi.fn(async () => "/home/me/minuet.pdf"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        expect(await screen.findByLabelText("Import a PDF")).toBeTruthy();
        await waitFor(() => expect(fake.callsOf("pdf.read")).toEqual([{ path: "/home/me/minuet.pdf" }]));
        expect(fake.callsOf("library.import")).toEqual([]);
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByLabelText("Import a PDF")).toBeNull();
    });
    it("shows a MIDI file's parts before importing it", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        const flute = await screen.findByRole("row", { name: /Flute/ });
        expect(flute.textContent).toContain("Flute");
        expect(flute.textContent).toContain("31");
        expect(flute.textContent).toContain("C5–G6");
        expect(screen.getByText("Key estimated as C major")).toBeTruthy();
        expect(fake.callsOf("library.preview")).toEqual([{ path: "/home/me/Sonatina.mid", grid: 16, triplets: false, splitPoint: "C4" }]);
        expect(fake.callsOf("library.import")).toEqual([]);
        fireEvent.click(screen.getByRole("button", { name: "Import 2 parts" }));
        await waitFor(() => expect(fake.callsOf("library.import")).toEqual([{ path: "/home/me/Sonatina.mid", grid: 16, triplets: false, splitPoint: "C4" }]));
        expect(await screen.findByText(/Imported "Sonatina"/)).toBeTruthy();
        expect(screen.queryByRole("row", { name: /Flute/ })).toBeNull();
    });
    it("leaves out the parts that are not ticked", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        fireEvent.click(await screen.findByLabelText("Include Flute"));
        fireEvent.click(screen.getByRole("button", { name: "Import 1 part" }));
        await waitFor(() => expect(fake.callsOf("library.import")[0]).toEqual(expect.objectContaining({ exclude: ["P2"] })));
    });
    it("needs at least one part", async () => {
        show(midiBackend(), vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        fireEvent.click(await screen.findByLabelText("Include Flute"));
        fireEvent.click(screen.getByLabelText("Include Piano"));
        expect(screen.getByRole("button", { name: "Import 0 parts" }).disabled).toBe(true);
    });
    it("previews again when the hand split or grid changes", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await screen.findByRole("row", { name: /Flute/ });
        fireEvent.change(screen.getByLabelText("Split hands at"), { target: { value: "A3" } });
        fireEvent.change(screen.getByLabelText("Grid"), { target: { value: "8" } });
        fireEvent.click(screen.getByLabelText("Triplets"));
        await waitFor(() => expect(fake.callsOf("library.preview").at(-1)).toEqual({ path: "/home/me/Sonatina.mid", grid: 8, triplets: true, splitPoint: "A3" }));
    });
    it("starts the bars after an upbeat", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await screen.findByRole("row", { name: /Flute/ });
        const upbeat = screen.getByLabelText("Upbeat");
        expect([...upbeat.options].map((option) => option.textContent)).toEqual(["None", "½ beat", "1 beat", "1½ beats", "2 beats", "2½ beats"]);
        fireEvent.change(upbeat, { target: { value: "1/4" } });
        await waitFor(() => expect(fake.callsOf("library.preview").at(-1)).toEqual(expect.objectContaining({ pickup: "1/4" })));
        fireEvent.click(screen.getByRole("button", { name: "Import 2 parts" }));
        await waitFor(() => expect(fake.callsOf("library.import")[0]).toEqual(expect.objectContaining({ pickup: "1/4" })));
    });
    it("imports with the chosen title and key", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await screen.findByRole("row", { name: /Flute/ });
        const title = screen.getByLabelText("Title");
        expect(title.value).toBe("Sonatina");
        fireEvent.change(title, { target: { value: "Little sonata" } });
        fireEvent.change(screen.getByLabelText("Key"), { target: { value: "Gm" } });
        await waitFor(() => expect(fake.callsOf("library.preview").at(-1)).toEqual(expect.objectContaining({ key: "Gm" })));
        expect(fake.callsOf("library.preview").at(-1)).not.toHaveProperty("title");
        fireEvent.click(screen.getByRole("button", { name: "Import 2 parts" }));
        await waitFor(() => expect(fake.callsOf("library.import")[0]).toEqual(expect.objectContaining({ title: "Little sonata", key: "Gm" })));
    });
    it("cancels a MIDI import", async () => {
        const fake = midiBackend();
        show(fake, vi.fn(async () => "/home/me/Sonatina.mid"));
        await screen.findByText(/No songs yet/);
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await screen.findByRole("row", { name: /Flute/ });
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByRole("row", { name: /Flute/ })).toBeNull();
        expect(fake.callsOf("library.import")).toEqual([]);
    });
    it("does nothing when no file is chosen", async () => {
        const fake = backend();
        show(fake);
        await screen.findByText("Simple Melody");
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        await act(async () => undefined);
        expect(fake.callsOf("library.import")).toEqual([]);
    });
    it("explains a file it cannot import", async () => {
        const fake = backend().fail("library.preview", -32003, "broken.mid: not a readable MIDI file");
        show(fake, vi.fn(async () => "/home/me/broken.mid"));
        await screen.findByText("Simple Melody");
        fireEvent.click(screen.getByRole("button", { name: "Import…" }));
        expect((await screen.findByRole("alert")).textContent).toContain("not a readable MIDI file");
    });
    it("shows the sheet music of the opened song when asked", async () => {
        const fake = backend().answer("library.musicXml", () => ({ xml: "<score-partwise>melody</score-partwise>" }));
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        await screen.findByText("G major");
        expect(screen.queryByLabelText("Sheet music")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Show sheet music" }));
        expect(await screen.findByLabelText("Sheet music")).toBeTruthy();
        expect(fake.callsOf("library.musicXml")).toEqual([{ id: "simple-melody" }]);
        await waitFor(() => expect(osmdInstances.at(-1)?.loaded).toBe("<score-partwise>melody</score-partwise>"));
    });
    it("lists your recent sessions of the opened song", async () => {
        const fake = backend().answer("progress.history", () => ({
            sessions: [
                { finishedAt: "2026-11-27T18:00:00Z", exercise: "song", songId: "simple-melody", hands: "right", mode: "wait",
                    tempo: 70, tempoPercent: 75, fromBar: 1, toBar: 4, accuracyPercent: 81, timed: false, completedTargets: 20,
                    wrongKeys: 5, perfect: 0, good: 0, ok: 0, missed: 0, elapsedMs: 50000, passes: [], mistakesByBar: {} },
                { finishedAt: "2026-11-28T09:00:00Z", exercise: "song", songId: "simple-melody", hands: "both", mode: "tempo",
                    tempo: 96, tempoPercent: 100, fromBar: 1, toBar: 8, accuracyPercent: 93, timed: true, completedTargets: 40,
                    wrongKeys: 1, perfect: 20, good: 10, ok: 5, missed: 3, elapsedMs: 60000, passes: [], mistakesByBar: {} },
            ],
        }));
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        const rows = await screen.findAllByRole("row", { name: /%/ });
        expect(rows[0].textContent).toContain("93%");
        expect(rows[0].textContent).toContain("Both hands");
        expect(rows[1].textContent).toContain("Bars 1–4");
        expect(fake.callsOf("progress.history")).toEqual([{ songId: "simple-melody" }]);
    });
    it("practises the opened song", async () => {
        const onPractise = vi.fn();
        show(backend(), undefined, onPractise);
        fireEvent.click(await screen.findByText("Simple Melody"));
        await screen.findByText("G major");
        fireEvent.click(screen.getByRole("button", { name: "Practise" }));
        expect(onPractise).toHaveBeenCalledWith(expect.objectContaining({ id: "simple-melody", key: "G major" }));
    });
    it("changes a song's key", async () => {
        const fake = backend().answer("library.changeKey", () => MELODY);
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        await screen.findByText("G major");
        fireEvent.click(screen.getByRole("button", { name: "Change key" }));
        const key = screen.getByLabelText("New key");
        expect(key.value).toBe("G");
        fireEvent.change(key, { target: { value: "Em" } });
        expect(screen.getByText(/same notes/i)).toBeTruthy();
        fireEvent.change(key, { target: { value: "F" } });
        expect(screen.getByText(/down 2 semitones/i)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Change" }));
        await waitFor(() => expect(fake.callsOf("library.changeKey")).toEqual([{ id: "simple-melody", key: "F" }]));
        await waitFor(() => expect(fake.callsOf("library.open")).toHaveLength(2));
    });
    it("renames a song", async () => {
        const fake = backend().answer("library.rename", (params) => ({ ...MELODY, title: params.title }));
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        await screen.findByText("G major");
        fireEvent.click(screen.getByRole("button", { name: "Rename" }));
        const title = screen.getByLabelText("New title");
        expect(title.value).toBe("Simple Melody");
        fireEvent.change(title, { target: { value: "Tiny Tune" } });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        await waitFor(() => expect(fake.callsOf("library.rename")).toEqual([{ id: "simple-melody", title: "Tiny Tune" }]));
        await waitFor(() => expect(fake.callsOf("library.list")).toHaveLength(2));
        expect(screen.queryByLabelText("New title")).toBeNull();
    });
    it("deletes a song after asking", async () => {
        const fake = backend();
        const confirm = vi.fn(() => true);
        vi.stubGlobal("confirm", confirm);
        show(fake);
        fireEvent.click(await screen.findByText("Simple Melody"));
        await screen.findByText("G major");
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        await waitFor(() => expect(fake.callsOf("library.delete")).toEqual([{ id: "simple-melody" }]));
        expect(confirm).toHaveBeenCalled();
        vi.unstubAllGlobals();
    });
});
