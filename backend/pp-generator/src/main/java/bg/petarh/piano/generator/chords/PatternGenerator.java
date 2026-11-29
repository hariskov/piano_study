package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.Chord;
import bg.petarh.piano.model.chord.ChordType;
import bg.petarh.piano.model.chord.Inversion;
import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.keyboard.KeyboardRange;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.TimeSignature;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;

/**
 * Plays a left-hand pattern on a style's progression, one bar per chord. With both hands the right hand holds
 * each bar's chord, in the inversion nearest the previous one.
 */
public final class PatternGenerator {

    private static final int SEMITONES_PER_OCTAVE = 12;
    private static final Fraction EIGHTH = Fraction.of(1, 8);
    private static final int STRIDE_REACH = 20;

    private final Progression progression;
    private final BassPattern pattern;
    private final KeyboardRange left;
    private final Optional<KeyboardRange> right;
    private final KeySignature key;
    private Chord previousLeftChord;
    private Chord previousRightChord;
    private long measureIndex;

    private PatternGenerator(Progression progression, BassPattern pattern, KeyboardRange left,
                             Optional<KeyboardRange> right, KeySignature key, long firstMeasure) {
        this.progression = progression;
        this.pattern = pattern;
        this.left = left;
        this.right = right;
        this.key = key;
        this.measureIndex = firstMeasure;
        for (int bar = 0; bar < progression.steps().size(); bar++) {
            barAt(bar);
        }
        previousLeftChord = null;
        previousRightChord = null;
    }

    public static PatternGenerator of(Progression progression, BassPattern pattern, Set<Hand> hands, KeyboardRange range,
                                      KeySignature key, TimeSignature meter, long firstMeasure) {
        if (!meter.equals(TimeSignature.COMMON_TIME)) {
            throw new IllegalArgumentException("Left-hand patterns are in 4/4, not " + meter);
        }
        if (!hands.contains(Hand.LEFT)) {
            throw new IllegalArgumentException("A left-hand pattern needs the left hand");
        }
        if (firstMeasure < 0) {
            throw new IllegalArgumentException("First measure cannot be negative: " + firstMeasure);
        }
        boolean both = hands.contains(Hand.RIGHT);
        KeyboardRange left = (both ? Hand.LEFT.portionOf(range) : Optional.of(range))
                .orElseThrow(() -> new IllegalArgumentException("The range " + range + " has no room for the left hand"));
        Optional<KeyboardRange> right = both ? Optional.of(Hand.RIGHT.portionOf(range).orElseThrow(
                () -> new IllegalArgumentException("The range " + range + " has no room for the right hand"))) : Optional.empty();
        return new PatternGenerator(progression, pattern, left, right, key, firstMeasure);
    }

    public PatternBar nextMeasure() {
        PatternBar bar = barAt(measureIndex);
        measureIndex++;
        return bar;
    }

    private PatternBar barAt(long index) {
        Progression.Step step = progression.steps().get((int) (index % progression.steps().size()));
        int rootPitchClass = (key.tonicPitchClass() + step.semitonesAboveTonic()) % SEMITONES_PER_OCTAVE;
        ChordType type = step.type();
        Pitch root = lowestRoot(rootPitchClass, type);
        Fraction barStart = TimeSignature.COMMON_TIME.measureLength().times(index);
        Chord barChord = Chord.of(root, type, Inversion.ROOT_POSITION);
        List<PatternEvent> events = new ArrayList<>();
        for (BassPattern.Step patternStep : pattern.steps()) {
            Fraction start = barStart.plus(EIGHTH.times(patternStep.start()));
            Fraction duration = EIGHTH.times(patternStep.length());
            List<Pitch> pitches = switch (patternStep.notes()) {
                case BassPattern.Fixed fixed -> fixed.semitones().stream().map(semitones -> root.transpose(semitones)).toList();
                case BassPattern.Tone tone -> List.of(root.transpose(type.semitonesAboveRoot()
                        .get(Math.min(tone.index(), type.noteCount() - 1))));
                case BassPattern.WholeChord ignored -> leftChord(rootPitchClass, type, root).pitches();
            };
            List<NoteEvent> notes = new ArrayList<>(pitches.stream()
                    .map(pitch -> new NoteEvent(pitch, start, duration, Hand.LEFT)).toList());
            if (patternStep.start() == 0) {
                right.ifPresent(range -> rightChord(rootPitchClass, type, range).pitches().forEach(pitch ->
                        notes.add(new NoteEvent(pitch, start, TimeSignature.COMMON_TIME.measureLength(), Hand.RIGHT))));
            }
            events.add(new PatternEvent(start, notes));
        }
        return new PatternBar(barChord, step.degree(), events);
    }

