package bg.petarh.piano.api.session;

import bg.petarh.piano.engine.evaluation.FollowMode;
import bg.petarh.piano.engine.run.Summary;
import bg.petarh.piano.engine.session.SessionTiming;
import bg.petarh.piano.library.progress.SessionRecord;
import bg.petarh.piano.engine.songs.OutOfRange;
import bg.petarh.piano.engine.songs.SectionLoop;
import bg.petarh.piano.engine.songs.SongSection;
import bg.petarh.piano.engine.songs.SongSelection;
import bg.petarh.piano.engine.targets.TargetSource;
import bg.petarh.piano.generator.chords.ChordEvent;
import bg.petarh.piano.generator.chords.BassPattern;
import bg.petarh.piano.generator.chords.ChordSettings;
import bg.petarh.piano.generator.chords.PatternBar;
import bg.petarh.piano.generator.chords.PatternGenerator;
import bg.petarh.piano.generator.chords.Progression;
import bg.petarh.piano.generator.chords.ProgressionGenerator;
import bg.petarh.piano.generator.chords.RandomChordGenerator;
import bg.petarh.piano.generator.notes.Level;
import bg.petarh.piano.generator.notes.RandomNotesGenerator;
import bg.petarh.piano.generator.notes.RandomNotesOptions;
import bg.petarh.piano.generator.notes.RandomNotesSettings;
import bg.petarh.piano.library.settings.Settings;
import bg.petarh.piano.model.chord.Chord;
import bg.petarh.piano.model.chord.ChordType;
import bg.petarh.piano.model.chord.Inversion;
import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.keyboard.KeyboardRange;
import bg.petarh.piano.model.note.Hand;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.model.note.NoteEvent;
import bg.petarh.piano.model.note.Target;
import bg.petarh.piano.model.note.Targets;
import bg.petarh.piano.model.score.Part;
import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.model.pitch.Pitch;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.NoteValue;
import bg.petarh.piano.model.time.Tempo;
import bg.petarh.piano.model.time.TimeSignature;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Consumer;
import java.util.function.Supplier;
import java.util.stream.Collectors;

final class PracticePlan {

    private static final int DEFAULT_PLAYBACK_VOLUME = 57;

    private static final int DEFAULT_TEMPO = 90;
    private static final int DEFAULT_NOTES = 50;
    private static final int DEFAULT_COUNT_IN_BARS = 1;
    private static final int FULL_TEMPO_PERCENT = 100;

    private final Settings settings;
    private final SessionTiming timing;
    private final FollowMode mode;
    private final long seed;
    private final KeySignature key;
    private record BarChord(Chord chord, Optional<String> degree) {
    }

    private final Map<Fraction, BarChord> chordsByStart = new ConcurrentHashMap<>();
    private final SwitchingMeasures measures;
    private final TargetSource targets;
    private final Integer songTempo;
    private final List<String> notices;
    private final List<NoteEvent> accompaniment;
    private final List<NoteEvent> songNotes;
    private final SectionLoop loop;
    private final Fraction sectionStart;
    private final Score song;
    private final String partId;
    private final SongSection section;
    private volatile SessionStartParams params;

    private PracticePlan(SessionStartParams params, Settings settings, SessionTiming timing, FollowMode mode,
                         long seed) {
        this.params = params;
        this.settings = settings;
        this.timing = timing;
        this.mode = mode;
        this.seed = seed;
        this.key = KeySignature.parse(or(params.key(), "C"));
        this.measures = new SwitchingMeasures(measuresFor(params, seed, 0));
        TargetSource source = TargetSource.fromMeasures(measures);
        int notes = or(params.notes(), DEFAULT_NOTES);
        this.targets = notes > 0 ? source.limitedTo(notes) : source;
        this.songTempo = null;
        this.notices = List.of();
        this.accompaniment = List.of();
        this.songNotes = List.of();
        this.loop = null;
        this.sectionStart = null;
        this.song = null;
        this.partId = null;
        this.section = null;
    }

