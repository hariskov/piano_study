package bg.petarh.piano.importmidi;

import bg.petarh.piano.model.key.KeyMode;
import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.score.Part;
import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.model.score.ScoreNote;
import bg.petarh.piano.model.score.Spelling;
import bg.petarh.piano.model.score.Tie;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.Tempo;
import bg.petarh.piano.model.time.TimeSignature;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.TreeMap;
import java.util.stream.Collectors;

public final class MidiToScore {

    private static final long MICROS_PER_MINUTE = 60_000_000L;
    // LilyPond names tracks "control track" or "Track 0", or after its own syntax ("\\new", ":uniqueContext0").
    private static final Pattern MEANINGLESS = Pattern.compile("(?i)control track|track \\d+|[\\\\:].*");

    private record Voice(int number, Fraction chordStart, Fraction end) {
    }

    public MidiToScore() {
    }

    public MidiConversion convert(RawMidi raw, MidiImportOptions options, String fileTitle) {
        Set<String> warnings = new LinkedHashSet<>(raw.warnings());
        Quantiser quantiser = new Quantiser(raw.ticksPerQuarter(), options);
        TreeMap<Fraction, TimeSignature> times = new TreeMap<>();
        for (RawTimeSignature time : raw.timeSignatures()) {
            try {
                times.put(quantiser.position(time.tick()), TimeSignature.of(time.numerator(), time.denominator()));
            } catch (IllegalArgumentException e) {
                warnings.add("The time signature " + time.numerator() + "/" + time.denominator() + " was ignored");
            }
        }
        TreeMap<Fraction, KeySignature> keys = new TreeMap<>();
        for (RawKeySignature key : raw.keySignatures()) {
            try {
                keys.put(quantiser.position(key.tick()), KeySignature.of(key.fifths(), key.minor() ? KeyMode.MINOR : KeyMode.MAJOR));
            } catch (IllegalArgumentException e) {
                warnings.add("A key signature with " + key.fifths() + " sharps or flats was ignored");
            }
        }
        TreeMap<Fraction, Tempo> tempos = new TreeMap<>();
        for (RawTempo tempo : raw.tempos()) {
            tempos.put(quantiser.position(tempo.tick()), tempo(tempo.microsPerQuarter(), warnings));
        }

        Map<RawMidi.TrackChannel, List<RawNote>> byPart = raw.notes().stream()
                .collect(Collectors.groupingBy(note -> new RawMidi.TrackChannel(note.track(), note.channel()),
                        () -> new TreeMap<>(Comparator.comparingInt(RawMidi.TrackChannel::track)
                                .thenComparingInt(RawMidi.TrackChannel::channel)),
                        Collectors.toList()));
        List<Draft> drafts = new ArrayList<>();
        for (Map.Entry<RawMidi.TrackChannel, List<RawNote>> part : byPart.entrySet()) {
            if (part.getKey().channel() == GeneralMidi.PERCUSSION_CHANNEL) {
                warnings.add("Percussion (channel 10) can't be played on the piano and was left out");
                continue;
            }
            List<Quantiser.Span> spans = part.getValue().stream()
                    .map(note -> quantiser.place(note.pitch(), note.startTick(), note.endTick())).toList();
            drafts.add(new Draft(name(raw, part.getKey()), program(raw, part.getKey()), isPiano(raw, part.getKey()), spans, List.of()));
        }
        if (options.key().isPresent()) {
            keys.clear();
            keys.put(Fraction.ZERO, options.key().get());
        } else if (keys.isEmpty() && !drafts.isEmpty()) {
            KeySignature estimated = KeyEstimator.estimate(drafts.stream().flatMap(draft -> draft.spans().stream()).toList());
            keys.put(Fraction.ZERO, estimated);
            warnings.add("The file has no key signature; the key was estimated as " + estimated);
        }
        List<Part> parts = new ArrayList<>();
        Map<String, String> instruments = new LinkedHashMap<>();
        Fraction lastEnd = Fraction.ZERO;
        List<Draft> arranged = HandSplitter.arrange(drafts, options.splitPoint());
        for (int index = 0; index < arranged.size(); index++) {
            Draft draft = arranged.get(index);
            String id = "P" + (index + 1);
            if (options.excludedParts().contains(id)) {
                continue;
            }
            for (Quantiser.Span note : draft.spans()) {
                lastEnd = note.end().compareTo(lastEnd) > 0 ? note.end() : lastEnd;
            }
            parts.add(new Part(id, draft.name(), draft.staffCount(), draft.program(), scored(draft, keys)));
            instruments.put(id, draft.instrument());
        }
        if (parts.isEmpty() && !arranged.isEmpty()) {
            throw new IllegalArgumentException("Choose at least one part to import");
        }

        List<Fraction> measureStarts = measureStarts(lastEnd, times, options.pickup());
        Fraction lastStart = measureStarts.getLast();
        boolean onlyUpbeat = options.pickup().isPositive() && measureStarts.size() == 1;
        Fraction length = onlyUpbeat ? options.pickup() : lastStart.plus(measureLength(lastStart, times));
        Score.Builder score = Score.builder(options.title().orElseGet(() -> title(raw, fileTitle)));
        if (options.pickup().isPositive()) {
            score.measureStarts(measureStarts);
        }
        parts.forEach(score::part);
        times.forEach((at, time) -> inside(at, length, () -> score.timeSignature(at, time)));
        keys.forEach((at, key) -> inside(at, length, () -> score.key(at, key)));
        tempos.forEach((at, tempo) -> inside(at, length, () -> score.tempo(at, tempo)));
        return new MidiConversion(score.length(length).build(), new ArrayList<>(warnings), instruments);
    }

