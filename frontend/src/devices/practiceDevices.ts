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

// The computer keyboard and speakers are always there, so practice never has to stop for a missing piano.
export function practiceDevices(saved: Saved, connected: Connected): PracticeDevices {
  const notices: string[] = [];
  let input = saved.input ?? VIRTUAL_KEYBOARD;
  if (saved.input === undefined) {
    notices.push("No piano is chosen yet, so you play with the computer keyboard or the mouse. Choose your piano on the Devices screen.");
  } else if (input !== VIRTUAL_KEYBOARD && !connected.inputs.includes(input)) {
    input = VIRTUAL_KEYBOARD;
    notices.push("The piano isn't connected, so you play with the computer keyboard or the mouse. Plug it in and press Rescan on the Devices screen.");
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
