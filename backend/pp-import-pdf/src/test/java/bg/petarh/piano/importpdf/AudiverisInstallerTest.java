package bg.petarh.piano.importpdf;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AudiverisInstallerTest {

    private static final byte[] PACKAGE = DebFiles.deb("data.tar.zst", new byte[]{4, 2});

    @TempDir
    Path folder;

    private final List<URI> downloads = new ArrayList<>();
    private final List<Long> progress = new ArrayList<>();

    @Test
    void downloadsChecksAndUnpacksAudiveris() throws IOException {
        FakeCommands tar = unpacking();
        AudiverisInstaller installer = installer(sha256(PACKAGE), tar);

        Path launcher = installer.install((bytes, total) -> progress.add(bytes));

        assertThat(launcher).isEqualTo(folder.resolve("5.0.0/bin/Audiveris")).exists();
        assertThat(installer.isInstalled()).isTrue();
        assertThat(downloads).containsExactly(URI.create("https://example.org/audiveris.deb"));
        assertThat(tar.run.getFirst()).startsWith("tar", "--zstd", "-xf");
        assertThat(progress).isNotEmpty();
        try (var left = Files.list(folder)) {
            assertThat(left.map(path -> path.getFileName().toString())).containsExactly("5.0.0");
        }
    }

    @Test
    void doesNotDownloadAgainWhenInstalled() throws IOException {
        AudiverisInstaller installer = installer(sha256(PACKAGE), unpacking());
        installer.install((bytes, total) -> { });

        installer.install((bytes, total) -> { });

        assertThat(downloads).hasSize(1);
    }

    @Test
    void refusesADamagedDownload() {
        AudiverisInstaller installer = installer("00".repeat(32), unpacking());

        assertThatThrownBy(() -> installer.install((bytes, total) -> { }))
                .isInstanceOf(PdfImportException.class).hasMessageContaining("damaged");
        assertThat(installer.isInstalled()).isFalse();
        assertThat(folder.toFile().list()).isEmpty();
    }

    @Test
    void leavesNothingHalfInstalledWhenUnpackingFails() {
        AudiverisInstaller installer = installer(sha256(PACKAGE),
                new FakeCommands(command -> new Commands.Result(2, "tar: unknown option --zstd")));

        assertThatThrownBy(() -> installer.install((bytes, total) -> { }))
                .isInstanceOf(PdfImportException.class).hasMessageContaining("--zstd");
        assertThat(installer.isInstalled()).isFalse();
        assertThat(folder.toFile().list()).isEmpty();
    }

    private AudiverisInstaller installer(String sha256, Commands commands) {
        AudiverisRelease release = new AudiverisRelease("5.0.0", URI.create("https://example.org/audiveris.deb"), sha256,
                PACKAGE.length);
        Downloader downloader = (uri, target, listener) -> {
            downloads.add(uri);
            Files.write(target, PACKAGE);
            listener.downloaded(PACKAGE.length, PACKAGE.length);
        };
        return new AudiverisInstaller(folder, release, downloader, commands);
    }

    private static FakeCommands unpacking() {
        return new FakeCommands(command -> {
            Path into = Path.of(command.get(command.indexOf("-C") + 1));
            Path launcher = into.resolve("opt/audiveris/bin/Audiveris");
            Files.createDirectories(launcher.getParent());
            Files.writeString(launcher, "#!/bin/sh\n");
            return new Commands.Result(0, "");
        });
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new AssertionError(e);
        }
    }
}
