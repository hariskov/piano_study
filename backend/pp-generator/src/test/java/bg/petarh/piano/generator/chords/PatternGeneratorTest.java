package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.keyboard.KeyboardRange;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.TimeSignature;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class PatternGeneratorTest {

    private static final KeyboardRange LEFT_HAND = KeyboardRange.parse("C2-C4");
    private static final KeySignature C_MAJOR = KeySignature.major("C");

    @Test
    void walksTheBoogieWoogieBassUpAndDownEachChord() {
        PatternGenerator generator = left(Progression.BLUES, BassPattern.BOOGIE);

        PatternBar first = generator.nextMeasure();

        assertThat(pitches(first)).containsExactly("C2", "E2", "G2", "A2", "A#2", "A2", "G2", "E2");
        assertThat(first.events()).extracting(PatternEvent::start)
                .containsExactly(eighths(0, 1, 2, 3, 4, 5, 6, 7));
        assertThat(first.events()).allMatch(event -> event.notes().stream().allMatch(note -> note.hand() == Hand.LEFT));
    }

    @Test
    void followsTheProgressionFromBarToBar() {
        PatternGenerator generator = left(Progression.BLUES, BassPattern.BOOGIE);
        for (int bar = 0; bar < 4; bar++) {
            generator.nextMeasure();
        }

        PatternBar fifth = generator.nextMeasure();

        assertThat(pitches(fifth).subList(0, 5)).containsExactly("F2", "A2", "C3", "D3", "D#3");
        assertThat(fifth.degree()).isEqualTo("IV7");
        assertThat(fifth.chord().name(C_MAJOR)).startsWith("F7");
    }

    @Test
    void playsTheShuffleAsPairsOfNotes() {
        PatternBar bar = left(Progression.BLUES, BassPattern.SHUFFLE).nextMeasure();

        assertThat(bar.events()).extracting(event -> names(event.notes()))
                .containsExactly("C2 G2", "C2 A2", "C2 A#2", "C2 A2");
    }

    @Test
    void stridesFromALowBassNoteToTheChordAboveIt() {
        PatternBar bar = left(Progression.RAGTIME, BassPattern.STRIDE).nextMeasure();

        List<PatternEvent> beats = bar.events();
        assertThat(names(beats.get(0).notes())).isEqualTo("C2");
        assertThat(names(beats.get(2).notes())).isEqualTo("G2");
        for (int chordBeat : List.of(1, 3)) {
            List<NoteEvent> chord = beats.get(chordBeat).notes();
            assertThat(chord).hasSize(3);
            assertThat(chord).allMatch(note -> note.pitch().midiNumber() > Pitch.parse("G2").midiNumber()
                    && note.pitch().midiNumber() <= Pitch.parse("G#3").midiNumber());
            assertThat(chord.stream().map(note -> note.pitch().pitchClass())).containsExactlyInAnyOrder(0, 4, 7);
        }
    }

    @Test
    void jumpsUpForAStrideChordThatNeedsMoreRoom() {
        PatternGenerator generator = left(Progression.RAGTIME, BassPattern.STRIDE);
        generator.nextMeasure();

        PatternBar seventh = generator.nextMeasure();

        List<NoteEvent> chord = seventh.events().get(1).notes();
        assertThat(chord).hasSize(4);
        assertThat(chord.stream().map(note -> note.pitch().pitchClass())).containsExactlyInAnyOrder(9, 1, 4, 7);
    }

    @Test
    void breaksTheChordWithItsOwnThird() {
        PatternGenerator generator = left(Progression.POP, BassPattern.ALBERTI);
        generator.nextMeasure();
        generator.nextMeasure();

        PatternBar minor = generator.nextMeasure();

        assertThat(pitches(minor).subList(0, 4)).containsExactly("A2", "E3", "C3", "E3");
    }

    @Test
    void addsTheChordInTheRightHandWhenBothHandsPlay() {
        PatternGenerator generator = PatternGenerator.of(Progression.BLUES, BassPattern.ROOT_FIFTH,
                Set.of(Hand.LEFT, Hand.RIGHT), KeyboardRange.parse("C2-C6"), C_MAJOR, TimeSignature.COMMON_TIME, 0);

        PatternBar bar = generator.nextMeasure();

        PatternEvent first = bar.events().getFirst();
        assertThat(first.notes()).filteredOn(note -> note.hand() == Hand.RIGHT).hasSize(4)
                .allMatch(note -> note.duration().equals(Fraction.whole(1)));
        assertThat(first.notes()).filteredOn(note -> note.hand() == Hand.LEFT).extracting(note -> note.pitch().name())
                .containsExactly("C2");
    }

    @Test
    void needsFourFourTime() {
        assertThatIllegalArgumentException().isThrownBy(() -> PatternGenerator.of(Progression.BLUES, BassPattern.BOOGIE,
                Set.of(Hand.LEFT), LEFT_HAND, C_MAJOR, TimeSignature.parse("3/4"), 0));
    }

    @Test
    void findsAPatternByItsCode() {
        assertThat(BassPattern.forCode("stride")).isEqualTo(BassPattern.STRIDE);
        assertThatIllegalArgumentException().isThrownBy(() -> BassPattern.forCode("polka"));
    }

    private static PatternGenerator left(Progression progression, BassPattern pattern) {
        return PatternGenerator.of(progression, pattern, Set.of(Hand.LEFT), LEFT_HAND, C_MAJOR, TimeSignature.COMMON_TIME, 0);
    }

    private static List<String> pitches(PatternBar bar) {
        return bar.events().stream().flatMap(event -> event.notes().stream()).map(note -> note.pitch().name()).toList();
    }

    private static String names(List<NoteEvent> notes) {
        return String.join(" ", notes.stream().map(note -> note.pitch().name()).toList());
    }

    private static Fraction[] eighths(int... indexes) {
        Fraction[] starts = new Fraction[indexes.length];
        for (int i = 0; i < indexes.length; i++) {
            starts[i] = Fraction.of(indexes[i], 8);
        }
        return starts;
    }
}
