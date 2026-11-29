package bg.petarh.piano.api.session;

import bg.petarh.piano.api.rpc.EventSink;
import bg.petarh.piano.api.session.Messages.EvalEvent;
import bg.petarh.piano.api.session.Messages.NoteInfo;
import bg.petarh.piano.api.session.Messages.StateEvent;
import bg.petarh.piano.api.session.Messages.TargetEvent;
import bg.petarh.piano.engine.evaluation.Evaluation;
import bg.petarh.piano.engine.run.SessionListener;
import bg.petarh.piano.engine.session.SessionState;
import bg.petarh.piano.model.note.Target;

import java.util.Optional;
import java.util.function.Function;

final class SessionEvents implements SessionListener {

    private static final long NANOS_PER_MILLI = 1_000_000L;

    private final EventSink events;
    private final Function<Target, Optional<ChordDescription>> chords;

    SessionEvents(EventSink events, Function<Target, Optional<ChordDescription>> chords) {
        this.events = events;
        this.chords = chords;
    }

    @Override
    public void onStateChanged(SessionState state) {
        Messages.STATE.send(events, new StateEvent(state.name()));
    }

    @Override
    public void onTargetChanged(Optional<Target> target) {
        target.ifPresent(next -> {
            Optional<ChordDescription> chord = chords.apply(next);
            Messages.TARGET.send(events, new TargetEvent(next.start().toString(),
                    chord.map(ChordDescription::name).orElse(null),
                    next.notes().stream().map(note -> NoteInfo.of(note,
                            chord.map(described -> described.noteNames().get(note.pitch())))).toList()));
        });
    }

    @Override
    public void onEvaluation(Evaluation evaluation) {
        Messages.EVAL.send(events, switch (evaluation) {
            case Evaluation.CorrectNote correct -> new EvalEvent("CORRECT", correct.pitch().name(), null, null);
            case Evaluation.WrongNote wrong -> new EvalEvent("WRONG", wrong.pitch().name(), null, null);
            case Evaluation.TargetCompleted ignored -> new EvalEvent("TARGET_COMPLETED", null, null, null);
            case Evaluation.TimedNote timed -> new EvalEvent("TIMED", timed.note().pitch().name(),
                    timed.grade().name(), Math.round((double) timed.offsetNanos() / NANOS_PER_MILLI));
            case Evaluation.MissedNote missed -> new EvalEvent("MISSED", missed.note().pitch().name(), null, null);
        });
    }
}
