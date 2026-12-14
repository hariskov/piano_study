# Piano Player: user guide

Piano Player helps a child (or anyone) learn the piano with a digital piano connected to a Linux computer. It shows what to play, listens to the keys, and says how it went. Every button has a picture, so children who can't read yet can find their way.

## 1. Getting started

**What you need**
- A Linux computer with GJS and WebKitGTK 6.0. Most desktops have them; on openSUSE: `sudo zypper in gjs typelib-1_0-WebKit-6_0`.
- A digital piano with a USB or MIDI connection. Without one, you can play the on-screen keyboard with the mouse or the computer keys.
- Optional, for nicer sound from the computer: `sudo zypper in fluid-soundfont-gm`.

**Install**
1. Put `piano-player-<version>-x86_64.sh` where you want to keep it (for example `~/Applications`).
2. Run it once with `--install`: `./piano-player-0.1.0-x86_64.sh --install`. Piano Player now appears in your applications menu with its icon.
3. Start it from the menu. The first start takes a few seconds longer while it unpacks.

To remove it, run the file with `--uninstall`. Songs and settings are kept.

## 2. Devices (the piano keyboard picture)

- **Piano (input):** connect the piano by USB and choose it. Practice always uses a connected piano, and the computer keyboard only when no piano is plugged in. Press a few keys: they light up on the screen. If it isn't listed, plug it in and press **Rescan**.
- **Sound and metronome (output):** where the metronome, the accompaniment and the instrument sounds play. Choose **Gervill** for the computer's speakers, or your piano.
- **Keyboard size:** choose your piano's number of keys, or press **Detect from the piano** (the magic wand) and press its lowest and highest key.
- **Latency offset:** leave it at 0. Only raise it if, in Tempo mode, notes played exactly on the beat are graded late.
- **Sound:** choose an **Instrument** (grand piano, organ, guitar, trumpet, strings, space sounds…) and press **Try it** (the speaker). Tick **Play my keys through the output** to hear the keys in that instrument. A digital piano still plays its own sound too; turn its volume down to hear only the chosen instrument. **The piano's own sound** (first in the list, and the start) leaves your digital piano in the sound you chose on it: the app never changes it. Any other instrument is also the sound the app plays songs and Guess the note in (a song's other instruments, such as a flute, keep their own). While practising, the **speaker menu** at the top changes the instrument straight away, without stopping.

## 3. Practice (the note picture): random notes and chords

1. Choose **Random notes** (one note) or **Chords** (stacked notes).
2. Pick a **Level** from 0 to 10. Level 0 is five neighbouring notes, slow and short: the best place to start. Each level up adds something harder (bigger jumps, sharps and flats, both hands, faster). You can still change the settings one by one afterwards.
3. **Wait** mode waits for the right key: best for beginners. **Tempo** mode keeps going with the metronome.
4. **Display:** notes on the staff (like real sheet music) or note lanes (coloured blocks with note names). Both grow with the window: make it full screen to see the notes from the piano stool. On the staff, the key you are holding shows too: green when it is the right note, orange when it isn't, so you see where that key is written.
5. **Range:** how many keys the notes can be on, from **1 octave** (13 keys, the easiest) through the usual keyboard sizes (25, 37, 49, 61, 73, 76 keys) to **88 keys**, the whole piano (the hardest). **Automatic** gives each hand two octaves, and each level brings its own range. **Custom…** takes any range, such as C3-G5. The range never goes past the keys your piano has.
6. Press the green **Start** (▶).