    private static List<ScoreNote> scored(Draft draft, TreeMap<Fraction, KeySignature> keys) {
        List<ScoreNote> scored = new ArrayList<>();
        for (int staff = 1; staff <= draft.staffCount(); staff++) {
            scored.addAll(voiced(draft.notesOn(staff), staff, keys));
        }
        return scored;
    }

    private static List<ScoreNote> voiced(List<Quantiser.Span> notes, int staff, TreeMap<Fraction, KeySignature> keys) {
        List<Quantiser.Span> ordered = notes.stream()
                .sorted(Comparator.comparing(Quantiser.Span::start)
                        .thenComparing(Quantiser.Span::pitch, Comparator.reverseOrder()))
                .toList();
        List<Voice> voices = new ArrayList<>();
        List<ScoreNote> scored = new ArrayList<>();
        for (Quantiser.Span note : ordered) {
            int voice = chooseVoice(voices, note);
            Map.Entry<Fraction, KeySignature> key = keys.floorEntry(note.start());
            boolean flats = key != null && key.getValue().usesFlats();
            scored.add(new ScoreNote(Spelling.of(Pitch.of(note.pitch()), flats), note.start(),
                    note.end().minus(note.start()), staff, voice, Tie.NONE));
        }
        return scored;
    }

    private static int chooseVoice(List<Voice> voices, Quantiser.Span note) {
        for (int index = 0; index < voices.size(); index++) {
            Voice voice = voices.get(index);
            boolean sameChord = voice.chordStart().equals(note.start()) && voice.end().equals(note.end());
            if (sameChord) {
                return voice.number();
            }
            if (voice.end().compareTo(note.start()) <= 0) {
                voices.set(index, new Voice(voice.number(), note.start(), note.end()));
                return voice.number();
            }
        }
        Voice added = new Voice(voices.size() + 1, note.start(), note.end());
        voices.add(added);
        return added.number();
    }

    // Bars run back to back from the end of the upbeat (or from the start without one) past the last note.
    private static List<Fraction> measureStarts(Fraction lastEnd, TreeMap<Fraction, TimeSignature> times, Fraction pickup) {
        if (pickup.compareTo(measureLength(Fraction.ZERO, times)) >= 0) {
            throw new IllegalArgumentException("The upbeat must be shorter than the first bar ("
                    + measureLength(Fraction.ZERO, times) + "): " + pickup);
        }
        List<Fraction> starts = new ArrayList<>(List.of(Fraction.ZERO));
        Fraction at = pickup.isPositive() ? pickup : measureLength(Fraction.ZERO, times);
        while (at.compareTo(lastEnd) < 0) {
            starts.add(at);
            at = at.plus(measureLength(at, times));
        }
        return starts;
    }

    private static Fraction measureLength(Fraction at, TreeMap<Fraction, TimeSignature> times) {
        Map.Entry<Fraction, TimeSignature> time = times.floorEntry(at);
        return (time == null ? TimeSignature.COMMON_TIME : time.getValue()).measureLength();
    }

    private static void inside(Fraction at, Fraction length, Runnable add) {
        if (at.isZero() || at.compareTo(length) < 0) {
            add.run();
        }
    }

    private static Tempo tempo(int microsPerQuarter, Set<String> warnings) {
        long bpm = Math.round((double) MICROS_PER_MINUTE / microsPerQuarter);
        int clamped = Math.clamp(bpm, Tempo.SLOWEST_BPM, Tempo.FASTEST_BPM);
        if (clamped != bpm) {
            warnings.add("A tempo of " + bpm + " BPM was changed to " + clamped + " BPM, the closest that can be played");
        }
        return Tempo.of(clamped);
    }

    // A first track with notes is named after its instrument, not the song; only a conductor track carries a title.
    private static String title(RawMidi raw, String fileTitle) {
        boolean conductor = raw.notes().stream().noneMatch(note -> note.track() == 0);
        return raw.trackName(0).filter(name -> conductor && isMeaningful(name)).orElse(fileTitle);
    }

    private static boolean isMeaningful(String trackName) {
        return !trackName.isBlank() && !MEANINGLESS.matcher(trackName.strip()).matches();
    }

    private static boolean isPiano(RawMidi raw, RawMidi.TrackChannel part) {
        return raw.program(part.track(), part.channel()).map(GeneralMidi::isPiano).orElse(true);
    }

    private static String name(RawMidi raw, RawMidi.TrackChannel part) {
        return raw.trackName(part.track()).filter(MidiToScore::isMeaningful).orElseGet(() -> GeneralMidi.instrument(program(raw, part)));
    }

    private static int program(RawMidi raw, RawMidi.TrackChannel part) {
        return raw.program(part.track(), part.channel()).orElse(GeneralMidi.DEFAULT_PROGRAM);
    }
}