    private PracticePlan(SessionStartParams params, Settings settings, SessionTiming timing, FollowMode mode,
                         Score song, String partId, SongSection section, SectionLoop loop, List<String> notices) {
        this.params = params;
        this.settings = settings;
        this.timing = timing;
        this.mode = mode;
        this.seed = 0;
        this.key = song.keyAt(Fraction.ZERO);
        this.measures = null;
        this.targets = TargetSource.of(Targets.from(loop.played()));
        this.songTempo = loop.tempoMap().tempoAt(Fraction.ZERO).bpm();
        this.notices = List.copyOf(notices);
        this.accompaniment = loop.accompaniment();
        List<NoteEvent> whole = new ArrayList<>(loop.played());
        whole.addAll(loop.accompaniment());
        this.songNotes = List.copyOf(whole);
        this.loop = loop;
        this.sectionStart = section.start();
        this.song = song;
        this.partId = partId;
        this.section = section;
    }

    static PracticePlan fromSong(SessionStartParams params, Settings settings, Score song) {
        if (params.input() == null) {
            throw new IllegalArgumentException("input is required: the MIDI input device id");
        }
        FollowMode mode = followMode(params.mode());
        int percent = or(params.tempoPercent(), FULL_TEMPO_PERCENT);
        if (percent < 1) {
            throw new IllegalArgumentException("tempoPercent must be positive: " + percent);
        }

        String partId = params.part() != null ? params.part()
                : song.parts().stream().findFirst().map(Part::id)
                .orElseThrow(() -> new IllegalArgumentException("The song has no parts"));
        KeyboardRange keyboard = params.keyboard() != null
                ? KeyboardRange.parseKeyboard(params.keyboard())
                : settings.keyboardFor(params.input()).orElse(KeyboardRange.fullPiano());
        OutOfRange outOfRange = "skip".equalsIgnoreCase(params.outOfRange()) ? OutOfRange.SKIP : OutOfRange.SHIFT_OCTAVE;
        SongSelection selection = SongSelection.of(song, partId, hands(or(params.hands(), "right")), keyboard, outOfRange,
                or(params.playOtherHand(), true));
        SongSection section = section(params, song);
        SectionLoop loop = section.loop(song, selection, or(params.repeats(), 1));
        Fraction sectionStart = section.start();
        SessionTiming timing = new SessionTiming(loop.tempoMap().scaledBy(percent / 100.0),
                song.timeSignatureAt(sectionStart), or(params.countIn(), DEFAULT_COUNT_IN_BARS));
        List<String> notices = new ArrayList<>();
        if (selection.shifted() > 0) {
            notices.add(count(selection.shifted()) + " outside your keyboard " + was(selection.shifted())
                    + " moved by an octave");
        }
        if (selection.skipped() > 0) {
            notices.add(count(selection.skipped()) + " outside your keyboard " + was(selection.skipped()) + " skipped");
        }
        return new PracticePlan(params, settings, timing, mode, song, partId, section, loop, notices);
    }

    private static SongSection section(SessionStartParams params, Score song) {
        if (params.from() != null || params.to() != null) {
            Fraction from = params.from() != null ? wholeNotes("from", params.from()) : Fraction.ZERO;
            Fraction to = params.to() != null ? wholeNotes("to", params.to()) : song.length();
            return SongSection.between(song, from, to);
        }
        return SongSection.bars(song, or(params.fromBar(), 1), or(params.toBar(), song.measureCount()));
    }

    // A position in whole notes from the start of the song, as "13/4" or "3".
    private static Fraction wholeNotes(String name, String text) {
        String[] parts = text.strip().split("/");
        try {
            long numerator = Long.parseLong(parts[0].strip());
            long denominator = parts.length == 2 ? Long.parseLong(parts[1].strip()) : 1;
            if (parts.length <= 2) {
                return Fraction.of(numerator, denominator);
            }
        } catch (NumberFormatException | ArithmeticException e) {
            // Reported below.
        }
        throw new IllegalArgumentException(name + " must be a position in whole notes such as \"13/4\": " + text);
    }

    private static String count(int notes) {
        return notes + (notes == 1 ? " note" : " notes");
    }

    private static String was(int notes) {
        return notes == 1 ? "was" : "were";
    }

    boolean scored() {
        return mode == FollowMode.WAIT || mode == FollowMode.TEMPO;
    }

    int barAt(Fraction position) {
        if (song == null) {
            return 0;
        }
        Fraction length = loop.passLength();
        Fraction inPass = position.minus(length.times(position.dividedBy(length).floor()));
        return song.measureIndexAt(sectionStart.plus(inPass)) + 1;
    }

