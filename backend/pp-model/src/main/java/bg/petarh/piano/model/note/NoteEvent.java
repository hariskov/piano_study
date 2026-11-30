package bg.petarh.piano.model.note;

import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;

import java.util.Objects;

/** {@code program} is the General MIDI instrument the note sounds with when the app plays it, 0 being the grand piano. */
public record NoteEvent(Pitch pitch, Fraction start, Fraction duration, Hand hand, int program) {

    public static final int GRAND_PIANO = 0;
    private static final int HIGHEST_PROGRAM = 127;

    public NoteEvent(Pitch pitch, Fraction start, Fraction duration, Hand hand) {
        this(pitch, start, duration, hand, GRAND_PIANO);
    }

    public NoteEvent {
        Objects.requireNonNull(pitch, "pitch");
        Objects.requireNonNull(start, "start");
        Objects.requireNonNull(duration, "duration");
        Objects.requireNonNull(hand, "hand");
        if (start.compareTo(Fraction.ZERO) < 0) {
            throw new IllegalArgumentException("Note cannot start before the beginning: " + start);
        }
        if (!duration.isPositive()) {
            throw new IllegalArgumentException("Note duration must be positive: " + duration);
        }
        checkProgram(program);
    }

    public static int checkProgram(int program) {
        if (program < GRAND_PIANO || program > HIGHEST_PROGRAM) {
            throw new IllegalArgumentException("A General MIDI program is 0-127: " + program);
        }
        return program;
    }

    public NoteEvent at(Fraction newStart, Fraction newDuration) {
        return new NoteEvent(pitch, newStart, newDuration, hand, program);
    }

    public NoteEvent withPitch(Pitch newPitch) {
        return new NoteEvent(newPitch, start, duration, hand, program);
    }

    public Fraction end() {
        return start.plus(duration);
    }
}
