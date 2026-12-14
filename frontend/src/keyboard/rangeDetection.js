import { pitchName } from "../music/pitch";
export const START_DETECTION = { step: "lowest" };
export function detectStep(detection, midi) {
    switch (detection.step) {
        case "lowest":
            return { step: "highest", first: midi };
        case "highest":
            if (midi === detection.first) {
                return detection;
            }
            return {
                step: "done",
                range: `${pitchName(Math.min(midi, detection.first))}-${pitchName(Math.max(midi, detection.first))}`,
            };
        case "done":
            return detection;
    }
}
