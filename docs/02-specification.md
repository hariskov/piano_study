# Piano Player: Specification

Status: draft · Target: v0.5 → v1.0 (v2 items are marked)

Build order: random notes and chords (sections 1, 1A, 1B, 3.2, 4, 5) come first in v0.5. Songs (sections 2 and 3) come in v0.8.

The keywords **MUST**, **SHOULD** and **MAY** mean: required, recommended, and optional.

---

## 1. Devices (MIDI input/output)

| ID | Requirement |
|---|---|
| DEV-1 | The app MUST list all available MIDI input and output devices. |
| DEV-2 | The user MUST be able to choose one input device (the piano) and, optionally, one output device. |
| DEV-3 | Output choices MUST include the **built-in software synthesiser** and every hardware MIDI output (for example, the piano's own sound engine). |
| DEV-4 | The chosen devices MUST be remembered between sessions and reconnected automatically when they are available. |
| DEV-5 | The app looks for devices when it starts and whenever the user presses **Rescan** (on the Devices screen); it doesn't poll in the background. A device plugged in or unplugged after start is found by a rescan, with no restart. If a rescan finds the session's piano gone, the session pauses; a later rescan that finds it again reconnects it, and the user resumes. |
| DEV-6 | The app MUST show live input activity on the device screen (for example, a keyboard where pressed keys light up) so the user can check the connection. |
| DEV-7 | The app MUST offer **virtual keyboard input** (computer keyboard or mouse on the on-screen keyboard) for testing without a piano. |
| DEV-8 | Key presses MUST be timestamped by the backend when they arrive. All scoring uses the backend clock, so delays in the UI never affect scores. |
| DEV-9 | The app SHOULD offer a latency offset setting (in milliseconds, −500 to 500) for Tempo mode. A positive offset means key presses reach the computer late, so they are moved that much earlier before scoring. |
| DEV-10 | Closing an output device MUST first silence it (All Notes Off on every channel), so no note keeps sounding. |
| DEV-11 | Key velocity (how hard a key is pressed, 1–127) MUST be kept on every key press, and passed through unchanged when notes are played back. |
| DEV-12 | (v1) Some pianos send the keys used to change settings (for example FUNCTION + key on the Yamaha P-45) as ordinary notes. A session MUST offer a way to avoid these counting as wrong notes, for example by pausing the session. |
| DEV-13 | The user MAY choose an **instrument** for the sound (any General MIDI program: grand piano, organ, guitar, trumpet, strings, synth pads and effects, …), saved in the settings. The default is **the piano's own sound**: the app sends no instrument change, and pianos play on the output's first channel, so a digital piano keeps the sound chosen on its panel. A chosen instrument is the sound of every piano the app plays: your keys (DEV-14), the piano parts of a song in playback (a song's other instruments, such as a flute, keep their own) and the notes of Guess the note. The laptop's software synthesizer SHOULD use an installed General MIDI SoundFont when there is one, for better sound. |
| DEV-14 | The app MAY play the keys the user presses through the chosen output in that instrument (**key sound**, off by default, since a digital piano already sounds itself), during practice and on the Devices screen. During practice the keys sound where the practice sounds, so on the computer while the saved output is unplugged. While practising with key sound on, the instrument MAY be changed from the practice screen, taking effect at the next key. |
| DEV-15 | Practice MUST use a connected piano whenever there is one: the chosen one if it is connected, else any connected piano, even when the virtual keyboard was chosen. Only when no piano is connected MUST it start with the virtual keyboard (computer keyboard and mouse), and say so with a short notice pointing to the Devices screen. Likewise, when no output is chosen or the chosen one isn't connected, the metronome, accompaniment and Guess the note MUST use the computer's built-in synthesizer (with a notice if a chosen output is missing), and key sound MUST NOT stop a session from starting. |

MIDI messages handled: Note On, Note Off (including Note On with velocity 0), and Control Change 64 (sustain pedal, down at value 64 or more). Input is accepted on any MIDI channel. Release velocity and all other messages (other controllers, program change, pitch bend, clock, active sensing, SysEx) are ignored in v1.

---

## 1A. Keyboard size

Pianos and keyboards come in different sizes. The app must know which keys the user's instrument has.

| ID | Requirement |
|---|---|
| KEY-1 | The user MUST be able to set the number of keys, with presets: **88** (A0–C8, default), **76** (E1–G7), **73** (E1–E7), **61** (C2–C7), **49** (C2–C6), **37** (C3–C6), **25** (C3–C5). |
| KEY-2 | The user MUST be able to set a **custom range** (lowest and highest note), because keyboards with the same number of keys don't always start on the same note. |
| KEY-3 | The app SHOULD offer **range detection**: "press your lowest key, then your highest key" sets the range automatically. |
| KEY-4 | The keyboard range MUST be saved with the device settings (DEV-4), separately for each input device. |
| KEY-5 | The on-screen keyboard MUST draw exactly the configured range. |
| KEY-6 | The random-notes generator MUST NOT produce any note outside the keyboard range. A selected range or preset (section 4.1) is limited to the keyboard range, and the UI shows when that happens. |
| KEY-7 | (v0.8) When a song has notes outside the keyboard range, the session setup MUST warn about it and offer to **shift the octave** of those notes or **skip** them (skipped notes are not scored). |

---

## 1B. Tempo

Tempo is set the same way everywhere (random mode and songs).

| ID | Requirement |
|---|---|
| TMP-1 | The app MUST offer the standard tempo markings as quick presets:<br>Grave 40 · Largo 50 · Adagio 70 · Andante 90 · Moderato 110 · Allegro 130 · Vivace 160 · Presto 180 (BPM). |
| TMP-2 | The app MUST offer a **slider** and a **number field** for any tempo from **20 to 240 BPM** in steps of 1, plus −/+ buttons (±1, and ±5 with Shift). The slider, the field and the presets always stay in sync, and the name of the matching tempo marking (for example "Andante") is shown for the current value. Marking ranges: Grave 20–44, Largo 45–59, Adagio 60–79, Andante 80–99, Moderato 100–119, Allegro 120–144, Vivace 145–169, Presto 170–240 BPM. |
| TMP-3 | The tempo MUST be changeable during a session (while paused, and SHOULD also work while playing). The change takes effect from the next beat (the next counted beat of the time signature; if the session is exactly on a beat, from that beat). Notes before that keep their times. |
| TMP-4 | The beat unit SHOULD be selectable (quarter note by default; half or dotted-quarter for some time signatures). |
| TMP-5 | (v0.8) For songs, the song's own tempo is the default. The UI MUST show both the absolute BPM and the percentage of the original (for example "84 BPM · 70%"). When the song changes tempo, all its tempos are scaled by the same factor. |
| TMP-6 | The metronome and count-in follow the current tempo. The metronome clicks on every counted beat (in compound meters such as 6/8, on each dotted beat) and accents the first beat of each bar. |
| TMP-7 | The last tempo used MUST be remembered for each mode (and, from v0.8, for each song). |

---

## 2. Song library and import

### 2.1 MusicXML as the one song format

| ID | Requirement |
|---|---|
| LIB-1 | Every song in the library MUST be stored as MusicXML. |
| LIB-2 | The app MUST open `.musicxml`, `.xml` (uncompressed MusicXML) and `.mxl` (compressed) files, MusicXML version 3.1 or 4.0. |
| LIB-3 | Imported songs MUST be saved in the `musicFiles` folder (`~/.local/share/piano-player/musicFiles/`): MusicXML in `xml/`, named after the song so it can be opened later by name (also in other programs), the original MIDI file of a MIDI import in `midi/`, and `sheets/` kept for sheet music (v2). One `index.json` file (no database) lists every song with its title, files, parts, measures, source file, format, import date, import warnings and whether it is a favourite. |
| LIB-6 | A bar MUST start at the same time in every part, so the parts stay together: each bar lasts as long as its longest part, and at least as long as its time signature. Only an upbeat (the first bar, or a bar marked `implicit`) and the last bar may be shorter. Notes are never moved within their bar. The import notes MUST name every bar whose notes don't add up to the time signature (often a rest, note length or time signature misread from a PDF). |
| LIB-4 | The library screen MUST list songs in a table with their title, source format, number of parts, length, import date and source file, sortable by any column (by title at first), and SHOULD allow search (by title or source file name), rename (the title, the MusicXML title and the file names; the song keeps its id and history) and delete. A song MAY be starred as a **favourite** (kept in the index); favourites are listed first. A saved song's **key** MAY be changed: the notes are transposed into it the nearer way, or, for the relative key, only the key's name changes. |
| LIB-5 | The supported MusicXML subset (v1) is: parts, staves (1 or 2 per part), measures, notes, rests, chords, ties, voices, time signatures, key signatures, tempo markings, repeats (played straight through in v1), and tuplets. Ornaments, grace notes, dynamics and lyrics are read but ignored. Anything not supported MUST be skipped without crashing and noted in an import report. In v0.8 the report lists grace notes, unpitched (percussion) notes, repeats, quarter tones, staves after the second, unsupported time or key signatures, and tempos outside 20–240 BPM. Only partwise MusicXML is read; a timewise file is refused with a message. |

### 2.2 MIDI import (MIDI → MusicXML)

| ID | Requirement |
|---|---|
| MID-1 | The app MUST read MIDI files of type 0 and type 1. |
| MID-2 | Each track/channel pair MUST become one MusicXML **part**. Its name comes from the track name or, failing that (or when the track name is one LilyPond leaves, such as `\new`, `:uniqueContext0` or "Track 3"), from the General MIDI instrument name of its program change. Channel 10 is marked as percussion and can't be chosen for playing. Each part MUST keep its instrument (the General MIDI program) in the saved MusicXML, so the app can play it in that sound. |
| MID-3 | Note timings MUST be **quantised** (snapped) to a grid the user can set (default: 1/16 notes, with triplets detected optionally) so they can be written as notation. |
| MID-4 | Tempo changes, time signatures and key signatures from the MIDI file MUST be carried over. If the key signature is missing, the app SHOULD estimate it from the notes. |
| MID-5 | **Hand splitting** for piano parts (General MIDI pianos, or parts without an instrument, as MIDI's default is the piano): if the piano tracks look like left and right hand, they MUST be joined into one part with two staves. Otherwise the notes MUST be split by pitch at a split point the user can set (default: middle C, MIDI note 60). Piano tracks look like hands when every one of them names a hand and both hands are named (right/left, RH/LH, treble/bass, upper/lower, or LilyPond's voice tracks "up:", "upII:", "down:", …), or when they are the file's only two parts and lie at least 5 semitones apart on average. Joined hands keep the piano sound they share; hands in different sounds (an electric piano over a grand) play as a grand piano. A first track named "control track" or "Track 0" (LilyPond's defaults), or a first track that has notes (its name is an instrument's, such as "Electric Piano"), is not used as the title; the file name is. |
| MID-6 | Before saving, the import screen MUST show the parts found (name, instrument, number of notes, range) and let the user include or exclude each one, and change the hand-split settings. |
| MID-7 | The conversion MUST be repeatable: the same file with the same settings always produces the same MusicXML. |
| MID-8 | A MIDI file can't mark an **upbeat** (pickup), so the import screen MUST let the user set one (in half beats, shorter than a bar); the bars then start after it, and the upbeat is written as a short first bar. |
| MID-9 | The import screen MUST let the user change the song's **title** (filled in with the one found) and its **key** (as in the file, or estimated, by default); a chosen key replaces the file's key signatures. |

### 2.3 PDF import (v2)

| ID | Requirement |
|---|---|
| PDF-1 | (v2) The app MUST convert PDF → MusicXML using Audiveris. |
| PDF-3 | (v2) Audiveris is not part of the app: the first PDF import MUST ask before downloading it (about 78 MB), show the progress, and check the download against a known checksum before using it. Later imports use the downloaded copy and work offline. |
| PDF-4 | (v2) Notes under an octave mark (8va, 8vb, 15ma) MUST be played at the pitch they sound, and shown there on the review and practice screens. |
| PDF-2 | (v2) The app MUST show the recognised result for review before saving, MUST let the user listen to it there, and MAY offer basic fixes. |

---

## 3. Practice session (all song modes)

### 3.1 Setup

Before starting, the user chooses:
- **Part** (instrument) to play, for songs with more than one part.
- **Hands**: right, left, or both (for parts with two staves).
- **Follow mode**: Wait, Tempo, Listen or Play-along.
- **Tempo**: presets, slider or number field (section 1B), defaulting to the song's tempo.
- **Accompaniment**: play the parts you aren't playing (on/off, plus volume), and play the hand you aren't playing (on/off). Each part MUST sound as its own instrument (for example a flute part as a flute), on its own MIDI channel; parts without an instrument sound as a grand piano.
- **Space bar**: starts the song from its setup, and pauses and resumes a running session.
- **While playing a song**: the hands (for a two-staff part) and the follow mode can be changed; the song goes on with them from the start of the bar being played, to the end of the chosen section, as a new session (the part played so far is saved like a stopped session).
- **Section**: a range of measures to play (default: the whole song), or any stretch chosen on the sheet music by turning on **Pick a part** and clicking its first and last note (without it the song plays from the start) (it may start and end inside a bar; the stretch is marked on the sheet and can be listened to straight away), and how many times to play it in a row (1–99). The passes follow each other with no new count-in, and the results show the accuracy of each pass.
- **Count-in**: off, 1 bar or 2 bars, with a metronome on or off.

### 3.2 Follow modes

**Wait mode**
- The music stops at the next expected note or chord (the "target").
- The target counts as **correct** once all of its pitches are held at the same time, or were pressed within the chord window (default 300 ms between the first and last key).
- A key that isn't part of the target counts as **wrong**. It is shown in red, the music doesn't move on, and it adds to the wrong-key count.
- Pressing a key again that was already counted for the target is ignored: it isn't counted twice and isn't wrong. It does refresh that key's press time for the chord window, so a chord that was pressed too slowly can be completed by pressing the early keys again.
- Only new presses count. A key still held down from the previous target must be pressed again for the next one.
- Keys pressed during the count-in or while paused are ignored.
- Accompaniment waits along with the music.

**Tempo mode**
- The music moves at the set tempo. Each expected note has a timing window around its start time:

| Grade | Default window |
|---|---|
| Perfect | ±50 ms |
| Good | ±100 ms |
| OK | ±150 ms |
| Miss | no matching press within ±150 ms |

- A press that doesn't match any expected note within the window counts as **wrong**.
- Each expected note can be matched by at most one press. Each press matches at most one note: the nearest one in time with the same pitch.
- Note length (how long a key is held) is NOT scored in v1.
- Note times are measured from the end of the count-in, and time spent paused doesn't count. A note counts as missed once the end of its widest window has passed.

**Listen mode**
- The app plays the selected part(s) at the set tempo and highlights each note as it plays. Nothing is scored.

**Play-along mode**
- Same timing as Tempo mode. The keys you press are shown, but nothing is scored or graded.

### 3.3 Feedback (shown live)

- Correct notes are marked green, wrong ones red, missed ones grey.
- In Tempo mode, the timing grade for the last note is shown briefly.
- The on-screen keyboard lights up the keys you press, and shows the target keys as a hint (hints can be turned on or off).
- A progress indicator shows the current measure out of the total.

### 3.4 Results (at the end of a session)

- Accuracy %, number of wrong keys, time taken (Wait mode) or grade counts (Tempo mode). In Tempo mode accuracy is matched notes ÷ expected notes. In Wait mode every expected note is played eventually, so accuracy is correct presses ÷ all presses (correct + wrong).
- (v1) The measures with the most mistakes, to show which sections need work. (Done: the results name up to three bars.)
- (v1) Results are saved per song so progress can be compared over time. (Done: saved as JSON; the results compare with the previous session, and the song details list recent sessions.)

---

## 4. Random notes mode

### 4.1 Settings

| Setting | Values | Default |
|---|---|---|
| Hands | right / left / both | right |
| Range | lowest–highest note, or a preset by number of keys, from easiest to hardest: 1 octave (C4–C5), the usual keyboard sizes (25, 37, 49, 61, 73, 76) and 88, the whole piano; each level brings its own range; always limited to the keyboard range (KEY-6) | two octaves a hand |
| Key | any major or minor key signature with up to 7 sharps or flats; only notes in that key (minor keys use the natural minor scale), or allow sharps and flats | C major, no sharps or flats |
| Tempo | presets / slider / number field (section 1B) | Andante 90 |
| Note value | how long each generated note or chord lasts: whole, half, quarter, eighth (or a mix, from level 3 up) | quarter |
| Time signature | 2/4, 3/4, 4/4, 6/8 (used for bar lines and the metronome; 6/8 is counted in two dotted-quarter beats) | 4/4 |
| Complexity | level 1–5 (see below), shown in the UI as **Pattern** | 1 |
| Level | 0–10, a preset that fills in the settings above (section 4.3) | 0 |
| Follow mode | Wait / Tempo | Wait |
| Length | number of notes, a time limit, or endless | 50 notes |
| **Chord practice** | on/off, plus chord types and inversions | off |

While playing, random notes can change their hands, level, sharps and flats and mixed note values, and chords can change their hands and chord types. The note or chord being played stays, and the change applies from the next bar.

### 4.2 Complexity levels

| Level | What gets generated |
|---|---|
| 1 | Single notes, steps of a 2nd or 3rd, small range |
| 2 | Single notes, jumps up to an octave |
| 3 | Some 2-note intervals (two notes together) |
| 4 | Intervals and 3-note chords, accidentals (sharps/flats) if allowed |
| 5 | Both hands moving independently, any chord from the chosen chord types |

Level details:
- Level 1: the first note is anywhere in the range, and each next note is a 2nd or 3rd away (one or two notes of the key), never the same note again, so the notes wander over the whole range by steps. The easiest difficulties keep the range small themselves (C4–G4, then C4–C5); a range the player chooses is used in full.
- Level 2: any note in the range, up to an octave (12 semitones) away from the previous one, never the same note again.
- Level 3: like level 2, and about 1 in 4 notes gets a second note of the key played with it, a 3rd to a 6th away (below it for the right hand, above it for the left hand).
- Level 4: like level 3, and about 1 in 4 notes is a 3-note chord built in 3rds from the notes of the key (below for the right hand, above for the left hand). If a 2nd or 3rd note doesn't fit in the range, the note is played alone.
- **Sharps and flats** ("allow sharps and flats" in the Key setting) take effect from level 4: the melody can then use any key in the range. Added interval and chord notes stay in the key, and a note outside the key is played alone.
- **Mixed note values** take effect from level 3: each measure is filled with a random mix of note values, none shorter than the chosen note value, and the measure is always filled exactly.
- Level 5 with both hands: like level 4, but both hands play in every measure at the same time, each with its own melody and (with mixed note values) its own rhythm. The right hand plays middle C and above, the left hand below it. With one hand, level 5 plays like level 4 except for its chords (next point).
- Level 5 chords: instead of the 3-note chords of level 4, a note can become a chord of one of the chosen chord types (default: major and minor), in any inversion. The melody note is the chord's top note for the right hand and its bottom note for the left hand, and the whole chord must fit in the hand's range. Without "allow sharps and flats", only chords whose notes are all in the key are used.
- Levels 1–4 with both hands: the hands take turns, one measure each, starting with the right hand. The right hand plays middle C (C4) and above, the left hand below it. With one hand, that hand uses the whole range.
- The chosen note value must fill a measure exactly (for example half notes don't fit 3/4); the setup only offers values that fit.
- The range must hold at least two notes of the key for each hand being practised.


### 4.3 Levels 0–10

A child (or anyone) can pick one **Level** from 0 (very easy) to 10 (hardest) instead of the individual settings. A level fills in the settings below; they can still be changed afterwards. Level 0 is the default. A saved tempo for the follow mode (TMP-7) is kept when the setup opens; choosing a level sets that level's tempo.

| Level | Random notes | Chords |
|---|---|---|
| 0 | five neighbouring notes C4–G4, steps of a 2nd or 3rd, right hand, half notes, 10 notes, 50 BPM | major, root position, right hand, 10 chords, 50 BPM |
| 1 | C4–C5, steps, half notes, 12 notes, 55 BPM | major, root position, 12 chords, 55 BPM |
| 2 | C4–C5, jumps up to an octave, quarter notes, 15 notes, 60 BPM | major and minor, 15 chords, 60 BPM |
| 3 | C4–G5, jumps, 20 notes, 65 BPM | + 1st inversion, 20 chords, 65 BPM |
| 4 | C4–G5, some two-note intervals, 20 notes, 70 BPM | + 2nd inversion, 70 BPM |
| 5 | C4–C6, intervals, mixed note values, 25 notes, 75 BPM | + diminished, 25 chords, 75 BPM |
| 6 | C4–C6, intervals and chords, sharps and flats, 30 notes, 80 BPM | + augmented, 80 BPM |
| 7 | default range, intervals and chords, 30 notes, 90 BPM | + major 7th and minor 7th, 30 chords, 85 BPM |
| 8 | both hands together, 40 notes, 100 BPM | + dominant 7th, all inversions, 90 BPM |
| 9 | both hands, 45 notes, 110 BPM | both hands, 35 chords, 100 BPM |
| 10 | both hands, eighth notes, 50 notes, 120 BPM | both hands, 40 chords, 120 BPM |

A level never makes anything easier than the level below it. Chords always use the default range.


### 4.4 Guess the note

An ear-training exercise: the app **plays** a note (or chord) instead of showing it, and the player finds it on the keyboard.
- It works like Wait mode with random notes: the music waits for the right key; wrong keys are counted.
- The note is played through the sound output when it comes up, again after every wrong key, and whenever the player asks (**Play again**). It needs a sound output.
- The note's name and its key stay hidden until it is found; then the name is shown.
- It has its own levels 0–10, starting with three neighbouring notes (C, D, E) and growing to a wide range with sharps and flats (exact table in the UI's `levels.ts`).


### 4.5 Chord styles

Instead of random chords, chord practice can follow a **style**: the chord progression that gives the style its sound, in the chosen key, one chord per bar, starting again at the end.

| Style | Progression | In C |
|---|---|---|
| Pop | I – V – vi – IV | C G Am F |
| Rock | I5 – IV5 – V5 – IV5 (power chords) | C5 F5 G5 F5 |
| 50s / doo-wop | I – vi – IV – V | C Am F G |
| Blues | 12-bar blues: I7 I7 I7 I7, IV7 IV7 I7 I7, V7 IV7 I7 V7 | C7 … F7 … G7 |
| Jazz | ii7 – V7 – Imaj7 – Imaj7 | Dm7 G7 Cmaj7 |
| Ragtime | I – VI7 – II7 – V7 | C A7 D7 G7 |
| Boogie-woogie | 12-bar blues with 6th chords, V7 for the V | C6 … F6 … G7 |

Each chord is played in the inversion nearest the previous one, so the hand moves little, and its name shows its place in the key (for example "Dm7 · ii7"), so the player learns the pattern as well as the chords.

A style can instead be practised as a **left-hand pattern** on its chords, the part that really gives it its sound (4/4; with both hands the right hand holds each bar's chord):

| Pattern | On a C chord | Suits |
|---|---|---|
| Boogie-woogie bass | eighths C E G A B♭ A G E | boogie-woogie, blues |
| Blues shuffle | quarter-note pairs C+G, C+A, C+B♭, C+A | blues, rock |
| Stride | low C, chord, low G, chord | ragtime |
| Broken chord (Alberti) | eighths root, 5th, 3rd, 5th of the chord | pop, 50s |
| Root and fifth | half notes C, G | jazz |

### 4.3 Chord practice

- Chord types to choose from: major, minor, diminished, augmented, major 7, minor 7, dominant 7, power chord (5), 6th, minor 6th, sus2, sus4, 9th, major 9th, minor 9th, half-diminished (m7♭5) and diminished 7th. The setup shows each with its notes on C and the styles it is typical of, for players who are learning the chords too.
- Inversions: root position, 1st, 2nd (3rd for 7th chords). Any combination can be selected.
- The chord name (for example "Dm/F") can be shown or hidden: show the name and notes, the name only, or the notes only, also while playing. Hiding it makes it a reading exercise. Names are spelled correctly for the chord: the root uses sharps or flats as the key does (Bb in F major, A# never), and the bass note after the slash is spelled from the root (B/D#, Ab/C).
- Chord roots are notes of the chosen key; the other chord notes can be outside the key (D major in C major has F#). Only chords whose notes all fit in the range (and the hand's side of middle C, with both hands) are used, and the same chord never comes twice in a row.
- Scored with the Wait or Tempo chord rules from section 3.2.

### 4.4 Generator rules

- If a seed is given, generation MUST be repeatable (the same seed produces the same notes), for tests and for replaying an exercise.
- The generator produces notes a little ahead of time (at least 4 measures of look-ahead), so endless sessions never run out.
- A session MAY be exported as MusicXML.

---

## 5. User interface

### 5.1 Screens

1. **Home**: choose a mode (Song library / Random notes / Devices / Settings).
2. **Devices**: choose input and output, test the connection with live activity, set the keyboard size or range (with range detection), set the latency offset.
3. **Library**: song list, import MusicXML/MIDI (PDF in v2), open a song.
4. **MIDI import**: list of parts, include/exclude, quantisation and hand-split settings, preview.
5. **Session setup**: part, hands, follow mode, tempo, accompaniment, section/loop (section 3.1).
6. **Practice**: the note display, the on-screen keyboard, feedback, and controls (play/pause, restart, tempo, loop).
7. **Results**.
8. **Now playing**: while a session is open, a menu button leads back to it. Opening another screen (for example to change a device or look up a song) pauses the session instead of ending it; it stays open, paused where it was, until another session starts or its settings are changed. A count-in still running pauses as soon as it ends.

### 5.2 Note display

- **v0.5 (proof of concept):** a simple display, with no proper staff notation. For example: notes as blocks on a timeline lane (piano-roll style) or labelled with note names, split into right-hand and left-hand lanes, with a "now" line and colour feedback. Simple drawing is fine.
- **v1:** proper grand-staff notation (treble + bass, clefs, key and time signatures, bar lines, note heads, stems, rests, ledger lines, accidentals), drawn with HTML5 canvas/SVG. The current position is highlighted and the music scrolls or turns pages automatically, without moving the rest of the screen. When practising a song, the screen fits the window, so the lanes and the keyboard stay in view below the sheet. Done for songs (their MusicXML is drawn and followed; each played note turns green or red under the cursor, the held keys of the current note show green, and a held key that isn't one of them shows orange where it is written, beside the note to play) and for random notes and chords (the last few targets and the current one on a grand staff, coloured by result). The keys being held show on the staff too: on the current note, green when they are among its notes and orange when not, so the player sees where the key they press is written. The user can switch random notes and chords between the staff (default) and the lanes, in the setup or while playing.
- **Show or hide:** while practising, the user can hide or show the notes (a song's sheet music, the staff or the lanes) and the on-screen keyboard, for example to read only the notes or only watch the keys. The choice is saved in the settings and kept for the next session; scoring doesn't change.

### 5.3 On-screen keyboard

- Draws the keyboard range from section 1A (88 keys by default).
- Shows: keys being pressed, target keys (hint), and correct/wrong colours.

---

## 6. Non-functional requirements

| ID | Requirement |
|---|---|
| NF-1 | **Latency:** from a key press arriving in the backend to the feedback appearing in the UI should take under 20 ms in normal conditions. Scoring itself does not depend on UI delay (DEV-8). |
| NF-2 | **Platform:** Linux x86-64 (any modern distribution with ALSA). |
| NF-3 | **Packaging:** one self-contained executable file (a self-extracting shell script) that includes the Java runtime, the backend and the UI. The only system requirement is the desktop's web engine: GJS and WebKitGTK 6.0, which most current distributions ship (on openSUSE `gjs` and `typelib-1_0-WebKit-6_0`). |
| NF-4 | **Offline and private:** works fully offline, except for the one download of the note reader the first time a PDF is imported (PDF-3). The backend opens no network port; the UI talks to it only through the pipes of the child process it started. |
| NF-5 | **Startup:** the main window appears within 3 s on a normal laptop. |
| NF-6 | **Robustness:** a broken or unsupported file must never crash the app. It produces an error or import report instead. |
| NF-7 | **Storage:** settings in `~/.config/piano-player/`, and the songs (`musicFiles/`) and progress in `~/.local/share/piano-player/`. Plain files and JSON, no database. |
| NF-8 | **Testability:** the engine, importers and generator have automated tests that run without a MIDI device. |
| NF-9 | **For young children:** the app is used by a 4-year-old who can't read yet, so every menu item and action button MUST carry a clear, colourful picture next to its words (play, pause, stop, songs, settings, …), large in the main menu. |
| NF-10 | **Screen stays on:** while the app is open the screen does not dim, blank or lock for being idle, because playing the piano doesn't touch the computer. |
| NF-11 | **Readable from the piano:** the notes (the staff, a song's sheet music and the note lanes) grow with the window, so on a full screen they can be read from the piano stool, not just at a laptop's size. |
