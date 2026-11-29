package bg.petarh.piano.generator.chords;

import java.util.Arrays;
import java.util.List;

/** Left-hand patterns that make a style sound like itself, in 4/4, played on each bar's chord. */
public enum BassPattern {
    BOOGIE("boogie", eighth(0, fixed(0)), eighth(1, fixed(4)), eighth(2, fixed(7)), eighth(3, fixed(9)),
            eighth(4, fixed(10)), eighth(5, fixed(9)), eighth(6, fixed(7)), eighth(7, fixed(4))),
    SHUFFLE("shuffle", quarter(0, fixed(0, 7)), quarter(1, fixed(0, 9)), quarter(2, fixed(0, 10)), quarter(3, fixed(0, 9))),
    STRIDE("stride", quarter(0, fixed(0)), quarter(1, chord()), quarter(2, fixed(7)), quarter(3, chord())),
    ALBERTI("alberti", eighth(0, tone(0)), eighth(1, tone(2)), eighth(2, tone(1)), eighth(3, tone(2)),
            eighth(4, tone(0)), eighth(5, tone(2)), eighth(6, tone(1)), eighth(7, tone(2))),
    ROOT_FIFTH("rootfifth", half(0, fixed(0)), half(1, fixed(7)));

    /** What a step plays: semitones above the bar's root, one of the chord's own notes, or the whole chord. */
    public sealed interface Notes {
    }

    public record Fixed(List<Integer> semitones) implements Notes {
    }

    public record Tone(int index) implements Notes {
    }

    public record WholeChord() implements Notes {
    }

    /** A step starts {@code start} eighths into the bar and lasts {@code length} eighths. */
    public record Step(int start, int length, Notes notes) {
    }

    private final String code;
    private final List<Step> steps;

    BassPattern(String code, Step... steps) {
        this.code = code;
        this.steps = List.of(steps);
    }

    public static BassPattern forCode(String code) {
        return Arrays.stream(values()).filter(pattern -> pattern.code.equals(code)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown left-hand pattern: " + code));
    }

    public String code() {
        return code;
    }

    public List<Step> steps() {
        return steps;
    }

    private static Step eighth(int index, Notes notes) {
        return new Step(index, 1, notes);
    }

    private static Step quarter(int index, Notes notes) {
        return new Step(index * 2, 2, notes);
    }

    private static Step half(int index, Notes notes) {
        return new Step(index * 4, 4, notes);
    }

    private static Notes fixed(Integer... semitones) {
        return new Fixed(List.of(semitones));
    }

    private static Notes tone(int index) {
        return new Tone(index);
    }

    private static Notes chord() {
        return new WholeChord();
    }
}
