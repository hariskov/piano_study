package bg.petarh.piano.api.session;

import bg.petarh.piano.model.pitch.Pitch;

import java.util.Map;

/** A chord target's name and its notes spelled as the chord spells them. */
record ChordDescription(String name, Map<Pitch, String> noteNames) {
}
