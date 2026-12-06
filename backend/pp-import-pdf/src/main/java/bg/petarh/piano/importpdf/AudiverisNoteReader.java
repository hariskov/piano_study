package bg.petarh.piano.importpdf;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.stream.Stream;

public final class AudiverisNoteReader {

    // A page takes about 20 s; a long book of scanned pages can take many minutes.
    private static final Duration TIMEOUT = Duration.ofMinutes(30);
    private static final int REASON_LINES = 5;

    private final Path launcher;
    private final Commands commands;

    public AudiverisNoteReader(Path launcher, Commands commands) {
        this.launcher = launcher;
        this.commands = commands;
    }

    // Audiveris names a book's pieces <name>.mvt1.mxl, <name>.mvt2.mxl…; the first is taken.
    public Path read(Path pdf, Path outputFolder) {
        try {
            Commands.Result result = commands.run(List.of(launcher.toString(), "-batch", "-export", "-output",
                    outputFolder.toString(), "--", pdf.toString()), TIMEOUT);
            if (result.exitCode() != 0) {
                throw new PdfImportException("The note reader could not read " + pdf.getFileName() + ": "
                        + lastLines(result.output()));
            }
            return firstMusicXml(outputFolder).orElseThrow(() ->
                    new PdfImportException("No music could be read from " + pdf.getFileName()));
        } catch (IOException e) {
            throw new PdfImportException("The note reader could not read " + pdf.getFileName() + ": " + e.getMessage(), e);
        }
    }

    private static java.util.Optional<Path> firstMusicXml(Path folder) throws IOException {
        if (!Files.isDirectory(folder)) {
            return java.util.Optional.empty();
        }
        try (Stream<Path> files = Files.list(folder)) {
            return files.filter(file -> file.getFileName().toString().endsWith(".mxl")).sorted().findFirst();
        }
    }

    private static String lastLines(String output) {
        List<String> lines = output.strip().lines().toList();
        return String.join("\n", lines.subList(Math.max(0, lines.size() - REASON_LINES), lines.size()));
    }
}
