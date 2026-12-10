# Piano Player: backend API reference

The UI's window shell (`frontend/shell/piano-player.js`) starts `pp api` (optionally `--settings <file>`, default `~/.config/piano-player/settings.json`, and `--library <dir>`, default `~/.local/share/piano-player/musicFiles`; `--virtual-only` leaves out the connected MIDI inputs, for the end-to-end test) and exchanges JSON-RPC 2.0 messages with it, one per line, over the process's stdin (requests) and stdout (responses and events). See architecture §7 for the design.

Optional fields can be left out. Fields without a value are left out of events too.

## Errors

| Code | Meaning |
|---|---|
| -32700 | The line isn't JSON |
| -32600 | Not a JSON-RPC request (no `method`) |
| -32601 | Unknown method |
| -32602 | Invalid params: wrong JSON shape, or a value that can't be used. `message` says why, for example "Tempo out of range 20-240 BPM: 500" |
| -32603 | Internal error |
| -32001 | Session error, for example "A session is already running; stop it first" or "No session is running" |
| -32002 | Device error, for example "MIDI device unavailable: jdk:Missing" |
| -32003 | File error: a song file can't be read (missing, broken, not MIDI or MusicXML inside); `message` names the file and the reason |
| -32004 | Not found: no song with that id |
| -32005 | The note reader (Audiveris) isn't installed yet: call `pdf.install` first |

## Methods

### `devices.list`
No params. Result: `{"inputs":[{"id","name","description"}],"outputs":[…]}`.

### `devices.rescan`
No params. Looks for devices (there is no automatic background check) and sends `devices.changed` if the list changed. A running session reacts as usual (pauses on a lost input, reconnects a returned one). Result: the device list, as in `devices.list`.

### `devices.monitor`
Params `{"input":"jdk:Piano [hw:3,0,0]"}`. Opens the input outside a session and sends an `input` event for every key and pedal, for the device screen's live keyboard (DEV-6). A second call switches to the new input. Starting a session stops monitoring. Result `null`; -32002 if the device is unavailable.

### `devices.stopMonitor`
No params. Stops monitoring. Result `null`.

### `keyboard.press`, `keyboard.release`
Params `{"pitch":"C4","velocity":80}` (`velocity` is optional and defaults to 80; release ignores it). Plays the built-in virtual keyboard, the input `virtual:keyboard`, which `devices.list` always lists. The UI's on-screen keyboard and computer keys use it to practise without a piano (DEV-7). Result `null`; -32602 for an unknown pitch.

### `library.list`
No params. Result: `{"songs":[{"id","title","fileName","midiFile","partCount","measureCount","sourceFile","format","importedAt","warnings"}]}`, sorted by title. `midiFile` is only there for MIDI imports.

### `library.import`
Params: `{"path":"/home/me/song.mid"}` plus, for MIDI files, optional `grid` (4, 8, 16 or 32, default 16), `triplets` (default false), `splitPoint` (lowest right-hand note, default `"C4"`) `exclude` (ids of parts to leave out, as `library.preview` gives them; leaving out every part gives -32602) and `pickup` (the length of an upbeat before the first full bar, in whole notes, such as `"1/8"`; it must be shorter than the first bar, else -32602), `title` (the song's name instead of the one found in the file) and `key` (such as `"G"`, `"Bb"` or `"F#m"`, in place of the file's key signatures or the estimate; an unknown key gives -32602). MIDI (`.mid`, `.midi`) is converted and kept with its original file; MusicXML (`.musicxml`, `.xml`, `.mxl`) is saved as it is. Result: the new song, as in `library.list`, with its import warnings. Other file types give -32602; unreadable files -32003.

### `library.preview`
Converts a MIDI file with the same params as `library.import` (`path`, `grid`, `triplets`, `splitPoint`, `exclude`, `pickup`, `title`, `key`) without saving anything, for the import screen. Result: `{"title","measureCount","timeSignature":"4/4","key":"C major","tempo":120,"parts":[{"id":"P1","name":"Piano","instrument":"Acoustic Grand Piano","staffCount":2,"noteCount":120,"lowest":"A2","highest":"E5"}],"warnings"}`. The conversion is repeatable (MID-7), so these part ids are the ones `exclude` takes. `instrument` is the General MIDI instrument of the part's program change (Acoustic Grand Piano without one). Percussion is never a part. Other file types give -32602; unreadable files -32003.

