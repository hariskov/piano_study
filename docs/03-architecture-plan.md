# Piano Player: Architecture and Technical Plan

## 1. Overview

```
┌─────────────────────────── Desktop app (one package) ───────────────────────────┐
│                                                                                 │
│  ┌──────── UI (WebKitGTK window + TypeScript) ────────┐                         │
│  │  screens · note display (canvas/SVG) · keyboard    │                         │
│  └───────────────▲───────────────────────┬────────────┘                         │
│                  │ events                │ requests      (WebKit messages)      │
│  ┌───────────────┴───────────────────────▼────────────────────────────────────┐ │
│  │          Java backend (child process, JSON lines on stdin/stdout)          │ │
│  │                                                                            │ │
│  │  api ──► engine (session, evaluation, playback scheduling)                 │ │
│  │   │        ▲            ▲                ▲                                 │ │
│  │   │     midi-jdk     generator        model ◄── musicxml ◄── import-midi   │ │
│  │   │   (in/out/synth) (random/chords)              ▲          (v2: import-pdf)│
│  │   └──► library (stored MusicXML songs, metadata, progress)                 │ │
│  └────────────────────────────────────────────────────────────────────────────┘ │
│                  ▲ USB MIDI (ALSA)                                              │
└──────────────────┼──────────────────────────────────────────────────────────────┘
              Digital piano
```

The backend does all the work: device handling, importing, generating notes, timing and scoring. The UI only displays and sends commands. Because of this, the UI can be swapped out, and the backend can be tested without any UI.

## 2. Technology choices

| Area | Choice | Why |
|---|---|---|
| Language (backend) | **Java 25 (LTS)** | Long-term support; modern features (records, sealed types, pattern matching, virtual threads) |
| Build | **Maven** (multi-module) | Your preference |
| MIDI | **`javax.sound.midi`** (built into Java) | Device listing, input/output, MIDI file reading, built-in synthesiser. Uses ALSA on Linux. |
| MusicXML | **ProxyMusic** (MusicXML 4.0 Java binding, used by Audiveris), with a hand-written StAX reader as a fallback | Full MusicXML support; the same library Audiveris uses, which makes v2 easier |
| Backend ↔ UI | **stdin/stdout pipes**, one JSON-RPC 2.0 message per line | No network port, only the window shell can talk to the backend, the backend stops when the window closes, no HTTP server dependency |
| JSON | Jackson | Standard choice |
| Logging | SLF4J + Logback | Standard choice |
| Tests | JUnit 5, AssertJ | Standard choice |
| UI language | **TypeScript** | Type safety for the protocol with the backend |
| UI framework | **React + Vite** | Widely used, lots of tooling. Drawing done directly on canvas/SVG |
| Desktop window | **WebKitGTK 6.0**, opened by a ~130-line GJS script (`frontend/shell/piano-player.js`) | Uses the system's web engine, so the app ships no browser: Electron was 274 of the 340 MB unpacked. Needs `gjs` and WebKitGTK 6.0 installed on the user's system (openSUSE `typelib-1_0-WebKit-6_0`); decided 2026-11-28, when Electron was removed |
| Notation (v1) | **VexFlow** or **OpenSheetMusicDisplay** (renders MusicXML directly, built on VexFlow) | Proper staff notation in canvas/SVG without writing a music engraver ourselves |
| Packaging | **jlink** (trimmed Java runtime) + a self-extracting shell script | One self-contained executable built by a short script with only `tar` and `xz` (electron-builder was dropped: it added 266 npm packages; then the AppImage, which needed appimagetool) |
| OMR (v2) | **Audiveris** 5.11.0, downloaded on first use | Open-source Java OMR, outputs MusicXML. It is 78 MB to download (187 MB unpacked) and AGPL-3.0, so it isn't in the bundle: the app fetches the pinned release once, when the user first imports a PDF (decided 2026-12-06) |

### 2.1 Why a web UI in a desktop window, and not a browser

The UI is built with web technology (HTML5 canvas/SVG and a JS framework) but runs inside a desktop window that uses the system's WebKitGTK engine. The user never opens a browser, and the app installs and starts like any desktop program.

At startup, the window shell launches the Java backend as a hidden child process and talks to it through the process's stdin and stdout (see §7). The page (the React UI) reaches the shell through a WebKit script message handler. When the window closes, stdin closes and the backend stops.

Alternatives we considered:
- **Tauri**: much smaller package, but on Linux it relies on the system's WebKitGTK, whose canvas performance and behaviour vary between distributions.
- **JavaFX WebView**: one process and one language, but its WebKit is older and debugging is weaker.

The backend doesn't depend on the window shell, so switching later only affects packaging.

### 2.2 jpackage vs jlink

`jpackage` is a JDK tool that bundles a Java app and a Java runtime into a Linux package (.deb/.rpm/app image). Because the window shell is the app here, we only need its building block, **`jlink`**, which produces a trimmed-down Java runtime (~40–60 MB). `packaging/build-bundle.sh` then packs that runtime, the window shell and the UI into one executable file. jpackage is still useful for a backend-only build (for example, a headless/CLI test build).

As built (P4), with the opt-in Maven profile `bundle`:
- `pp-app` runs `jlink` on `pp-app.jar` and its `lib/` modules. Every dependency is a named module, so the backend itself is linked in, with a `pp` launcher. The result is `backend/pp-app/target/runtime`, about 60 MB. It uses `--strip-java-debug-attributes` rather than `--strip-debug`, because the latter also strips native symbols and needs `objcopy`. The build stops with an install hint when the JDK has no `jmods` (on openSUSE: `java-25-openjdk-jmods`).
- `frontend` runs `packaging/build-bundle.sh`. It assembles the app folder: the window shell (`piano-player`, which checks for GJS and WebKitGTK and runs `piano-player.js`, plus `backendCare.js`), the app icon, the UI in `renderer/` and the runtime in `backend/`, about 64 MB in all. It packs the folder as `tar.xz` and appends it to a short `sh` header, giving `frontend/target/bundle/piano-player-<version>-x86_64.sh` (about 37 MB; 130 MB while it carried Electron). On start the header unpacks the payload into `${XDG_CACHE_HOME:-~/.cache}/piano-player/app/<version>-<payload hash>` unless it is already there, removes other unpacked builds, and runs it. The target needs `sh`, `tail`, `xz` and `tar` to unpack it, and GJS with WebKitGTK 6.0 to show the window. electron-builder was used at first and dropped on 2026-11-28 (266 npm packages, a 344 MB unpacked copy left behind); an AppImage built with appimagetool followed and was replaced the same day, because appimagetool had to be fetched by hand.
- The window shell picks the backend: `PP_BACKEND` if set, otherwise `backend/bin/pp` next to it when bundled (it has a `renderer/` folder beside it), or the checkout's `bin/pp` when run from source.
- The file runs without installing on any distribution that has WebKitGTK 6.0. `--install` also adds it to the user's applications menu: `bg.petarh.piano.Player.desktop` (named after the window's app id, so the desktop matches the window to it) pointing at the file, and the icon `packaging/piano-player.svg` in `hicolor/scalable/apps`, both under `${XDG_DATA_HOME:-~/.local/share}`. `--uninstall` removes them and the unpacked copy, and keeps songs and settings.

## 2A. Code principles

The code follows **clean architecture** and the **SOLID** principles:

- **S, single responsibility:** each class has one reason to change. For example, `WaitEvaluator` only decides whether a target was played correctly; it doesn't schedule playback or send events.
- **O, open/closed:** new behaviour is added by adding implementations, not by editing switch statements. A new follow mode is a new `Evaluator`, a new song source is a new `ScoreImporter`, a new exercise is a new `ExerciseGenerator`.
- **L, Liskov substitution:** any implementation can replace another of the same interface. For example, the real clock and the manual clock are interchangeable, and so are the software synth and a hardware MIDI output.
- **I, interface segregation:** interfaces are small and focused, such as `MidiInputSource`, `MidiOutputSink` and `DeviceCatalog`, rather than one large `MidiService`.
- **D, dependency inversion:** the core (`pp-model`, `pp-engine`, `pp-generator`) defines the interfaces it needs, and the outer modules (`pp-midi-jdk`, `pp-musicxml`, `pp-api`) implement them. MIDI devices are reached only through the `MidiInputPort` / `MidiOutputPort` interfaces in `pp-midi`, which also has virtual devices for tests and for on-screen keyboard input. The core never imports `javax.sound.midi` or Jackson, and never touches stdin/stdout. Wiring happens in one place: `pp-app` (constructor injection, no DI framework).

Layers, from the inside out:

```
domain        pp-model                        pure types, no I/O
ports         pp-midi                         MIDI interfaces and virtual devices
application   pp-engine, pp-generator         use cases; define ports (interfaces)
adapters      pp-midi-jdk, pp-musicxml,       implement the ports
              pp-import-midi, pp-import-pdf, pp-library, pp-api
bootstrap     pp-app                          wiring, main()
```

**Conventions**

- **Naming:** Maven group ID and base Java package are `bg.petarh.piano`. Each module's packages start with its JPMS module name (`bg.petarh.piano.model`, `bg.petarh.piano.midi`, `bg.petarh.piano.midi.jdk`, …).
- **No comments that repeat the code.** No Javadoc or comments on classes, methods or fields that only restate their name or signature. Names should explain what code does. A comment is only allowed to explain a non-obvious *why* (for example a workaround for a quirk of Java MIDI on Linux).
- **Value objects with rules** (`Pitch`, `KeyboardRange`, `Velocity`, …) are `final` classes with a private constructor and static factories (`of`, `parse`), so every instance is valid and there is only one way to create one.
- **Plain data with no rules of its own** (events, descriptors) uses `record`.
- Everything is immutable: `final` fields, no setters, read-only collections returned.
- **Packages by feature** (`model.pitch`, `model.keyboard`, `midi.input`, …). Implementation classes are package-private, and only the interfaces and value types are `public`.
- **Each Maven module has a `module-info.java`** that exports only its API packages.
- No `null` in public APIs: use `Optional` for return values, and empty collections instead of null.
- Small classes and methods.
- Every port (interface) has a test double, so the engine and generator are tested without any I/O.

## 3. Project structure (Maven)

One root parent POM with two sub-projects, `backend` and `frontend`. The backend is itself a parent POM whose modules keep the layers apart: a module can only use what it declares as a dependency.

```
piano-player/                      root parent pom: shared coordinates, Maven version check
├── backend/                       backend parent pom: Java 25, test libraries, plugins, internal versions
│   ├── pp-model/                  shared song model, no dependencies
│   ├── pp-musicxml/               MusicXML ⇄ model
│   ├── pp-midi/                   MIDI port interfaces, events, virtual devices
│   ├── pp-midi-jdk/               javax.sound.midi adapter (hardware, built-in synth)
│   ├── pp-import-midi/            MIDI file → MusicXML (quantise, split hands)
│   ├── pp-generator/              random notes and chords
│   ├── pp-engine/                 sessions, evaluation, playback scheduling
│   ├── pp-library/                song library, metadata, settings, progress
│   ├── pp-api/                    JSON-RPC messages, dispatcher, stdio transport
│   ├── pp-app/                    main(): wires everything together, CLI options
│   └── pp-import-pdf/             (v2) PDF → MusicXML: downloads and runs Audiveris
└── frontend/                      React + TypeScript; shell/ (GJS window), e2e/; Maven runs npm

```

