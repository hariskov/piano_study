package bg.petarh.piano.model.chord;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.pitch.Pitch;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class ChordTest {

    @ParameterizedTest
    @CsvSource({
            "C4, MAJOR, C4 E4 G4",
            "C4, MINOR, C4 D#4 G4",
            "B3, DIMINISHED, B3 D4 F4",
            "C4, AUGMENTED, C4 E4 G#4",
            "C4, MAJOR_SEVENTH, C4 E4 G4 B4",
            "D4, MINOR_SEVENTH, D4 F4 A4 C5",
            "G3, DOMINANT_SEVENTH, G3 B3 D4 F4",
            "C4, POWER, C4 G4",
            "C4, SIXTH, C4 E4 G4 A4",
            "C4, MINOR_SIXTH, C4 D#4 G4 A4",
            "C4, SUSPENDED_SECOND, C4 D4 G4",
            "C4, SUSPENDED_FOURTH, C4 F4 G4",
            "C4, NINTH, C4 E4 G4 A#4 D5",
            "C4, MAJOR_NINTH, C4 E4 G4 B4 D5",
            "C4, MINOR_NINTH, C4 D#4 G4 A#4 D5",
            "B3, HALF_DIMINISHED, B3 D4 F4 A4",
            "B3, DIMINISHED_SEVENTH, B3 D4 F4 G#4"
    })
    void stacksTheChordTypeOnTheRoot(String root, ChordType type, String pitches) {
        assertThat(names(Chord.of(Pitch.parse(root), type, Inversion.ROOT_POSITION))).isEqualTo(pitches);
    }

    @ParameterizedTest
    @CsvSource({
            "FIRST, E4 G4 C5",
            "SECOND, G4 C5 E5"
    })
    void invertsByMovingTheLowestNotesUpAnOctave(Inversion inversion, String pitches) {
        assertThat(names(Chord.of(Pitch.parse("C4"), ChordType.MAJOR, inversion))).isEqualTo(pitches);
    }

    @Test
    void seventhChordsHaveAThirdInversion() {
        Chord chord = Chord.of(Pitch.parse("G3"), ChordType.DOMINANT_SEVENTH, Inversion.THIRD);

        assertThat(names(chord)).isEqualTo("F4 G4 B4 D5");
        assertThat(chord.bass()).isEqualTo(Pitch.parse("F4"));
    }

    @Test
    void triadsHaveNoThirdInversion() {
        assertThat(ChordType.MAJOR.allows(Inversion.THIRD)).isFalse();
        assertThat(ChordType.MINOR_SEVENTH.allows(Inversion.THIRD)).isTrue();
        assertThatIllegalArgumentException()
                .isThrownBy(() -> Chord.of(Pitch.parse("C4"), ChordType.MAJOR, Inversion.THIRD));
    }

    @Test
    void rejectsChordAboveTheHighestMidiNote() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> Chord.of(Pitch.of(120), ChordType.MAJOR, Inversion.SECOND));
    }

    @ParameterizedTest
    @CsvSource({
            "C4, MAJOR, ROOT_POSITION, C, C",
            "D4, MINOR, FIRST, C, Dm/F",
            "B3, DIMINISHED, ROOT_POSITION, C, Bdim",
            "C4, AUGMENTED, ROOT_POSITION, C, Caug",
            "F4, MAJOR_SEVENTH, SECOND, C, Fmaj7/C",
            "G3, DOMINANT_SEVENTH, THIRD, C, G7/F",
            "A3, MINOR_SEVENTH, ROOT_POSITION, C, Am7",
            "A#3, MAJOR, ROOT_POSITION, F, Bb",
            "D#4, MAJOR, FIRST, Bb, Eb/G",
            "F#4, MINOR, SECOND, D, F#m/C#",
            "B3, MAJOR, FIRST, E, B/D#",
            "G#3, MAJOR, FIRST, Eb, Ab/C",
            "E4, DOMINANT_SEVENTH, FIRST, C, E7/G#",
            "G#4, AUGMENTED, SECOND, A, G#aug/D##",
            "C4, SIXTH, THIRD, C, C6/A",
            "C4, SUSPENDED_FOURTH, FIRST, C, Csus4/F",
            "C4, SUSPENDED_SECOND, FIRST, C, Csus2/D",
            "C4, POWER, FIRST, C, C5/G",
            "A3, MINOR_SIXTH, THIRD, C, Am6/F#",
            "C4, NINTH, ROOT_POSITION, C, C9",
            "B3, HALF_DIMINISHED, ROOT_POSITION, C, Bm7b5",
            "C4, DIMINISHED_SEVENTH, THIRD, Eb, Cdim7/Bbb"
    })
    void namesTheChordWithTheBassAfterASlash(String root, ChordType type, Inversion inversion,
                                            String keyTonic, String name) {
        Chord chord = Chord.of(Pitch.parse(root), type, inversion);

        assertThat(chord.name(KeySignature.major(keyTonic))).isEqualTo(name);
    }

    @Test
    void keepsTheNotesOfAnInvertedNinthChordInOrder() {
        Chord chord = Chord.of(Pitch.parse("C4"), ChordType.NINTH, Inversion.FIRST);

        assertThat(names(chord)).isEqualTo("E4 G4 A#4 C5 D5");
    }

    @ParameterizedTest
    @CsvSource({
            "C4, DOMINANT_SEVENTH, ROOT_POSITION, C, C4 E4 G4 Bb4",
            "C4, MINOR, ROOT_POSITION, C, C4 Eb4 G4",
            "B3, MAJOR, ROOT_POSITION, E, B3 D#4 F#4",
            "F4, MAJOR, FIRST, F, A4 C5 F5",
            "C4, DIMINISHED_SEVENTH, ROOT_POSITION, Eb, C4 Eb4 Gb4 Bbb4",
            "A3, DOMINANT_SEVENTH, SECOND, G, E4 G4 A4 C#5"
    })
    void namesItsNotesWithTheChordsOwnLetters(String root, ChordType type, Inversion inversion, String keyTonic,
                                              String names) {
        Chord chord = Chord.of(Pitch.parse(root), type, inversion);

        assertThat(String.join(" ", chord.noteNames(KeySignature.major(keyTonic)).values())).isEqualTo(names);
        assertThat(chord.noteNames(KeySignature.major(keyTonic)).keySet()).containsExactlyElementsOf(chord.pitches());
    }

    @Test
    void spellsItsNotesInAnyOctaveAndLeavesOtherNotesAlone() {
        Chord c7 = Chord.of(Pitch.parse("C4"), ChordType.DOMINANT_SEVENTH, Inversion.ROOT_POSITION);

        assertThat(c7.spell(Pitch.parse("A#2"), KeySignature.major("C"))).contains("Bb2");
        assertThat(c7.spell(Pitch.parse("E6"), KeySignature.major("C"))).contains("E6");
        assertThat(c7.spell(Pitch.parse("A2"), KeySignature.major("C"))).isEmpty();
    }

    @Test
    void describesItself() {
        assertThat(Chord.of(Pitch.parse("D4"), ChordType.MINOR, Inversion.FIRST))
                .hasToString("Dm/F [F4, A4, D5]");
    }

    @Test
    void equalChordsHaveTheSameRootTypeAndInversion() {
        assertThat(Chord.of(Pitch.parse("C4"), ChordType.MAJOR, Inversion.FIRST))
                .isEqualTo(Chord.of(Pitch.parse("C4"), ChordType.MAJOR, Inversion.FIRST))
                .isNotEqualTo(Chord.of(Pitch.parse("C4"), ChordType.MAJOR, Inversion.SECOND));
    }

    private static String names(Chord chord) {
        return String.join(" ", chord.pitches().stream().map(Pitch::name).toList());
    }
}
