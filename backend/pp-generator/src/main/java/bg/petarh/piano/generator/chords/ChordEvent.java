package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.Chord;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.time.Fraction;

import java.util.List;
import java.util.Optional;

/** {@code degree} is the chord's Roman numeral in the key when it comes from a style's progression. */
public record ChordEvent(Chord chord, Fraction start, Fraction duration, Hand hand, Optional<String> degree) {

    public ChordEvent(Chord chord, Fraction start, Fraction duration, Hand hand) {
        this(chord, start, duration, hand, Optional.empty());
    }

    public List<NoteEvent> notes() {
        return chord.pitches().stream().map(pitch -> new NoteEvent(pitch, start, duration, hand)).toList();
    }
}
