package bg.petarh.piano.importpdf;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DebArchiveTest {

    @TempDir
    Path folder;

    @Test
    void extractsTheDataArchive() throws IOException {
        Path deb = Files.write(folder.resolve("app.deb"), DebFiles.deb("data.tar.zst", new byte[]{9, 8, 7}));

        Path data = DebArchive.extractData(deb, folder);

        assertThat(data.getFileName().toString()).isEqualTo("data.tar.zst");
        assertThat(Files.readAllBytes(data)).containsExactly(9, 8, 7);
    }

    @Test
    void rejectsAFileThatIsNotAPackage() throws IOException {
        Path deb = Files.writeString(folder.resolve("app.deb"), "<html>not found</html>");

        assertThatThrownBy(() -> DebArchive.extractData(deb, folder)).isInstanceOf(IOException.class);
    }

    @Test
    void rejectsAPackageWithoutData() throws IOException {
        Path deb = Files.write(folder.resolve("app.deb"), DebFiles.deb("other.tar", new byte[]{1}));

        assertThatThrownBy(() -> DebArchive.extractData(deb, folder)).isInstanceOf(IOException.class);
    }
}
