package bg.petarh.piano.model.chord;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public enum ChordType {
    MAJOR("maj", "", List.of(0, 4, 7), List.of(0, 2, 4)),
    MINOR("min", "m", List.of(0, 3, 7), List.of(0, 2, 4)),
    DIMINISHED("dim", "dim", List.of(0, 3, 6), List.of(0, 2, 4)),
    AUGMENTED("aug", "aug", List.of(0, 4, 8), List.of(0, 2, 4)),
    MAJOR_SEVENTH("maj7", "maj7", List.of(0, 4, 7, 11), List.of(0, 2, 4, 6)),
    MINOR_SEVENTH("min7", "m7", List.of(0, 3, 7, 10), List.of(0, 2, 4, 6)),
    DOMINANT_SEVENTH("dom7", "7", List.of(0, 4, 7, 10), List.of(0, 2, 4, 6)),
    POWER("5", "5", List.of(0, 7), List.of(0, 4)),
    SIXTH("6", "6", List.of(0, 4, 7, 9), List.of(0, 2, 4, 5)),
    MINOR_SIXTH("min6", "m6", List.of(0, 3, 7, 9), List.of(0, 2, 4, 5)),
    SUSPENDED_SECOND("sus2", "sus2", List.of(0, 2, 7), List.of(0, 1, 4)),
    SUSPENDED_FOURTH("sus4", "sus4", List.of(0, 5, 7), List.of(0, 3, 4)),
    NINTH("dom9", "9", List.of(0, 4, 7, 10, 14), List.of(0, 2, 4, 6, 1)),
    MAJOR_NINTH("maj9", "maj9", List.of(0, 4, 7, 11, 14), List.of(0, 2, 4, 6, 1)),
    MINOR_NINTH("min9", "m9", List.of(0, 3, 7, 10, 14), List.of(0, 2, 4, 6, 1)),
    HALF_DIMINISHED("m7b5", "m7b5", List.of(0, 3, 6, 10), List.of(0, 2, 4, 6)),
    DIMINISHED_SEVENTH("dim7", "dim7", List.of(0, 3, 6, 9), List.of(0, 2, 4, 6));

    private static final int SEMITONES_PER_OCTAVE = 12;

    private final String code;
    private final String symbol;
    private final List<Integer> semitonesAboveRoot;
    private final List<Integer> letterSteps;

    // letterSteps: how many letters above the root each note is named (C E G A is 0 2 4 5), so a sus4 has an F
    // and a 6th an A rather than names stacked in thirds.
    ChordType(String code, String symbol, List<Integer> semitonesAboveRoot, List<Integer> letterSteps) {
        this.code = code;
        this.symbol = symbol;
        this.semitonesAboveRoot = semitonesAboveRoot;
        this.letterSteps = letterSteps;
    }

    public static ChordType forCode(String code) {
        return Arrays.stream(values())
                .filter(type -> type.code.equals(code))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown chord type: " + code));
    }

    public String code() {
        return code;
    }

    public String symbol() {
        return symbol;
    }

    public List<Integer> semitonesAboveRoot() {
        return semitonesAboveRoot;
    }

    public int letterStep(int note) {
        return letterSteps.get(note);
    }

    public int noteCount() {
        return semitonesAboveRoot.size();
    }

    public boolean allows(Inversion inversion) {
        return inversion.number() < noteCount();
    }

    public List<Integer> voicing(Inversion inversion) {
        if (!allows(inversion)) {
            throw new IllegalArgumentException("A " + noteCount() + "-note chord has no " + inversion + " inversion");
        }
        int movedUp = inversion.number();
        List<Integer> semitones = new ArrayList<>(semitonesAboveRoot.subList(movedUp, noteCount()));
        semitonesAboveRoot.subList(0, movedUp).forEach(semitone -> semitones.add(semitone + SEMITONES_PER_OCTAVE));
        semitones.sort(null);
        return List.copyOf(semitones);
    }
}
