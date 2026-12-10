import type { ChordLabels } from "./chordLabel";
import { applyLevel } from "./levels";
import type { SessionStartParams, SettingsView } from "../api/protocol";

export type Exercise = "random" | "chords" | "guess";
export type Mode = "wait" | "tempo";
export type Hands = "right" | "left" | "both";
export type NoteValue = "whole" | "half" | "quarter" | "eighth";
export type Display = "staff" | "lanes";

export interface Setup {
  exercise: Exercise;
  mode: Mode;
  tempo: number;
  hands: Hands;
  level: number;
  key: string;
  noteValue: NoteValue;
  time: string;
  notes: number;
  endless: boolean;
  countIn: number;
  metronome: boolean;
  accidentals: boolean;
  mixed: boolean;
  chordTypes: string[];
  inversions: number[];
  chordLabels: ChordLabels;
  display: Display;
  range: string;
  difficulty: number;
  style: string;
  pattern: string;
}

const DEFAULT_TEMPO = 90;

export function savedTempo(settings: SettingsView, mode: Mode): number {
  return settings.tempos[mode] ?? DEFAULT_TEMPO;
}

export function defaultSetup(settings: SettingsView): Setup {
  const easiest = applyLevel(baseSetup(settings), 0);
  return { ...easiest, tempo: settings.tempos.wait ?? easiest.tempo };
}

function baseSetup(settings: SettingsView): Setup {
  return {
    exercise: "random",
    mode: "wait",
    tempo: savedTempo(settings, "wait"),
    hands: "right",
    level: 1,
    key: "C",
    noteValue: "quarter",
    time: "4/4",
    notes: 50,
    endless: false,
    countIn: 1,
    metronome: true,
    accidentals: false,
    mixed: false,
    chordTypes: ["maj", "min"],
    inversions: [0],
    chordLabels: "both",
    display: "staff",
    range: "",
    difficulty: 0,
    style: "",
    pattern: "",
  };
}

export function toStartParams(setup: Setup, input: string, output: string | undefined): SessionStartParams {
  const guess = setup.exercise === "guess";
  const params: SessionStartParams = {
    input,
    exercise: guess ? "random" : setup.exercise,
    mode: guess ? "wait" : setup.mode,
    tempo: setup.tempo,
    key: setup.key,
    hands: setup.hands,
    noteValue: setup.noteValue,
    time: setup.time,
    notes: setup.endless ? 0 : setup.notes,
    countIn: setup.countIn,
  };
  // Guess the note waits for each note, so a metronome would only get in the way of listening.
  if (setup.metronome && output !== undefined && !guess) {
    params.metronome = output;
  }
  if (output !== undefined) {
    params.keysOutput = output;
  }
  if (setup.range.trim() !== "") {
    params.range = setup.range.trim();
  }
  if (guess) {
    const notes = { ...params, level: setup.level, accidentals: setup.accidentals, mixed: setup.mixed, playTargets: true };
    return output === undefined ? notes : { ...notes, playback: output };
  }
  if (setup.exercise === "random") {
    return { ...params, level: setup.level, accidentals: setup.accidentals, mixed: setup.mixed };
  }
  if (setup.style !== "" && setup.pattern !== "") {
    // The patterns are left-hand parts in 4/4; with both hands the right hand plays the chords over them.
    return { ...params, progression: setup.style, pattern: setup.pattern, hands: setup.hands === "both" ? "both" : "left", time: "4/4" };
  }
  if (setup.style !== "") {
    return { ...params, progression: setup.style };
  }
  return { ...params, chordTypes: setup.chordTypes, inversions: setup.inversions };
}
