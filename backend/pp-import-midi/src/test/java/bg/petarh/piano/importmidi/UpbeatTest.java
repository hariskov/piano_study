package bg.petarh.piano.importmidi;

import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.model.time.Fraction;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class UpbeatTest {

    private static final int PPQ = 480;
    // Two sixteenths before the first full bar of 3/8, as Für Elise starts.
    private static final RawMidi UPBEAT_TUNE = new RawMidi(1, PPQ,
            List.of(note(76, 0, 240), note(75, 240, 480), note(76, 480, 720), note(71, 720, 1440), note(69, 1440, 2160)),
            Map.of(), Map.of(), List.of(), List.of(new RawTimeSignature(0, 3, 8)), List.of(), 2160, List.of());

    private final MidiToScore converter = new MidiToScore();

    @Test
    void startsTheBarsAfterTheUpbeat() {
        Score score = convert(Fraction.of(1, 8));

        assertThat(score.measureStarts()).containsExactly(Fraction.ZERO, Fraction.of(1, 8), Fraction.of(1, 2),
                Fraction.of(7, 8));
        assertThat(score.length()).isEqualTo(Fraction.of(5, 4));
    }

    @Test
    void barsStartAtTheBeginningWithoutAnUpbeat() {
        Score score = convert(Fraction.ZERO);

        assertThat(score.measureStarts()).containsExactly(Fraction.ZERO, Fraction.of(3, 8), Fraction.of(3, 4));
        assertThat(score.length()).isEqualTo(Fraction.of(9, 8));
    }

    @Test
    void refusesAnUpbeatAsLongAsABar() {
        assertThatIllegalArgumentException().isThrownBy(() -> convert(Fraction.of(3, 8)))
                .withMessage("The upbeat must be shorter than the first bar (3/8): 3/8");
        assertThatIllegalArgumentException().isThrownBy(() -> MidiImportOptions.defaults().withPickup(Fraction.of(-1, 8)));
    }

    private Score convert(Fraction pickup) {
        return converter.convert(UPBEAT_TUNE, MidiImportOptions.defaults().withPickup(pickup), "tune").score();
    }

    private static RawNote note(int pitch, long start, long end) {
        return new RawNote(1, 0, pitch, 80, start, end);
    }
}
