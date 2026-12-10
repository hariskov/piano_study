package bg.petarh.piano.musicxml;

import bg.petarh.piano.model.key.KeyMode;
import bg.petarh.piano.model.key.KeySignature;

import org.w3c.dom.Document;
import org.w3c.dom.DocumentType;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.SAXException;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerException;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/**
 * Changes a saved MusicXML score in place, so everything the model doesn't hold (layout, dynamics, lyrics) is kept.
 */
public final class MusicXmlEditor {

    private static final String LETTERS = "CDEFGAB";
    private static final String LETTERS_BY_FIFTHS = "FCGDAEB";
    private static final int[] NATURAL_SEMITONES = {0, 2, 4, 5, 7, 9, 11};
    private static final int STEPS_PER_OCTAVE = 7;
    private static final int SEMITONES_PER_OCTAVE = 12;
    private static final int SEMITONES_PER_FIFTH = 7;
    private static final int MOST_ACCIDENTALS = 7;
    private static final int MOST_ALTER = 2;

    private record Interval(int steps, int semitones) {
    }

    public MusicXmlEditor() {
        // Holds no state; one editor can change any number of files.
    }

    public byte[] retitle(byte[] xml, String title) {
        return edit(xml, document -> {
            Element root = document.getDocumentElement();
            Element work = child(root, "work");
            if (work == null) {
                work = document.createElement("work");
                root.insertBefore(work, root.getFirstChild());
            }
            Element workTitle = child(work, "work-title");
            if (workTitle == null) {
                workTitle = document.createElement("work-title");
                work.appendChild(workTitle);
            }
            workTitle.setTextContent(title);
            Element movementTitle = child(root, "movement-title");
            if (movementTitle != null) {
                movementTitle.setTextContent(title);
            }
        });
    }

    /**
     * Moves every note by the step from the first key signature (C major without one) to {@code key}, the nearer
     * way, spelling each note as the interval does; a relative key (same signature) only changes the mode. Written
     * accidentals are dropped, as they no longer match; the notation shows the ones the new key needs.
     */
    public byte[] changeKey(byte[] xml, KeySignature key) {
        return edit(xml, document -> {
            List<Element> keys = elements(document, "key");
            if (keys.isEmpty()) {
                keys = List.of(addKey(document));
            }
            int from = fifths(keys.getFirst());
            int shift = key.fifths() - from;
            Interval interval = interval(from, key.fifths());
            for (Element signature : keys) {
                int moved = fifths(signature) + shift;
                if (Math.abs(moved) > MOST_ACCIDENTALS) {
                    throw new IllegalArgumentException("A key change in the song would need " + Math.abs(moved)
                            + " sharps or flats in " + key + "; choose a key with fewer");
                }
                text(signature, "fifths").setTextContent(Integer.toString(moved));
            }
            setMode(keys.getFirst(), key.mode());
            for (Element pitch : elements(document, "pitch")) {
                move(pitch, interval);
            }
            for (Element accidental : elements(document, "accidental")) {
                accidental.getParentNode().removeChild(accidental);
            }
        });
    }