    SessionRecord record(Instant finishedAt, Summary summary, long elapsedMs, List<Integer> passes,
                         Map<Integer, Integer> mistakesByBar) {
        SessionStartParams started = params;
        boolean isSong = song != null;
        return new SessionRecord(finishedAt, started.exercise(), isSong ? started.songId() : null, partId,
                or(started.hands(), "right"), mode.name().toLowerCase(Locale.ROOT).replace('_', '-'),
                timing.tempo().bpm(), isSong ? or(started.tempoPercent(), FULL_TEMPO_PERCENT) : null,
                isSong ? section.firstBar(song) : null, isSong ? section.lastBar(song) : null, summary.accuracyPercent(),
                summary.timed(), summary.completedTargets(), summary.wrongKeys(), summary.perfect(), summary.good(),
                summary.ok(), summary.missed(), elapsedMs, passes, isSong ? mistakesByBar : Map.of());
    }

    Optional<Fraction> sectionStart() {
        return Optional.ofNullable(sectionStart);
    }

    Optional<List<Fraction>> barStarts() {
        return Optional.ofNullable(song).map(Score::measureStarts);
    }

    Optional<SectionLoop> loop() {
        return Optional.ofNullable(loop);
    }

    boolean isSong() {
        return measures == null;
    }

    Integer songTempo() {
        return songTempo;
    }

    List<String> notices() {
        return notices;
    }

    // 57 % gives velocity 72, which playback used before its volume could be set.
    Velocity playbackVelocity() {
        int volume = or(params.playbackVolume(), DEFAULT_PLAYBACK_VOLUME);
        if (volume < 1 || volume > 100) {
            throw new IllegalArgumentException("playbackVolume must be 1-100: " + volume);
        }
        return Velocity.of((int) Math.max(1, Math.round(127 * volume / 100.0)));
    }

    List<NoteEvent> playbackNotes() {
        return mode == FollowMode.LISTEN ? songNotes : accompaniment;
    }

    private static FollowMode followMode(String mode) {
        String name = or(mode, "wait").toUpperCase(Locale.ROOT).replace('-', '_');
        try {
            return FollowMode.valueOf(name);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("mode must be wait, tempo, listen or play-along: " + mode);
        }
    }

    static PracticePlan from(SessionStartParams params, Settings settings) {
        if (params.input() == null) {
            throw new IllegalArgumentException("input is required: the MIDI input device id");
        }
        FollowMode mode = followMode(params.mode());
        int bpm = params.tempo() != null ? params.tempo() : settings.tempoFor(modeKey(mode)).orElse(DEFAULT_TEMPO);
        SessionTiming timing = new SessionTiming(Tempo.of(bpm),
                TimeSignature.parse(or(params.time(), "4/4")), or(params.countIn(), DEFAULT_COUNT_IN_BARS));
        long seed = params.seed() != null ? params.seed() : ThreadLocalRandom.current().nextLong();
        return new PracticePlan(params, settings, timing, mode, seed);
    }

    TargetSource targets() {
        return targets;
    }

    SessionTiming timing() {
        return timing;
    }

    FollowMode mode() {
        return mode;
    }

    long seed() {
        return seed;
    }

    String modeKey() {
        return modeKey(mode);
    }

    Optional<ChordDescription> describe(Target target) {
        return Optional.ofNullable(chordsByStart.remove(target.start())).map(bar -> {
            Map<Pitch, String> spelled = new LinkedHashMap<>();
            target.pitches().forEach(pitch -> bar.chord().spell(pitch, key).ifPresent(name -> spelled.put(pitch, name)));
            return new ChordDescription(bar.chord().name(key) + bar.degree().map(degree -> " · " + degree).orElse(""),
                    spelled);
        });
    }

    Consumer<Optional<Target>> adjust(AdjustParams change) {
        if (isSong()) {
            throw new IllegalArgumentException("A song's hands and notes can't be changed while playing; start it again");
        }
        SessionStartParams adjusted = params.adjustedBy(change);
        measuresFor(adjusted, seed, 0);
        return current -> {
            long nextMeasure = current
                    .map(target -> target.start().dividedBy(timing.meter().measureLength()).floor() + 1)
                    .orElse(0L);
            measures.switchTo(measuresFor(adjusted, seed + nextMeasure, nextMeasure));
            targets.discardLookAhead();
            params = adjusted;
        };
    }

