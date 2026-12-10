package bg.petarh.piano.engine.songs;

import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.score.Placed;
import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.Tempo;
import bg.petarh.piano.model.time.TempoMap;

import java.util.ArrayList;
import java.util.List;

/** The stretch of a song from {@code start} up to {@code end} (positions in whole notes), whole bars or not. */
public record SongSection(Fraction start, Fraction end) {

    public static final int MAX_PASSES = 99;

    public SongSection {
        if (start.compareTo(end) >= 0) {
            throw new IllegalArgumentException("Choose a start before the end: " + start + "–" + end);
        }
    }

    public static SongSection whole(Score score) {
        return bars(score, 1, score.measureCount());
    }

    public static SongSection bars(Score score, int firstBar, int lastBar) {
        if (firstBar < 1 || lastBar < firstBar) {
            throw new IllegalArgumentException("Choose bars from 1 up, the first bar before the last: "
                    + firstBar + "–" + lastBar);
        }
        List<Fraction> starts = score.measureStarts();
        if (lastBar > starts.size()) {
            throw new IllegalArgumentException("The song has " + starts.size() + " bars; bar " + lastBar
                    + " doesn't exist");
        }
        return new SongSection(starts.get(firstBar - 1), lastBar < starts.size() ? starts.get(lastBar) : score.length());
    }

    public static SongSection between(Score score, Fraction from, Fraction to) {
        if (from.compareTo(Fraction.ZERO) < 0 || to.compareTo(score.length()) > 0) {
            throw new IllegalArgumentException("Choose points inside the song, which is " + score.length()
                    + " whole notes long: " + from + "–" + to);
        }
        return new SongSection(from, to);
    }

    public int firstBar(Score score) {
        return score.measureIndexAt(start) + 1;
    }

    public int lastBar(Score score) {
        int index = score.measureIndexAt(end);
        return score.measureStarts().get(index).equals(end) ? index : index + 1;
    }

    public SectionLoop loop(Score score, SongSelection selection, int passes) {
        if (passes < 1 || passes > MAX_PASSES) {
            throw new IllegalArgumentException("Repeat a section 1 to " + MAX_PASSES + " times: " + passes);
        }
        Fraction length = end.minus(start);
        List<NoteEvent> played = repeated(within(selection.played()), length, passes);
        if (played.isEmpty()) {
            throw new IllegalArgumentException("Bars " + firstBar(score) + "–" + lastBar(score)
                    + " have no notes for you to play");
        }
        return new SectionLoop(played, repeated(within(selection.accompaniment()), length, passes),
                tempoMap(score, length, passes), length, passes);
    }

    private List<NoteEvent> within(List<NoteEvent> notes) {
        List<NoteEvent> kept = new ArrayList<>();
        for (NoteEvent note : notes) {
            if (note.start().compareTo(start) >= 0 && note.start().compareTo(end) < 0) {
                Fraction noteEnd = note.end().compareTo(end) > 0 ? end : note.end();
                Fraction moved = note.start().minus(start);
                kept.add(note.at(moved, noteEnd.minus(note.start())));
            }
        }
        return kept;
    }

    private static List<NoteEvent> repeated(List<NoteEvent> notes, Fraction length, int passes) {
        List<NoteEvent> all = new ArrayList<>();
        for (int pass = 0; pass < passes; pass++) {
            Fraction offset = length.times(pass);
            for (NoteEvent note : notes) {
                all.add(note.at(note.start().plus(offset), note.duration()));
            }
        }
        return all;
    }

    private TempoMap tempoMap(Score score, Fraction length, int passes) {
        Tempo first = score.tempoMap().tempoAt(start);
        TempoMap map = TempoMap.constant(first);
        for (int pass = 0; pass < passes; pass++) {
            Fraction offset = length.times(pass);
            if (pass > 0) {
                map = map.withChangeAt(offset, first);
            }
            for (Placed<Tempo> change : score.tempos()) {
                if (change.at().compareTo(start) > 0 && change.at().compareTo(end) < 0) {
                    map = map.withChangeAt(change.at().minus(start).plus(offset), change.value());
                }
            }
        }
        return map;
    }
}
