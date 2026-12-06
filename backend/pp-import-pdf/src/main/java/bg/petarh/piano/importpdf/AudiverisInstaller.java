package bg.petarh.piano.importpdf;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Stream;

public final class AudiverisInstaller {

    private static final Duration UNPACK_TIMEOUT = Duration.ofMinutes(5);
    private static final String PACKAGE_HOME = "opt/audiveris";
    private static final String LAUNCHER = "bin/Audiveris";

    private final Path folder;
    private final AudiverisRelease release;
    private final Downloader downloader;
    private final Commands commands;

    public AudiverisInstaller(Path folder, AudiverisRelease release, Downloader downloader, Commands commands) {
        this.folder = folder;
        this.release = release;
        this.downloader = downloader;
        this.commands = commands;
    }

    public boolean isInstalled() {
        return Files.isRegularFile(launcher());
    }

    public Path launcher() {
        return folder.resolve(release.version()).resolve(LAUNCHER);
    }

    // Unpacked into a work folder that is renamed when complete, so a stopped install never looks installed.
    public synchronized Path install(Downloader.Progress progress) {
        if (isInstalled()) {
            return launcher();
        }
        Path work = null;
        try {
            Files.createDirectories(folder);
            work = Files.createTempDirectory(folder, ".install-");
            Path deb = work.resolve("audiveris.deb");
            downloader.download(release.uri(), deb, progress);
            checkSha256(deb);
            Path data = DebArchive.extractData(deb, work);
            Path unpacked = Files.createDirectory(work.resolve("unpacked"));
            Commands.Result tar = commands.run(List.of("tar", "--zstd", "-xf", data.toString(), "-C", unpacked.toString()),
                    UNPACK_TIMEOUT);
            if (tar.exitCode() != 0) {
                throw new PdfImportException("Could not unpack the note reader: " + tar.output().strip());
            }
            Files.move(unpacked.resolve(PACKAGE_HOME), folder.resolve(release.version()), StandardCopyOption.ATOMIC_MOVE);
            return launcher();
        } catch (IOException e) {
            throw new PdfImportException("Could not install the note reader: " + e.getMessage(), e);
        } finally {
            deleteQuietly(work);
        }
    }

    private void checkSha256(Path file) throws IOException {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
        try (InputStream in = new DigestInputStream(Files.newInputStream(file), digest)) {
            in.transferTo(java.io.OutputStream.nullOutputStream());
        }
        if (!HexFormat.of().formatHex(digest.digest()).equalsIgnoreCase(release.sha256())) {
            throw new PdfImportException("The download of the note reader was damaged; please try again");
        }
    }

    private static void deleteQuietly(Path root) {
        if (root == null) {
            return;
        }
        try (Stream<Path> paths = Files.walk(root)) {
            paths.sorted(Comparator.reverseOrder()).forEach(path -> path.toFile().delete());
        } catch (IOException e) {
            // A leftover work folder is harmless: the next install makes a new one.
        }
    }
}
