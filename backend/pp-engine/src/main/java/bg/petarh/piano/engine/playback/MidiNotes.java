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
import java.util.stream.IntStream;

/** Plays each instrument on its own channel, set to its sound the first time it is heard. */
public final class MidiNotes implements NoteOutput {

    // Channel 1 plays your own keys and channel 10 is General MIDI's drums, used by the metronome.
    private static final List<MidiChannel> CHANNELS = IntStream.range(1, 16).filter(channel -> channel != 9)
            .mapToObj(MidiChannel::of).toList();
    private static final Velocity DEFAULT_VELOCITY = Velocity.of(72);

    private final OutputConnection output;
    private final Velocity velocity;
    private final Map<Integer, MidiChannel> channels = new LinkedHashMap<>();

    public MidiNotes(OutputConnection output) {
        this(output, DEFAULT_VELOCITY);
    }

    public MidiNotes(OutputConnection output, Velocity velocity) {
        this.output = output;
        this.velocity = velocity;
    }

    @Override
    public void noteOn(NoteEvent note) {
        output.send(new OutputEvent.NoteOn(note.pitch(), velocity, channelOf(note.program())));
    }

    @Override
    public void noteOff(NoteEvent note) {
        output.send(new OutputEvent.NoteOff(note.pitch(), channelOf(note.program())));
    }

    @Override
    public void allOff() {
        channels.values().stream().distinct().forEach(channel -> output.send(new OutputEvent.AllNotesOff(channel)));
    }

    // With more instruments than channels, the later ones share a channel and its sound.
    private MidiChannel channelOf(int program) {
        return channels.computeIfAbsent(program, added -> {
            MidiChannel channel = CHANNELS.get(channels.size() % CHANNELS.size());
            if (channels.size() < CHANNELS.size()) {
                output.send(new OutputEvent.ProgramChange(Instrument.of(added), channel));
            }
            return channel;
        });
    }
}
