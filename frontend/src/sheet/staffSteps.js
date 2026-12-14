const LETTERS = [0, 2, 4, 5, 7, 9, 11];
// A black key is read as the sharp of the white key below it.
const STEP_OF_SEMITONE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
// The steps of the notes the G, F and C clefs name: G4, F3 and middle C.
const CLEF_STEPS = [39, 31, 35];
function stepOfWritten(written) {
    return (written.octave + 1) * 7 + LETTERS.indexOf(written.letter);
}
function stepOfKey(midi) {
    return Math.floor(midi / 12) * 7 + STEP_OF_SEMITONE[midi % 12];
}
export function staffStepsBetween(written, midi) {
    return stepOfKey(midi) - stepOfWritten(written);
}
export function ledgerLines(written, clef, midi) {
    const clefStep = CLEF_STEPS[clef.sign];
    if (clefStep === undefined) {
        return [];
    }
    const bottom = clefStep - (clef.line - 1) * 2;
    const top = bottom + 8;
    const key = stepOfKey(midi);
    const lines = [];
    for (let line = bottom - 2; line >= key; line -= 2) {
        lines.push(line);
    }
    for (let line = top + 2; line <= key; line += 2) {
        lines.push(line);
    }
    const from = stepOfWritten(written);
    return lines.map((line) => line - from);
}