### `library.open`
Params `{"id":"simple-melody"}`. Result: `{"id","title","composer","file","midiFile","measureCount","timeSignature":"4/4","key":"C major","tempo":120,"parts":[{"id","name","staffCount","noteCount","lowest","highest"}],"warnings","barStarts":["0","3/4"]}`. `file` and `midiFile` are full paths; `barStarts` are where the bars start, in whole notes, as `session.start` gives them. -32004 if there is no such song.

### `library.musicXml`

Params: `{"id":"simple-melody"}`. Result: `{"xml":"<?xml …"}`, the song's saved MusicXML, for drawing the score. It is always plain text: a MusicXML import keeps the original score (unzipped from `.mxl`), and a MIDI import is written by `MusicXmlWriter`. -32004 if there is no such song, -32003 if the file can't be read.

### `progress.history`

Params: `{"songId":"sonatina"}` or `{"exercise":"random"}` (or `"chords"`). Result: `{"sessions":[…]}`, oldest first. Each session: `finishedAt` (ISO time), `exercise`, `songId`, `part`, `hands`, `mode`, `tempo`, `tempoPercent`, `fromBar`, `toBar`, `accuracyPercent`, `timed`, `completedTargets`, `wrongKeys`, `perfect`, `good`, `ok`, `missed`, `elapsedMs`, `passes` and `mistakesByBar` (bar number → wrong keys plus missed notes, songs only). A session is saved when it finishes in Wait or Tempo mode with at least one target done or missed; Listen and Play along are not saved. -32602 without a `songId` or `exercise`.

### `library.rename`
Params `{"id":"electric-piano","title":"Handel - Passacaglia"}`. Gives the song a new title: in the index, in its MusicXML (`work-title`, and `movement-title` if there is one; the rest of the file is kept as it is) and in its file names (MusicXML and MIDI). The id stays, so its practice history stays with it. Result: the song, as in `library.list`. -32602 for an empty title; -32004 if there is no such song.

### `library.favourite`
Params `{"id":"sonatina","favourite":true}`. Marks the song as a favourite, or not, in the index. Result: the song, as in `library.list` (whose songs all carry `favourite`). -32004 if there is no such song.

### `library.changeKey`
Params `{"id":"electric-piano","key":"Gm"}` (key names as for `library.import`). Moves the saved song into that key, editing its MusicXML in place: every note moves by the step between the first key signature (C major without one) and the new key, the nearer way (at most a tritone), spelled as the interval does; later key changes move by the same step; written accidentals are dropped. A key with the same signature (the relative key) only changes the mode. Result: the song, as in `library.list`. -32602 for an unknown key, or when a key change or note would need too many sharps or flats; -32004 if there is no such song.

### `library.delete`
Params `{"id":"simple-melody"}`. Removes the song, its MusicXML and its MIDI file. Result `null`; -32004 if there is no such song.

### `pdf.status`
No params. Result: `{"installed":false,"downloadBytes":78048872}`: whether the note reader that reads PDFs (Audiveris) is installed, and how big its download is (PDF-3).

### `pdf.install`
No params. Result `null` straight away; the download and install run in the background and report `pdf.installProgress` (at most once per whole percent) and then `pdf.installed`. If it is already installed, `pdf.installed` follows at once.

### `pdf.read`
Params `{"path":"/home/me/minuet.pdf"}`. Result `null` straight away; the note reader runs in the background (about 20 s a page) and sends `pdf.read`. A path that isn't a `.pdf` gives -32602, a missing file -32003, and -32005 if the note reader isn't installed. To keep the result, call `library.import` with the event's `musicXmlPath`. That file stays until the next `pdf.read`, which removes it; readings left over from earlier days are removed when the backend starts.

### `settings.get`
No params. Result: `{"input":"jdk:Piano","output":"jdk:Gervill","keyboards":{"jdk:Piano":"A0-C8"},"tempos":{"wait":72,"tempo":100},"latencyOffsetMs":0,"instrument":-1,"keySound":false,"hidden":[]}`. `instrument` is the General MIDI program (0–127, 0 the grand piano) the app plays pianos with, or -1 (the default) for the output's own sound: no program change is sent and pianos play on channel 1, so a digital piano keeps the sound chosen on it; and `keySound` whether they are played through the output (DEV-13/14). `hidden` lists the parts of the practice screen the user hid: `keyboard` and `sheet` (the notes), sorted. Fields that were never set are left out.

