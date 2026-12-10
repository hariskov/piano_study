package bg.petarh.piano.engine.playback;

import bg.petarh.piano.midi.output.OutputConnection;
import bg.petarh.piano.midi.output.OutputEvent;
import bg.petarh.piano.midi.value.Instrument;
import bg.petarh.piano.midi.value.MidiChannel;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.model.note.NoteEvent;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

/**
 * Plays each instrument on its own channel, set to its sound the first time it is heard. With a piano sound chosen,
 * every piano part (General MIDI programs 0-7) shares one channel in that sound, whatever piano the file names. In the
 * output's own piano sound, piano parts play on the first channel, a digital piano's own, with no program change.
 */
public final class MidiNotes implements NoteOutput {

    // Channel 1 plays your own keys and channel 10 is General MIDI's drums, used by the metronome.
    private static final List<MidiChannel> CHANNELS = IntStream.range(1, 16).filter(channel -> channel != 9)
            .mapToObj(MidiChannel::of).toList();
    private static final Velocity DEFAULT_VELOCITY = Velocity.of(72);
    private static final int LAST_PIANO = 7;
    private static final int PIANOS = -1;
    private static final MidiChannel OWN_SOUND_CHANNEL = MidiChannel.of(0);

    private final OutputConnection output;
    private final Velocity velocity;
    private final Map<Integer, MidiChannel> channels = new LinkedHashMap<>();
    private final boolean pianosTogether;
    private Optional<Instrument> pianoSound;

    public MidiNotes(OutputConnection output) {
        this(output, DEFAULT_VELOCITY);
    }

    public MidiNotes(OutputConnection output, Velocity velocity) {
        this(output, velocity, false, Optional.empty());
    }

    public MidiNotes(OutputConnection output, Velocity velocity, Instrument pianoSound) {
        this(output, velocity, true, Optional.of(pianoSound));
    }

    private MidiNotes(OutputConnection output, Velocity velocity, boolean pianosTogether, Optional<Instrument> pianoSound) {
        this.output = output;
        this.velocity = velocity;
        this.pianosTogether = pianosTogether;
        this.pianoSound = pianoSound;
    }

    public static MidiNotes inOwnPianoSound(OutputConnection output, Velocity velocity) {
        return new MidiNotes(output, velocity, true, Optional.empty());
    }

    public synchronized void changePianoSound(Instrument sound) {
        pianoSound = Optional.of(sound);
        MidiChannel channel = channels.get(PIANOS);
        if (channel != null) {
            output.send(new OutputEvent.ProgramChange(sound, channel));
        }
    }

    @Override
    public synchronized void noteOn(NoteEvent note) {
        output.send(new OutputEvent.NoteOn(note.pitch(), velocity, channelOf(note.program())));
    }

    @Override
    public synchronized void noteOff(NoteEvent note) {
        output.send(new OutputEvent.NoteOff(note.pitch(), channelOf(note.program())));
    }

    @Override
    public synchronized void allOff() {
        channels.values().stream().distinct().forEach(channel -> output.send(new OutputEvent.AllNotesOff(channel)));
    }

    // With more instruments than channels, the later ones share a channel and its sound.
    private MidiChannel channelOf(int program) {
        boolean piano = pianosTogether && program >= 0 && program <= LAST_PIANO;
        if (piano && pianoSound.isEmpty()) {
            return channels.computeIfAbsent(PIANOS, added -> OWN_SOUND_CHANNEL);
        }
        return channels.computeIfAbsent(piano ? PIANOS : program, added -> {
            int used = (int) channels.values().stream().filter(channel -> !channel.equals(OWN_SOUND_CHANNEL)).count();
            MidiChannel channel = CHANNELS.get(used % CHANNELS.size());
            if (used < CHANNELS.size()) {
                output.send(new OutputEvent.ProgramChange(piano ? pianoSound.orElseThrow() : Instrument.of(added), channel));
            }
            return channel;
        });
    }
}
