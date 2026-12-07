package bg.petarh.piano.musicxml;

import bg.petarh.piano.model.key.KeySignature;
import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.model.time.Fraction;
import bg.petarh.piano.model.time.Tempo;
import bg.petarh.piano.model.time.TimeSignature;

import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.function.UnaryOperator;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

public final class MusicXmlReader {

    private static final String CONTAINER = "META-INF/container.xml";

    public MusicXmlReader() {
    }

    public ImportResult read(Path file) throws IOException {
        return read(new ByteArrayInputStream(scoreXml(file)), file.getFileName().toString());
    }

    public byte[] scoreXml(Path file) throws IOException {
        String fileName = file.getFileName().toString();
        if (!fileName.toLowerCase(Locale.ROOT).endsWith(".mxl")) {
            return Files.readAllBytes(file);
        }
        try (ZipFile zip = new ZipFile(file.toFile()); InputStream in = zip.getInputStream(rootFile(zip, fileName))) {
            return in.readAllBytes();
        }
    }

    public ImportResult read(InputStream xmlInput, String fileName) {
        try {
            XMLStreamReader xml = Xml.open(xmlInput);
            Xml.toRoot(xml);
            String root = xml.getLocalName();
            if (root.equals("score-timewise")) {
                throw new MusicXmlException(fileName + ": score-timewise MusicXML is not supported; save it as partwise");
            }
            if (!root.equals("score-partwise")) {
                throw new MusicXmlException(fileName + ": not a MusicXML score (the root element is <" + root + ">)");
            }
            return new ScoreReader(fileName).read(xml);
        } catch (XMLStreamException | RuntimeException e) {
            if (e instanceof MusicXmlException musicXml) {
                throw musicXml;
            }
            throw new MusicXmlException(fileName + ": not a readable MusicXML file (" + e.getMessage() + ")", e);
        }
    }

    private static ZipEntry rootFile(ZipFile zip, String fileName) throws IOException {
        ZipEntry container = zip.getEntry(CONTAINER);
        if (container != null) {
            try (InputStream in = zip.getInputStream(container)) {
                String path = rootFilePath(in);
                if (path != null && zip.getEntry(path) != null) {
                    return zip.getEntry(path);
                }
            } catch (XMLStreamException e) {
                throw new MusicXmlException(fileName + ": its " + CONTAINER + " can't be read", e);
            }
        }
        return zip.stream()
                .filter(entry -> !entry.getName().startsWith("META-INF/"))
                .filter(entry -> entry.getName().endsWith(".xml") || entry.getName().endsWith(".musicxml"))
                .findFirst()
                .orElseThrow(() -> new MusicXmlException(fileName + ": the archive holds no MusicXML score"));
    }

    private static String rootFilePath(InputStream container) throws XMLStreamException {
        XMLStreamReader xml = Xml.open(container);
        while (xml.hasNext()) {
            if (xml.next() == XMLStreamConstants.START_ELEMENT && xml.getLocalName().equals("rootfile")) {
                return xml.getAttributeValue(null, "full-path");
            }
        }
        return null;
    }

    private static final class ScoreReader {

        private final String fileName;
        private final ImportReport report = new ImportReport();
        private final Map<String, String> partNames = new LinkedHashMap<>();
        private final Map<String, Integer> programs = new LinkedHashMap<>();
        private final List<PartReader> parts = new ArrayList<>();
        private String workTitle;
        private String movementTitle;
        private String composer;

        private ScoreReader(String fileName) {
            this.fileName = fileName;
        }

        private ImportResult read(XMLStreamReader xml) throws XMLStreamException {
            Xml.children(xml, child -> {
                switch (child) {
                    case "work" -> Xml.children(xml, work -> {
                        if (work.equals("work-title")) {
                            workTitle = Xml.text(xml);
                        }
                    });
                    case "movement-title" -> movementTitle = Xml.text(xml);
                    case "identification" -> Xml.children(xml, identification -> {
                        if (identification.equals("creator") && "composer".equals(xml.getAttributeValue(null, "type"))) {
                            composer = Xml.text(xml);
                        }
                    });
                    case "part-list" -> partList(xml);
                    case "part" -> part(xml);
                    default -> Xml.skip(xml);
                }
            });
            return new ImportResult(score(), report.warnings());
        }

