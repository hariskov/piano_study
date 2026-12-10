package bg.petarh.piano.musicxml;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.score.ScoreNote;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class MusicXmlEditorTest {

    private static final String SONG = """
            <?xml version="1.0" encoding="UTF-8" standalone="no"?>
            <!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
            <score-partwise version="4.0">
              <movement-title>Electric Piano</movement-title>
              <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
              <part id="P1">
                <measure number="1"><attributes><divisions>1</divisions></attributes>
                  <note><pitch><step>A</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>
                </measure>
              </part>
            </score-partwise>
            """;

    private final MusicXmlEditor editor = new MusicXmlEditor();

    @Test
    void givesTheSongANewTitle() throws Exception {
        byte[] renamed = editor.retitle(SONG.getBytes(StandardCharsets.UTF_8), "Passacaglia");

        String xml = new String(renamed, StandardCharsets.UTF_8);
        assertThat(new MusicXmlReader().read(new ByteArrayInputStream(renamed), "song.musicxml").score().title())
                .isEqualTo("Passacaglia");
        assertThat(xml).contains("<movement-title>Passacaglia</movement-title>").doesNotContain("Electric Piano")
                .contains("partwise.dtd").contains("<step>A</step>");
    }

    @Test
    void keepsAWorkTitleFirstInTheScore() throws Exception {
        String song = SONG.replace("<movement-title>Electric Piano</movement-title>", "");

        String xml = new String(editor.retitle(song.getBytes(StandardCharsets.UTF_8), "Passacaglia"), StandardCharsets.UTF_8);

        assertThat(xml).containsSubsequence("<score-partwise", "<work>", "<work-title>Passacaglia</work-title>", "<part-list>");
    }

    private static String inKey(String key, String notes) {
        return """
                <?xml version="1.0" encoding="UTF-8"?>
                <score-partwise version="4.0">
                  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
                  <part id="P1">
                    <measure number="1"><attributes><divisions>1</divisions>%s</attributes>%s</measure>
                  </part>
                </score-partwise>
                """.formatted(key, notes);
    }

    private static String note(String step, int alter, int octave, String accidental) {
        return "<note><pitch><step>" + step + "</step>" + (alter == 0 ? "" : "<alter>" + alter + "</alter>")
                + "<octave>" + octave + "</octave></pitch><duration>1</duration><voice>1</voice>"
                + (accidental.isEmpty() ? "" : "<accidental>" + accidental + "</accidental>") + "</note>";
    }

    private static List<String> spelled(byte[] xml) throws Exception {
        return new MusicXmlReader().read(new ByteArrayInputStream(xml), "song.musicxml").score().parts().getFirst().notes()
                .stream().map(ScoreNote::spelling).map(Object::toString).toList();
    }

    private static KeySignature key(byte[] xml) throws Exception {
        return new MusicXmlReader().read(new ByteArrayInputStream(xml), "song.musicxml").score()
                .keyAt(bg.petarh.piano.model.time.Fraction.ZERO);
    }

    @Test
    void movesTheNotesIntoTheChosenKey() throws Exception {
        String song = inKey("<key><fifths>0</fifths><mode>minor</mode></key>",
                note("A", 0, 4, "") + note("G", 1, 4, "sharp") + note("B", 0, 4, "") + note("C", 0, 5, ""));

        byte[] moved = editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.minor("G"));

        assertThat(spelled(moved)).containsExactly("G4", "F#4", "A4", "Bb4");
        assertThat(key(moved)).isEqualTo(KeySignature.minor("G"));
        assertThat(new String(moved, StandardCharsets.UTF_8)).doesNotContain("<accidental>");
    }

    @Test
    void onlyRenamesTheKeyForTheRelativeKey() throws Exception {
        String song = inKey("<key><fifths>-2</fifths></key>", note("G", 0, 4, "") + note("B", -1, 4, ""));

        byte[] renamed = editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.minor("G"));

        assertThat(spelled(renamed)).containsExactly("G4", "Bb4");
        assertThat(key(renamed)).isEqualTo(KeySignature.minor("G"));
    }

    @Test
    void takesTheNearerWayAndCarriesTheOctave() throws Exception {
        String song = inKey("<key><fifths>0</fifths></key>", note("C", 0, 4, "") + note("E", 0, 4, ""));

        assertThat(spelled(editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.major("B"))))
                .containsExactly("B3", "D#4");
        assertThat(spelled(editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.major("Db"))))
                .containsExactly("Db4", "F4");
        assertThat(spelled(editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.major("Cb"))))
                .containsExactly("Cb4", "Eb4");
    }

    @Test
    void movesLaterKeyChangesByTheSameStep() throws Exception {
        String song = inKey("<key><fifths>0</fifths></key>", note("C", 0, 4, ""))
                .replace("</measure>", "</measure><measure number=\"2\"><attributes><key><fifths>1</fifths></key></attributes>"
                        + note("G", 0, 4, "") + "</measure>");

        String moved = new String(editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.major("F")),
                StandardCharsets.UTF_8);

        assertThat(moved).containsSubsequence("<fifths>-1</fifths>", "<fifths>0</fifths>");
    }

    @Test
    void takesAScoreWithoutAKeyAsCMajor() throws Exception {
        String song = inKey("", note("C", 0, 4, ""));

        byte[] moved = editor.changeKey(song.getBytes(StandardCharsets.UTF_8), KeySignature.major("G"));

        assertThat(spelled(moved)).containsExactly("G3");
        assertThat(key(moved)).isEqualTo(KeySignature.major("G"));
        assertThat(new String(moved, StandardCharsets.UTF_8)).containsSubsequence("<divisions>", "<key>", "</attributes>");
    }
}