    // The lowest root in the left hand's range from which the whole pattern still fits.
    private Pitch lowestRoot(int rootPitchClass, ChordType type) {
        int span = Math.max(highestFixed(), type.semitonesAboveRoot().getLast());
        return left.pitches().stream()
                .filter(pitch -> pitch.pitchClass() == rootPitchClass)
                .filter(pitch -> pitch.midiNumber() + span <= left.highest().midiNumber())
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("The " + pattern.code() + " pattern doesn't fit in " + left));
    }

    private int highestFixed() {
        return pattern.steps().stream()
                .map(BassPattern.Step::notes)
                .filter(BassPattern.Fixed.class::isInstance)
                .flatMap(notes -> ((BassPattern.Fixed) notes).semitones().stream())
                .max(Integer::compare)
                .orElse(0);
    }

    // The stride chord sits above the bar's bass notes. Stride players jump up towards the middle of the keyboard for
    // it, so it may go up to an octave and a half above the root even past the left hand's usual range.
    private Chord leftChord(int rootPitchClass, ChordType type, Pitch root) {
        Pitch top = Pitch.of(Math.max(left.highest().midiNumber(), root.midiNumber() + STRIDE_REACH));
        KeyboardRange above = KeyboardRange.of(root.transpose(highestFixed() + 1), top);
        previousLeftChord = nearest(chordsIn(rootPitchClass, type, above), previousLeftChord, above, "left");
        return previousLeftChord;
    }

    private Chord rightChord(int rootPitchClass, ChordType type, KeyboardRange range) {
        previousRightChord = nearest(chordsIn(rootPitchClass, type, range), previousRightChord, range, "right");
        return previousRightChord;
    }

    // An inverted chord's root is played an octave up, so roots up to an octave below the range can still fit.
    private static List<Chord> chordsIn(int rootPitchClass, ChordType type, KeyboardRange range) {
        int lowest = Math.max(0, range.lowest().midiNumber() - SEMITONES_PER_OCTAVE);
        return IntStream.rangeClosed(lowest, range.highest().midiNumber())
                .filter(midi -> midi % SEMITONES_PER_OCTAVE == rootPitchClass)
                .mapToObj(Pitch::of)
                .flatMap(root -> Arrays.stream(Inversion.values())
                        .filter(type::allows)
                        .filter(inversion -> type.voicing(inversion).stream().allMatch(semitones ->
                                range.contains(root.transpose(semitones))))
                        .map(inversion -> Chord.of(root, type, inversion)))
                .toList();
    }

    private static Chord nearest(List<Chord> candidates, Chord previous, KeyboardRange range, String hand) {
        double target = previous != null ? centre(previous)
                : (range.lowest().midiNumber() + range.highest().midiNumber()) / 2.0;
        return candidates.stream().min(Comparator.comparingDouble(chord -> Math.abs(centre(chord) - target)))
                .orElseThrow(() -> new IllegalArgumentException("The chord doesn't fit in " + range + " for the " + hand + " hand"));
    }

    private static double centre(Chord chord) {
        return chord.pitches().stream().mapToInt(Pitch::midiNumber).average().orElseThrow();
    }
}