    private static byte[] edit(byte[] xml, Consumer<Document> change) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setExpandEntityReferences(false);
            Document document = factory.newDocumentBuilder().parse(new ByteArrayInputStream(xml));
            change.accept(document);
            Transformer transformer = TransformerFactory.newInstance().newTransformer();
            transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
            DocumentType doctype = document.getDoctype();
            if (doctype != null && doctype.getSystemId() != null) {
                transformer.setOutputProperty(OutputKeys.DOCTYPE_SYSTEM, doctype.getSystemId());
                if (doctype.getPublicId() != null) {
                    transformer.setOutputProperty(OutputKeys.DOCTYPE_PUBLIC, doctype.getPublicId());
                }
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            transformer.transform(new DOMSource(document), new StreamResult(out));
            return out.toByteArray();
        } catch (ParserConfigurationException | SAXException | IOException | TransformerException e) {
            throw new MusicXmlException("The MusicXML file could not be changed: " + e.getMessage(), e);
        }
    }

    private static Element child(Element parent, String name) {
        for (Node node = parent.getFirstChild(); node != null; node = node.getNextSibling()) {
            if (node instanceof Element element && element.getTagName().equals(name)) {
                return element;
            }
        }
        return null;
    }

    private static Interval interval(int fromFifths, int toFifths) {
        int up = Math.floorMod(letterIndex(toFifths) - letterIndex(fromFifths), STEPS_PER_OCTAVE);
        int upSemitones = Math.floorMod((toFifths - fromFifths) * SEMITONES_PER_FIFTH, SEMITONES_PER_OCTAVE);
        if (upSemitones <= SEMITONES_PER_OCTAVE / 2) {
            return new Interval(up, upSemitones);
        }
        return new Interval(up == 0 ? 0 : up - STEPS_PER_OCTAVE, upSemitones - SEMITONES_PER_OCTAVE);
    }

    private static int letterIndex(int fifths) {
        char letter = LETTERS_BY_FIFTHS.charAt(Math.floorMod(fifths + 1, STEPS_PER_OCTAVE));
        return LETTERS.indexOf(letter);
    }

    private static void move(Element pitch, Interval interval) {
        Element step = text(pitch, "step");
        Element octave = text(pitch, "octave");
        Element alter = child(pitch, "alter");
        int letter = LETTERS.indexOf(step.getTextContent().strip());
        int oldOctave = Integer.parseInt(octave.getTextContent().strip());
        double oldAlter = alter == null ? 0 : Double.parseDouble(alter.getTextContent().strip());
        double midi = semitones(letter, oldOctave) + oldAlter + interval.semitones();
        int moved = letter + interval.steps();
        int newLetter = Math.floorMod(moved, STEPS_PER_OCTAVE);
        int newOctave = oldOctave + Math.floorDiv(moved, STEPS_PER_OCTAVE);
        double newAlter = midi - semitones(newLetter, newOctave);
        if (Math.abs(newAlter) > MOST_ALTER) {
            throw new IllegalArgumentException("A note can't be written in that key; choose a key with fewer sharps or flats");
        }
        step.setTextContent(String.valueOf(LETTERS.charAt(newLetter)));
        octave.setTextContent(Integer.toString(newOctave));
        if (newAlter == 0) {
            if (alter != null) {
                pitch.removeChild(alter);
            }
            return;
        }
        if (alter == null) {
            alter = pitch.getOwnerDocument().createElement("alter");
            pitch.insertBefore(alter, octave);
        }
        alter.setTextContent(newAlter == Math.rint(newAlter) ? Long.toString(Math.round(newAlter)) : Double.toString(newAlter));
    }

    private static int semitones(int letter, int octave) {
        return octave * SEMITONES_PER_OCTAVE + NATURAL_SEMITONES[letter];
    }

    private static Element addKey(Document document) {
        List<Element> attributes = elements(document, "attributes");
        if (attributes.isEmpty()) {
            throw new IllegalArgumentException("The song has no bar attributes to put a key in");
        }
        Element first = attributes.getFirst();
        Element key = document.createElement("key");
        Element fifths = document.createElement("fifths");
        fifths.setTextContent("0");
        key.appendChild(fifths);
        Element divisions = child(first, "divisions");
        first.insertBefore(key, divisions == null ? first.getFirstChild() : divisions.getNextSibling());
        return key;
    }

    private static void setMode(Element key, KeyMode mode) {
        Element element = child(key, "mode");
        if (element == null) {
            element = key.getOwnerDocument().createElement("mode");
            Element fifths = text(key, "fifths");
            key.insertBefore(element, fifths.getNextSibling());
        }
        element.setTextContent(mode == KeyMode.MINOR ? "minor" : "major");
    }

    private static int fifths(Element key) {
        return Integer.parseInt(text(key, "fifths").getTextContent().strip());
    }

    private static Element text(Element parent, String name) {
        Element element = child(parent, name);
        if (element == null) {
            throw new IllegalArgumentException("A <" + parent.getTagName() + "> has no <" + name + ">");
        }
        return element;
    }

    private static List<Element> elements(Document document, String name) {
        NodeList nodes = document.getElementsByTagName(name);
        List<Element> found = new ArrayList<>(nodes.getLength());
        for (int index = 0; index < nodes.getLength(); index++) {
            found.add((Element) nodes.item(index));
        }
        return found;
    }
}
