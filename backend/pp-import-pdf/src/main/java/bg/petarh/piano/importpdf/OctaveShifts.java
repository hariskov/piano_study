package bg.petarh.piano.importpdf;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// MusicXML stores the pitch that sounds and leaves 8va marks to the display, but Audiveris writes the printed pitch
// and often leaves out where the mark ends. Printed ottava lines run to the end of their line of music when nothing
// ends them sooner, so that is where a mark without an end stops. A mark at the start of a line covers the line from
// its first note, though Audiveris sometimes writes it after the first chord. The marks are then taken out: the sheet
// music display misplaces notes under an ottava that spans bars, so the notes are shown where they sound.
public final class OctaveShifts {

    private static final int DEFAULT_SIZE = 8;
    private static final int STEPS_PER_OCTAVE = 7;

    private OctaveShifts() {
    }

    public static byte[] toSoundingPitch(byte[] musicXml) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            Document document = factory.newDocumentBuilder().parse(new ByteArrayInputStream(musicXml));
            for (Element part : children(document.getDocumentElement(), "part")) {
                shiftPart(part);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            var transformer = TransformerFactory.newInstance().newTransformer();
            transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
            transformer.transform(new DOMSource(document), new StreamResult(out));
            return out.toByteArray();
        } catch (Exception e) {
            throw new PdfImportException("The music read from the PDF couldn't be corrected: " + e.getMessage(), e);
        }
    }

    private static void shiftPart(Element part) {
        Map<String, Integer> octavesByStaff = new HashMap<>();
        boolean first = true;
        for (Element measure : children(part, "measure")) {
            if (first || startsNewLine(measure)) {
                octavesByStaff.clear();
                shiftLine(measure, octavesByStaff, true);
            } else {
                shiftLine(measure, octavesByStaff, false);
            }
            first = false;
        }
    }

    private static void shiftLine(Element measure, Map<String, Integer> octavesByStaff, boolean newLine) {
        List<Element> earlierNotes = new ArrayList<>();
        for (Element child : children(measure, null)) {
            if (child.getTagName().equals("direction")) {
                Map<String, Integer> before = new HashMap<>(octavesByStaff);
                direction(child, octavesByStaff);
                if (newLine) {
                    earlierNotes.forEach(note -> shiftStarted(note, before, octavesByStaff));
                }
                removeShiftMarks(child);
            } else if (child.getTagName().equals("note")) {
                note(child, octavesByStaff);
                earlierNotes.add(child);
            }
        }
    }

    private static void direction(Element direction, Map<String, Integer> octavesByStaff) {
        String staff = staffOf(direction);
        for (Element type : children(direction, "direction-type")) {
            for (Element shift : children(type, "octave-shift")) {
                String size = shift.getAttribute("size");
                int octaves = ((size.isEmpty() ? DEFAULT_SIZE : Integer.parseInt(size)) - 1) / STEPS_PER_OCTAVE;
                switch (shift.getAttribute("type")) {
                    case "down" -> octavesByStaff.put(staff, octaves);
                    case "up" -> octavesByStaff.put(staff, -octaves);
                    case "stop" -> octavesByStaff.remove(staff);
                    default -> { }
                }
            }
        }
    }

    private static void shiftStarted(Element note, Map<String, Integer> before, Map<String, Integer> after) {
        String staff = staffOf(note);
        if (!before.containsKey(staff) && after.containsKey(staff)) {
            move(note, after.get(staff));
        }
    }

    private static void note(Element note, Map<String, Integer> octavesByStaff) {
        Integer octaves = octavesByStaff.get(staffOf(note));
        if (octaves != null) {
            move(note, octaves);
        }
    }

    private static void move(Element note, int octaves) {
        for (Element pitch : children(note, "pitch")) {
            for (Element octave : children(pitch, "octave")) {
                octave.setTextContent(String.valueOf(Integer.parseInt(octave.getTextContent().trim()) + octaves));
            }
        }
    }

    private static void removeShiftMarks(Element direction) {
        for (Element type : children(direction, "direction-type")) {
            if (!children(type, "octave-shift").isEmpty()) {
                direction.removeChild(type);
            }
        }
        if (children(direction, "direction-type").isEmpty()) {
            direction.getParentNode().removeChild(direction);
        }
    }

    private static boolean startsNewLine(Element measure) {
        for (Element print : children(measure, "print")) {
            if (print.getAttribute("new-system").equals("yes") || print.getAttribute("new-page").equals("yes")) {
                return true;
            }
        }
        return false;
    }

    private static String staffOf(Element element) {
        List<Element> staff = children(element, "staff");
        return staff.isEmpty() ? "1" : staff.getFirst().getTextContent().trim();
    }

    private static List<Element> children(Element parent, String tag) {
        List<Element> found = new ArrayList<>();
        for (Node child = parent.getFirstChild(); child != null; child = child.getNextSibling()) {
            if (child instanceof Element element && (tag == null || element.getTagName().equals(tag))) {
                found.add(element);
            }
        }
        return found;
    }
}
