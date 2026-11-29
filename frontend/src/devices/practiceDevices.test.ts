import { describe, expect, it } from "vitest";
import { COMPUTER_SPEAKERS, VIRTUAL_KEYBOARD, practiceDevices } from "./practiceDevices";

const PIANO = "jdk:Piano";
const plugged = { inputs: [PIANO, VIRTUAL_KEYBOARD], outputs: [PIANO, COMPUTER_SPEAKERS] };
const unplugged = { inputs: [VIRTUAL_KEYBOARD], outputs: [COMPUTER_SPEAKERS] };

describe("practiceDevices", () => {
  it("uses the chosen piano when it is connected", () => {
    expect(practiceDevices({ input: PIANO, output: PIANO }, plugged)).toEqual({ input: PIANO, output: PIANO });
  });

  it("uses the computer keyboard and speakers when no device is chosen", () => {
    expect(practiceDevices({}, plugged)).toEqual({
      input: VIRTUAL_KEYBOARD,
      output: COMPUTER_SPEAKERS,
      notice: "No piano is chosen yet, so you play with the computer keyboard or the mouse. Choose your piano on the Devices screen.",
    });
  });

  it("uses the computer keyboard when the chosen piano isn't connected", () => {
    expect(practiceDevices({ input: PIANO, output: COMPUTER_SPEAKERS }, unplugged)).toEqual({
      input: VIRTUAL_KEYBOARD,
      output: COMPUTER_SPEAKERS,
      notice: "The piano isn't connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.",
    });
  });

  it("plays the sounds on the computer when the chosen output isn't connected", () => {
    expect(practiceDevices({ input: VIRTUAL_KEYBOARD, output: PIANO }, unplugged)).toEqual({
      input: VIRTUAL_KEYBOARD,
      output: COMPUTER_SPEAKERS,
      notice: "The sound output isn't connected, so the sounds play on the computer.",
    });
  });

  it("says both when the unplugged piano was the input and the output", () => {
    expect(practiceDevices({ input: PIANO, output: PIANO }, unplugged).notice).toBe(
      "The piano isn't connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen. " +
        "The sound output isn't connected, so the sounds play on the computer.",
    );
  });

  it("has no output when the computer has no synthesizer either", () => {
    expect(practiceDevices({ input: VIRTUAL_KEYBOARD, output: PIANO }, { inputs: [VIRTUAL_KEYBOARD], outputs: [] })).toEqual({
      input: VIRTUAL_KEYBOARD,
      output: undefined,
    });
  });

  it("never needs a notice for the computer keyboard itself", () => {
    expect(practiceDevices({ input: VIRTUAL_KEYBOARD, output: COMPUTER_SPEAKERS }, unplugged)).toEqual({
      input: VIRTUAL_KEYBOARD,
      output: COMPUTER_SPEAKERS,
    });
  });
});