### `settings.update`
Params: any of `input`, `output`, `keyboards` (device id → preset size or range), `tempos` (`"wait"`/`"tempo"` → BPM), `latencyOffsetMs` (−500…500), `instrument` (−1 for the output's own sound, or 0–127), `keySound`, `hidden` (the whole list; only `keyboard` and `sheet`). Only the given fields change, and the result is saved straight away. Result: the updated settings, as in `settings.get`. A value that can't be used gives -32602, and nothing is saved.

### `sound.test`
Params: optional `instrument` (−1 or 0–127; default the saved one). Plays a short phrase (C4 E4 G4 C5, then the chord) in that instrument (with −1, no program change) on the saved output, on channel 1, and returns `null` straight away while it plays. -32002 when no output is saved or it can't be opened.

Your own keys: when `keySound` is on and the saved output is connected, the keys of the monitored input (`devices.monitor`) and of a running session are played through that output on channel 1, after a program change to the saved `instrument` (none for −1). Playback gives each instrument of the song its own channel; piano parts share one in the saved `instrument`, or play on channel 1 with no program change for −1 (2–9 and 11–16, with a program change the first time it plays) and the metronome uses channel 10.

### `session.start`
Starts a random-notes or chord session. Only one session runs at a time. Leaving out `tempo` uses the saved tempo for the mode, and leaving out `keyboard` uses the saved keyboard of the input device. A started session saves its input and its tempo for its mode (DEV-4, TMP-7). Key press times are moved earlier by the saved latency offset before scoring (DEV-9).

| Param | Default | Notes |
|---|---|---|
| `input` | required | input device id from `devices.list` |
| `exercise` | required | `"random"`, `"chords"` or `"song"` |
| `mode` | `"wait"` | `"wait"`, `"tempo"`, `"listen"` or `"play-along"`. The last two are meant for songs: nothing is scored and the song moves on by itself |
| `tempo` | saved for the mode, else 90 | BPM, 20–240 |
| `key` | `"C"` | e.g. `"Bb"`, `"F#m"` |
| `hands` | `"right"` | `"right"`, `"left"`, `"both"` |
| `range` | by hands | `"C4-C6"`; default C4–C6 right, C2–C4 left, C2–C6 both |
| `keyboard` | saved for the input, else `"88"` | preset size (88, 76, 73, 61, 49, 37, 25) or a range like `"F1-F7"` |
| `noteValue` | `"quarter"` | `"whole"`, `"half"`, `"quarter"`, `"eighth"` |
| `time` | `"4/4"` | time signature |
| `notes` | 50 | number of targets, 0 = endless |
| `countIn` | 1 | bars: 0, 1, 2 |
| `seed` | random | the same seed replays the same exercise |
| `metronome` | none | output device id to play metronome clicks on (`beat` events are sent either way) |
| `level` | 1 | random: 1–5 |
| `accidentals` | false | random: sharps and flats (level 4+) |
| `mixed` | false | random: mixed note values (level 3+) |
| `chordTypes` | `["maj","min"]` | chords: `maj`, `min`, `dim`, `aug`, `maj7`, `min7`, `dom7`, `5`, `6`, `min6`, `sus2`, `sus4`, `dom9`, `maj9`, `min9`, `m7b5`, `dim7` |
| `progression` | none | chords: a style's progression instead of random chords, in order, one chord per bar, starting again at the end: `pop` (I V vi IV), `rock` (I5 IV5 V5 IV5), `fifties` (I vi IV V), `blues` (12-bar blues with 7ths), `jazz` (ii7 V7 Imaj7 Imaj7), `ragtime` (I VI7 II7 V7), `boogie` (12-bar blues with 6ths). Each chord takes the inversion nearest the previous one; `chordTypes` and `inversions` are not used. The target's `name` adds the chord's place in the key, as `Dm7 · ii7`. An unknown style gives -32602 |
| `pattern` | none | chords with a `progression`: a left-hand pattern played on each bar's chord instead of the chords themselves, in 4/4 (needs the left hand; with both hands the right hand holds each bar's chord): `boogie` (walking bass root 3 5 6 ♭7 6 5 3 in eighths), `shuffle` (quarter-note pairs root+5, root+6, root+♭7, root+6), `stride` (quarters: bass root, chord, bass fifth, chord), `alberti` (eighths root 5 3 5 of the chord's own notes), `rootfifth` (half notes). Every target is named with its bar's chord, and notes of the chord are spelled from it. Without a `progression`, or with an unknown pattern, -32602 |
| `inversions` | `[0]` | chords: 0–3 (a chord only uses the inversions it has: a power chord 0–1, a triad 0–2) |
| `songId` | required for songs | song id from `library.list` |
| `songFile` | none | songs, `listen` mode only: a MusicXML file to play instead of a library song, such as the `musicXmlPath` of a `pdf.read` result, to hear it before keeping it. Another mode gives -32602, an unreadable file -32003. Nothing is saved to the history |
| `part` | first part | songs: part id from `library.open` |
| `tempoPercent` | 100 | songs: the song's own tempos, scaled (its tempo changes stay in proportion) |
| `outOfRange` | `"shift"` | songs: notes outside the keyboard are moved by octaves (`"shift"`) or left out (`"skip"`) |
| `playback` | none | songs: output id that plays the other hand and other parts (the whole song in `listen`). Can be the same output as `metronome` |
| `playOtherHand` | true | songs: false leaves the hand you don't play silent; the other parts still play |
| `keysOutput` | the saved output | output id your keys sound on when key sound is on (DEV-14); the UI sends the output it practises with, so with the saved piano unplugged your keys sound on the computer like the rest |
| `playTargets` | false | Guess the note: each new target is played on the `playback` output (channel 2) and its name is for the UI to keep hidden; it is played again after a wrong key and on `session.replay`. Needs `playback`, else -32602 |
| `playbackVolume` | 57 | songs: loudness of the playback, 1–100 (velocity 127 × volume / 100); anything else gives -32602 |
| `fromBar`, `toBar` | the whole song | songs: the section to play, bars counted from 1 (a pickup is bar 1) |
| `from`, `to` | — | songs: instead of bars, the section from one position to another, in whole notes from the start of the song (`"13/4"`): the notes that start in it, cut at `to`. `from` must be before `to` and both inside the song, else -32602. `sectionStart` in the result is `from` |
| `repeats` | 1 | songs: play the section this many times in a row (1–99) |

Result: `{"seed":42,"tempo":90,"songTempo":100,"notices":[]}`. For songs, `songTempo` is the song's starting tempo, `sectionStart` is where the chosen section starts in the song and `passLength` how long one pass is (both in whole notes, like target starts: a target at `start` is at `sectionStart + start mod passLength` in the score), and `barStarts` where each bar of the song starts (in whole notes), so the UI can show "84 BPM · 84%" and follow the song bar by bar on its sheet music, and `notices` says how many notes were moved or skipped. Songs use their own time signature for the count-in and metronome, ignore `tempo`, `key`, `range`, `noteValue`, `time`, `notes` and the random/chord fields, and don't change the saved tempo for the mode. `session.adjust` is refused for songs.

### `session.pause`, `session.resume`, `session.stop`
No params. Result `null`. Error -32001 if no session is running. Pause and resume are ignored in states where they don't apply. Stop finishes the session and sends `session.summary`.

### `session.replay`
No params. Plays the current target again in a Guess the note session (`playTargets`). Result `null`; -32001 without a session or when the session doesn't play its targets.

### `session.adjust`
Params: any of `hands`, `level`, `accidentals`, `mixed` (random notes) and `chordTypes`, `inversions` (chords), with the same values as `session.start`. Changes the running exercise: the target being played stays, and from the next measure on the targets follow the new settings (the look-ahead is generated again). A value that can't be played gives -32602, and the session keeps its old settings. Result `null`; -32001 if no session is running.

### `session.changeInstrument`
Params `{"instrument":40}` (a General MIDI program, 0–127, or −1 for the output's own sound; else -32602). Going back to −1 during a session takes effect from the next one, as a device can't be asked what its sound was. Saves it as the instrument of your keys and, during a session that plays your keys (DEV-14), sends the program change at once, so the next key sounds in it; the song's piano parts in playback and the notes of Guess the note switch too. Without a session it is only saved. Result `null`.

### `session.changeTempo`
Params `{"bpm":80}`. Takes effect from the next beat (TMP-3) and is saved as the tempo for the session's mode. Result `null`.

## Events

| Method | Params | When |
|---|---|---|
| `session.state` | `{"state":"COUNT_IN" \| "RUNNING" \| "PAUSED" \| "FINISHED"}` | state changes |
| `session.target` | `{"start":"1/4","name":"Dm/F","notes":[{"pitch":"F4","midi":65,"hand":"RIGHT"}]}` | the next note or chord to play (`name` for chords only). A chord's `pitch` names are spelled from the chord (C7: C E G Bb; double flats and sharps such as `Bbb4` where needed); other notes use sharps. Use `midi` for the key |
| `eval` | `{"result":"CORRECT" \| "WRONG" \| "TARGET_COMPLETED" \| "TIMED" \| "MISSED","pitch":"C4","grade":"PERFECT" \| "GOOD" \| "OK","offsetMs":-37}` | after each press (`TIMED` has grade and offset, negative = early), and when a target is complete or a note is missed |
| `input` | `{"type":"NOTE_ON" \| "NOTE_OFF" \| "PEDAL","pitch":"C4","midi":60,"velocity":72,"down":true,"t":123456789}` | every key and pedal event, for the on-screen keyboard (`t` in backend nanoseconds) |
| `beat` | `{"accent":true}` | every counted beat, from the count-in on; `accent` on the first beat of a bar |
| `session.inputLost` | `{"input":"jdk:Piano [hw:3,0,0]"}` | a rescan found the session's input gone; the session is paused |
| `session.inputRestored` | `{"input":"jdk:Piano [hw:3,0,0]"}` | the input is back and reconnected; the session stays paused until `session.resume` |
| `devices.changed` | same as the `devices.list` result | a rescan found a device plugged in or unplugged |
| `pdf.installProgress` | `{"bytes":39000000,"total":78048872}` | while the note reader downloads |
| `pdf.installed` | `{}`, or `{"error":"The download of the note reader was damaged; please try again"}` | the install finished or failed |
| `pdf.read` | `{"pdf":"/home/me/minuet.pdf","musicXmlPath":"/tmp/piano-player-pdf-…/minuet.mxl","xml":"<?xml…","warnings":["Repeats are played straight through"]}`, or `{"pdf":"…","warnings":[],"error":"No music could be read from letter.pdf"}` | the note reader finished; `xml` is the recognised music for review, `warnings` what the import would say |
| `session.summary` | `{"timed":false,"completedTargets":50,"correctNotes":60,"wrongKeys":3,"perfect":0,"good":0,"ok":0,"missed":0,"accuracyPercent":95,"elapsedMs":83000,"passes":[]}` | once, after the session finishes. `passes` is the accuracy of each pass when a section was repeated, empty otherwise |

## Example

```
→ {"jsonrpc":"2.0","id":1,"method":"session.start","params":{"input":"jdk:Piano [hw:3,0,0]","exercise":"random","level":2}}
← {"jsonrpc":"2.0","id":1,"result":{"seed":6978407653612318625,"tempo":90}}
← {"jsonrpc":"2.0","method":"session.target","params":{"start":"0","notes":[{"pitch":"E4","midi":64,"hand":"RIGHT"}]}}
← {"jsonrpc":"2.0","method":"session.state","params":{"state":"COUNT_IN"}}
← {"jsonrpc":"2.0","method":"beat","params":{"accent":true}}
← {"jsonrpc":"2.0","method":"session.state","params":{"state":"RUNNING"}}
← {"jsonrpc":"2.0","method":"input","params":{"type":"NOTE_ON","pitch":"E4","midi":64,"velocity":70,"t":912345678}}
← {"jsonrpc":"2.0","method":"eval","params":{"result":"CORRECT","pitch":"E4"}}
← {"jsonrpc":"2.0","method":"eval","params":{"result":"TARGET_COMPLETED"}}
```
