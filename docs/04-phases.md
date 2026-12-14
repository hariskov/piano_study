# Piano Player: Development and Testing Phases

The backend comes first, and **random notes and chords come before songs**. Each phase ends with something you can run and check, plus automated tests. A phase is **done** when everything in its "Done when" list is true.

```
v0.5 Random PoC:  P0 Skeleton → P1 Engine+Generator → P2 API+Metronome → P3 UI PoC → P4 Packaging
v0.8 Songs:       P5 MusicXML → P6 MIDI→MusicXML → P7 Song sessions+Playback (backend+UI)
v1.0:             P8 Notation → P9 Full practice features → P10 Release hardening
v2.0:             P11 PDF/OMR
```

## Current status

| Phase | Status |
|---|---|
| P0 Skeleton and MIDI devices | **Code complete.** Done: Maven build (root → `backend` → modules), `pp-model` (`Pitch`, `KeyboardRange`, presets), `pp-midi` (ports, events, virtual devices), `pp-midi-jdk` (input, output, device catalog), `pp-engine` (keyboard range detection), `pp-app` CLI (`pp devices`, `pp monitor`, `pp echo`, `pp detect-range`, `bin/pp` launcher). Manual input test with the Yamaha P-45 passed, and Gervill output was heard on the laptop (see `docs/testing/phase0-manual.md`). Remaining: manual test of `pp echo` and `pp detect-range` with the piano, and the `snd-virmidi` integration test. |
| P1 Model, engine and generator | **Code complete.** Done: musical time and tempo, time and key signatures, notes and targets, chords, `pp-generator` (random notes levels 1–5, chord generator), engine clocks, target sources, `Session`, `WaitEvaluator`, `TempoEvaluator`, session driver and thread, `pp random` and `pp chords`. Remaining: manual test with the piano (`docs/testing/phase1-manual.md`). Tempo changes during a session (TMP-3) are in the engine. |
| P2 Backend API, metronome and settings | **Code complete.** Done: metronome and tempo changes during a session; `pp-api` (JSON-RPC over stdin/stdout, `pp api`): devices, sessions with live events, settings, device hot-plugging (reference in `docs/05-api.md`). A scripted client runs random and chord sessions from start to summary. `pp-library` settings store. Moved to P3: generated TypeScript types (they need the frontend project). Remaining: manual metronome check and unplug/replug test with the piano. |
| P3 UI proof of concept | **Code complete.** Done: `frontend/` skeleton (React + TypeScript + Vite + Vitest, built by Maven with the system Node), tempo marking logic, `src/api/protocol.ts` generated from the Java API records and checked on every build, window shell (Electron, replaced by WebKitGTK on 2026-11-28; starts `pp api`, line bridge, typed `RpcClient`), `bin/ui`, API for live device input and the on-screen keyboard (DEV-6/7), app shell with navigation and the Devices screen (inputs, output, keyboard size, live and clickable keyboard), practice setup screen with the tempo control, practice screen (lanes, now line, live tempo, beat light, keyboard hints and feedback, computer-key input) and results, in-window smoke test (`npm run e2e`, in the WebKitGTK window since 2026-11-28; Playwright with Electron before), range detection on the Devices screen (KEY-3), chord names shown or hidden (also while playing). Manual test with the Yamaha P-45 on 2026-11-28: every key recognised, random notes and chords practise correctly. Latency (NF-1) measured by the in-window smoke test: a key press sent to the backend and shown pressed on the page takes a median of about 1 ms round trip (95th percentile 3 ms), plus the screen's next refresh. Remaining: the piano's own USB/ALSA delay, measured with the piano. On 2026-12-06 the user practised with the piano and found no problems; the checklists above have not been gone through item by item. |
| P4 Packaging | **Code complete.** `./mvnw -Pbundle package` builds `frontend/target/bundle/piano-player-<version>-x86_64.sh` (about 37 MB, 64 MB unpacked): a self-extracting shell script holding a jlink runtime (about 60 MB) with the backend and its `pp` launcher, the GJS window shell and the UI, packed by `packaging/build-bundle.sh`. It needs GJS and WebKitGTK 6.0 on the system. electron-builder (266 npm packages), the AppImage (appimagetool) and Electron itself (274 MB) were all dropped on 2026-11-28. Checked: the bundle unpacks, opens the window and runs its own backend. |
| P5 MusicXML reading | **Code complete.** Done: song model (`Score`, `Part`, `ScoreNote`, `Spelling`, ties joined for playing), MusicXML reader (`.musicxml`/`.xml`/`.mxl`, import report) and writer (round trip gives the same model), song library (`SongLibrary`: import, add, list, load, delete). Remaining: real MuseScore exports as golden files. Golden test files are hand-written in MuseScore's style for now; real MuseScore exports still to add. |
| P6 MIDI → MusicXML | **Code complete.** Done: `pp-import-midi` reads MIDI files (types 0 and 1) and converts them to a `Score` (quantising, triplets, parts and names, percussion left out, tempo/time/key, voices, spelling), hand splitting and key estimation. `pp import` / `pp songs`. Golden tests with two real MIDI files (public domain, from the Mutopia Project, in `pp-import-midi/src/test/resources/midi`); 20 classics from Mutopia were imported and fixed what they showed (LilyPond's "control track" title, voice tracks per hand). Remaining: the manual check of converted files in MuseScore. |
| P7 Song sessions and playback | **Code complete.** Done: Library screen (import with file picker and MIDI options, since P9 on an import screen, search by name, open details, delete) on the `library.*` API; song tempo maps with scaling; `SongSelection` (part, hands, notes outside the keyboard); song sessions over the API; song setup and practice in the UI; playback of the other hand and parts; Listen and Play-along modes; sections and repeats with per-pass accuracy, in the API and the UI. Since 2026-12-10: a section picked from any note to another on the song setup's sheet music, and listened to on its own; hands and follow mode changed while a song plays (it goes on from the current bar). Since 2026-12-14: **Now playing**, which keeps the session open and paused while other screens are used. |
| P8 Notation | **In progress.** Done: `library.musicXml` and the section's place in `session.start`; songs drawn as sheet music (OpenSheetMusicDisplay) in the Library and during song practice, with a cursor that follows the current target through repeats; random notes and chords on a grand staff (recent targets coloured by result), with a switch between staff and lanes. Checked by drawing 20 converted classics in the app: all draw in about a second or less (the 3,000-note Fantaisie-Impromptu included); unbeamed notes are now beamed and an empty staff shows a whole-measure rest. Notation snapshots: the smoke test draws the golden MusicXML files and a converted MIDI file and compares what OSMD drew (measures, barlines, clefs, key and time signatures, notes, note heads, stems, beams, modifiers, all paths and texts) with `e2e/notation.json`. Since 2026-12-06: notes and sheet music grow with the window (zoom from the sheet's width, NF-11), the keys being held show on the exercise staff, and a song's sheet music colours each played note green or red and shows the held keys. Remaining: the manual readability check. |
| P9 Full practice features | **Code complete.** Sections and repeats were done in P7. Done: `ProgressLog`, session history in JSON files; sessions saved by the API with mistakes per bar, `progress.history`; results compare with the last session and name the bars with the most mistakes; recent sessions on the song details. MIDI import screen (MID-6): `library.preview` and `exclude` on `library.import` in the API; in the Library, a MIDI file is previewed with its parts (instrument, notes, range), which can be left out, and its grid, triplets and hand-split point, before it is saved; its title and key can be changed (MID-9). Latency offset on the Devices screen (DEV-9). Sound: an instrument (General MIDI program) and key sound in the settings, your keys played through the output during practice and on the Devices screen, `sound.test`, and a Sound card on the Devices screen with about 40 instruments in six groups (DEV-13/14). Accompaniment controls (other hand on/off, volume), which completes the settings in spec 3.1. Levels 0–10 for random notes and chords (spec 4.3). Guess the note, an ear-training exercise with its own levels (spec 4.4). Ten more chord types and chord styles: pop, rock, 50s, blues, jazz, ragtime and boogie-woogie progressions, with left-hand patterns (boogie-woogie bass, shuffle, stride, broken chord, root and fifth) (spec 4.5). Since 2026-12-06: the range chosen by number of keys (1 octave to 88 keys), and the notes and keyboard hidden or shown while practising, saved in the settings. |
| P10 Release hardening | **In progress.** Done: backend log file and automatic restart of a stopped backend (up to three times a minute), with a notice or an error on the page; large scores: all 20 imported classics draw in about a second or less, and practising the 3,000-note Fantaisie-Impromptu moves on in about 30 ms per note (95th percentile about 60 ms) after giving the sheet its own compositing layer (it was up to a second per note), checked by the smoke test. Desktop entry and icon: `--install` / `--uninstall` on the single-file app. User guide: `docs/user-guide.md`. Remaining: tests on 2–3 distributions. Since 2026-12-06: the screen stays on while the app is open (Wayland idle inhibitor and a logind idle inhibitor, NF-10), and a new app icon. |
| P11 PDF import | **In progress.** Done: `pp-import-pdf` downloads Audiveris 5.11.0 on first use (pinned, SHA-256 checked, unpacked with `tar --zstd`) and reads a PDF into MusicXML; the API (`pdf.status`, `pdf.install`, `pdf.read`, with progress and result events); the Library's PDF import (first-use download with progress, review of the recognised music, Keep or Discard), checked end to end in the real window with the Minuet (download, install and read in about 90 s). Accuracy so far: a LilyPond-made duet (Mutopia, *Giselle*, 2 pages, 35 s) read with 4 of 98 bars wrong in rhythm and no wrong pitches seen; bars that don't add up now keep the parts together and are named (LIB-6). A scan of Chopin's Nocturne op. 9 no. 1 (4 pages, 95 s) had 32 of 84 bars wrong: not usable. A MuseScore-made *Mariage d'Amour* (4 pages, 60 s): all 31 bars and the pitches checked were right, but 9 bars wrong in rhythm (its 12/8 bars and some triplets misread), 2 of its 5 8va marks missed, and its D.S. al Coda not read; notes under the 8va marks Audiveris did read now sound an octave higher, as written (PDF-4). The review has **Listen** (`session.start` with `songFile`). Remaining: basic fixes in the review (PDF-2 MAY), and following repeats and D.S./Coda jumps (not read by Audiveris in *Mariage d'Amour* either). |

This table is updated in every PR that completes a deliverable.

---

## v0.5: Proof of concept, random notes and chords

### Phase 0: Project skeleton and MIDI devices
**Goal:** confirm the piano works with Java on Linux, set up the project structure.

Deliverables:
- Maven multi-module project (`pp-model`, `pp-midi`, `pp-midi-jdk`, `pp-app` to start), Java 25, a working build with JUnit.
- `pp-midi`: `MidiInputPort` / `MidiOutputPort` interfaces, `InputEvent` / `OutputEvent`, virtual input and output devices (testable with no hardware).
- `pp-midi-jdk`: `javax.sound.midi` implementation: list devices, open an input, timestamped `InputEvent` stream, open an output or the built-in synth.
- `KeyboardRange` with the presets (88/76/73/61/49/37/25) and custom ranges (spec 1A).
- CLI (picocli subcommands, run with `bin/pp`):
  - `pp devices`: lists inputs and outputs with the ids to pass to the other commands
  - `pp monitor <device>`: prints note on/off with timestamps and note names
  - `pp detect-range <device>`: "press your lowest key, then your highest key" (KEY-3)
  - `pp echo <in> <out>`: plays what you press through the synth

Testing:
- Unit: converting MIDI messages to `InputEvent` (including Note On with velocity 0 counting as Note Off, and the sustain pedal); presets and limits of `KeyboardRange`.
- Integration: a virtual MIDI port (`snd-virmidi`) with a recorded MIDI file sent in, checking that the events come out in the right order.
- **Manual:** connect your 88-key piano. Check that `pp monitor` shows every key including A0 and C8, chords and fast repeated notes, and that `pp detect-range` reports A0–C8.

Done when: `mvn verify` passes, and your piano's key presses show up in `pp monitor` with plausible timestamps.

---

### Phase 1: Model, engine and generator (random notes and chords)
**Goal:** the core practice loop works headless (without a UI) for random notes and chords.

PR plan, in order:
1. Musical time and tempo: `Fraction`, `Tempo`, `TempoMarking`
2. Time and key signatures
3. Notes and targets: `NoteEvent`, `Target`
4. Random notes generator, levels 1–2: range, key, hands, note value, time signature, seed
5. Chords in the model: types, inversions, names
6. Chord generator
7. Random notes levels 3–4: intervals, chords, accidentals, mixed note values
8. Random notes level 5: hands moving independently
9. Random notes level 5: chords from the chosen chord types
10. Engine clock and target sources
11. Session state machine
12. Wait mode evaluator
13. Tempo mode evaluator
14. Session runner: driver and session thread
15. `pp random` CLI
16. `pp chords` CLI

Deliverables:
- `pp-model`: `NoteEvent`, `Fraction`, `Tempo`, `TempoMap`, `Target`, `KeyboardRange`, time signatures, key signatures.
- `pp-generator`:
  - random notes (range limited to the keyboard range, key, hands, complexity levels 1–5, note value, time signature, seed)
  - **chord practice** (chord types, inversions, show or hide chord names)
  - look-ahead stream for endless sessions
- `pp-engine`: `Clock` (real and manual), tempo handling (BPM, beat unit, changing tempo mid-session), `Session` state machine, `WaitEvaluator`, `TempoEvaluator`, session driver and thread, `pp random`, `NoScoreEvaluator`, results summary.
- CLI: `pp random --hands=right --mode=wait --level=2 --tempo=90` and `pp chords --types=maj,min --inversions=0,1 --mode=wait`. They print the target ("C4", "Dm/F") and the result of each press in the terminal.

Testing:
- Unit: generator is repeatable with a seed, **never produces a note outside the keyboard range** (property tests over all presets and random ranges), respects key and range, produces the right notes for each chord and inversion, and drops chords that don't fit in the range.
- Unit: tempo conversion (BPM ⇄ milliseconds for each beat unit), tempo changes taking effect from the next beat.
- Engine scenario tests (manual clock): correct and wrong keys in Wait mode, chord window, all timing grades in Tempo mode, misses, pressing the same key twice, changing tempo mid-session.
- **Manual:** play a 50-note random session and a chord session in the terminal using the piano.

Done when: scenario tests cover every rule in spec sections 3.2 and 4, and terminal sessions with the real piano feel right.

---

### Phase 2: Backend API, metronome and settings
**Goal:** the backend is complete for random mode and can be driven over the network.

Deliverables:
- Metronome and count-in through the synth or MIDI output, following the current tempo (TMP-6).
- `pp-api`: JSON-RPC 2.0 over stdin/stdout, one message per line. Requests: devices, keyboard range, settings, random/chord session setup and control, tempo changes. Events: input, evaluation, session state, beat ticks, device changes. Message definitions (the generated TypeScript types moved to P3).
- `pp-library` (settings part only): settings saved to disk (devices, keyboard range for each device, latency offset, last tempo for each mode).
- Device hot-plugging (DEV-5).

Testing:
- Metronome scheduling tests with the manual clock, including tempo changes.
- API contract tests: JSON snapshots for each message type; a scripted client on in-memory streams runs a whole random session and a chord session from start to results; end-of-input shuts the backend down cleanly.
- Settings save and reload correctly.
- **Manual:** the metronome sounds steady at 40, 90 and 240 BPM; unplug and replug the piano during a session.

Done when: a scripted client writing to the backend's stdin can run a complete random or chord session from start to results.

---

### Phase 3: UI proof of concept (random mode)
**Goal:** the full loop works with a window: piano → backend → feedback.

Deliverables:
- `frontend/`: React + TypeScript + Vite as a Maven sub-project (Maven runs npm), shown in a window that starts the backend as a hidden process (Electron at first, WebKitGTK since 2026-11-28).
- TypeScript types for every API message, generated from the Java message records during the build (moved from P2), plus the API methods the UI screens need: live input on the device screen (DEV-6) and on-screen keyboard input (DEV-7).
- Screens: Home, Devices (input/output, live keyboard, **keyboard size presets, custom range, range detection**), Random-session setup (all settings in spec 4.1, including chord practice), Practice, Results.
- **Tempo control** used throughout (TMP-1/2): preset buttons, slider, number field, −/+ buttons, the matching marking name shown for the current value.
- **Simple note display** (no staff notation): lanes for right and left hand, a "now" line, note and chord names, green/red/grey feedback.
- On-screen keyboard drawing the configured range, showing pressed keys, target hints and feedback colours; virtual keyboard input (DEV-7).

Testing:
- Vitest: protocol client, tempo control logic (slider, field and presets stay in sync, values stay within 20–240), keyboard layout for each preset.
- End-to-end smoke test in the real window: start the app, choose virtual input, set 61 keys, run a short random session and a chord session.
- **Latency check:** log the time from a key press arriving in the backend to it appearing in the UI; target under 20 ms (NF-1).
- **Manual:** full random and chord sessions with the piano at several tempos.

Done when: you can practise random notes and chords with the real piano using only the UI.

---

### Phase 4: v0.5 packaging
**Goal:** a self-contained Linux build.

Deliverables:
- jlink runtime plus `packaging/build-bundle.sh` → **one self-extracting executable** (`piano-player-<version>-x86_64.sh`). An AppImage came first and was dropped on 2026-11-28: it needed appimagetool, fetched by hand.
- A single build command, or a wrapper script that runs `mvn package` and `npm run dist`.

Testing:
- Install and run on a clean machine or VM with no Java or Node installed.
- Startup time (NF-5).

**v0.5 milestone:** a self-contained app for practising random notes and chords.

---

## v0.8: Songs

### Phase 5: MusicXML reading
- `pp-model`: `Score`, `Part`, staves and hands, measures.
- `pp-musicxml`: MusicXML (and `.mxl`) → `Score` for the v1 subset (LIB-5), `Score` → MusicXML, import report.
- `pp-library`: song library folder, metadata, list and delete.
- Testing: 5–10 golden MusicXML files exported from MuseScore (simple melody, two-hand piece, chords, ties, triplets, key change, tempo change); round trip MusicXML → model → MusicXML → model gives the same model; broken input produces an import report instead of a crash.

### Phase 6: MIDI → MusicXML conversion
- `pp-import-midi`: architecture section 6, steps 1–6 (quantisation, tempo/time/key signatures, grouping into parts, hand splitting, ties).
- CLI: `pp import song.mid --out song.musicxml`.
- Testing: 5–10 golden MIDI files (type 0 and 1, several instruments, a piano piece in one track, a piano piece with separate hand tracks); the same input always gives the same output; **manual** check of the converted files in MuseScore.

### Phase 7: Song sessions and playback (backend + UI)
- Engine: `TargetSource` from a `Score`, choice of part and hands, notes outside the keyboard range (KEY-7), tempo shown as BPM and as a percentage of the song (TMP-5).
- `PlaybackScheduler`: plays the accompaniment and the hand you aren't playing; gated in Wait mode; Listen and Play-along modes.
- UI: Library screen (import MusicXML/MIDI, list of parts, include/exclude), song session setup, song practice in the simple display.
- Testing: scheduler tests with the manual clock; scenario tests for song sessions; **manual** practice of a real song in all four follow modes.

**v0.8 milestone:** practise imported MusicXML and MIDI songs with the real piano.

---

## v1.0: First real version

### Phase 8: Sheet-music display
- Grand-staff rendering with VexFlow / OpenSheetMusicDisplay, highlighting the current position, scrolling or turning pages, feedback colours on the notes. Random mode also renders as notation.
- Users can switch between notation view and lane view.
- Testing: visual snapshot tests against the golden MusicXML files; manual readability check.

### Phase 9: Full practice features
- Full MIDI import screen (preview, quantisation and hand-split controls).
- Section selection and looping (moved into P7, done there), all settings in spec 3.1, latency offset adjustment.
- Saved progress (JSON files, not SQLite: decided 2026-11-28), measures with the most mistakes, history for each song and exercise.
- Testing: scenario tests for looping and sections; tests for reading and writing the progress files; manual checklist covering the whole specification.

### Phase 10: Release hardening
- Error handling and import reports shown in the UI, logs, crash recovery (restarting the backend if it stops).
- Performance with large scores; tested on 2–3 Linux distributions.
- User documentation.

**v1.0 milestone:** all v1 requirements in `02-specification.md` are met.

---

## v2.0

### Phase 11: PDF import (OMR)
- `pp-import-pdf`: download Audiveris on first use (decided 2026-12-06 instead of bundling it: 78 MB, AGPL-3.0), PDF → MusicXML → library.
- Review screen showing the recognised notation, with basic fixes.
- Testing: a set of test PDFs (exported from notation software and scanned), measuring how accurately notes are recognised.

---

## Ongoing practices (all phases)

- `mvn verify` and `npm test` pass before every merge.
- Each phase updates the manual test checklist in `docs/testing/` with what was tested on the real piano.
- The specification is updated whenever a decision changes during development.
