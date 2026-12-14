import { midiOf } from "../music/pitch";
const HISTORY_LENGTH = 12;
export const initialPractice = {
    state: "STARTING",
    targetMissed: false,
    history: [],
    pressed: new Set(),
    marks: new Map(),
    wrongKeys: 0,
    beat: { count: 0, accent: false },
    inputLost: false,
};
export function practiceReducer(current, action) {
    switch (action.event) {
        case "session.state":
            return { ...current, state: action.params.state };
        case "session.target":
            return { ...finishTarget(current), target: action.params, targetMissed: false };
        case "eval":
            return evaluated(current, action.params);
        case "input": {
            const { midi, type } = action.params;
            if (midi === undefined) {
                return current;
            }
            const pressed = new Set(current.pressed);
            const marks = new Map(current.marks);
            if (type === "NOTE_ON") {
                pressed.add(midi);
            }
            else {
                pressed.delete(midi);
                marks.delete(midi);
            }
            return { ...current, pressed, marks };
        }
        case "beat":
            return { ...current, beat: { count: current.beat.count + 1, accent: action.params.accent } };
        case "session.inputLost":
            return { ...current, inputLost: true };
        case "session.inputRestored":
            return { ...current, inputLost: false };
        case "session.summary":
            return { ...finishTarget(current), target: undefined, summary: action.params };
    }
}
function evaluated(current, evaluation) {
    const midi = evaluation.pitch === undefined ? undefined : midiOf(evaluation.pitch);
    switch (evaluation.result) {
        case "CORRECT":
            return { ...current, marks: marked(current.marks, midi, "correct") };
        case "TIMED":
            return {
                ...current,
                marks: marked(current.marks, midi, "correct"),
                lastGrade: { grade: evaluation.grade ?? "", offsetMs: evaluation.offsetMs ?? 0 },
            };
        case "WRONG":
            return { ...current, marks: marked(current.marks, midi, "wrong"), wrongKeys: current.wrongKeys + 1 };
        case "MISSED":
            return { ...current, targetMissed: true };
        default:
            return current;
    }
}
function marked(marks, midi, mark) {
    if (midi === undefined) {
        return marks;
    }
    return new Map(marks).set(midi, mark);
}
function finishTarget(current) {
    if (current.target === undefined) {
        return current;
    }
    const played = { target: current.target, result: current.targetMissed ? "missed" : "correct" };
    return { ...current, history: [...current.history, played].slice(-HISTORY_LENGTH) };
}
