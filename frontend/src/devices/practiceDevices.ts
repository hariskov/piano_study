export const VIRTUAL_KEYBOARD = "virtual:keyboard";
export const COMPUTER_SPEAKERS = "jdk:Gervill";

export interface PracticeDevices {
  input: string;
  output?: string;
  notice?: string;
}

interface Saved {
  input?: string;
  output?: string;
}

interface Connected {
  inputs: readonly string[];
  outputs: readonly string[];
}

// A connected piano always wins; the computer keyboard and speakers are always there, so practice never has to stop for a missing piano.
export function practiceDevices(saved: Saved, connected: Connected): PracticeDevices {
  const notices: string[] = [];
  const pianos = connected.inputs.filter((id) => id !== VIRTUAL_KEYBOARD);
  const input = saved.input !== undefined && pianos.includes(saved.input) ? saved.input : (pianos[0] ?? VIRTUAL_KEYBOARD);
  if (input === VIRTUAL_KEYBOARD) {
    notices.push("No piano is connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.");
  }
  const speakers = connected.outputs.includes(COMPUTER_SPEAKERS) ? COMPUTER_SPEAKERS : undefined;
  let output = saved.output;
  if (output === undefined) {
    output = speakers;
  } else if (!connected.outputs.includes(output)) {
    output = speakers;
    if (speakers) {
      notices.push("The sound output isn't connected, so the sounds play on the computer.");
    }
  }
  return notices.length === 0 ? { input, output } : { input, output, notice: notices.join(" ") };
}
