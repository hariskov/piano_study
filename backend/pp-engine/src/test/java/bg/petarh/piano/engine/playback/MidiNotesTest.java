package bg.petarh.piano.engine.playback;

import bg.petarh.piano.midi.device.DeviceId;
import bg.petarh.piano.midi.output.OutputEvent;
import bg.petarh.piano.midi.value.Instrument;
import bg.petarh.piano.midi.value.MidiChannel;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.midi.virtual.output.SilentOutput;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;
import org.junit.jupiter.api.Test;

import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class MidiNotesTest {

    private static final int VIOLIN = 40;
    private static final int FLUTE = 73;
    private static final int ORGAN = 19;
    private static final int ELECTRIC_PIANO = 5;
    private static final Velocity LOUDNESS = Velocity.of(72);

    private final SilentOutput silent = SilentOutput.create();
    private final MidiNotes notes = new MidiNotes(silent.port().open(DeviceId.of("virtual:silent")), LOUDNESS);

    @Test
    void playsEachInstrumentOnItsOwnChannelInItsOwnSound() {
        notes.noteOn(note("G4", VIOLIN));
        notes.noteOn(note("C3", NoteEvent.GRAND_PIANO));
        notes.noteOn(note("A4", VIOLIN));
        notes.noteOff(note("G4", VIOLIN));

        assertThat(silent.sentEvents()).containsExactly(
                new OutputEvent.ProgramChange(Instrument.of(VIOLIN), MidiChannel.of(1)),
                new OutputEvent.NoteOn(Pitch.parse("G4"), LOUDNESS, MidiChannel.of(1)),
                new OutputEvent.ProgramChange(Instrument.of(NoteEvent.GRAND_PIANO), MidiChannel.of(2)),
                new OutputEvent.NoteOn(Pitch.parse("C3"), LOUDNESS, MidiChannel.of(2)),
                new OutputEvent.NoteOn(Pitch.parse("A4"), LOUDNESS, MidiChannel.of(1)),
                new OutputEvent.NoteOff(Pitch.parse("G4"), MidiChannel.of(1)));
    }

    @Test
    void playsEveryPianoPartInTheChosenSound() {
        MidiNotes chosen = new MidiNotes(silent.port().open(DeviceId.of("virtual:silent")), LOUDNESS, Instrument.of(ORGAN));

        chosen.noteOn(note("C4", ELECTRIC_PIANO));
        chosen.noteOn(note("C3", NoteEvent.GRAND_PIANO));
        chosen.noteOn(note("G5", VIOLIN));

        assertThat(silent.sentEvents()).containsExactly(
                new OutputEvent.ProgramChange(Instrument.of(ORGAN), MidiChannel.of(1)),
                new OutputEvent.NoteOn(Pitch.parse("C4"), LOUDNESS, MidiChannel.of(1)),
                new OutputEvent.NoteOn(Pitch.parse("C3"), LOUDNESS, MidiChannel.of(1)),
                new OutputEvent.ProgramChange(Instrument.of(VIOLIN), MidiChannel.of(2)),
                new OutputEvent.NoteOn(Pitch.parse("G5"), LOUDNESS, MidiChannel.of(2)));
    }

    @Test
    void playsPianoPartsInTheOutputsOwnSoundOnItsFirstChannel() {
        MidiNotes own = MidiNotes.inOwnPianoSound(silent.port().open(DeviceId.of("virtual:silent")), LOUDNESS);

        own.noteOn(note("C4", ELECTRIC_PIANO));
        own.noteOn(note("G5", VIOLIN));

        assertThat(silent.sentEvents()).containsExactly(
                new OutputEvent.NoteOn(Pitch.parse("C4"), LOUDNESS, MidiChannel.of(0)),
                new OutputEvent.ProgramChange(Instrument.of(VIOLIN), MidiChannel.of(1)),
                new OutputEvent.NoteOn(Pitch.parse("G5"), LOUDNESS, MidiChannel.of(1)));
    }

    @Test
    void changesThePianoSoundWhilePlaying() {
        MidiNotes chosen = new MidiNotes(silent.port().open(DeviceId.of("virtual:silent")), LOUDNESS, Instrument.of(ORGAN));
        chosen.changePianoSound(Instrument.of(VIOLIN));
        assertThat(silent.sentEvents()).isEmpty();

        chosen.noteOn(note("C4", ELECTRIC_PIANO));
        chosen.changePianoSound(Instrument.of(FLUTE));

        assertThat(silent.sentEvents()).containsExactly(
                new OutputEvent.ProgramChange(Instrument.of(VIOLIN), MidiChannel.of(1)),
                new OutputEvent.NoteOn(Pitch.parse("C4"), LOUDNESS, MidiChannel.of(1)),
                new OutputEvent.ProgramChange(Instrument.of(FLUTE), MidiChannel.of(1)));
    }

    @Test
    void silencesEveryChannelItPlayedOn() {
        notes.noteOn(note("G4", VIOLIN));
        notes.noteOn(note("C6", FLUTE));

        notes.allOff();

        assertThat(silent.sentEvents()).endsWith(
                new OutputEvent.AllNotesOff(MidiChannel.of(1)),
                new OutputEvent.AllNotesOff(MidiChannel.of(2)));
    }

    @Test
    void leavesTheChannelsOfYourKeysAndTheDrumsAlone() {
        IntStream.range(0, 20).forEach(program -> notes.noteOn(note("C4", program)));

        assertThat(silent.sentEvents()).extracting(OutputEvent::channel)
                .doesNotContain(MidiChannel.of(0), MidiChannel.of(9));
    }

    private static NoteEvent note(String pitch, int program) {
        return new NoteEvent(Pitch.parse(pitch), Fraction.ZERO, Fraction.of(1, 4), Hand.RIGHT, program);
    }
}
