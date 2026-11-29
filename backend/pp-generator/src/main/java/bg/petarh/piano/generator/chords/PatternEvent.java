package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.time.Fraction;

import java.util.List;

public record PatternEvent(Fraction start, List<NoteEvent> notes) {

    public PatternEvent {
        notes = List.copyOf(notes);
    }
}
