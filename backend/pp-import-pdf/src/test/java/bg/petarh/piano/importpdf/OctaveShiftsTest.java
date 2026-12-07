package bg.petarh.piano.importpdf;

import org.junit.jupiter.api.Test;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class OctaveShiftsTest {

    private static String note(String step, int octave, int staff) {
        return "<note><pitch><step>" + step + "</step><octave>" + octave + "</octave></pitch><duration>1</duration>"
                + "<staff>" + staff + "</staff></note>";
    }

    private static String shift(String type, int size, int staff) {
        return "<direction><direction-type><octave-shift type=\"" + type + "\" size=\"" + size + "\"/></direction-type>"
                + "<staff>" + staff + "</staff></direction>";
    }

    private static String score(String... measures) {
        StringBuilder part = new StringBuilder();
        for (String measure : measures) {
            part.append(measure);
        }
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<!DOCTYPE score-partwise PUBLIC \"-//Recordare//DTD MusicXML 4.0 Partwise//EN\" "
                + "\"http://www.musicxml.org/dtds/partwise.dtd\">\n"
                + "<score-partwise version=\"4.0\"><part-list><score-part id=\"P1\"><part-name>Piano</part-name>"
                + "</score-part></part-list><part id=\"P1\">" + part + "</part></score-partwise>";
    }

    @Test
    void playsTheNotesUnderAnOttavaAnOctaveHigherOnItsStaffOnly() throws Exception {
        Document fixed = fix(score(
                "<measure number=\"1\">" + note("A", 4, 1) + "</measure>",
                "<measure number=\"2\">" + note("B", 4, 1) + shift("down", 8, 1) + note("B", 4, 1) + note("G", 2, 2)
                        + "</measure>",
                "<measure number=\"3\">" + note("C", 5, 1) + shift("stop", 8, 1) + note("D", 5, 1) + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("A4", "B4", "B5", "G2", "C6", "D5");
    }

    @Test
    void endsAnOttavaWithoutAnEndAtTheEndOfItsLineOfMusic() throws Exception {
        Document fixed = fix(score(
                "<measure number=\"1\">" + shift("down", 8, 1) + note("B", 4, 1) + "</measure>",
                "<measure number=\"2\">" + note("C", 5, 1) + "</measure>",
                "<measure number=\"3\"><print new-system=\"yes\"/>" + note("D", 5, 1) + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("B5", "C6", "D5");
    }

    // The sheet music display misplaces notes under an ottava that spans bars, so the notes show where they sound.
    @Test
    void takesTheOttavaMarksOutOnceThePitchesSound() throws Exception {
        Document fixed = fix(score(
                "<measure number=\"1\">" + note("G", 4, 1) + "</measure>",
                "<measure number=\"2\">" + note("A", 4, 1) + shift("down", 8, 1) + note("B", 4, 1) + "</measure>",
                "<measure number=\"3\">" + note("C", 5, 1) + "</measure>",
                "<measure number=\"4\">" + note("D", 5, 1) + shift("stop", 8, 1) + note("E", 5, 1) + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("G4", "A4", "B5", "C6", "D6", "E5");
        assertThat(fixed.getElementsByTagName("octave-shift").getLength()).isZero();
        assertThat(fixed.getElementsByTagName("direction").getLength()).isZero();
    }

    @Test
    void startsAnOttavaThatOpensALineOfMusicAtTheLinesFirstNote() throws Exception {
        Document fixed = fix(score(
                "<measure number=\"1\">" + note("D", 5, 1) + "</measure>",
                "<measure number=\"2\"><print new-system=\"yes\"/>" + note("B", 4, 1) + note("G", 2, 2)
                        + shift("down", 8, 1) + note("C", 5, 1) + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("D5", "B5", "G2", "C6");
    }

    @Test
    void movesByTwoOctavesForAQuindicesimaAndDownForAnOttavaBassa() throws Exception {
        Document fixed = fix(score(
                "<measure number=\"1\">" + shift("down", 15, 1) + note("C", 5, 1) + shift("up", 8, 2) + note("C", 2, 2)
                        + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("C7", "C1");
    }

    @Test
    void leavesAScoreWithoutOttavasAsItIs() throws Exception {
        Document fixed = fix(score("<measure number=\"1\">" + note("E", 4, 1) + note("G", 3, 2) + "</measure>"));

        assertThat(pitches(fixed)).containsExactly("E4", "G3");
    }

    private static Document fix(String xml) throws Exception {
        byte[] fixed = OctaveShifts.toSoundingPitch(xml.getBytes(StandardCharsets.UTF_8));
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        return factory.newDocumentBuilder().parse(new ByteArrayInputStream(fixed));
    }

    private static List<String> pitches(Document document) {
        List<String> pitches = new ArrayList<>();
        NodeList pitchElements = document.getElementsByTagName("pitch");
        for (int i = 0; i < pitchElements.getLength(); i++) {
            Element pitch = (Element) pitchElements.item(i);
            pitches.add(pitch.getElementsByTagName("step").item(0).getTextContent()
                    + pitch.getElementsByTagName("octave").item(0).getTextContent());
        }
        return pitches;
    }
}