`frontend/` is a Maven sub-project of the root POM (packaging `pom`). `maven-antrun-plugin` runs the system `npm`: `npm ci` in `initialize` (after checking that `node` exists, with an install hint if not), `npm run build` in `compile` (`tsc --noEmit` and `vite build` into `dist/renderer`) and `npm test` (Vitest with happy-dom) in `test`. Tests are off by default: the root POM sets `skipTests` to true, and the `tests` profile (`-Ptests`) sets it to false for both the backend (Surefire) and the frontend. `package.json` requires Node 24 or newer and `.npmrc` sets `engine-strict`, so an older Node fails `npm ci` with a clear message. Until 2026-11-28 `frontend-maven-plugin` downloaded its own Node (220 MB per machine, counting its cache); the system Node replaced it, and happy-dom replaced jsdom, to keep the build small. All npm versions are pinned exactly in `package.json` and locked in `package-lock.json`. Frontend code lives in feature folders under `src/` (for example `src/tempo/`), with each test file next to its code (`*.test.ts`).

Allowed dependencies (arrows point to what a module may use):

```
pp-app → pp-api → pp-engine → pp-model
                  pp-engine → pp-midi → pp-model
pp-app → pp-midi-jdk → pp-midi
                  pp-engine → pp-generator → pp-model
         pp-api → pp-library → pp-musicxml → pp-model
                  pp-library → pp-import-midi → pp-musicxml
         pp-api → pp-import-pdf
```

`pp-model` has no dependencies. `pp-engine` never depends on the network layer (`pp-api`).

## 4. Song model (`pp-model`)

Implemented so far: `model.pitch` (`Pitch`), `model.keyboard` (`KeyboardRange` with `parse("C4-C6")` and `parseKeyboard("88" or "F1-F7")`, `KeyboardPreset` with `withKeys(n)`), `model.time`, `model.key`, `model.note` and `model.chord`.

`model.time`:
- `Fraction`: exact musical time in whole notes. Always reduced, with a positive denominator. Overflow raises `ArithmeticException` instead of wrapping around.
- `Tempo`: BPM (20–240) plus a beat unit (quarter note by default). `nanosFor(duration)` converts musical time to nanoseconds, rounded to the nearest nanosecond. `adjustedBy` keeps the result within range.
- `TempoMarking`: the eight presets and their BPM ranges (TMP-1/2).
- `TempoMap`: converts between musical position and time across tempo changes (`nanosAt(position)`, `positionAt(nanos)`, `tempoAt(position)`). `withChangeAt(position, tempo)` returns a new map and drops any later changes. `scaledBy(factor)` scales every tempo (kept within 20–240), and `withSegmentsFrom(position, other)` keeps this map up to a position and follows another from there. Positions before 0 (the count-in) use the first tempo. `Tempo.durationOf(nanos)` and `Fraction.floor()/ceil()` support it.
- `NoteValue`: whole, half, quarter, eighth; `fillsMeasureOf(meter)` and `notesPerMeasure(meter)`.
- `TimeSignature`: beats (1–32) over a note value (1, 2, 4 … 64), parsed from "6/8". `measureLength()` in whole notes. Compound meters (6/8, 9/8, 12/8, 6/4) are counted in dotted beats: `countedBeat()` is 3/8 and `beatsPerMeasure()` is 2 for 6/8. `PRACTICE_METERS` holds the four offered in random mode (2/4, 3/4, 4/4, 6/8).

`model.key`:
- `KeySignature`: number of fifths (−7 flats … +7 sharps) plus `KeyMode` (major/minor), as MusicXML stores it. Created from a tonic name (`major("Bb")`, `minor("F#")`) or parsed from a key name (`parse("F#m")`, `parse("Bb")`). `contains(Pitch)` tells whether a note belongs to the key (natural minor uses the notes of its relative major); `usesFlats()` decides sharp or flat spelling later.

`model.note`:
- `Hand`: `RIGHT` plays staff 1, `LEFT` plays staff 2. `portionOf(range)` splits a range at middle C (right: C4 and up, left: below C4); the generators use it when both hands practise, and MIDI import will use it as the default hand split (MID-5).
- `NoteEvent` record: `Pitch`, `start` and `duration` (`Fraction`, in whole notes), `Hand` and `program` (the General MIDI instrument it sounds with when the app plays it; 0, the grand piano, unless given). `at(start, duration)` and `withPitch` copy it keeping the rest, so moved, repeated and octave-shifted notes keep their instrument. The start can't be negative and the duration must be positive. Voice, measure, spelling and ties are added with MusicXML in v0.8; random practice doesn't need them.
- `Target`: the notes that start together (a single note or a chord), sorted low to high. `pitches()` / `pitchesFor(hand)` give what must be pressed; the same pitch in both hands counts once. `duration()` is the longest note.
- `Targets.from(notes, hands)`: groups notes by start time into targets in time order, keeping only the hands being practised.

