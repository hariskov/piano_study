package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.ChordType;

import java.util.Arrays;
import java.util.List;

import static bg.petarh.piano.model.chord.ChordType.DOMINANT_SEVENTH;
import static bg.petarh.piano.model.chord.ChordType.MAJOR;
import static bg.petarh.piano.model.chord.ChordType.MAJOR_SEVENTH;
import static bg.petarh.piano.model.chord.ChordType.MINOR;
import static bg.petarh.piano.model.chord.ChordType.MINOR_SEVENTH;
import static bg.petarh.piano.model.chord.ChordType.POWER;
import static bg.petarh.piano.model.chord.ChordType.SIXTH;

/** The chord progressions that give a style its sound, one chord per bar, in Roman numerals of the key. */
public enum Progression {
    POP("pop", step(0, MAJOR, "I"), step(7, MAJOR, "V"), step(9, MINOR, "vi"), step(5, MAJOR, "IV")),
    ROCK("rock", step(0, POWER, "I5"), step(5, POWER, "IV5"), step(7, POWER, "V5"), step(5, POWER, "IV5")),
    FIFTIES("fifties", step(0, MAJOR, "I"), step(9, MINOR, "vi"), step(5, MAJOR, "IV"), step(7, MAJOR, "V")),
    BLUES("blues", twelveBars(DOMINANT_SEVENTH, "7")),
    JAZZ("jazz", step(2, MINOR_SEVENTH, "ii7"), step(7, DOMINANT_SEVENTH, "V7"), step(0, MAJOR_SEVENTH, "Imaj7"),
            step(0, MAJOR_SEVENTH, "Imaj7")),
    RAGTIME("ragtime", step(0, MAJOR, "I"), step(9, DOMINANT_SEVENTH, "VI7"), step(2, DOMINANT_SEVENTH, "II7"),
            step(7, DOMINANT_SEVENTH, "V7")),
    BOOGIE_WOOGIE("boogie", twelveBars(SIXTH, "6"));

    public record Step(int semitonesAboveTonic, ChordType type, String degree) {
    }

    private static final int TONIC = 0;
    private static final int SUBDOMINANT = 5;
    private static final int DOMINANT = 7;

    private final String code;
    private final List<Step> steps;

    Progression(String code, Step... steps) {
        this.code = code;
        this.steps = List.of(steps);
    }

    public static Progression forCode(String code) {
        return Arrays.stream(values()).filter(style -> style.code.equals(code)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown style: " + code));
    }

    public String code() {
        return code;
    }

    public List<Step> steps() {
        return steps;
    }

    private static Step step(int semitonesAboveTonic, ChordType type, String degree) {
        return new Step(semitonesAboveTonic, type, degree);
    }

    // The 12-bar blues: I I I I | IV IV I I | V IV I V. Boogie-woogie plays it with 6th chords, ending on V7.
    private static Step[] twelveBars(ChordType type, String suffix) {
        Step one = step(TONIC, type, "I" + suffix);
        Step four = step(SUBDOMINANT, type, "IV" + suffix);
        Step five = step(DOMINANT, DOMINANT_SEVENTH, "V7");
        return new Step[] {one, one, one, one, four, four, one, one, five, four, one, five};
    }
}
