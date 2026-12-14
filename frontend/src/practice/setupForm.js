import { applyLevel } from "./levels";
const DEFAULT_TEMPO = 90;
export function savedTempo(settings, mode) {
    return settings.tempos[mode] ?? DEFAULT_TEMPO;
}
export function defaultSetup(settings) {
    const easiest = applyLevel(baseSetup(settings), 0);
    return { ...easiest, tempo: settings.tempos.wait ?? easiest.tempo };
}
function baseSetup(settings) {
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
export function toStartParams(setup, input, output) {
    const guess = setup.exercise === "guess";
    const params = {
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
