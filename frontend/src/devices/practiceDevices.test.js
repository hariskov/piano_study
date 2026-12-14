import { describe, expect, it } from "vitest";
import { COMPUTER_SPEAKERS, VIRTUAL_KEYBOARD, practiceDevices } from "./practiceDevices";
const PIANO = "jdk:Piano";
const plugged = { inputs: [PIANO, VIRTUAL_KEYBOARD], outputs: [PIANO, COMPUTER_SPEAKERS] };
const unplugged = { inputs: [VIRTUAL_KEYBOARD], outputs: [COMPUTER_SPEAKERS] };
describe("practiceDevices", () => {
    it("uses the chosen piano when it is connected", () => {
        expect(practiceDevices({ input: PIANO, output: PIANO }, plugged)).toEqual({ input: PIANO, output: PIANO });
    });
    it("uses the computer keyboard and speakers when no piano is connected", () => {
        expect(practiceDevices({}, unplugged)).toEqual({
            input: VIRTUAL_KEYBOARD,
            output: COMPUTER_SPEAKERS,
            notice: "No piano is connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.",
        });
    });
    it("uses a connected piano when none was chosen", () => {
        expect(practiceDevices({}, plugged)).toEqual({ input: PIANO, output: COMPUTER_SPEAKERS });
    });
    it("prefers a connected piano to the computer keyboard", () => {
        expect(practiceDevices({ input: VIRTUAL_KEYBOARD, output: COMPUTER_SPEAKERS }, plugged)).toEqual({ input: PIANO, output: COMPUTER_SPEAKERS });
    });
    it("uses another connected piano when the chosen one isn't connected", () => {
        const other = { inputs: ["jdk:Other", VIRTUAL_KEYBOARD], outputs: [COMPUTER_SPEAKERS] };
        expect(practiceDevices({ input: PIANO, output: COMPUTER_SPEAKERS }, other)).toEqual({ input: "jdk:Other", output: COMPUTER_SPEAKERS });
    });
    it("uses the computer keyboard when the chosen piano isn't connected", () => {
        expect(practiceDevices({ input: PIANO, output: COMPUTER_SPEAKERS }, unplugged)).toEqual({
            input: VIRTUAL_KEYBOARD,
            output: COMPUTER_SPEAKERS,
            notice: "No piano is connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.",
        });
    });
    it("plays the sounds on the computer when the chosen output isn't connected", () => {
        expect(practiceDevices({ input: PIANO, output: PIANO }, { inputs: [PIANO, VIRTUAL_KEYBOARD], outputs: [COMPUTER_SPEAKERS] })).toEqual({
            input: PIANO,
            output: COMPUTER_SPEAKERS,
            notice: "The sound output isn't connected, so the sounds play on the computer.",
        });
    });
    it("says both when the unplugged piano was the input and the output", () => {
        expect(practiceDevices({ input: PIANO, output: PIANO }, unplugged).notice).toBe("No piano is connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen. " +
            "The sound output isn't connected, so the sounds play on the computer.");
    });
    it("has no output when the computer has no synthesizer either", () => {
        expect(practiceDevices({ input: PIANO, output: PIANO }, { inputs: [PIANO], outputs: [] })).toEqual({ input: PIANO, output: undefined });
    });
});
