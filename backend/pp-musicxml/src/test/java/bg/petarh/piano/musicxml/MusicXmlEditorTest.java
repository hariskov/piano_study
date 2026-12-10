package bg.petarh.piano.musicxml;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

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
}
