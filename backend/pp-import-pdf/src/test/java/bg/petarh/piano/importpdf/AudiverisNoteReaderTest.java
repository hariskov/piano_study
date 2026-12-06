package bg.petarh.piano.importpdf;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AudiverisNoteReaderTest {

    @TempDir
    Path folder;

    @Test
    void readsThePdfIntoMusicXml() throws IOException {
        Path pdf = Files.writeString(folder.resolve("minuet.pdf"), "%PDF");
        Path out = folder.resolve("out");
        FakeCommands audiveris = new FakeCommands(command -> {
            Files.createDirectories(out);
            Files.writeString(out.resolve("minuet.mxl"), "zip");
            return new Commands.Result(0, "exported");
        });

        Path musicXml = new AudiverisNoteReader(Path.of("/opt/a/bin/Audiveris"), audiveris).read(pdf, out);

        assertThat(musicXml).isEqualTo(out.resolve("minuet.mxl"));
        assertThat(audiveris.run.getFirst())
                .containsExactly("/opt/a/bin/Audiveris", "-batch", "-export", "-output", out.toString(), "--", pdf.toString());
    }

    @Test
    void takesTheFirstPieceOfABookWithSeveral() throws IOException {
        Path pdf = Files.writeString(folder.resolve("album.pdf"), "%PDF");
        Path out = folder.resolve("out");
        FakeCommands audiveris = new FakeCommands(command -> {
            Files.createDirectories(out);
            Files.writeString(out.resolve("album.mvt2.mxl"), "zip");
            Files.writeString(out.resolve("album.mvt1.mxl"), "zip");
            return new Commands.Result(0, "");
        });

        assertThat(new AudiverisNoteReader(Path.of("audiveris"), audiveris).read(pdf, out)).isEqualTo(out.resolve("album.mvt1.mxl"));
    }

    @Test
    void saysWhenNoMusicWasFound() throws IOException {
        Path pdf = Files.writeString(folder.resolve("letter.pdf"), "%PDF");

        assertThatThrownBy(() -> new AudiverisNoteReader(Path.of("audiveris"), new FakeCommands(command -> new Commands.Result(0, "")))
                .read(pdf, folder.resolve("out")))
                .isInstanceOf(PdfImportException.class).hasMessageContaining("letter.pdf");
    }

    @Test
    void passesOnWhyAudiverisFailed() throws IOException {
        Path pdf = Files.writeString(folder.resolve("song.pdf"), "%PDF");
        FakeCommands failing = new FakeCommands(command -> new Commands.Result(1, "INFO start\nERROR Could not load song.pdf"));

        assertThatThrownBy(() -> new AudiverisNoteReader(Path.of("audiveris"), failing).read(pdf, folder.resolve("out")))
                .isInstanceOf(PdfImportException.class).hasMessageContaining("Could not load song.pdf");
    }
}