`model.chord`:
- `ChordType`: major, minor, diminished, augmented, major 7, minor 7, dominant 7, power chord, 6th, minor 6th, sus2, sus4, 9th, major 9th, minor 9th, half-diminished and diminished 7th, as semitones above the root (a 9th's top note is above the octave). Each has a code for the CLI and API (`maj`, `min`, `dim`, `aug`, `maj7`, `min7`, `dom7`, `5`, `6`, `min6`, `sus2`, `sus4`, `dom9`, `maj9`, `min9`, `m7b5`, `dim7`), a symbol for names (`""`, `m`, `dim`, `aug`, `maj7`, `m7`, `7`, `5`, `6`, `m6`, `sus2`, `sus4`, `9`, `maj9`, `m9`, `m7b5`, `dim7`) and, per note, the letter step used to name it (C E G A is 0 2 4 5), so a sus4 has an F and a 6th an A rather than names stacked in 3rds. Inverted voicings are sorted from the bottom. `Chord.noteNames(key)` names each note from these letter steps (a C7 has B♭, a B major chord D♯ and F♯; double flats and sharps where the chord needs them), and a chord target's notes are sent with these names (`ChordDescription`), so the UI shows them as a musician would write them.
- `Inversion`: root position, 1st, 2nd, 3rd (3rd only for 7th chords). `ChordType.voicing(inversion)` gives the semitones above the root for an inversion.
- `Chord.of(root, type, inversion)`: the inversion moves the lowest notes up an octave, so C major 1st inversion on C4 is E4 G4 C5. `name(key)` gives names like "Dm/F". The root is spelled with sharps or flats as the key prefers; the other notes are spelled by letter (a 3rd is two letters above the root), so B major 1st inversion is "B/D#", not "B/Eb".
- Package-private `ChordSpelling` does the letter arithmetic.

`model.score` (songs; implemented):
- `Score` (built with `Score.builder(title)`): title, optional composer, parts, the time signature, key and tempo changes as `Placed<T>(at, value)` lists (4/4, C major and 120 BPM when the file gives none), and the length in whole notes. Lookups: `timeSignatureAt`, `keyAt`, `tempoMap()`, `measureStarts()`, `measureIndexAt`, `measureCount`. Changes must lie inside the score, and part ids must be unique.
- `Part(id, name, staffCount 1–2, program, notes)`: notes as written; `program` is the part's General MIDI instrument (0 when not given), which its playable notes carry. `playableNotes()` turns them into the engine's `NoteEvent`s: tied notes (`Tie` START/CONTINUE/STOP on the same pitch, staff and voice, end to start) become one longer note; staff 1 is the right hand and staff 2 the left; sorted by time, then pitch.
- `ScoreNote(spelling, start, duration, staff, voice, tie)`: a note as notated. Rests aren't stored; they are the gaps.
- `Spelling(step, alter, octave)`: how a pitch is written (C#4 or Db4), up to double sharps and flats; `pitch()` gives the sounding pitch; `of(pitch, preferFlats)` spells one.

The original plan below is kept for reference; the implemented types above replace it.

These are the in-memory types every part of the app works with. MusicXML is the format stored on disk; this model is what the code uses.

```java
record Score(Metadata meta, List<Part> parts, TempoMap tempoMap,
             List<TimeSignatureChange> timeSigs, List<KeySignatureChange> keySigs,
             List<Measure> measures) {}

record Part(String id, String name, Instrument instrument, int staffCount,
            List<NoteEvent> notes) {}

record NoteEvent(int pitch,            // MIDI note 0–127
                 Fraction start,       // musical position, in whole notes from the start
                 Fraction duration,
                 int staff,            // 1 = upper / right hand, 2 = lower / left hand
                 int voice,
                 int measureIndex,
                 Spelling spelling,    // e.g. C#4 vs Db4, used for display
                 boolean tieStart, boolean tieStop) {}
```

- **Musical time** (`Fraction`, for example 3/8 of a whole note) is what's stored. The **`TempoMap`** converts musical time to milliseconds and back. That makes tempo scaling and Wait mode simple, and avoids rounding drift.
- **`KeyboardRange`** (lowest and highest MIDI note) is a model type. It is passed to the generator (to limit the notes it produces), to the session (to check songs are playable, spec KEY-7) and to the UI (to draw the keyboard).
- **`Tempo`** is stored as BPM plus a beat unit. A session's tempo is either an absolute BPM (random mode) or a scaling factor applied to the song's tempo map (songs). Both are shown in the UI as BPM.
- **Hand = staff:** staff 1 is the right hand, staff 2 the left hand. This matches how MusicXML describes piano parts.
- The engine flattens a part into a list of **`Target`s**, where each target is the group of notes that start at the same time (a single note or a chord), with tied notes merged.

## 4B. Generator (`pp-generator`)

Depends only on `pp-model`. Exported package `generator.notes`:
- `RandomNotesSettings` record: hands, practice range, keyboard range, key, note value, time signature, `Level` and `RandomNotesOptions` (a shorter constructor uses the defaults). `playsAccidentals()` / `playsMixedNoteValues()` say whether an option applies at the chosen level.
- `RandomNotesOptions` record: "allow sharps and flats" (from level 4), "mixed note values" (from level 3) and the chord types used at level 5 (default major and minor). `defaults()` plus `with…` methods. It is checked when created: the range is limited to the keyboard (`playableRange()`, KEY-6), the note value must fill the measure, and each hand needs at least two notes of the key.
- `RandomNotesGenerator`: `withSeed(settings, seed)` (or `withSeed(settings, seed, firstMeasure)` to continue a session with new settings from a given measure) or `withRandomSeed(settings)` (the seed is kept in `seed()`, so any exercise can be replayed). `nextMeasure()` returns the next measure of `NoteEvent`s in time order, with start times following on from the previous measure, so it never runs out. Below level 5 the hands take turns each measure; at level 5 every hand gets its own line in every measure. The engine pulls measures ahead of time (look-ahead) and turns them into targets with `Targets.from`.
- `SplittableRandom` is used because its algorithm is fixed, so a seed gives the same notes on every JDK.
- Package-private: `HandPitches` (the notes a hand may play; with both hands, the right hand plays middle C and above and the left hand below it), `MelodicLine` (picks each next note, following the level's rules), `Harmony` (adds an interval or a triad to a note from level 3, or a chord of a chosen type at level 5) and `Rhythm` (fills a measure with note values).

Exported package `generator.chords` (chord practice, spec 4.3):
- `ChordSettings` record: hands, range, keyboard, key, chord types, inversions, note value, time signature. Checked when created like `RandomNotesSettings`, and each hand must have at least one chosen chord that fits completely in its range.
- `RandomChordGenerator`: same seed handling as the notes generator. `nextMeasure()` returns `ChordEvent`s, one chord per note value. Roots are notes of the key; the chord's other notes may have accidentals (D major in C major has F#). The same chord never comes twice in a row. With both hands, the hands take turns each measure.
- `ProgressionGenerator` (`generator.chords`) plays a `Progression` (a style: its steps as semitones above the tonic, chord type and Roman numeral; pop, rock, fifties, blues, jazz, ragtime, boogie-woogie) in order, one chord per bar, starting again at the end. Each chord's root is the step above the key's tonic (in any octave of the hand's range), and of its inversions that fit, the one whose average pitch is nearest the previous chord's is taken (the first sits mid-range). Its `ChordEvent`s carry the numeral (`degree`), which `PracticePlan` adds to the chord's name.
- `PatternGenerator` plays a `BassPattern` (left-hand patterns in 4/4: boogie-woogie walking bass, blues shuffle, stride, Alberti broken chord, root and fifth) on a `Progression`, one bar per chord. Each step is fixed semitones above the bar's root, one of the chord's own notes (so a minor chord's broken chord has its minor third), or the whole chord. The bass root is the lowest in the left hand's range from which the pattern fits; a stride chord sits above the bar's bass notes and may reach an octave and a half above the root. With both hands the right hand holds each bar's chord for the bar, voice-led like the progressions. A `PatternBar` carries the bar's chord and numeral for naming.
- `ChordEvent` record: `Chord`, start, duration, hand; `notes()` turns it into `NoteEvent`s, which `Targets.from` groups back into one target per chord.
- Package-private `ChordCandidates`: every chord (root in key × type × inversion) whose notes all fit the hand's range.

## 4C. MusicXML (`pp-musicxml`)

Depends only on `pp-model` and the JDK's `java.xml`. Exported package `bg.petarh.piano.musicxml`:
- `MusicXmlReader.read(path)` reads `.musicxml`/`.xml`, or `.mxl`: the score named in `META-INF/container.xml`, or else the first `.xml`/`.musicxml` entry. `read(stream, fileName)` reads plain XML. The result is an `ImportResult(score, warnings)`. A file that isn't readable `score-partwise` MusicXML (malformed, `score-timewise`, another root element) throws `MusicXmlException` with the file name and the reason.
- The StAX parser never loads DTDs or external entities (`SUPPORT_DTD` and `IS_SUPPORTING_EXTERNAL_ENTITIES` are off), so a file can't read local files or reach the network.
- What is read (LIB-5):
  - Notes and rests: `<duration>` in `<divisions>` gives exact `Fraction`s, so tuplets need no special handling. Chords (`<chord/>`), `<backup>`/`<forward>` between voices and staves, ties (`<tie>`), voices and staves (1–2).
  - Signatures and tempo: key and time signature changes; tempo from `<sound tempo>` or else from `<metronome>`, kept within 20–240 BPM.
  - Measures (LIB-6): each `PartReader` keeps its own bar lengths, at least the time signature (a missed rest is padded) and at least its notes (a misread time signature cuts nothing). Only the first measure, one marked `implicit="yes"` (both for upbeats) and a short last measure keep the length of their notes. A part without time signatures uses the first part's, bar by bar. The score then makes each bar as long as its longest part and moves every part's notes, keys, times and tempos onto those bar lines, so a bar that is too long in one part can't push that part out of step for the rest of the piece. Measures that don't add up are listed in one warning per part, by their numbers in the file.
  - Title from `work-title`, then `movement-title`, then the file name; the composer from `creator type="composer"`.
- Skipped and listed once each in the warnings:
  - grace notes
  - unpitched (percussion) notes
  - repeats (played straight through)
  - quarter tones (played without them)
  - staves beyond the second
  - unsupported time or key signatures
  - tempos outside 20–240 BPM

  Ornaments, dynamics, lyrics and layout are ignored without a warning.
- `MusicXmlEditor` changes a saved file in place through the JDK's DOM (no external DTD is loaded; the DOCTYPE is written back), so what the model doesn't hold is kept: `retitle` sets `work-title` (adding `<work>` first if needed) and a `movement-title` there already; `changeKey` transposes by the interval between the first key's major tonic and the new one (letter steps and semitones, the nearer way), rewrites each `<pitch>` (step, alter, octave), shifts every `<key>` by the same number of fifths, sets the first key's `<mode>` (adding a C major `<key>` after `<divisions>` if there is none) and drops `<accidental>`s, which OSMD works out again.
- `MusicXmlWriter.write(score, out)` writes MusicXML 4.0 partwise:
  - Header: work title, composer and part list. Each `<score-part>` gets a `<score-instrument>` and a `<midi-instrument>` with the part's `<midi-program>` (MusicXML counts from 1, so the grand piano is 1); the reader takes the first `<midi-program>` of a part and plays parts without one, or with one outside 1–128, as a grand piano.
  - Divisions: the least common multiple of all denominators, so every duration is a whole number.
  - First measure: divisions, key, time and clefs (treble and bass for two staves; bass for a one-staff part that is mostly below middle C). Later measures add key or time changes. A pickup is written as measure 0 with `implicit="yes"`.
  - Tempos: a `<direction>` with a metronome mark (plus `<sound tempo>` when the beat is a quarter note) and `<offset>` inside the measure.
  - Notes, one voice after another (separated by `<backup>`): rests fill the gaps, a staff with nothing to play in a measure gets a whole-measure rest (voice 5 on the lower staff, as MuseScore does), no beams are written (the display beams them), `<chord/>` groups notes that start together, and a note crossing a barline is split into tied pieces. `<type>`, dots and 3:2 triplets are written when the duration has one. Consecutive triplet notes and rests form a group until it lasts three times its first one; the group's first and last get `<tuplet>` (without a bracket), which is what makes the "3" appear.
  - Notes within one voice must not overlap, apart from chords; whoever builds the `Score` (the reader, MIDI import) keeps it that way.
- Round trip: reading what the writer wrote gives the same `Score` (`MusicXmlWriterTest` for every golden file).
- Package-private: `Xml` (secure factory and child-element walking), `PartReader` (one part, measure by measure), `ImportReport`, `XmlBuilder` (indented output with escaping), `NoteType` (duration to type, dots and triplets).

## 4A. MIDI layer (`pp-midi`, `pp-midi-jdk`)

The rest of the backend only uses the interfaces in `pp-midi`. `javax.sound.midi` appears only in `pp-midi-jdk`.

**`pp-midi` (ports and virtual devices)**

| Package | Contents |
|---|---|
| `midi.device` | `DeviceId`, `DeviceDescriptor`, `DeviceUnavailableException` |
| `midi.value` | `Velocity` (1–127), `MidiChannel` (0–15), `Instrument` (General MIDI program 0–127) |
| `midi.input` | `MidiInputPort`, `InputConnection`, `InputListener`, `InputEvent` (`NoteOn`, `NoteOff`, `SustainPedal`), `TimestampSource` |
| `midi.output` | `MidiOutputPort`, `OutputConnection`, `OutputEvent` (`NoteOn`, `NoteOff`, `SustainPedal`, `AllNotesOff`, `ProgramChange`), `InputEcho` (plays what comes in on an output channel, optionally after choosing its instrument; used by `pp echo`, moved here from `pp-app`) |
| `midi.virtual.input` | `VirtualKeyboard`: controller (`press` / `release` / `sustain`) plus its `MidiInputPort`. Used for testing and for on-screen keyboard input (DEV-7). |
| `midi.virtual.output` | `SilentOutput`: a `MidiOutputPort` that records sent events instead of playing them |

**`pp-midi-jdk` (hardware adapter)**

- **One public entry point:** `JdkMidi.inputPort()` / `JdkMidi.outputPort()`. Every other class is package-private, and the `message` package isn't exported.
- **Device catalog:**
  - Re-scans `MidiSystem` on every call, so hot-plugged devices appear.
  - Leaves out sequencers.
  - Devices with transmitters are inputs; devices with receivers are outputs, including the built-in synthesizer **Gervill**.
  - IDs are `jdk:<device name>`, with `#2`, `#3` added when names repeat. On Linux the name includes the ALSA port (for example `[hw:2,0,0]`).
- **Input:**
  - `InputMessageDecoder` maps Note On to `NoteOn`, Note On with velocity 0 or Note Off to `NoteOff`, and CC 64 to `SustainPedal` (down at 64 or more). Everything else is dropped.
  - The MIDI channel is ignored on input.
  - Each event is timestamped with `TimestampSource` when it arrives (DEV-8). The device's own timestamp isn't used.
- **Output:**
  - `OutputMessageEncoder` sends events immediately. Velocity is passed through unchanged. `SustainPedal` becomes CC 64 with value 127 (down) or 0 (up).
  - Closing an output first sends All Notes Off on all 16 channels (DEV-10).
  - `ProgramChange` becomes a MIDI program change.
- **SoundFont:** when the opened output is a `Synthesizer` (Gervill), its built-in sounds are replaced by a General MIDI SoundFont if one is found (`SoundFonts`): the file in `PP_SOUNDFONT`, else the first `.sf2` in `${XDG_DATA_HOME:-~/.local/share}/piano-player/soundfonts`, else `FluidR3_GM.sf2` or any other `.sf2` in `/usr/share/sounds/sf2` or `/usr/share/soundfonts` (openSUSE, Fedora and Debian install FluidR3 with `fluid-soundfont-gm`). `SoundFontLoader` reads it once, on first use, because a full set is over 100 MB; a file it can't read is reported on stderr and the built-in sounds are used.
- **Resource handling:**
  - If anything fails after `device.open()`, the device is closed again.
  - Connections close their parts with `try (device; transmitter/receiver; …)`, so every part is released even if one of them throws.
- **Tests** use `FakeMidiDevice`, `FakeTransmitter` and `FakeReceiver`. A smoke test checks the real `MidiSystem` (listing only, no sound card needed).

## 5. Engine (`pp-engine`)

The `pp-engine` module exists now, with a first use case: `engine.keyboard.KeyboardRangeDetection`. It's a small state machine (`AwaitingLowest` → `AwaitingHighest` → `Detected`) that is fed `InputEvent`s and only reacts to key presses. Pressing the first key again is ignored, and the order of the two keys doesn't matter. The CLI uses it. The Devices screen does the same in the UI (`keyboard/rangeDetection.ts`, fed by the monitor's key presses) and saves the range with `settings.update`, so no extra API state is needed (KEY-3). It recognises a preset with `KeyboardPreset.matching(range)`.

Also implemented:
- `engine.time`: `Clock` (`nowNanos()`), `SystemClock` (`System.nanoTime`), `ManualClock` (moved forward by tests, never back) and `Stopwatch` (start, pause, resume; paused time isn't counted; `elapsedAt(timestamp)` for a moment in the past, such as a key press). Every engine test uses `ManualClock`, so none of them depends on real time.
- `engine.targets`: `TargetSource` (`next()`, `peek(count)`, `limitedTo(count)` for a session of N notes, `discardLookAhead()` so that changed exercise settings apply straight away; the limit keeps its count).
  - `TargetSource.of(list)` serves a fixed list (songs, tests).
  - `TargetSource.fromMeasures(supplier)` wraps a generator's `nextMeasure` and turns each measure into targets with `Targets.from`. It always holds the current measure plus 4 more (spec 4.4 look-ahead), so endless sessions never wait for the generator. The engine takes a plain `Supplier`, so it doesn't depend on `pp-generator`; `pp-app` connects them.
- `engine.session`: `Session` is the state machine `READY → COUNT_IN → RUNNING ⇄ PAUSED → FINISHED`.
  - `start()` takes the first target and runs the count-in from `SessionTiming` (tempo, time signature, 0–2 bars). `tick()` ends the count-in once its time has passed.
  - `advance()` moves to the next target (the evaluators will call it) and finishes after the last one. `stop()` finishes from any state.
  - `elapsedNanos()` counts running time only, without the count-in or pauses.
  - `positionNanosAt(timestamp)` is one timeline for the whole session: negative during the count-in, 0 at the first downbeat, and standing still while paused. Running time starts at the exact end of the count-in, not at the tick that notices it.
  - An action that doesn't fit the state throws `IllegalStateException`. The session isn't thread-safe, by design: it is only used from the session thread (§5.3).
- `engine.evaluation`: `Evaluator.onInput(InputEvent)` returns `Evaluation`s (sealed: `CorrectNote`, `WrongNote`, `TargetCompleted`).
  - `WaitEvaluator` implements Wait mode (spec 3.2). It tracks the keys held down and the press time of each target key counted so far. A target is complete when all its keys are counted and they are either all held or were pressed within the chord window (default 300 ms). It then calls `session.advance()`.
  - It counts `completedTargets()` and `wrongKeys()` for the results.
  - `TempoEvaluator` implements Tempo mode. A note is expected at `tempo.nanosFor(note.start())` of session running time (`Session.runningNanosAt(timestamp)`, so the count-in and pauses are left out). A press is matched to the nearest unmatched note of the same pitch whose `TimingWindows` (default ±50/±100/±150 ms) contain it, and graded `PERFECT`/`GOOD`/`OK` as `TimedNote` with its offset; otherwise it is a `WrongNote`. `onTick(now)` moves the session past each target whose widest window has closed, reporting unmatched notes as `MissedNote`, so the session finishes only after the last window. It counts `gradeCount(grade)`, `misses()` and `wrongKeys()`.
  - Tempo changes (TMP-3, TMP-5): `SessionTiming` holds a whole `TempoMap`: a constant one for random practice, or a song's own map with its tempo changes. `Session.changeTempo(tempo)` (while running or paused) works out the factor against the starting tempo and, from the next counted beat, follows the starting map scaled by that factor, so a song's later tempo changes keep their proportions. `tempoPercent()` gives the factor as a percentage for the UI. `Session.nanosAt(position)` is what the `TempoEvaluator` and the `Metronome` use, so expected note times and clicks follow the change. The CLI has no way to change tempo live; the API will call it.
- `engine.metronome`: `Metronome` is a `SessionListener` that clicks on every counted beat (`TimeSignature.countedBeat()`, so 6/8 clicks twice a bar), with an accent on each bar's first beat, from the first count-in beat on. If a tick comes late it clicks once for the latest beat instead of a burst. `MidiClicks` plays the clicks on General MIDI percussion (channel 10: high wood block for accents, low wood block for the other beats) through any `OutputConnection`. Clicks are sent from the session thread's tick, so they may be up to one tick interval late (5 ms in the CLI); scheduling ahead of time comes with the playback scheduler.
- `engine.songs`: `SongSelection.of(score, partId, hands, keyboard, outOfRange, playOtherHand)` picks what to play from a song: the part's `playableNotes()` for the chosen hands. Notes outside the keyboard (KEY-7) are moved by octaves until they fit (`SHIFT_OCTAVE`), or left out (`SKIP`, and also when no octave fits); the selection counts `shifted` and `skipped`. `accompaniment` holds everything else (the other hand and the other parts) for playback. An unknown part, or hands with no notes, is refused. `SongSection(start, end)` is a stretch of the song in whole notes (in the UI, `sheet/sectionPick` turns two clicked notes on the drawn sheet into one, through `songPosition`, the inverse of `sheetPosition`), made from bars (`SongSection.bars(score, first, last)`) or from any two points (`between`, for `from`/`to`); `firstBar(score)`/`lastBar(score)` name the bars it touches for the history. `loop(score, selection, passes)` gives a `SectionLoop`: the notes starting in it moved to start at 0 (notes running past the end are cut), repeated back to back, and a tempo map that restarts with the section's tempo on every pass. `passAt(position)` tells which pass a position is in. `engine.run.PassResults` keeps one `Results` per pass: timed notes, misses and completed targets count by their position, and key presses count for the pass of the current target. With `playOtherHand` false the part's other hand is left out of the accompaniment instead of played. `MidiNotes` plays the accompaniment at a chosen velocity (`playbackVolume`).
- `engine.playback`: `PlaybackScheduler` (a `SessionListener`) plays a list of notes on a `NoteOutput` (`MidiNotes`: each `program` gets the next free channel of 2–9 and 11–16 with a program change the first time it plays, so every part sounds as its own instrument; past 14 instruments they share channels; velocity 72 unless given). Sessions give it the chosen instrument as the piano sound: every piano part (programs 0–7, whatever piano the file names) shares one channel in that sound, and `changePianoSound` switches it while playing. `MidiNotes.inOwnPianoSound` (the setting −1, `Settings.OWN_SOUND`, the default) plays piano parts on channel 1 with no program change, so a digital piano keeps its own sound; `KeySound` and `TargetSound` likewise send none and Guess the note plays on channel 1.
  - **Timed** (Tempo, Listen, Play-along): on every position report it starts the notes whose start has come and releases those whose end has passed, using `Session.positionAt`.
  - **Gated** (Wait): when the student reaches a new target it releases what sounds and plays the notes that come before that target. When the last target is done it plays the rest.
  - Pausing or finishing sends All Notes Off. Notes are started on the session thread's tick, so they can be up to one tick (5 ms) late.
  - `Practice.prepare(…, Optional<Playback>)` adds it.
- `NoScoreEvaluator` (follow modes `LISTEN` and `PLAY_ALONG`) ignores key presses and moves the session on by time: to the next target when its start has come, and finished after the last note ends.
- `engine.run`: running a session.
  - `Results` is a `SessionListener` that counts evaluations. Its `summary()` is a `Summary` record: whether the session was timed, completed targets, correct notes, wrong keys, perfect/good/ok, missed, and accuracy % (spec 3.4: correct ÷ (correct + wrong) in Wait mode, matched ÷ expected in Tempo mode). The CLI prints it and the API sends it.
  - `Practice.prepare(targets, timing, mode, clock, listener, clicks)` (plus `onSessionThread(action)` to change the targets safely during a session) is the one place a practice run is assembled: `Session`, the evaluator for the `FollowMode` (`WAIT` → `WaitEvaluator`, `TEMPO` → `TempoEvaluator`), an optional `Metronome`, the `SessionDriver` and the `SessionThread`. Its `input()` is the MIDI listener; `start`, `pause`, `resume`, `changeTempo` and `stop` are queued onto the session thread. The CLI uses it, and the API will. `elapsedNanos()` is meant to be read once the session has finished.
  - `SessionDriver` connects a `Session`, an `Evaluator` and a `Clock`. `start`, `handle(InputEvent)`, `tick`, `pause`, `resume` and `stop` drive them, and a `SessionListener` hears `onStateChanged`, `onTargetChanged` (only on real changes), every `onEvaluation`, and `onPosition` on start and on every tick while counting in or running. `SessionListener.all(list)` passes everything to several listeners. It is synchronous, so it is tested with `ManualClock`.
  - `SessionThread` is the session thread of §5.3. As an `InputListener`, it only queues events from the MIDI thread. One daemon thread runs the queued actions, ticks the driver every interval (for count-in and misses), and completes the future returned by `start()` when the session finishes. `pause()`/`resume()` are queued too (and ignored in the wrong state); `close()` stops the session and waits for the thread.

The rest of this section is still planned.

### 5.1 Parts of the engine

- **`Clock`**: a monotonic clock (`System.nanoTime`) that can be paused, plus tempo scaling. Tests use a manually controlled clock, which makes every engine test deterministic.
- **`Session`**: holds the state of one practice run. It is a state machine: `READY → COUNT_IN → RUNNING ⇄ PAUSED → FINISHED`.
- **`Evaluator`**: one implementation per follow mode (`WaitEvaluator`, `TempoEvaluator`, `NoScoreEvaluator`). Each one takes in key-press events and the clock, and outputs evaluation events.
- **`TargetSource`**: provides the targets either from a `Score` (songs) or from the `Generator` (random mode, endless, with look-ahead).
- **`PlaybackScheduler`**: plays the accompaniment, the hand you aren't playing, and the metronome to the output device, a little ahead of time. In Wait mode it is gated, meaning it only moves forward when the evaluator allows.

### 5.2 Event flow

```
piano ─► midi-jdk (timestamp) ─► InputEvent ─► Session ─► Evaluator ─► EvaluationEvent ─► api ─► UI
                                                │
                                                └──► PlaybackScheduler ─► midi-jdk out / synth
```

Every input event carries the backend timestamp from when it arrived (spec DEV-8). The evaluator only works with that timestamp.

### 5.3 Threads

- MIDI input callbacks (from `javax.sound.midi`) only put events on a queue. They do no other work.
- One **session thread** per session handles input events and clock ticks one at a time, so the session state needs no locking.
- The playback scheduler runs on its own thread and always schedules about 200 ms ahead.
- Events to the UI are written by a separate writer thread from a queue, so a slow UI can never block the session.

## 6. MIDI → MusicXML conversion (`pp-import-midi`)

1. Read the `Sequence` and collect note on/off pairs for each track and channel (taking the sustain pedal into account for note lengths only if the user turns that on).
2. Build the tempo map, time signatures and key signatures. If the key is missing, estimate it (Krumhansl-Schmuckler algorithm).
3. Quantise note starts and lengths to the grid, optionally detecting triplets.
4. Group into parts, and split piano parts into two staves (spec MID-5).
5. Split notes into measures and add ties where notes cross a bar line; assign voices; choose sharp or flat spelling based on the key.
6. Write the result with `pp-musicxml` and run the same checks used when opening any MusicXML file.

The conversion is tested with **golden files**: known MIDI files whose expected MusicXML output is stored and compared.

Implemented so far (`pp-import-midi`, step 1):
- `MidiFileReader.read(path)` returns `RawMidi`:
  - the file type (0 or 1) and ticks per quarter
  - `RawNote`s (track, channel, pitch, velocity, start and end tick) sorted by start, track and pitch
  - track names, the first program of each track/channel, and tempo, time signature and key signature events
  - the end tick and warnings
- Notes are paired first in, first out per track, channel and pitch, with Note On at velocity 0 counting as Note Off. A note that is never released ends at the end of the file, with a warning.
- SMPTE-timed files and files that aren't MIDI throw `MidiImportException`, naming the file.
- This module uses `javax.sound.midi` only to parse the file (`MidiSystem.getSequence`), never to open devices; device access stays in `pp-midi-jdk`.
- `MidiToScore.convert(raw, options, fileTitle)` returns a `MidiConversion` (score, warnings and each part's instrument). It covers steps 2–5:
  - **Quantising:** `Quantiser` snaps note starts and ends, and the positions of tempo, time and key events, to the grid (`MidiImportOptions.grid`, default 1/16). With `triplets`, each position takes the nearer of the straight and the 3:2 grid, preferring straight on a tie. A note that collapses to nothing gets one grid step.
  - **Parts:** one per track and channel, ordered by track then channel, with ids `P1`…. Each is named from its track name, else its General MIDI instrument (`GeneralMidi`), else "Track N". Channel 10 percussion is left out, with a warning.
  - **Signatures:** time and key signatures carried over. Tempo becomes quarter-note BPM, clamped to 20–240 with a warning.
  - **Voices:** notes that start and end together share a voice as a chord; otherwise a note takes the first voice that is free by its start, or a new one. No voice ever has overlapping notes.
  - **Spelling, length and title:** sharps or flats as the key at the note prefers. The length is rounded up to the end of a measure. The title is `MidiImportOptions.title` if chosen, else track 0's name when track 0 is a conductor track (no notes; a track with notes is named after its instrument), else the file name; LilyPond's "control track" doesn't count as a name. A chosen `MidiImportOptions.key` (MID-9) replaces every key signature of the file and the estimate.
  - **Upbeat:** a MIDI file can't mark one, so `MidiImportOptions.pickup` (chosen on the import screen, MID-8) sets it: the bars start at 0, then at the end of the upbeat and every bar after, given to the score as `measureStarts`, so the writer puts the upbeat in an implicit measure 0. Without it a piece that starts with an upbeat (Für Elise) has its bar lines shifted.
  - **Key estimation:** a file without a key signature gets an estimated key (`KeyEstimator`, Krumhansl–Schmuckler: a duration-weighted pitch-class histogram compared against the 24 major and minor Krumhansl–Kessler profiles), with a warning naming it.
  - **Hands** (`HandSplitter`, MID-5): a part is piano if its program is 0–7, or if it has no program, since 0 is MIDI's default.
    - **Joined:** the piano parts become one two-staff "Piano" part when every one of them names a hand and both hands are named (right/left, RH/LH, treble/bass, upper/lower, or LilyPond's voice tracks `up:`, `upII:`, `down:`…): right-hand tracks go on staff 1, left-hand ones on staff 2. Two piano parts are also joined, the higher one on staff 1, when they are the file's only two parts and lie at least 5 semitones apart on average. The joined part keeps the program its tracks share, else the grand piano (0): a file may give the right hand an electric piano and the left a grand.
    - **Split:** every other piano part gets two staves, split by pitch at `MidiImportOptions.splitPoint` (default 60, middle C).
    - Other instruments keep one staff. Voices are assigned per staff.
  - Every step uses a fixed order, so the same file and options always give the same score (MID-7).

## 6A. PDF import (`pp-import-pdf`)

Audiveris reads the PDF and writes MusicXML; the library then imports that like any MusicXML file. The module depends only on the JDK (`java.net.http`); the network and the programs it runs sit behind `Downloader` and `Commands`, so its tests need neither.

- `AudiverisRelease.PINNED`: the Ubuntu 22.04 `.deb` of Audiveris 5.11.0 on GitHub, with its SHA-256. A pinned file and checksum mean the app only ever runs the release that was tested.
- `AudiverisInstaller` (folder: `~/.local/share/piano-player/audiveris/`): `isInstalled()`, and `install(progress)` downloads the package (`HttpDownloader`, Java's HTTP client, reporting bytes), checks the SHA-256, takes `data.tar.zst` out of the package (`DebArchive`: a `.deb` is an `ar` archive, read in plain Java), and unpacks it with `tar --zstd` (GNU tar and zstd are standard on current distributions; Java has no zstd). It unpacks into a work folder and moves `opt/audiveris` to `<version>/` at the end, so an interrupted install never looks installed; the work folder is always removed. The package carries its own Java runtime, so the system's Java doesn't matter.
- `AudiverisNoteReader.read(pdf, folder)`: runs `bin/Audiveris -batch -export -output <folder> -- <pdf>` (`ProcessCommands`, output read while it runs, 30-minute timeout) and returns the `.mxl` it wrote; for a book with several pieces (`<name>.mvt1.mxl`, …) the first. A failure gives `PdfImportException` with the last lines of Audiveris's output, and no output file gives "No music could be read from …".
- `OctaveShifts.toSoundingPitch(xml)`: Audiveris writes the printed pitch under an 8va/8vb/15ma mark, where MusicXML wants the sounding one, and often leaves out where the mark ends. It moves the notes on the mark's staff by the mark's octaves, from the mark (or from the first note of the bar when the mark opens a line of music, as Audiveris sometimes writes it after the first chord) to its end, or to the end of the line when there is none, as printed ottava lines are. It then removes the marks: OSMD misplaces notes under an ottava that spans bars (it shifted only some of them, whether the mark was written once or in every bar), so the sheet shows the notes where they sound. `pdf.read` applies it and writes the result as `<name>.musicxml` next to Audiveris's file, which is what `library.import` keeps.
- Checked on openSUSE Tumbleweed with Bach's Minuet in G (BWV Anh. 114, Mutopia Project, one page): the install took 80 s with the download, reading took about 20 s, and the result imports as 32 bars and 203 notes on two staves.

## 7. API (backend ↔ UI)

**Transport: stdin/stdout pipes.** The window shell starts the backend (`java … --api`) as a child process. Every message is one line of JSON (UTF-8, ending with `\n`): the shell writes requests to the backend's stdin and reads responses and events from its stdout. stderr is for logs only, and nothing else may be written to stdout. When stdin reaches end-of-file (the window closed), the backend stops the session, closes the MIDI devices and exits. The backend opens no network port, so no other program can talk to it and no token is needed.

The renderer never talks to the backend directly:
- **Window shell** (`frontend/shell/piano-player.js`, GJS with GTK 4 and WebKitGTK 6.0, run by `bin/ui`): starts `pp api` (`$PP_BACKEND`, else `backend/bin/pp` next to the script when bundled, else the checkout's `bin/pp`). The backend's stderr goes to the shell's. The page is served from a private `piano://app/` scheme that only reads files inside the renderer folder, because WebKit won't run module scripts from `file://`. Page messages arrive on the `shell` script message handler as JSON: `{type:"line", line}` goes to the backend's stdin, and `{type:"chooseSong", id}` opens a GTK file dialog. The shell answers by calling `window.piano.line(line)`, `window.piano.exit(code)` and `window.piano.chosen(id, path)`. While the window is open it holds an idle inhibit (`Gtk.Application.inhibit` with `IDLE`, NF-10); on Wayland GTK makes it a `zwp_idle_inhibitor_v1` on the window's surface, which compositors such as niri honour while the window is visible, so idle daemons such as swayidle don't fire. It also takes a logind idle inhibitor (`org.freedesktop.login1.Manager.Inhibit("idle", …, "block")`) and holds its file descriptor until the app exits, because shells with their own idle timer, such as Noctalia 5, ignore Wayland inhibitors and honour only logind's and `org.freedesktop.ScreenSaver`'s. Closing the window closes the backend's stdin. The backend's stderr goes to `${XDG_STATE_HOME:-~/.local/state}/piano-player/backend.log` (moved to `backend.log.1` when over 1 MB) and to the shell's stderr. If the backend stops while the window is open, the shell logs it and starts a new one, then reloads the page with `?restarted=1` on the same screen, and the page says so; after the fourth stop within a minute it gives up and the page shows the error with the log's location (`shell/backendCare.js`, plain JavaScript so Vitest tests it). `PP_DEVTOOLS=1` turns on the WebKit inspector and prints console messages; `VITE_DEV_SERVER_URL` loads the Vite dev server instead.
- **Page bridge** (`src/api/webkitBridge.ts`): `installWebKitBridge()` runs before React starts. Inside the shell it sets `window.backend = { send, onLine, onExit, chooseSongFile }` and `window.piano`. Elsewhere it does nothing.
- **Renderer** (`src/api/rpcClient.ts`): JSON-RPC is handled here. `RpcClient.request(method, params)` is typed from `protocol.ts` and resolves with the result or rejects with `RpcError(code, message)`. `on(event, listener)` returns an unsubscribe function. `disconnect(reason)`, called on `backend:exit`, fails every pending request. `connectToBackend()` returns nothing outside the app window, for example in a plain browser during development.

**Renderer structure** (`frontend/src/`, one folder per feature):
- `app/`: `App` (navigation; the current screen is kept in the URL hash, and `PP_SCREEN` opens the window on a given screen; the open session's `PracticeScreen` stays mounted in a hidden `.playing` wrapper while other screens show, so its state and the backend session survive, and the **Now playing** menu button shows it again; with `active` false it pauses the session once it is running and leaves the space bar and computer keys alone), `HomeScreen`, and `BackendContext` / `useBackend()`, which give every screen the `RpcClient`.
- `progress/history`: `previousOf(sessions)` (the session before the one just saved) and `troubleBars(session)` (up to three bars with the most mistakes). When a scored session ends, `PracticeScreen` loads `progress.history` for the song or exercise; `ResultsView` then shows "Last time 70% · now 88%" and "Most mistakes in bars 6, 7". The Library's song details list the last 10 sessions (date, hands, section, tempo %, accuracy), newest first.
- `sheet/SheetMusic`: draws a song's MusicXML (from `library.musicXml`) with **OpenSheetMusicDisplay** 3.0.0 (BSD-3). OSMD is imported lazily into its own chunk (about 1.5 MB) so the other screens start quickly. It is shown in the Library details on **Show sheet music**, and above the lanes when practising a song. There OSMD's cursor follows the current target: `scorePosition` maps the target's start into the score (`sectionStart + start mod passLength`, so repeats of a section go back to its start), and `followTo` steps the cursor forward to that position, starting again from the top when it has to go back. The position is found bar by bar (`barPosition.sheetPosition`): the same place in the same bar, from the song's `barStarts` (`session.start`) and OSMD's own bars (`Sheet.SourceMeasures`). The two differ where a bar's notes don't fill its time signature, as in misread PDFs: the song plays such a bar full length (LIB-6) while OSMD makes it as long as its notes, so comparing positions straight away put the cursor further ahead after every such bar. `sheetFeedback.SheetFeedback` colours the drawn note heads in place (OSMD's `GNotesUnderCursor`, MIDI = OSMD's `halfTone` + 12): before the cursor moves on, the notes of the last result (`mark`) that are under the cursor get its colour, and the held keys of the current target are green while held. Only notes of the target are painted, so other parts stay black. OSMD gives every head of a chord for each of its notes, so `ownHead` picks a note's own head by its pitch's place in the chord (VexFlow draws the heads from the lowest up). A held key that isn't in the target is drawn in orange beside the nearest note under the cursor: a copy of that note's head, moved to the key's line or space (`staffSteps.staffStepsBetween`, counted from the written note, a black key read as the sharp of the white key below it, with a ♯), with ledger lines worked out from the note's clef (`ledgerLines`). A key a second from the note or from another held key moves aside, as in a chord. Letting go removes it. Going back to the start of a pass clears the colours, as does drawing the sheet again. Painting the SVG avoids a new render, which takes up to a second on a large score. One OSMD instance is kept per `SheetMusic` and reloaded when its MusicXML changes. OSMD's `autoBeam` beams notes the file leaves unbeamed, as converted MIDI files are; MusicXML that has its own beams keeps them. OSMD's own size suits a sheet about 800 px wide and doesn't grow on a full screen, so `sheetZoom` sets its zoom from the sheet's width (×1 up to 800 px, growing to at most ×2.4), and the sheet is drawn again at the new zoom when the window is resized (OSMD's `autoResize` is off, since it only re-lays out at the old zoom). OSMD's `followCursor` is off too: it calls `scrollIntoView`, which also scrolled the whole page back to the cursor on every note. Instead `sheetScroll.sheetScrollTop` scrolls only the sheet, bringing the cursor to its middle when it leaves the view. When practising a song, the screen fits the window (CSS `:has`): the sheet takes the height left over after the bar, the lanes and the keyboard, and scrolls; the lanes and the keyboard size with `vh` there, so they stay on the screen. The note lanes size their blocks with `vw`, for the same reason. Tests replace OSMD with a fake (`testing/osmdMock.ts`, a Vitest setup file), since happy-dom can't lay out SVG; the in-window smoke test checks the real drawing.
- `sheet/staffMusicXml`: writes the exercise staff for random notes and chords as MusicXML: one unmetred bar (time signature hidden) on a grand staff, each target a quarter note or chord, coloured by its state (`STAFF_COLOURS`: correct, missed, current, played). The held keys (`pressed`) are added to the current item: a target note being held turns correct, any other key is added in `played`, on the staff by its pitch. When there is no current note to show (Guess the note), held keys get an item of their own. With one hand the notes are split at middle C; with both hands each hand keeps its staff. The other staff gets hidden rests so the two line up. The practice screen shows the last 7 targets and the current one.
- `library/SongSetup`: opened by **Practise** on a song. Follow modes include Listen and Play along; **Play the other parts** (on by default) sends `playback` with the saved output. **Section**: from bar, to bar (kept within the song and in order), **Whole song**, and **Play it** once, 2, 3, 5, 10 or 20 times or "until I stop" (99 passes). `ResultsView` lists the accuracy of each pass when there was more than one. Part, hands (only the right hand for a one-staff part), follow mode, count-in, notes outside the keyboard (move by an octave, or skip), metronome, and tempo as 25–150% of the song with the BPM shown. It starts `session.start` with `exercise: "song"`. On the practice screen a song hides the adjust panel, shows "N% of the song" under the tempo, and lists the start notices.
- `library/`: `LibraryScreen`. The songs are a table (LIB-4: name, type, parts, bars, added, from file) above the song details; a click on a column heading sorts by it (`songTable.sortSongs`, favourites first, ties by name; the import date starts newest first) and again reverses it. The ★ before each name calls `library.favourite` and reloads the list. Search by title or source file name; **Import…** opens the system file dialog (the shell's GTK file dialog, exposed as `window.backend.chooseSongFile()`). A MusicXML file is imported straight away with `library.import`. A MIDI file opens `MidiImport` in place of the song details (MID-6): it calls `library.preview` with the grid, triplets and hand-split point, again whenever one changes, and shows the bars, time, key, tempo, import notes and a table of parts (name, instrument, staves, notes, range) with an **Include** box for each. An **Upbeat** choice (none, then half beats up to just under a bar of the preview's time signature) sends `pickup`. A **Key** choice (as in the file, or one of the 30 keys) sends `key` and previews again; a **Title** field, filled in with the preview's title, sends `title` with the import only once it is changed. **Import N parts** calls `library.import` with the same options and the unticked parts as `exclude`; it is disabled when no part is ticked. **Cancel** closes the panel. A PDF opens `PdfImport` in the same place (PDF-2, PDF-3): it asks `pdf.status`; if the note reader is missing it says how big the download is and offers **Download** (`pdf.install`, then a progress bar from `pdf.installProgress` until `pdf.installed`); then it calls `pdf.read`, says it is reading, and on the `pdf.read` event for this file (events for other files are ignored) shows the import notes and the recognised music in `SheetMusic`, with **Discard**, **Listen** and **Keep** (`library.import` of the event's `musicXmlPath`). **Listen** starts a Listen session on that file (`session.start` with `songFile`, no count-in, the sound output chosen as for practice by `practiceDevices`); the sheet's cursor follows `session.target`, **Stop** ends it, and Keep or Discard stop it first. Without a sound output, Listen is disabled and says so. Failures show the message and **Try again**, which repeats the step that failed. Clicking a song calls `library.open` and shows its bars, time, key, tempo, parts with staves, notes and range, the MusicXML and MIDI paths and the import notes. **Change key** shows the 30 keys (`library/keys.ts`, shared with `MidiImport`), says whether the notes move up or down and by how many semitones or only the key's name changes, and calls `library.changeKey`. **Rename** turns the title into a field with **Save** (`library.rename`, then the list and details are loaded again) and **Cancel**. **Delete** asks first. **Practise** opens `SongSetup`.
- `devices/`: `DevicesScreen` (choose the input and output, keyboard size preset or custom range saved per input, a live keyboard through `devices.monitor`; with `virtual:keyboard`, clicking keys plays it). `LatencyOffsetField` edits the latency offset (DEV-9, −500…500 ms) and saves it with `settings.update` when the field loses focus or Enter is pressed; other values are refused with a message. `SoundCard` chooses the instrument from `instruments.ts` (a selection of General MIDI programs in groups: pianos and keys, organs, guitars, strings and voices, brass and winds, space and synth), switches key sound on and off and plays a sample with **Try it** (`sound.test`); both need an output. The screen restarts `devices.monitor` when the output, instrument or key sound changes, because the backend reads them when monitoring starts.
- **Chord styles** (spec 4.5): the Chords tab has a **Style** choice (`practice/chordStyles.ts`: random chords, or pop, rock, 50s, blues, jazz, ragtime, boogie-woogie, each with its progression in numerals, an example in C and a sentence for a beginner). With a style, `Setup.style` is sent as `progression` and the chord types and inversions are hidden, in the setup and while playing. A **Left hand** choice then offers "play the chords" or one of the left-hand patterns, marking those that suit the style (`LEFT_HAND_PATTERNS`, `CHORD_STYLES[].patterns`). A pattern is sent as `pattern` with 4/4 and the left hand (both hands stay both); choosing one switches Hands from right to left, and hand changes aren't offered while it plays.
- **Guess the note** (spec 4.4): a third exercise tab on the setup screen with its own levels (`EAR_LEVELS`, from C4–E4 at level 0). `toStartParams` sends it as a Wait-mode random notes session with `playTargets` and the output as `playback`, never with a metronome (the setup hides the mode, tempo and metronome for it); without an output Start is disabled and a notice points to Devices. The practice screen shows **?** for the current note, highlights no key, leaves the current note out of the lanes and staff, and has a **Play again** button (`session.replay`).
- `devices/practiceDevices`: picks the input and output a practice or song session uses (DEV-15): the saved input when it is a connected piano, else the first connected piano, else `virtual:keyboard`; the saved output when it is connected, else the built-in synthesizer `jdk:Gervill`; with a notice for each fallback. `SetupScreen` and `SongSetup` read `devices.list` for it. In the backend, `KeySound` skips a saved output that isn't connected.
- `practice/levels`: the Level presets 0–10 for random notes and chords (spec 4.3), `applyLevel(setup, level)`; the setup screen's **Level** slider applies one, and switching between random notes and chords applies the same level to the other. The generator's own level 1–5 is shown as **Pattern**.
- `practice/`: `SetupScreen` (the exercise, random notes or chords, as tabs above the settings; then follow mode, tempo, hands, level or chord types and inversions, key, note value, time signature, count-in, length or endless, the range (`RangeSelect`: Automatic, 1 octave, the keyboard sizes of `KEYBOARD_PRESETS` as lowest–highest notes, a level's own range, or Custom with a text field), metronome, sharps and flats, mixed values) and `setupForm` (pure: `defaultSetup(settings)` with the saved tempo per mode, `toStartParams(setup, input, output)` building `session.start` params, sending only what applies to the exercise).
- `practice/exerciseControls`: the hands, level, sharps and flats, mixed values and chord-type controls, shared by the setup and practice screens (at least one chord type stays ticked).
- `practice/PracticeScreen`: when the settings play your keys through an output, an **Instrument** menu, shown when your keys or a song play through an output, (`devices/InstrumentSelect`, shared with the Sound card) sends `session.changeInstrument`. Every session start sends `keysOutput`, the output `practiceDevices` chose (the computer while the saved piano is unplugged), and `KeySound` echoes the keys there instead of the saved output; the session keeps its key-sound `InputEcho` and sends the program change on it, as a second connection to the same device would close it. An "Adjust while playing" panel (random notes: hands, level, sharps and flats, mixed values; chords: hands, chord types) sends `session.adjust` and passes the changed setup back up, so "Change settings" shows it. The screen starts `session.start` with the setup's params, sends every session event to the pure `practiceReducer` (`practiceState.ts`), and stops the session if the screen closes early. It shows:
  - the tempo control (`session.changeTempo` while playing), a beat light, Pause/Resume and Stop
  - the current target in large type: for chords the name, the notes or both, chosen with **Show** in the setup and switchable in the adjust panel (`practice/chordLabel.ts`; display only, so nothing is sent to the backend)
  - The **Display** setting (`Setup.display`, `staff` by default, or `lanes`) chooses between the exercise staff and `NoteLanes` for random notes and chords. It is in the setup and in the panel shown while playing, and changes nothing in the backend. Songs always show their sheet music above the lanes.
  - `NoteLanes`: one lane per hand, past targets sliding off to the left in green (correct) or grey (missed), the current target at the "now" line
  - the last timing grade, and overlays for the count-in, pause and a disconnected piano
  - the keyboard with target hints and keys coloured while held (green for correct, red for wrong)

  With `virtual:keyboard`, the computer keys A S D F G H J K L ; (white keys C4–E5) and W E T Y U O P (black keys) play it (`computerKeys.ts`, DEV-7). When `session.summary` arrives it shows `ResultsView`: accuracy, then wrong keys and time (Wait mode) or the grade counts (Tempo mode), with "Practise again" and "Change settings".
- `tempo/`: the marking table and `clampBpm`, and `TempoControl` (TMP-1/2: 8 preset buttons, slider, number field committed on Enter or blur, −/+ with Shift for ±5, the current marking name), all kept within 20–240.
- `keyboard/`: `layoutKeys(low, high)` (white keys one unit wide, black keys 0.6 wide and 0.3 to the left of the next white key), the presets (the same as the Java `KeyboardPreset`), and the SVG `PianoKeyboard` (pressed, target, correct and wrong keys; pointer input).
- `music/`: pitch names ↔ MIDI numbers.
- `testing/FakeBackend`: an in-memory `Transport` that answers requests and sends events, used by the screen tests.
- `styles.css`: one dark theme with CSS variables.
- The sheet music's SVG gets `will-change: transform`, its own compositing layer: otherwise each cursor move repainted the whole score, up to a second per note in a 3,000-note piece.
- `icons/Icon`: about 20 colourful pictures drawn as inline SVG (24×24, no icon library), for children who can't read yet (NF-9): the menu (house, note, books, keyboard), the home tiles, and every action button (play/start green, pause orange, stop red, import, delete, sheet music, settings, back, cancel, OK, try it, …). They are `aria-hidden`, so a button's accessible name stays its words.

The page is built by Vite into `dist/renderer`. The shell is plain JavaScript run by GJS, with no build step. `bin/ui` runs `frontend/shell/piano-player`, which checks that GJS and WebKitGTK 6.0 are installed and says what to install if not. Electron 45 was used until 2026-11-28 and removed because it was 274 of the 340 MB unpacked app.

**Protocol: JSON-RPC 2.0.**
- A **request** has an `id`, a `method` and `params`, and gets exactly one **response** with the same `id`: either `result` or `error` (`code`, `message`).
- An **event** (a JSON-RPC notification, without `id`) is pushed by the backend at any time: key presses, evaluations, beats, playhead position, session state, device changes.
- Methods are grouped by area: `devices.*`, `keyboard.*`, `settings.*`, `session.*` (start, pause, resume, stop, changeTempo), later `library.*` and `import.*`.

Sample messages:
```json
{"jsonrpc":"2.0","id":7,"method":"session.start","params":{"mode":"WAIT","exercise":{"type":"random","level":2}}}
{"jsonrpc":"2.0","id":7,"result":{"sessionId":"s1","seed":42}}
{"jsonrpc":"2.0","method":"input","params":{"pitch":60,"velocity":72,"on":true,"t":123456}}
{"jsonrpc":"2.0","method":"eval","params":{"result":"TIMED","pitch":60,"grade":"GOOD","offsetMs":-37}}
{"jsonrpc":"2.0","method":"session.state","params":{"state":"FINISHED","summary":{}}}
```

**Structure of `pp-api`:**
- **Messages and dispatcher:** the request and event types and a dispatcher that routes a request to its handler. This part doesn't know how bytes travel.
- **Transport adapter:** reads lines from an `InputStream` and writes lines to an `OutputStream`. In production these are `System.in` / `System.out`; in tests they are in-memory streams, so contract tests run a whole session without a process. Another adapter (for example a Unix socket for a debug tool) could be added later without changing the rest.

The message types are written once in Java, and the matching TypeScript types are generated from them, so the two sides can't drift apart:
- Every method is registered with its params and result record (`RpcServer.register(name, Params.class, Result.class, handler)`), and `RpcServer.methods()` lists them.
- Every event is an `ApiEvent<P>` constant declared next to its record (`Messages.STATE`, `DeviceList.CHANGED`, …) and sent with `event.send(sink, params)`. `PianoApi.EVENTS` lists them all.
- `api.contract.TypeScriptContract` turns them into `frontend/src/api/protocol.ts`: one interface per record, plus an `ApiMethods` map (method → `{ params; result }`) and an `ApiEvents` map (event → params). Params fields are all optional (the backend fills in defaults). Result and event fields are required unless the record component is marked `@MayBeAbsent`.
- Jackson reads and writes the API records by reflection, so every package holding one must be `opens … to tools.jackson.databind` in `module-info.java`. `JsonAccessTest` checks this for every registered method and event, because the test runner opens packages on its own and would otherwise hide a missing `opens`.
- The file is committed. `ProtocolFileTest` regenerates it on every build and fails if the committed copy is out of date; `-Dprotocol.write=true` writes it again.

Implemented so far (`pp-api`, using Jackson 3):
- `api.rpc.RpcServer`: `register(method, ParamsType.class, handler)` turns `params` into the handler's record (`Void.class` for none) and its return value into `result`.
  - Requests without `id` are run without a response.
  - Errors use the JSON-RPC codes: `-32700` parse error, `-32600` invalid request, `-32601` method not found, `-32602` invalid params (wrong shape, or an `IllegalArgumentException` from the model, with its message), `-32603` internal error.
  - Handlers can throw `RpcException` with an app code (`-32001` session error, `-32002` device error).
  - `notification(method, params)` writes an event.
- `api.PianoApi.register(server, inputs, outputs)` registers every method; `pp-app` calls it. Results are API records (in packages opened to Jackson), never the internal types, so the JSON format is under the API's control. Methods so far:
  - `devices.list` → `{"inputs":[{"id","name","description"}], "outputs":[…]}`.
  - `devices.monitor` / `devices.stopMonitor` (`DeviceMonitor`: at most one input opened outside a session, sending `input` events and, with key sound on, playing them through the saved output; a session start stops it). `api.sound.KeySound` decides whether and where keys sound (the saved output when `keySound` is on, MIDI channel 1, the saved `instrument` via `InputEcho.playing`); sessions use it too. `sound.test` (`SoundMethods`) plays a short phrase in an instrument on a virtual thread, so the request returns at once and `keyboard.press` / `keyboard.release` (`KeyboardMethods`, driving the `VirtualKeyboard`). `pp api` lists the virtual keyboard next to the real inputs through `MidiInputPort.combining(...)`, which opens a device on whichever port lists it.
  - `library.list`, `library.preview`, `library.import`, `library.open`, `library.delete` (`api.library.LibraryMethods` on the `SongLibrary`; MIDI files go through `MidiFileReader` and `MidiToScore` first, and `library.preview` stops there without saving. `MidiImportOptions.excludedParts` leaves parts out by the ids the conversion gives them, which stay the same for the same file and options; `MidiConversion.instruments` names each part's General MIDI instrument). Unreadable files are -32003 and unknown songs -32004. These are registered when `PianoApi.create` is given a `SongLibrary`, which `pp api` always does (`--library <dir>`).
  - `pdf.status`, `pdf.install`, `pdf.read` (`api.pdf.PdfMethods`, registered with the library; the note reader lives in `audiveris/` next to the library folder). Install and read run on a virtual thread and answer through events (`pdf.installProgress`, at most once per percent, `pdf.installed`, `pdf.read`), because requests are handled one at a time and these take from seconds to minutes. `pdf.read` writes into a new temporary folder (`piano-player-pdf-*`; the next reading deletes it, and the backend deletes those older than a day when it starts) and sends the recognised MusicXML (`MusicXmlReader.scoreXml`, so `.mxl` is unpacked) with the warnings the import would give; keeping it is a normal `library.import` of that file. The `Tools` interface lets the tests replace Audiveris.
  - `settings.get`, `settings.update` (through `api.settings.SettingsService`, which holds the current `Settings` and saves every change to the `SettingsStore`).
  - `session.start`, `session.pause`, `session.resume`, `session.changeTempo`, `session.stop`, plus the events `session.state`, `session.target`, `eval`, `input`, `beat` and `session.summary`. The full reference is in `docs/05-api.md`.
- `api.session.TargetSound` (Guess the note, `playTargets`): a `SessionListener` that plays each new target on the playback output (channel 2, 900 ms), again after a `WrongNote` and on `session.replay`; a newer sound cuts off the one still playing.
- `api.session.SessionMethods` keeps at most one active session. `PracticePlan` remembers the session's params and turns them into the model types, using the same parsers and defaults as the CLI, and builds the generator, the targets and the chord names. Bad values become -32602 with the model's message, and a missing device becomes -32002. Song sessions (`exercise: "song"`) are built by `PracticePlan.fromSong`. With `playback`, `SessionMethods` opens that output (shared with the metronome when it is the same id) and adds a `Playback` of the accompaniment (the whole song in Listen), gated in Wait mode. The song is loaded through `PianoApi`'s library. In Listen mode a `songFile` (MusicXML read with `MusicXmlReader`) can stand in for a library song, so a PDF's reading can be heard before it is kept; other modes refuse it, as only library songs have a history. A `SongSelection` gives fixed targets (`TargetSource.of(Targets.from(played))`) and the accompaniment, and the timing is the section loop's tempo map scaled by `tempoPercent`, with the time signature at the section's start. `session.summary` adds `passes` when a section is repeated. `session.adjust` merges the changed fields into the params (`SessionStartParams.adjustedBy`) and validates them by building a generator straight away. Then, on the session thread, it switches the `SwitchingMeasures` supplier to a generator starting at the measure after the current target, and discards the target look-ahead. The engine's `Practice` runs the session. `SessionEvents` (a `SessionListener`) and the input listener send events, and `Results` gives the summary. When the session finishes, the input and metronome output are closed, `session.summary` is sent, and a new session can start. `PianoApi.close()` (at end of input) stops a running session. JSON leaves out fields without a value. Sessions read their default tempo (per mode) and keyboard (per input) from the settings, and save the input and tempo when they start and when the tempo changes. The input listener moves every key press earlier by the latency offset (`LatencyOffset`) before the evaluator sees it. `pp api --settings <file>` chooses the file (default: `SettingsLocation.defaultSettingsFile()`). `api.devices.DeviceScanner` looks for devices only when asked: the UI lists them when it loads, and `devices.rescan` (the **Rescan** button) checks again. Nothing polls in the background, so no CPU is used while idle. When a rescan finds a changed list it sends `devices.changed` and tells `SessionMethods.inputsChanged`. If the active session's input is gone, that pauses the session, closes the connection and sends `session.inputLost`. When a later rescan finds the input again, it reopens it with the same listener and sends `session.inputRestored`; the user then resumes (DEV-5).
- `pp api` (in `pp-app`) serves the API on stdin/stdout until end of input. This is the command the window shell starts. `CliEnvironment` has `stdin`/`stdout` streams so tests use in-memory ones.
- `api.stdio.StdioTransport.run(in, out)` reads one request per line until end of input, skipping blank lines. A writer thread sends responses and events in order, so `events()` (an `EventSink`) can be used from any thread, for example the session thread. At end of input it runs the `onEndOfInput` action (stop the session, close devices), sends what's queued, and stops. Events after that are dropped.

`pp-app` also has a **headless CLI** built with picocli subcommands (for example `pp devices`, `pp monitor <device>`, `pp random --hands=right`). `bin/pp` runs it on the module path. `PianoCli.create(CliEnvironment, out, err)` builds it from a `CliEnvironment` (input port, output port, clock, `Lifetime`), so CLI tests run against the virtual devices with a controlled clock. Long-running commands hand their open connections to `Lifetime`. `keepOpenUntilStopped` waits for Ctrl+C (`monitor`, `echo`). `keepOpenUntil(resource, done)` waits until a task completes (`detect-range`, `random`, `chords`). In production (`UntilShutdown`), a shutdown hook closes the connections if Ctrl+C comes first, so outputs always get their All Notes Off. In tests a scripted lifetime plays some key presses and returns. A missing device is reported as a one-line error with exit code 1, not a stack trace. `pp echo` closes the input before the output, so no event reaches an output that is already closed; the output then sends All Notes Off. It can be used to test the backend before the UI exists, and it is what Phase 1–3 testing relies on.

`pp random` takes the shared practice options (`PracticeOptions`, a picocli mixin: input, hands, mode, tempo, key, range, keyboard, note value, time signature, number of targets, count-in, seed) plus level, `--accidentals` and `--mixed`. Text values are read by `PracticeConverters`, which call the model's parsers (`KeySignature.parse`, `KeyboardRange.parse`, `KeyboardRange.parseKeyboard`, `TimeSignature.parse`, `ChordType.forCode`), the same ones the API uses. Settings that can't be played (an invalid tempo, or a range without enough notes) become a usage error with exit code 2. `PracticeRunner` builds the targets from `TargetSource.fromMeasures(generator::nextMeasure)` (limited to `--notes`, or endless with 0) and runs them with `Practice`, whose input listener receives the MIDI input. `app.practice.PracticePrinter` is the `SessionListener`: it prints `Play: …`, one line per press (`ok`, `wrong`, `perfect C4 12 ms late`, `missed`) and state changes. The closing summary comes from the engine's `Results` and is turned into text by `PracticeSummary`. `--metronome <output>` (e.g. `jdk:Gervill`) adds a `Metronome` with `MidiClicks` on that output for the count-in and the whole session. The output closes last. `pp import <file>` converts a MIDI file (`MidiFileReader` + `MidiToScore`, with `--grid 4|8|16|32`, `--triplets`, `--split <pitch>`) and adds it to the `SongLibrary`, or writes it as MusicXML with `--out`. It adds `.musicxml`/`.xml`/`.mxl` files as they are. It prints each part (staves, notes, range) and the warnings. Files it can't read give exit code 1 with the reason. `pp songs` lists the library, `pp songs <name>` opens one song by title, id or file name (files, format, measures, time signature, key, tempo, parts, warnings), and `pp songs --delete <name>` removes it; both commands take `--library <dir>`. `pp chords` uses the same options plus `--types`, `--inversions` and `--show both|name|notes`. It remembers each generated `ChordEvent` by start time, so its target can be printed as `Dm/F  (F4 A4 D5)`, as the name only, or as the notes only (spec 4.3).

## 8. Storage

```
~/.config/piano-player/settings.json          devices, keyboard range for each device, latency offset,
                                               last tempo for each mode, UI preferences
~/.local/share/piano-player/musicFiles/
    index.json                                 every song: id, title, files, parts, measures, source, format,
                                               import date, warnings
    xml/<Song title>.musicxml                  the songs, named after their title
    midi/<Song title>.mid                      the original file of each MIDI import
    sheets/                                    for sheet music (v2)
~/.local/share/piano-player/progress/
    song-<id>.json, random.json, chords.json   finished sessions, newest last (up to 500 each)
```

Progress (`pp-library`, `library.progress`): `ProgressLog` keeps one JSON file per song (`song-<id>.json`) and per exercise (`random.json`, `chords.json`), each a list of `SessionRecord`s: when, what was practised (exercise, song, part, hands, mode, tempo, tempo %, section), the summary (accuracy, wrong keys, timing grades, passes, time) and mistakes per bar. Files are written to a temporary file and moved into place; an unreadable file is renamed to `.bad` and the history starts again; only the newest 500 sessions are kept per file. Names must be plain (`[a-z0-9-]`), so a key can't point outside the folder. JSON rather than SQLite, as decided on 2026-11-28 (NF-7): the data is small, append-mostly and read per song. The API depends on the `SessionHistory` interface (`ProgressLog` implements it; `SessionHistory.none()` when no history is wanted). When a scored session finishes, `SessionMethods` builds the record with `PracticePlan.record`, including `BarMistakes` (an engine listener: wrong keys count in the bar of the current target, misses in the bar of the missed note, with positions mapped back into the song through the section loop). `pp api` keeps the history next to the library folder, in `progress/`. `progress.history` reads it.

Implemented so far (`pp-library`, settings part):
- `library.settings.Settings` is an immutable value. It holds the input and output device ids, a keyboard range for each device (KEY-4), the last tempo for each follow mode (TMP-7) and a latency offset of ±500 ms (DEV-9), the instrument and key sound (DEV-13/14), and the parts of the practice screen the user hid (`hidden`: `keyboard`, `sheet`; reading the file drops any other value). Changes go through `with…` methods.
- `SettingsStore` (`load`/`save`) is implemented by `JsonSettingsFile`:
  - **Saving** writes pretty-printed JSON to a temporary file in the same folder and then moves it into place. A crash can't leave a half-written file.
  - **Loading** ignores unknown fields and values it can't use, such as an unreadable range or an out-of-range offset.
  - **A corrupt file** is moved to `settings.json.bad`, and loading returns the defaults, so a broken file never stops the app from starting.
- `SettingsLocation.defaultSettingsFile()` follows XDG: `$XDG_CONFIG_HOME/piano-player/settings.json`, otherwise `~/.config/piano-player/settings.json` (NF-7).

Implemented so far (`pp-library`, song part, `library.songs`):
- `SongLibrary(folder, clock)` keeps songs in the `musicFiles` layout above. The index is plain JSON, read on every call and written to a temporary file that is then moved into place. A corrupt `index.json` is moved to `index.json.bad` and the library starts empty, and an index entry whose MusicXML file has gone is left out.
- Methods:
  - `importMusicXml(file)` saves the original MusicXML as is (for `.mxl`, the score XML inside it); a broken file saves nothing.
  - `addMidi(score, midiFile, warnings)` saves the converted score through `MusicXmlWriter` and a copy of the MIDI file.
  - `changeKey(id, key)` rewrites the song's MusicXML with `MusicXmlEditor.changeKey`.
  - `rename(id, title)` keeps the id, retitles the MusicXML with `MusicXmlEditor` and moves both files to free names after the new title.
  - `add(score, sourceFile, format, warnings)` saves any other `Score`.
  - `list()` (by title), `find(name)` (title, id or file name, ignoring case), `load(id)` (entry plus `Score`) and `delete(id)` (index entry and files).
- File names come from the title with characters that aren't allowed in file names replaced (`AC/DC: Live?` → `AC-DC- Live-.musicxml`), numbered when taken (`Simple Melody (2)`). Ids are a plain form of the title (`fur-elise-woo-59`, then `-2`).
- `SongLibrary.defaultFolder()` is `$XDG_DATA_HOME/piano-player/musicFiles`, or else `~/.local/share/piano-player/musicFiles`.

## 9. Testing strategy

| Level | What | How |
|---|---|---|
| Unit | model, quantisation, generator, evaluators | JUnit, manual clock, seeded generator |
| Golden | MIDI → MusicXML, MusicXML → model | stored inputs and expected outputs in `src/test/resources` |
| Engine scenarios | whole sessions from scripted input ("press C4 at 1000 ms…") | a scenario test runner that uses the manual clock |
| Device integration | real ALSA path | a virtual MIDI port (`snd-virmidi` kernel module plus `aplaymidi`/`amidi`) to send in recorded MIDI |
| UI end to end | The real window and backend with the virtual keyboard: devices, key press latency (NF-1), practising a 3,000-note score smoothly (40 notes, 95th percentile under 100 ms until the page shows the next note, and the sheet on its own compositing layer; frame times are printed, as WebKit slows hidden or covered windows to a frame a second), notation snapshots (counts of what OSMD draws for the golden scores and a converted MIDI file, compared with `e2e/notation.json`; a difference prints the new counts), a random session played by mouse, a chord session played on the computer keyboard, a song imported, its sheet music drawn and practised for two passes, results | `npm run e2e` (needs a display; not part of `./mvnw verify`). `e2e/run.sh` builds `e2e/smoke.ts` into one script (Vite library build, `dist/e2e/smoke.js`) and starts `bin/ui` with `PP_E2E` pointing at it, fresh `XDG_CONFIG_HOME`/`XDG_DATA_HOME`, and `PP_BACKEND` set to a wrapper that runs `pp api --virtual-only`, since practice would otherwise pick a connected piano. The shell injects the script into the page. The tests use `@testing-library/dom` and a 50-line runner (`e2e/runner.ts`) that reports through the shell: one line per test on stdout, screenshots to `PP_E2E_SCREENS`, and the exit code. The import replaces `window.backend.chooseSongFile` to skip the GTK dialog. Playwright was dropped with Electron: WebKitGTK 6.0 has no WebDriver on openSUSE |
| API | JSON-RPC contract over stdio | In-memory streams in place of stdin/stdout, JSON snapshot tests |
| UI | components, protocol handling | Vitest with happy-dom, plus the in-window smoke test |
| Manual | with the real piano | a checklist for each phase (see `04-phases.md`) |

## 10. Risks

| Risk | Mitigation |
|---|---|
| Java MIDI on Linux: device names or hot-plugging behave inconsistently | Device scanning in the background, matching remembered devices by name, and early testing on your piano (Phase 0) |
| MIDI → notation produces messy rhythms | Adjustable quantisation, a preview step, golden-file tests on real songs |
| Delay between backend and UI | Scoring uses backend timestamps. Measured by the smoke test: press to page about 1 ms round trip (95th percentile 3 ms), then the next screen refresh; the test fails above 20 ms (NF-1) |
| WebKitGTK missing or older on the user's system | `bin/ui` says what to install; WebKitGTK 6.0 is in current distributions |
| Software synthesizer (Gervill) adds audio buffer latency (about 100 ms by default), so `echo` and playback may sound late | Measure with the piano. If noticeable, open Gervill with a smaller latency setting, or play through the piano's own sound engine (MIDI out) |
| Rendering notation (v1) | Use VexFlow/OSMD instead of writing our own engraver |
| OMR quality (v2) | Review screen; MusicXML from notation software stays the recommended way to add songs |