While playing, the keyboard at the bottom shows which key to press. The **Pause** (orange) and **Stop** (red) buttons are at the top (the space bar pauses and resumes too), next to **Notes** and **Keyboard**: press those to hide or show the notes and the keyboard (a hidden one's button is greyed and struck through). Piano Player remembers this for next time. To look at another screen while playing (the Devices, say), just go there: the session pauses and waits. The **Now playing** button (the play picture) at the top takes you back to it, paused where you left it; press **Resume** or the space bar to go on. Starting something new replaces it. At the end, the results show how many were right, with **Practise again** (the green circular arrow). During a song, the **Hands** and **Follow** menus in the same row switch hands (for a piano part with two staves) or between Wait for me, Keep tempo, Listen and Play along: the song goes on from the start of the bar you are in.

## 3b. Chord styles

In **Chords**, the **Style** list practises the chords a style is built on, in their real order, again and again: **Pop** (C G Am F), **Rock** (power chords), **50s**, **Blues** (the 12-bar blues), **Jazz** (Dm7 G7 Cmaj7), **Ragtime** and **Boogie-woogie**. The explanation under the list says what the style does. While playing, each chord shows its name and its place in the key, for example *Dm7 · ii7*: the Roman numeral is which note of the key the chord is built on, so the same pattern works in every key. Change the **Key** to practise the same style elsewhere.

With a style chosen, **Left hand** offers the pattern that makes the style sound like itself, instead of the chords: the **boogie-woogie bass** (walking up and down each chord), the **blues shuffle**, **stride** for ragtime (low note, chord, low note, chord), a **broken chord** for pop, or **root and fifth**. The ones marked ★ suit the chosen style. Start with the left hand alone and a slow tempo; with **Both hands** the right hand holds each bar's chord over the pattern.

## 3a. Guess the note (the speaker picture)

An ear game: the app plays a note and your child finds it on the keyboard. It's harder than reading notes, so start at **Level 0** (only C, D and E).
- It needs a sound output (Devices screen): the laptop or the piano.
- The note to find shows as **?** and its key isn't lit. Press **Play again** to hear it once more; a wrong key plays it again too.
- When it's found, its name appears and the next note plays.

## 4. Songs (the books picture)

- **Import…** (the folder with a plus) adds a song: a MIDI file (`.mid`), MusicXML (`.musicxml`, `.mxl`) or printed sheet music as a PDF. Free classics: see section 6.
- For a MIDI file, an import screen first shows the parts: untick the ones you don't want (for example the drums or a flute). If the piece starts with an **upbeat** (a few notes before the first full bar, like Für Elise), choose it, so the bar lines are right. You can also change the **Title** (it comes from the file and is sometimes an instrument's name) and the **Key**, when the one found is wrong.
- For a PDF, Piano Player reads the notes off the page with its note reader. The first time, it asks to download the note reader (about 78 MB, once; it works offline after that) and shows the progress. Reading takes about 20 seconds a page. Then it shows the notes it read: press **Listen** (the speaker) to hear them, with the notes lighting up as they play, and compare them with the PDF. Press **Keep** (the green tick) to add the song, or **Discard** if it sounds wrong. Notes printed under an *8va* mark (play an octave higher) are shown and played where they sound, above the staff. If a bar's notes don't add up to the beat (usually a rest or a note length the reader got wrong), Piano Player keeps both hands together and the import notes name the bar: listen to those bars. Clean PDFs made by a music program, such as those from Mutopia, work best; scans and very decorated music (Chopin) give many mistakes, so look for those as MusicXML or MIDI instead.
- The songs are listed in a table: name, type, parts, bars, the day it was added and the file it came from. Click a column heading to sort by it (again to turn the order round). The search box finds a song by its name or its file name. Click the ★ before a name to make it a favourite: favourites stay at the top.
- **Change key** (the wand) moves a song into another key, for example when your book has it in G minor but the file is in A minor: every note moves (it says by how much). Choosing the key with the same sharps or flats (B♭ major → G minor) only changes the key's name.
- To change a song's name, click it and press **Rename** (the pencil), type the new name and press **Save**. Its practice history stays.
- Click a song to see it, **Show sheet music** to see its notes, and **Practise** (▶) to play it:
  - **Part** and **Hands:** a child usually starts with the right hand only.
  - **Tempo:** start slowly (50–70 %) and speed up later.
  - **Play the other parts** lets the computer play along, each part in its own instrument (a flute part sounds like a flute; this works best through the computer's speakers, as a digital piano has only a few sounds of its own); **Play the other hand** plays the hand your child isn't playing; the **volume** slider sets how loud.
  - **Bars** and **Play it … times** practise one short part again and again.
  - Or pick the part on the music below: press **Pick a part** (the sheet), then click the note to start on and the note to end on (either order; they can be in the middle of a bar). The notes in between turn blue. **Listen to this part** (the speaker) plays just that stretch; **Start** practises it, as many times as **Play it** says. Press **Pick a part** again (or change the bars) to go back to bars. Without it, clicking the music does nothing and the song plays from the start.
  - The space bar starts the song, as **Start** does.
- While playing a song, the screen fits the window: the sheet music takes the room above the note names and the keyboard, and scrolls by itself to follow the music.
- While playing a song, each note on the sheet music turns green when it was played right and red when it was missed, and the key you are holding shows green on the note to play. A wrong key shows orange beside it, where that key is written, so you can see how far off it is.
- After a song, the results compare with the last time and name the bars with the most mistakes. Earlier sessions are listed under the song.

## 5. Tips for practising with a young child

- Keep sessions short: 5–10 minutes is plenty at four years old.
- Start with **Random notes**, **Level 0**, **Wait** mode and **Note lanes**; move up a level when it feels easy; switch to **Notes on the staff** once the note names are familiar.
- Turn on **Play my keys through the output** with a fun instrument (the space sounds are popular) to make free play on the Devices screen a reward.
- For songs, practise a few bars at a time at a slow tempo, with **Play the other hand** on.

## 6. Free music

These sites have free, public-domain classics that work with Piano Player:
- **Mutopia Project** (mutopiaproject.org): MIDI files of Bach, Mozart, Beethoven, Chopin, Schumann's *Album for the Young*, and more. Good first pieces: Bach's *Minuet in G*, Schumann's *Melody*, Tchaikovsky's *Old French Song*.
- **piano-midi.de**: classical piano pieces as MIDI.
- **MuseScore.com**: many pieces as MusicXML (licences vary).

## 7. When something goes wrong

- **The piano isn't listed:** check the cable, then press **Rescan** on the Devices screen. Until then, practice uses the computer keyboard and the mouse (it switches back to the piano as soon as it is connected), and the metronome and other sounds play on the computer's speakers, and it says so.
- **No sound:** choose an output on the Devices screen and press **Try it**. Check the computer's volume.
- **The screen goes dark while playing:** Piano Player keeps the screen on while it is open. With some desktops this only works while its window is showing.
- **"The music engine stopped":** Piano Player restarts its engine on its own and says so; a session in progress ends. If it keeps happening, close and restart Piano Player. The details are in `~/.local/state/piano-player/backend.log`.
- **A PDF reads badly:** the note reader works best on clean, printed music. Try a sharper copy of the PDF, or look for the piece as MusicXML or MIDI instead (section 6). If the download of the note reader fails, press **Try again**.
- **A converted MIDI song looks odd:** try a different **Snap notes to** value (1/8 for simple pieces) or set the upbeat, then import again.
