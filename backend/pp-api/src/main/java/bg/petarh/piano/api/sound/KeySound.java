package bg.petarh.piano.api.sound;

import bg.petarh.piano.library.settings.Settings;
import bg.petarh.piano.midi.output.InputEcho;
import bg.petarh.piano.midi.output.MidiOutputPort;
import bg.petarh.piano.midi.output.OutputConnection;
import bg.petarh.piano.midi.value.Instrument;
import bg.petarh.piano.midi.value.MidiChannel;

import java.util.Optional;
import java.util.function.Function;

/** Plays the keys you press through the saved output, when the settings ask for it (DEV-14). */
public final class KeySound {

    // Playback uses channel 2 and the metronome channel 10, so your own keys get the first channel.
    static final MidiChannel CHANNEL = MidiChannel.of(0);

    private KeySound() {
    }

    public static Optional<String> output(Settings settings, MidiOutputPort connected) {
        return output(settings, connected, Optional.empty());
    }

    // A session may name where its sounds go (the computer, while the saved piano is unplugged); keys go there too.
    public static Optional<String> output(Settings settings, MidiOutputPort connected, Optional<String> chosen) {
        return settings.keySound() ? chosen.or(settings::output).filter(id -> isConnected(id, connected)) : Optional.empty();
    }

    public static Optional<InputEcho> echo(Settings settings, MidiOutputPort connected, Function<String, OutputConnection> outputs) {
        return echo(settings, connected, Optional.empty(), outputs);
    }

    public static Optional<InputEcho> echo(Settings settings, MidiOutputPort connected, Optional<String> chosen,
                                           Function<String, OutputConnection> outputs) {
        return output(settings, connected, chosen).map(outputs)
                .map(output -> instrument(settings).map(sound -> InputEcho.playing(sound, output, CHANNEL))
                        .orElseGet(() -> new InputEcho(output, CHANNEL)));
    }

    public static Optional<Instrument> instrument(Settings settings) {
        return settings.instrument() == Settings.OWN_SOUND ? Optional.empty() : Optional.of(Instrument.of(settings.instrument()));
    }

    private static boolean isConnected(String id, MidiOutputPort connected) {
        return connected.devices().stream().anyMatch(device -> device.id().value().equals(id));
    }
}
