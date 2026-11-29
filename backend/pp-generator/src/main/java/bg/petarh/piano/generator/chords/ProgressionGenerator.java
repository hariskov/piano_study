package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.Chord;
import bg.petarh.piano.model.chord.Inversion;
import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.keyboard.KeyboardRange;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.NoteValue;
import bg.petarh.piano.model.time.TimeSignature;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Plays a style's progression in order, one chord per bar, each in the inversion nearest the previous chord. */
public final class ProgressionGenerator {

    private static final int SEMITONES_PER_OCTAVE = 12;

    private final Progression progression;
    private final List<Hand> handOrder;
    private final Map<Hand, KeyboardRange> ranges = new EnumMap<>(Hand.class);
    private final Map<Hand, Chord> previous = new EnumMap<>(Hand.class);
    private final KeySignature key;
    private final Set<Inversion> inversions;
    private final NoteValue noteValue;
    private final TimeSignature meter;
    private long measureIndex;

    private ProgressionGenerator(Progression progression, Set<Hand> hands, KeyboardRange range, KeySignature key,
                                 Set<Inversion> inversions, NoteValue noteValue, TimeSignature meter, long firstMeasure) {
        if (hands.isEmpty() || inversions.isEmpty()) {
            throw new IllegalArgumentException("Choose at least one hand and one inversion");
        }
        if (!noteValue.fillsMeasureOf(meter)) {
            throw new IllegalArgumentException(noteValue + " notes don't fill a " + meter + " measure");
        }
        this.progression = progression;
        this.handOrder = List.copyOf(EnumSet.copyOf(hands));
        this.key = key;
        this.inversions = EnumSet.copyOf(inversions);
        this.noteValue = noteValue;
        this.meter = meter;
        this.measureIndex = firstMeasure;
        for (Hand hand : handOrder) {
            KeyboardRange handRange = (hands.size() > 1 ? hand.portionOf(range) : Optional.of(range))
                    .orElseThrow(() -> new IllegalArgumentException("The range " + range + " has no room for the "
                            + hand + " hand"));
            ranges.put(hand, handRange);
            for (Progression.Step step : progression.steps()) {
                if (candidates(step, handRange).isEmpty()) {
                    throw new IllegalArgumentException("The " + step.degree() + " chord doesn't fit in " + handRange
                            + " for the " + hand + " hand");
                }
            }
        }
    }

    public static ProgressionGenerator of(Progression progression, Set<Hand> hands, KeyboardRange range,
                                          KeySignature key, Set<Inversion> inversions, NoteValue noteValue,
                                          TimeSignature meter, long firstMeasure) {
        if (firstMeasure < 0) {
            throw new IllegalArgumentException("First measure cannot be negative: " + firstMeasure);
        }
        return new ProgressionGenerator(progression, hands, range, key, inversions, noteValue, meter, firstMeasure);
    }

    public List<ChordEvent> nextMeasure() {
        Progression.Step step = progression.steps().get((int) (measureIndex % progression.steps().size()));
        Hand hand = handOrder.get((int) (measureIndex % handOrder.size()));
        Chord chord = nearest(candidates(step, ranges.get(hand)), Optional.ofNullable(previous.get(hand)), ranges.get(hand));
        previous.put(hand, chord);
        Fraction duration = noteValue.duration();
        Fraction start = meter.measureLength().times(measureIndex);
        List<ChordEvent> events = new ArrayList<>();
        for (int i = 0; i < noteValue.notesPerMeasure(meter); i++) {
            events.add(new ChordEvent(chord, start.plus(duration.times(i)), duration, hand, Optional.of(step.degree())));
        }
        measureIndex++;
        return List.copyOf(events);
    }

    private List<Chord> candidates(Progression.Step step, KeyboardRange range) {
        int rootPitchClass = (key.tonicPitchClass() + step.semitonesAboveTonic()) % SEMITONES_PER_OCTAVE;
        return range.pitches().stream()
                .filter(root -> root.pitchClass() == rootPitchClass)
                .flatMap(root -> inversions.stream()
                        .filter(step.type()::allows)
                        .filter(inversion -> root.midiNumber() + step.type().voicing(inversion).getLast()
                                <= range.highest().midiNumber())
                        .map(inversion -> Chord.of(root, step.type(), inversion)))
                .toList();
    }

    // Nearest by the average pitch: the first chord sits in the middle of the range, the next ones move least.
    private static Chord nearest(List<Chord> candidates, Optional<Chord> previous, KeyboardRange range) {
        double target = previous.map(ProgressionGenerator::centre)
                .orElse((range.lowest().midiNumber() + range.highest().midiNumber()) / 2.0);
        return candidates.stream().min(Comparator.comparingDouble(chord -> Math.abs(centre(chord) - target)))
                .orElseThrow();
    }

    private static double centre(Chord chord) {
        return chord.pitches().stream().mapToInt(Pitch::midiNumber).average().orElseThrow();
    }
}
