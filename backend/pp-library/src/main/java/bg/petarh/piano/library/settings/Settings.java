package bg.petarh.piano.library.settings;

import bg.petarh.piano.model.keyboard.KeyboardRange;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

public final class Settings {

    static final int LARGEST_LATENCY_OFFSET_MS = 500;
    static final int LAST_INSTRUMENT = 127;
    /** The instrument that leaves the output in the sound chosen on it, such as a digital piano's own. */
    public static final int OWN_SOUND = -1;
    static final Set<String> HIDEABLE = Set.of("keyboard", "sheet");

    private static final Settings DEFAULTS = new Settings(null, null, Map.of(), Map.of(), 0, OWN_SOUND, false, Set.of());

    private final String input;
    private final String output;
    private final Map<String, KeyboardRange> keyboards;
    private final Map<String, Integer> tempos;
    private final int latencyOffsetMs;
    private final int instrument;
    private final boolean keySound;
    private final Set<String> hidden;

    private Settings(String input, String output, Map<String, KeyboardRange> keyboards, Map<String, Integer> tempos,
                     int latencyOffsetMs, int instrument, boolean keySound, Set<String> hidden) {
        this.input = input;
        this.output = output;
        this.keyboards = Map.copyOf(keyboards);
        this.tempos = Map.copyOf(tempos);
        this.latencyOffsetMs = latencyOffsetMs;
        this.instrument = instrument;
        this.keySound = keySound;
        this.hidden = Collections.unmodifiableSortedSet(new TreeSet<>(hidden));
    }

    public static Settings defaults() {
        return DEFAULTS;
    }

    public Optional<String> input() {
        return Optional.ofNullable(input);
    }

    public Optional<String> output() {
        return Optional.ofNullable(output);
    }

    public Optional<KeyboardRange> keyboardFor(String deviceId) {
        return Optional.ofNullable(keyboards.get(deviceId));
    }

    public Map<String, KeyboardRange> keyboards() {
        return keyboards;
    }

    public Optional<Integer> tempoFor(String mode) {
        return Optional.ofNullable(tempos.get(mode));
    }

    public Map<String, Integer> tempos() {
        return tempos;
    }

    public int latencyOffsetMs() {
        return latencyOffsetMs;
    }

    /** The General MIDI program (0–127) that the keys you play sound with. */
    public int instrument() {
        return instrument;
    }

    /** Whether the keys you play are also sent to the output. */
    public boolean keySound() {
        return keySound;
    }

    /** The parts of the practice screen the user has hidden: {@code keyboard} and {@code sheet}. */
    public Set<String> hidden() {
        return hidden;
    }

    public Settings withInput(String deviceId) {
        return new Settings(Objects.requireNonNull(deviceId), output, keyboards, tempos, latencyOffsetMs, instrument,
                keySound, hidden);
    }

    public Settings withOutput(String deviceId) {
        return new Settings(input, Objects.requireNonNull(deviceId), keyboards, tempos, latencyOffsetMs, instrument,
                keySound, hidden);
    }

    public Settings withKeyboard(String deviceId, KeyboardRange range) {
        Map<String, KeyboardRange> changed = new HashMap<>(keyboards);
        changed.put(deviceId, range);
        return new Settings(input, output, changed, tempos, latencyOffsetMs, instrument, keySound, hidden);
    }

    public Settings withTempo(String mode, int bpm) {
        Map<String, Integer> changed = new HashMap<>(tempos);
        changed.put(mode, bpm);
        return new Settings(input, output, keyboards, changed, latencyOffsetMs, instrument, keySound, hidden);
    }

    public Settings withLatencyOffset(int milliseconds) {
        if (Math.abs(milliseconds) > LARGEST_LATENCY_OFFSET_MS) {
            throw new IllegalArgumentException("Latency offset must be within ±" + LARGEST_LATENCY_OFFSET_MS
                    + " ms: " + milliseconds);
        }
        return new Settings(input, output, keyboards, tempos, milliseconds, instrument, keySound, hidden);
    }

    public Settings withInstrument(int program) {
        if (program < OWN_SOUND || program > LAST_INSTRUMENT) {
            throw new IllegalArgumentException("Instrument must be a General MIDI program 0-127, or -1 for the output's own sound: " + program);
        }
        return new Settings(input, output, keyboards, tempos, latencyOffsetMs, program, keySound, hidden);
    }

    public Settings withKeySound(boolean on) {
        return new Settings(input, output, keyboards, tempos, latencyOffsetMs, instrument, on, hidden);
    }

    public Settings withHidden(Set<String> parts) {
        for (String part : parts) {
            if (!HIDEABLE.contains(part)) {
                throw new IllegalArgumentException("Only " + new TreeSet<>(HIDEABLE) + " can be hidden: " + part);
            }
        }
        return new Settings(input, output, keyboards, tempos, latencyOffsetMs, instrument, keySound, parts);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Settings settings
                && Objects.equals(settings.input, input)
                && Objects.equals(settings.output, output)
                && settings.keyboards.equals(keyboards)
                && settings.tempos.equals(tempos)
                && settings.latencyOffsetMs == latencyOffsetMs
                && settings.instrument == instrument
                && settings.keySound == keySound
                && settings.hidden.equals(hidden);
    }

    @Override
    public int hashCode() {
        return Objects.hash(input, output, keyboards, tempos, latencyOffsetMs, instrument, keySound, hidden);
    }

    @Override
    public String toString() {
        return "Settings[input=" + input + ", output=" + output + ", keyboards=" + keyboards + ", tempos=" + tempos
                + ", latencyOffsetMs=" + latencyOffsetMs + ", instrument=" + instrument + ", keySound=" + keySound
                + ", hidden=" + hidden + "]";
    }
}
