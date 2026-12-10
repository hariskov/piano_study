package bg.petarh.piano.importmidi;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.time.Fraction;

import java.util.Optional;
import java.util.Set;

/**
 * {@code pickup} is the length of an upbeat before the first full bar (zero for none), as a MIDI file can't mark one.
 * {@code excludedParts} names parts by the ids a conversion with the same other options gives them
 * ("P1", "P2", …), so a preview's ids can be used to leave parts out of the import.
 * {@code title} and {@code key}, when given, replace the ones read from (or estimated for) the file.
 */
public record MidiImportOptions(Fraction grid, boolean triplets, int splitPoint, Set<String> excludedParts,
                                Fraction pickup, Optional<String> title, Optional<KeySignature> key) {

    private static final int MIDDLE_C = 60;
    private static final MidiImportOptions DEFAULTS = new MidiImportOptions(Fraction.of(1, 16), false, MIDDLE_C, Set.of(),
            Fraction.ZERO, Optional.empty(), Optional.empty());

    public MidiImportOptions {
        if (!grid.isPositive()) {
            throw new IllegalArgumentException("The quantisation grid must be positive: " + grid);
        }
        if (splitPoint < 0 || splitPoint > 127) {
            throw new IllegalArgumentException("The split point must be a MIDI note 0-127: " + splitPoint);
        }
        excludedParts = Set.copyOf(excludedParts);
        title = title.map(String::strip).filter(text -> !text.isEmpty());
        if (pickup.compareTo(Fraction.ZERO) < 0) {
            throw new IllegalArgumentException("The upbeat can't be negative: " + pickup);
        }
    }

    public static MidiImportOptions defaults() {
        return DEFAULTS;
    }

    public MidiImportOptions withGrid(Fraction value) {
        return new MidiImportOptions(value, triplets, splitPoint, excludedParts, pickup, title, key);
    }

    public MidiImportOptions withTriplets(boolean value) {
        return new MidiImportOptions(grid, value, splitPoint, excludedParts, pickup, title, key);
    }

    public MidiImportOptions withSplitPoint(int midiNote) {
        return new MidiImportOptions(grid, triplets, midiNote, excludedParts, pickup, title, key);
    }

    public MidiImportOptions withExcludedParts(Set<String> partIds) {
        return new MidiImportOptions(grid, triplets, splitPoint, partIds, pickup, title, key);
    }

    public MidiImportOptions withPickup(Fraction length) {
        return new MidiImportOptions(grid, triplets, splitPoint, excludedParts, length, title, key);
    }

    public MidiImportOptions withTitle(String value) {
        return new MidiImportOptions(grid, triplets, splitPoint, excludedParts, pickup, Optional.of(value), key);
    }

    public MidiImportOptions withKey(KeySignature value) {
        return new MidiImportOptions(grid, triplets, splitPoint, excludedParts, pickup, title, Optional.of(value));
    }
}
