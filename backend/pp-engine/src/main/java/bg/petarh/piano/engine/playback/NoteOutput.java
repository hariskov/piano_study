package bg.petarh.piano.engine.playback;

import bg.petarh.piano.model.note.NoteEvent;

public interface NoteOutput {

    void noteOn(NoteEvent note);

    void noteOff(NoteEvent note);

    void allOff();
}
