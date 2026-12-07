package bg.petarh.piano.api.pdf;

import bg.petarh.piano.api.rpc.ApiEvent;
import bg.petarh.piano.api.rpc.EventSink;
import bg.petarh.piano.api.rpc.MayBeAbsent;
import bg.petarh.piano.api.rpc.RpcException;
import bg.petarh.piano.api.rpc.RpcServer;
import bg.petarh.piano.importpdf.AudiverisInstaller;
import bg.petarh.piano.importpdf.AudiverisNoteReader;
import bg.petarh.piano.importpdf.AudiverisRelease;
import bg.petarh.piano.importpdf.Downloader;
import bg.petarh.piano.importpdf.HttpDownloader;
import bg.petarh.piano.importpdf.OctaveShifts;
import bg.petarh.piano.importpdf.PdfImportException;
import bg.petarh.piano.importpdf.ProcessCommands;
import bg.petarh.piano.musicxml.ImportResult;
import bg.petarh.piano.musicxml.MusicXmlReader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.Stream;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.Executor;

// Installing and reading take from seconds to minutes, so both answer at once and report through events:
// requests are handled one at a time, and a long one would hold up everything else.
public final class PdfMethods {

    public static final int NOT_INSTALLED = -32005;

    public interface Tools {
        boolean installed();

        long downloadBytes();

        void install(Downloader.Progress progress);

        Path read(Path pdf, Path outputFolder);
    }

    public record PdfStatus(boolean installed, long downloadBytes) {
    }

    public record InstallProgress(long bytes, long total) {
    }

    public record InstallDone(@MayBeAbsent String error) {
    }

    public record ReadParams(String path) {
    }

    public record PdfRead(String pdf, @MayBeAbsent String musicXmlPath, @MayBeAbsent String xml,
                          List<String> warnings, @MayBeAbsent String error) {
    }

    public static final ApiEvent<InstallProgress> INSTALL_PROGRESS = ApiEvent.of("pdf.installProgress", InstallProgress.class);
    public static final ApiEvent<InstallDone> INSTALLED = ApiEvent.of("pdf.installed", InstallDone.class);
    public static final ApiEvent<PdfRead> READ = ApiEvent.of("pdf.read", PdfRead.class);

    private static final int PERCENT = 100;
    private static final String READING_PREFIX = "piano-player-pdf-";

    private PdfMethods() {
    }

    public static Tools audiveris(Path folder) {
        AudiverisInstaller installer = new AudiverisInstaller(folder, AudiverisRelease.PINNED, new HttpDownloader(),
                new ProcessCommands());
        return new Tools() {
            @Override
            public boolean installed() {
                return installer.isInstalled();
            }

            @Override
            public long downloadBytes() {
                return AudiverisRelease.PINNED.size();
            }

            @Override
            public void install(Downloader.Progress progress) {
                installer.install(progress);
            }

            @Override
            public Path read(Path pdf, Path outputFolder) {
                return new AudiverisNoteReader(installer.launcher(), new ProcessCommands()).read(pdf, outputFolder);
            }
        };
    }

    public static void register(RpcServer server, Tools tools, EventSink events, Executor background) {
        register(server, tools, events, background, Path.of(System.getProperty("java.io.tmpdir")));
    }

    // A reading stays until the next one, as the review screen keeps it from its file; earlier ones, also those a
    // closed app left behind, go.
    public static void register(RpcServer server, Tools tools, EventSink events, Executor background, Path readings) {
        clearOldReadings(readings);
        List<Path> earlier = new ArrayList<>();
        server.register("pdf.status", Void.class, PdfStatus.class,
                ignored -> new PdfStatus(tools.installed(), tools.downloadBytes()));
        server.register("pdf.install", Void.class, Void.class, ignored -> {
            background.execute(() -> install(tools, events));
            return null;
        });
        server.register("pdf.read", ReadParams.class, Void.class, params -> {
            Path pdf = checkedPdf(params);
            if (!tools.installed()) {
                throw new RpcException(NOT_INSTALLED, "The note reader isn't installed yet");
            }
            background.execute(() -> READ.send(events, read(tools, pdf, readings, earlier)));
            return null;
        });
    }

    private static void install(Tools tools, EventSink events) {
        int[] sentPercent = {-1};
        try {
            tools.install((bytes, total) -> {
                int percent = total > 0 ? (int) (bytes * PERCENT / total) : -1;
                if (percent != sentPercent[0]) {
                    sentPercent[0] = percent;
                    INSTALL_PROGRESS.send(events, new InstallProgress(bytes, total));
                }
            });
            INSTALLED.send(events, new InstallDone(null));
        } catch (PdfImportException e) {
            INSTALLED.send(events, new InstallDone(e.getMessage()));
        }
    }

    private static PdfRead read(Tools tools, Path pdf, Path readings, List<Path> earlier) {
        try {
            synchronized (earlier) {
                earlier.forEach(PdfMethods::deleteQuietly);
                earlier.clear();
            }
            Path folder = Files.createTempDirectory(readings, READING_PREFIX);
            synchronized (earlier) {
                earlier.add(folder);
            }
            Path recognised = tools.read(pdf, folder);
            byte[] xml = OctaveShifts.toSoundingPitch(new MusicXmlReader().scoreXml(recognised));
            String name = recognised.getFileName().toString();
            Path musicXml = Files.write(recognised.resolveSibling(name.substring(0, name.lastIndexOf('.')) + ".musicxml"), xml);
            ImportResult checked = new MusicXmlReader().read(new ByteArrayInputStream(xml), musicXml.getFileName().toString());
            return new PdfRead(pdf.toString(), musicXml.toString(), new String(xml, StandardCharsets.UTF_8),
                    checked.warnings(), null);
        } catch (PdfImportException e) {
            return new PdfRead(pdf.toString(), null, null, List.of(), e.getMessage());
        } catch (IOException | RuntimeException e) {
            return new PdfRead(pdf.toString(), null, null, List.of(),
                    "The music read from " + pdf.getFileName() + " couldn't be opened: " + e.getMessage());
        }
    }

    private static void clearOldReadings(Path readings) {
        Instant dayAgo = Instant.now().minus(Duration.ofDays(1));
        try (Stream<Path> found = Files.list(readings)) {
            found.filter(path -> path.getFileName().toString().startsWith(READING_PREFIX))
                    .filter(path -> modifiedBefore(path, dayAgo))
                    .forEach(PdfMethods::deleteQuietly);
        } catch (IOException ignored) {
            // Clearing up is best effort; a missing or unreadable folder leaves nothing to do.
        }
    }

    private static boolean modifiedBefore(Path path, Instant time) {
        try {
            return Files.getLastModifiedTime(path).toInstant().isBefore(time);
        } catch (IOException e) {
            return false;
        }
    }

    private static void deleteQuietly(Path folder) {
        try (Stream<Path> paths = Files.walk(folder)) {
            paths.sorted(Comparator.reverseOrder()).forEach(path -> path.toFile().delete());
        } catch (IOException ignored) {
            // Clearing up is best effort; what can't be deleted now goes a day later.
        }
    }

    private static Path checkedPdf(ReadParams params) {
        if (params == null || params.path() == null || !params.path().toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new RpcException(RpcException.INVALID_PARAMS, "Expected the path of a .pdf file");
        }
        Path pdf = Path.of(params.path());
        if (!Files.isRegularFile(pdf)) {
            throw new RpcException(RpcException.FILE_ERROR, pdf.getFileName() + ": the file does not exist");
        }
        return pdf;
    }
}
