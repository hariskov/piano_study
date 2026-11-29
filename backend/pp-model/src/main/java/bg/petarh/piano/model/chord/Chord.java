package bg.petarh.piano.model.chord;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.pitch.Pitch;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;
import java.util.List;
import java.util.Objects;

public final class Chord {

    private static final int SEMITONES_PER_OCTAVE = 12;

    private static final int HIGHEST_MIDI_NUMBER = 127;

    private final Pitch root;
    private final ChordType type;
    private final Inversion inversion;
    private final List<Pitch> pitches;

    private Chord(Pitch root, ChordType type, Inversion inversion, List<Pitch> pitches) {
        this.root = root;
        this.type = type;
        this.inversion = inversion;
        this.pitches = pitches;
    }

    public static Chord of(Pitch root, ChordType type, Inversion inversion) {
        Objects.requireNonNull(root, "root");
        List<Integer> semitones = type.voicing(inversion);
        if (root.midiNumber() + semitones.getLast() > HIGHEST_MIDI_NUMBER) {
            throw new IllegalArgumentException("Chord on " + root + " goes above the highest MIDI note");
        }
        return new Chord(root, type, inversion, semitones.stream().map(root::transpose).toList());
    }

    public Pitch root() {
        return root;
    }

    public ChordType type() {
        return type;
    }

    public Inversion inversion() {
        return inversion;
    }

    public List<Pitch> pitches() {
        return pitches;
    }

    public Pitch bass() {
        return pitches.getFirst();
    }

    /** Each note's name, lowest first, spelled from the chord's own letters: a C7 has a Bb, not an A#. */
    public Map<Pitch, String> noteNames(KeySignature key) {
        ChordSpelling spelling = ChordSpelling.forRoot(root.pitchClass(), key.usesFlats());
        Map<Integer, String> byMidi = new TreeMap<>();
        for (int tone = 0; tone < type.noteCount(); tone++) {
            int aboveRoot = type.semitonesAboveRoot().get(tone);
            int midi = root.midiNumber() + aboveRoot + (tone < inversion.number() ? SEMITONES_PER_OCTAVE : 0);
            String letter = spelling.toneName(type.letterStep(tone), aboveRoot);
            int alteration = (int) (letter.chars().filter(c -> c == '#').count() - letter.chars().filter(c -> c == 'b').count());
            byMidi.put(midi, letter + (Math.floorDiv(midi - alteration, SEMITONES_PER_OCTAVE) - 1));
        }
        Map<Pitch, String> names = new LinkedHashMap<>();
        byMidi.forEach((midi, name) -> names.put(Pitch.of(midi), name));
        return Collections.unmodifiableMap(names);
    }

    public String name(KeySignature key) {
        ChordSpelling spelling = ChordSpelling.forRoot(root.pitchClass(), key.usesFlats());
        String name = spelling.toneName(0, 0) + type.symbol();
        if (inversion == Inversion.ROOT_POSITION) {
            return name;
        }
        int bass = inversion.number();
        return name + "/" + spelling.toneName(type.letterStep(bass), type.semitonesAboveRoot().get(bass));
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Chord chord
                && chord.root.equals(root)
                && chord.type == type
                && chord.inversion == inversion;
    }

    @Override
    public int hashCode() {
        return Objects.hash(root, type, inversion);
    }

    @Override
    public String toString() {
        return name(KeySignature.major("C")) + " " + pitches;
    }
}