        private void partList(XMLStreamReader xml) throws XMLStreamException {
            Xml.children(xml, child -> {
                if (child.equals("score-part")) {
                    String id = xml.getAttributeValue(null, "id");
                    partNames.put(id, id);
                    Xml.children(xml, detail -> {
                        switch (detail) {
                            case "part-name" -> partNames.put(id, Xml.text(xml));
                            case "midi-instrument" -> Xml.children(xml, midi -> {
                                if (midi.equals("midi-program")) {
                                    program(Xml.text(xml)).ifPresent(program -> programs.putIfAbsent(id, program));
                                }
                            });
                        }
                    });
                }
            });
        }

        private void part(XMLStreamReader xml) throws XMLStreamException {
            String id = xml.getAttributeValue(null, "id");
            PartReader part = new PartReader(id, partNames.getOrDefault(id, id), programs.getOrDefault(id, 0), report,
                    parts.isEmpty() ? List.of() : parts.getFirst().barSignatures());
            part.read(xml);
            parts.add(part);
        }

        // MusicXML counts the General MIDI programs from 1.
        private static Optional<Integer> program(String text) {
            try {
                int program = Integer.parseInt(text.trim()) - 1;
                return program >= 0 && program <= 127 ? Optional.of(program) : Optional.empty();
            } catch (NumberFormatException e) {
                return Optional.empty();
            }
        }

        // Each bar is as long as its longest part, and every part's bars start there, so a bar that is too long in
        // one part delays all of them instead of pushing that part out of step for the rest of the piece.
        private Score score() {
            Score.Builder builder = Score.builder(title()).composer(blankToNull(composer));
            List<Fraction> starts = new ArrayList<>();
            Fraction length = Fraction.ZERO;
            for (Fraction bar : longestBars()) {
                starts.add(length);
                length = length.plus(bar);
            }
            TreeMap<Fraction, TimeSignature> timeSignatures = new TreeMap<>();
            TreeMap<Fraction, KeySignature> keys = new TreeMap<>();
            TreeMap<Fraction, Tempo> tempos = new TreeMap<>();
            for (PartReader part : parts) {
                UnaryOperator<Fraction> place = placer(part.measureStarts(), starts);
                builder.part(part.part(place));
                part.timeSignatures().forEach((at, signature) -> timeSignatures.put(place.apply(at), signature));
                part.keys().forEach((at, key) -> keys.put(place.apply(at), key));
                part.tempos().forEach((at, tempo) -> tempos.put(place.apply(at), tempo));
            }
            Fraction end = length;
            timeSignatures.forEach((at, signature) -> keepInside(at, end, () -> builder.timeSignature(at, signature)));
            keys.forEach((at, key) -> keepInside(at, end, () -> builder.key(at, key)));
            tempos.forEach((at, tempo) -> keepInside(at, end, () -> builder.tempo(at, tempo)));
            if (!starts.isEmpty()) {
                builder.measureStarts(starts);
            }
            return builder.length(length).build();
        }

        private List<Fraction> longestBars() {
            List<Fraction> longest = new ArrayList<>();
            for (PartReader part : parts) {
                List<Fraction> lengths = part.measureLengths();
                for (int bar = 0; bar < lengths.size(); bar++) {
                    if (bar == longest.size()) {
                        longest.add(lengths.get(bar));
                    } else if (lengths.get(bar).compareTo(longest.get(bar)) > 0) {
                        longest.set(bar, lengths.get(bar));
                    }
                }
            }
            return longest;
        }

        private static UnaryOperator<Fraction> placer(List<Fraction> ownStarts, List<Fraction> starts) {
            return at -> {
                int bar = ownStarts.size() - 1;
                while (bar > 0 && ownStarts.get(bar).compareTo(at) > 0) {
                    bar--;
                }
                return bar < 0 ? at : starts.get(bar).plus(at.minus(ownStarts.get(bar)));
            };
        }

        private static void keepInside(Fraction at, Fraction length, Runnable add) {
            if (at.isZero() || at.compareTo(length) < 0) {
                add.run();
            }
        }

        private String title() {
            if (workTitle != null && !workTitle.isBlank()) {
                return workTitle;
            }
            if (movementTitle != null && !movementTitle.isBlank()) {
                return movementTitle;
            }
            int dot = fileName.lastIndexOf('.');
            return dot > 0 ? fileName.substring(0, dot) : fileName;
        }

        private static String blankToNull(String text) {
            return text == null || text.isBlank() ? null : text;
        }
    }
}
