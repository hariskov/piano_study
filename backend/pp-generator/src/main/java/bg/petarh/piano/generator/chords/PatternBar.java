package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.Chord;

import java.util.List;

/** One bar of a left-hand pattern on {@code chord}, the bar's chord, with its Roman numeral. */
public record PatternBar(Chord chord, String degree, List<PatternEvent> events) {

    public PatternBar {
        events = List.copyOf(events);
    }
}