    private Supplier<List<NoteEvent>> measuresFor(SessionStartParams source, long generatorSeed, long firstMeasure) {
        Set<Hand> hands = hands(or(source.hands(), "right"));
        KeyboardRange range = source.range() != null ? KeyboardRange.parse(source.range()) : defaultRange(hands);
        KeyboardRange keyboard = source.keyboard() != null
                ? KeyboardRange.parseKeyboard(source.keyboard())
                : settings.keyboardFor(source.input()).orElse(KeyboardRange.fullPiano());
        NoteValue noteValue = NoteValue.valueOf(or(source.noteValue(), "quarter").toUpperCase(Locale.ROOT));
        return switch (or(source.exercise(), "")) {
            case "random" -> RandomNotesGenerator.withSeed(new RandomNotesSettings(hands, range, keyboard, key,
                    noteValue, timing.meter(), Level.of(or(source.level(), 1)), RandomNotesOptions.defaults()
                    .withAccidentals(or(source.accidentals(), false))
                    .withMixedNoteValues(or(source.mixed(), false))), generatorSeed, firstMeasure)::nextMeasure;
            case "chords" -> chords(source, hands, range, keyboard, noteValue, generatorSeed, firstMeasure);
            default -> throw new IllegalArgumentException("Unknown exercise, expected random or chords: "
                    + source.exercise());
        };
    }

    private Supplier<List<NoteEvent>> chords(SessionStartParams source, Set<Hand> hands, KeyboardRange range,
                                             KeyboardRange keyboard, NoteValue noteValue, long generatorSeed,
                                             long firstMeasure) {
        Set<ChordType> types = or(source.chordTypes(), List.of("maj", "min")).stream()
                .map(ChordType::forCode)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(ChordType.class)));
        Set<Inversion> inversions = or(source.inversions(), List.of(0)).stream()
                .map(Inversion::of)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(Inversion.class)));
        if (source.pattern() != null) {
            if (source.progression() == null) {
                throw new IllegalArgumentException("A left-hand pattern needs a style (progression) to follow");
            }
            PatternGenerator patterns = PatternGenerator.of(Progression.forCode(source.progression()),
                    BassPattern.forCode(source.pattern()), hands, range.intersect(keyboard).orElseThrow(
                            () -> new IllegalArgumentException("Range " + range + " is outside the keyboard " + keyboard)),
                    key, timing.meter(), firstMeasure);
            return () -> {
                PatternBar bar = patterns.nextMeasure();
                bar.events().forEach(event -> chordsByStart.put(event.start(),
                        new BarChord(bar.chord(), Optional.of(bar.degree()))));
                return bar.events().stream().flatMap(event -> event.notes().stream()).toList();
            };
        }
        if (source.progression() != null) {
            // A style plays its own chords, in the inversion nearest the last one, so any inversion may be used.
            ProgressionGenerator progression = ProgressionGenerator.of(Progression.forCode(source.progression()), hands,
                    range.intersect(keyboard).orElseThrow(() -> new IllegalArgumentException(
                            "Range " + range + " is outside the keyboard " + keyboard)),
                    key, EnumSet.allOf(Inversion.class), noteValue, timing.meter(), firstMeasure);
            return () -> named(progression.nextMeasure());
        }
        RandomChordGenerator generator = RandomChordGenerator.withSeed(new ChordSettings(hands, range, keyboard, key,
                types, inversions, noteValue, timing.meter()), generatorSeed, firstMeasure);
        return () -> named(generator.nextMeasure());
    }

    private List<NoteEvent> named(List<ChordEvent> measure) {
        measure.forEach(event -> chordsByStart.put(event.start(), new BarChord(event.chord(), event.degree())));
        return measure.stream().flatMap(event -> event.notes().stream()).toList();
    }

    private static String modeKey(FollowMode mode) {
        return mode.name().toLowerCase(Locale.ROOT);
    }

    private static Set<Hand> hands(String hands) {
        return switch (hands.toLowerCase(Locale.ROOT)) {
            case "right" -> EnumSet.of(Hand.RIGHT);
            case "left" -> EnumSet.of(Hand.LEFT);
            case "both" -> EnumSet.allOf(Hand.class);
            default -> throw new IllegalArgumentException("Hands must be right, left or both: " + hands);
        };
    }

    private static KeyboardRange defaultRange(Set<Hand> hands) {
        if (hands.size() > 1) {
            return KeyboardRange.parse("C2-C6");
        }
        return hands.contains(Hand.RIGHT) ? KeyboardRange.parse("C4-C6") : KeyboardRange.parse("C2-C4");
    }

    private static <T> T or(T value, T fallback) {
        return value != null ? value : fallback;
    }
}
