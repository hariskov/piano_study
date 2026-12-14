import { jsx as _jsx } from "react/jsx-runtime";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SetupScreen } from "./SetupScreen";
import { BackendContext } from "../app/backendContext";
import { FakeBackend } from "../testing/fakeBackend";
import { defaultSetup } from "./setupForm";
function show(fake, onStart = vi.fn(), onChooseDevice = vi.fn(), previous) {
    render(_jsx(BackendContext.Provider, { value: fake.client, children: _jsx(SetupScreen, { onStart: onStart, onChooseDevice: onChooseDevice, previous: previous }) }));
    return { onStart, onChooseDevice };
}
function backend(input, connected = ["jdk:Piano", "virtual:keyboard"], output = "jdk:Gervill") {
    return new FakeBackend()
        .answer("devices.list", () => ({
        inputs: connected.map((id) => ({ id, name: id, description: id })),
        outputs: [{ id: "jdk:Gervill", name: "Gervill", description: "Synth" }],
    }))
        .answer("settings.get", () => ({
        input,
        output,
        keyboards: {},
        tempos: { wait: 70, tempo: 100 },
        latencyOffsetMs: 0,
        instrument: 0,
        keySound: false,
        hidden: [],
    }));
}
describe("SetupScreen", () => {
    it("practises with the computer keyboard when no piano is connected", async () => {
        const { onStart } = show(backend(undefined, ["virtual:keyboard"]));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.getByText(/No piano is connected/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ input: "virtual:keyboard" }), expect.anything());
    });
    it("practises with the connected piano even when the computer keyboard was chosen", async () => {
        const { onStart } = show(backend("virtual:keyboard"));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.queryByText(/No piano is connected/)).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ input: "jdk:Piano" }), expect.anything());
    });
    it("plays the metronome on the computer when the piano chosen as output isn't connected", async () => {
        const { onStart } = show(backend("jdk:Piano", ["virtual:keyboard"], "jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.getByText(/the sounds play on the computer/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ metronome: "jdk:Gervill" }), expect.anything());
    });
    it("uses the saved tempo of the chosen mode", async () => {
        show(backend("jdk:Piano"));
        const tempo = (await screen.findByLabelText("Tempo in BPM"));
        expect(tempo.value).toBe("70");
        fireEvent.click(screen.getByLabelText("Tempo mode"));
        expect(screen.getByLabelText("Tempo in BPM").value).toBe("100");
    });
    it("puts the choice between random notes and chords above the settings", async () => {
        show(backend("jdk:Piano"));
        const tabs = await screen.findByRole("tablist", { name: "Exercise" });
        expect(tabs.closest(".card")).toBeNull();
        expect(tabs.compareDocumentPosition(screen.getByLabelText("Hands")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    it("shows chord options only for chords", async () => {
        show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.queryByLabelText("Dominant 7th")).toBeNull();
        fireEvent.click(screen.getByLabelText("Chords"));
        expect(screen.getByLabelText("Dominant 7th")).toBeTruthy();
        expect(screen.getByLabelText("Show").value).toBe("both");
        expect(screen.queryByLabelText("Pattern")).toBeNull();
    });
    it("starts with the chosen settings", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.change(screen.getByLabelText("Pattern"), { target: { value: "3" } });
        fireEvent.change(screen.getByLabelText("Hands"), { target: { value: "both" } });
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ input: "jdk:Piano", level: 3, hands: "both", tempo: 70, metronome: "jdk:Gervill" }), expect.objectContaining({ level: 3, hands: "both" }));
    });
    it("shows the notes on the staff unless note lanes are chosen", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.getByLabelText("Display").value).toBe("staff");
        fireEvent.change(screen.getByLabelText("Display"), { target: { value: "lanes" } });
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ display: "lanes" }));
    });
    it("plays over the whole piano when 88 keys is chosen", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.change(screen.getByLabelText("Range"), { target: { value: "A0-C8" } });
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ range: "A0-C8" }), expect.anything());
    });
    it("starts at level 0 with a few neighbouring notes", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        expect(screen.getByLabelText("Level").value).toBe("0");
        expect(screen.getByText("very easy")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ level: 1, range: "C4-G4", notes: 10 }), expect.anything());
    });
    it("fills in the settings of the chosen level", async () => {
        show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.change(screen.getByLabelText("Level"), { target: { value: "8" } });
        expect(screen.getByText("hard")).toBeTruthy();
        expect(screen.getByLabelText("Hands").value).toBe("both");
        expect(screen.getByLabelText("Tempo in BPM").value).toBe("100");
        expect(screen.getByLabelText("Sharps and flats").checked).toBe(true);
    });
    it("gives chords the settings of the same level", async () => {
        show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.change(screen.getByLabelText("Level"), { target: { value: "3" } });
        fireEvent.click(screen.getByLabelText("Chords"));
        expect(screen.getByLabelText("Minor").checked).toBe(true);
        expect(screen.getByLabelText("Diminished").checked).toBe(false);
        expect(screen.getByLabelText("1st inversion").checked).toBe(true);
        expect(screen.getByLabelText("2nd inversion").checked).toBe(false);
    });
    it("starts from the previous setup when there is one", async () => {
        const previous = { ...defaultSetup({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }), countIn: 0, notes: 7 };
        show(backend("jdk:Piano"), vi.fn(), vi.fn(), previous);
        expect((await screen.findByLabelText("Count-in")).value).toBe("0");
        expect(screen.getByLabelText("Number of notes").value).toBe("7");
    });
    it("starts Guess the note with its own levels and the sound output", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.click(screen.getByLabelText("Guess the note"));
        expect(screen.queryByLabelText("Tempo in BPM")).toBeNull();
        expect(screen.queryByText("Metronome")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ exercise: "random", playTargets: true, playback: "jdk:Gervill", range: "C4-E4" }), expect.objectContaining({ exercise: "guess" }));
    });
    it("offers more chord types, each with its notes in C", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.click(screen.getByLabelText("Chords"));
        expect(screen.getByLabelText("6th").closest("label")?.textContent).toContain("C E G A");
        fireEvent.click(screen.getByLabelText("6th"));
        fireEvent.click(screen.getByLabelText("Power chord"));
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart.mock.lastCall?.[0].chordTypes).toEqual(expect.arrayContaining(["maj", "6", "5"]));
    });
    it("practises a chord style, explaining its progression", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.click(screen.getByLabelText("Chords"));
        expect(screen.getByLabelText("Style").value).toBe("");
        fireEvent.change(screen.getByLabelText("Style"), { target: { value: "blues" } });
        expect(screen.getByText(/12-bar blues/)).toBeTruthy();
        expect(screen.queryByLabelText("Major")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ exercise: "chords", progression: "blues" }), expect.anything());
    });
    it("offers left-hand patterns for a style, marking the ones that suit it", async () => {
        const { onStart } = show(backend("jdk:Piano"));
        await screen.findByLabelText("Tempo in BPM");
        fireEvent.click(screen.getByLabelText("Chords"));
        fireEvent.change(screen.getByLabelText("Style"), { target: { value: "ragtime" } });
        const leftHand = screen.getByLabelText("Left hand");
        expect(leftHand.value).toBe("");
        expect([...leftHand.options].find((option) => option.value === "stride")?.textContent).toContain("suits this style");
        fireEvent.change(leftHand, { target: { value: "stride" } });
        expect(screen.getByText(/oom-pah/)).toBeTruthy();
        expect(screen.getByLabelText("Hands").value).toBe("left");
        fireEvent.click(screen.getByRole("button", { name: "Start" }));
        expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ progression: "ragtime", pattern: "stride", hands: "left" }), expect.anything());
    });
});
