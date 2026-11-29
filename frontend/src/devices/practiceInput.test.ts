import { describe, expect, it } from "vitest";
import { VIRTUAL_KEYBOARD, practiceInput } from "./practiceInput";

describe("practiceInput", () => {
  it("uses the chosen piano when it is connected", () => {
    expect(practiceInput("jdk:Piano", ["jdk:Piano", VIRTUAL_KEYBOARD])).toEqual({ input: "jdk:Piano" });
  });

  it("uses the computer keyboard when no device is chosen", () => {
    expect(practiceInput(undefined, ["jdk:Piano", VIRTUAL_KEYBOARD])).toEqual({
      input: VIRTUAL_KEYBOARD,
      notice: "No piano is chosen yet, so you play with the computer keyboard or the mouse. Choose your piano on the Devices screen.",
    });
  });

  it("uses the computer keyboard when the chosen piano isn't connected", () => {
    expect(practiceInput("jdk:Piano", [VIRTUAL_KEYBOARD])).toEqual({
      input: VIRTUAL_KEYBOARD,
      notice: "The piano isn't connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.",
    });
  });

  it("never needs a notice for the computer keyboard itself", () => {
    expect(practiceInput(VIRTUAL_KEYBOARD, [VIRTUAL_KEYBOARD])).toEqual({ input: VIRTUAL_KEYBOARD });
  });
});
