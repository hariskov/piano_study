package bg.petarh.piano.generator.chords;

import bg.petarh.piano.model.chord.Inversion;
import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.keyboard.KeyboardRange;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.NoteValue;
import bg.petarh.piano.model.time.TimeSignature;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ProgressionGeneratorTest {

    private static final KeyboardRange RIGHT_HAND = KeyboardRange.parse("C4-C6");

    @Test
    void playsThePopProgressionInOrderAndStartsAgain() {
        List<String> names = names(Progression.POP, KeySignature.major("C"), 6);

        assertThat(names).containsExactly("C · I", "G · V", "Am · vi", "F · IV", "C · I", "G · V");
    }

    @Test
    void movesTheProgressionToTheChosenKey() {
        assertThat(names(Progression.RAGTIME, KeySignature.major("G"), 4))
                .containsExactly("G · I", "E7 · VI7", "A7 · II7", "D7 · V7");
    }

    @Test
    void playsTheTwelveBarBlues() {
        assertThat(Progression.BLUES.steps()).hasSize(12);
        assertThat(names(Progression.BLUES, KeySignature.major("C"), 12)).containsExactly(
                "C7 · I7", "C7 · I7", "C7 · I7", "C7 · I7", "F7 · IV7", "F7 · IV7",
                "C7 · I7", "C7 · I7", "G7 · V7", "F7 · IV7", "C7 · I7", "G7 · V7");
    }

    @Test
    void fillsEachBarWithTheBarsChord() {
        ProgressionGenerator generator = generator(Progression.JAZZ, KeySignature.major("C"), NoteValue.QUARTER);

        List<ChordEvent> bar = generator.nextMeasure();

        assertThat(bar).hasSize(4).extracting(ChordEvent::chord).containsOnly(bar.getFirst().chord());
        assertThat(bar.getFirst().chord().name(KeySignature.major("C"))).startsWith("Dm7");
    }

    @Test
    void keepsTheHandStillByChoosingTheNearestInversion() {
        ProgressionGenerator generator = generator(Progression.POP, KeySignature.major("C"), NoteValue.WHOLE);

        List<Double> centres = new ArrayList<>();
        for (int bar = 0; bar < 8; bar++) {
            ChordEvent chord = generator.nextMeasure().getFirst();
            assertThat(chord.chord().pitches()).allMatch(RIGHT_HAND::contains);
            centres.add(chord.chord().pitches().stream().mapToInt(Pitch::midiNumber).average().orElseThrow());
        }
        for (int bar = 1; bar < centres.size(); bar++) {
            assertThat(Math.abs(centres.get(bar) - centres.get(bar - 1))).isLessThanOrEqualTo(3.0);
        }
    }

    @Test
    void refusesARangeTooSmallForTheChords() {
        assertThatIllegalArgumentException().isThrownBy(() -> ProgressionGenerator.of(Progression.POP, Set.of(Hand.RIGHT),
                KeyboardRange.parse("C4-E4"), KeySignature.major("C"), EnumSet.allOf(Inversion.class), NoteValue.WHOLE,
                TimeSignature.COMMON_TIME, 0));
    }

    @Test
    void findsAStyleByItsCode() {
        assertThat(Progression.forCode("boogie")).isEqualTo(Progression.BOOGIE_WOOGIE);
        assertThatIllegalArgumentException().isThrownBy(() -> Progression.forCode("polka"));
    }

    // Chords without their bass note, since the generator picks whichever inversion keeps the hand still.
    private static List<String> names(Progression progression, KeySignature key, int bars) {
        ProgressionGenerator generator = generator(progression, key, NoteValue.WHOLE);
        List<String> names = new ArrayList<>();
        for (int bar = 0; bar < bars; bar++) {
            ChordEvent event = generator.nextMeasure().getFirst();
            String chord = event.chord().name(key).replaceAll("/.*", "");
            names.add(chord + " · " + event.degree().orElseThrow());
        }
        return names;
    }

    private static ProgressionGenerator generator(Progression progression, KeySignature key, NoteValue noteValue) {
        return ProgressionGenerator.of(progression, Set.of(Hand.RIGHT), RIGHT_HAND, key, EnumSet.allOf(Inversion.class),
                noteValue, TimeSignature.COMMON_TIME, 0);
    }
}
