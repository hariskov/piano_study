package bg.petarh.piano.api.session;

import bg.petarh.piano.engine.evaluation.Evaluation;
import bg.petarh.piano.engine.run.SessionListener;
import bg.petarh.piano.midi.output.OutputConnection;
import bg.petarh.piano.midi.output.OutputEvent;
import bg.petarh.piano.midi.value.Instrument;
import bg.petarh.piano.midi.value.MidiChannel;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.model.note.Target;
import bg.petarh.piano.model.pitch.Pitch;

import java.time.Duration;
import java.util.Optional;
import java.util.Set;

/** Guess the note: plays each target so it can be found by ear, again after a wrong key and when asked. */
final class TargetSound implements SessionListener {

    private static final MidiChannel CHOSEN_SOUND = MidiChannel.of(1);
    private static final MidiChannel OWN_SOUND = MidiChannel.of(0);
    private static final Duration LENGTH = Duration.ofMillis(900);

    private final OutputConnection output;
    private final Velocity velocity;
    private final MidiChannel channel;
    private Target current;
    private Set<Pitch> sounding = Set.of();
    private long played;

    // Without a chosen sound the notes go on the output's first channel, where a digital piano plays its own sound.
    TargetSound(OutputConnection output, Velocity velocity, Optional<Instrument> sound) {
        this.output = output;
        this.velocity = velocity;
        this.channel = sound.isPresent() ? CHOSEN_SOUND : OWN_SOUND;
        sound.ifPresent(this::changeSound);
    }

    void changeSound(Instrument sound) {
        output.send(new OutputEvent.ProgramChange(sound, channel));
    }

    @Override
    public synchronized void onTargetChanged(Optional<Target> target) {
        current = target.orElse(null);
        play();
    }

    @Override
    public void onEvaluation(Evaluation evaluation) {
        if (evaluation instanceof Evaluation.WrongNote) {
            replay();
        }
    }

    synchronized void replay() {
        play();
    }

    private void play() {
        silence();
        if (current == null) {
            return;
        }
        sounding = Set.copyOf(current.pitches());
        sounding.forEach(pitch -> output.send(new OutputEvent.NoteOn(pitch, velocity, channel)));
        long playing = ++played;
        Thread.ofVirtual().name("target-sound").start(() -> {
            try {
                Thread.sleep(LENGTH);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            endIfStill(playing);
        });
    }

    private synchronized void endIfStill(long playing) {
        if (playing == played) {
            silence();
        }
    }

    private void silence() {
        sounding.forEach(pitch -> output.send(new OutputEvent.NoteOff(pitch, channel)));
        sounding = Set.of();
    }
}
