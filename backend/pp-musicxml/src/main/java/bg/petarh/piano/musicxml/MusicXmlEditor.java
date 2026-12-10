package bg.petarh.piano.musicxml;

import org.w3c.dom.Document;
import org.w3c.dom.DocumentType;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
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
import java.util.function.Consumer;

/**
 * Changes a saved MusicXML score in place, so everything the model doesn't hold (layout, dynamics, lyrics) is kept.
 */
public final class MusicXmlEditor {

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
}
