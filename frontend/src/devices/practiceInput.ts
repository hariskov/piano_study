export const VIRTUAL_KEYBOARD = "virtual:keyboard";

export interface PracticeInput {
  input: string;
  notice?: string;
}

// The computer keyboard is always there, so practice never has to stop for a missing piano.
export function practiceInput(saved: string | undefined, connected: readonly string[]): PracticeInput {
  if (saved === undefined) {
    return {
      input: VIRTUAL_KEYBOARD,
      notice: "No piano is chosen yet, so you play with the computer keyboard or the mouse. Choose your piano on the Devices screen.",
    };
  }
  if (saved !== VIRTUAL_KEYBOARD && !connected.includes(saved)) {
    return {
      input: VIRTUAL_KEYBOARD,
      notice: "The piano isn't connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.",
    };
  }
  return { input: saved };
}
