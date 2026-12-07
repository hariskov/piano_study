package bg.petarh.piano.api.pdf;

import bg.petarh.piano.api.rpc.RpcServer;
import bg.petarh.piano.importpdf.Downloader;
import bg.petarh.piano.importpdf.PdfImportException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PdfMethodsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String MELODY = """
            <?xml version="1.0" encoding="UTF-8"?>
            <score-partwise version="4.0">
              <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
              <part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>
                <note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice></note>
              </measure></part>
            </score-partwise>
            """;

    @TempDir
    Path folder;

    private final RpcServer server = new RpcServer();
    private final List<JsonNode> events = new ArrayList<>();
    private final FakeTools tools = new FakeTools();

    private Path scratch;

    @BeforeEach
    void register() throws IOException {
        scratch = Files.createDirectories(folder.resolve("scratch"));
        registerIn(server, scratch);
    }

    private void registerIn(RpcServer target, Path readings) {
        PdfMethods.register(target, tools, (method, params) -> events.add(JSON.readTree(server.notification(method, params))),
                Runnable::run, readings);
    }

    @Test
    void removesTheFolderOfAnEarlierReading() throws IOException {
        tools.installed = true;
        Path pdf = Files.writeString(folder.resolve("minuet.pdf"), "%PDF");

        call("pdf.read", "{\"path\":\"" + pdf + "\"}");
        Path first = Path.of(events.getLast().at("/params/musicXmlPath").asString()).getParent();
        call("pdf.read", "{\"path\":\"" + pdf + "\"}");
        Path second = Path.of(events.getLast().at("/params/musicXmlPath").asString()).getParent();

        assertThat(first).doesNotExist();
        assertThat(second).exists().hasParent(scratch);
    }

    @Test
    void clearsReadingsLeftFromEarlierDays() throws IOException {
        Path readings = Files.createDirectories(folder.resolve("other"));
        Path old = Files.createDirectories(readings.resolve("piano-player-pdf-1"));
        Files.writeString(old.resolve("minuet.musicxml"), MELODY);
        Files.setLastModifiedTime(old, FileTime.from(Instant.now().minus(Duration.ofDays(2))));
        Path recent = Files.createDirectories(readings.resolve("piano-player-pdf-2"));
        Path unrelated = Files.createDirectories(readings.resolve("something-else"));
        Files.setLastModifiedTime(unrelated, FileTime.from(Instant.now().minus(Duration.ofDays(2))));

        registerIn(new RpcServer(), readings);

        assertThat(old).doesNotExist();
        assertThat(recent).exists();
        assertThat(unrelated).exists();
    }

    @Test
    void saysWhetherTheNoteReaderIsThereAndHowBigItIs() {
        assertThat(call("pdf.status", "{}").get("result").toString()).isEqualTo("{\"installed\":false,\"downloadBytes\":78000000}");
    }

    @Test
    void installsInTheBackgroundWithProgress() {
        assertThat(call("pdf.install", "{}").has("error")).isFalse();

        assertThat(events).extracting(event -> event.get("method").asString())
                .containsExactly("pdf.installProgress", "pdf.installProgress", "pdf.installed");
        assertThat(events.getFirst().get("params").toString()).isEqualTo("{\"bytes\":39000000,\"total\":78000000}");
        assertThat(events.getLast().get("params").toString()).isEqualTo("{}");
        assertThat(call("pdf.status", "{}").at("/result/installed").asBoolean()).isTrue();
    }

    @Test
    void reportsAFailedInstall() {
        tools.installFailure = "The download of the note reader was damaged; please try again";

        call("pdf.install", "{}");

        assertThat(events.getLast().get("params").toString())
                .isEqualTo("{\"error\":\"The download of the note reader was damaged; please try again\"}");
    }

    @Test
    void readsAPdfInTheBackgroundAndSendsTheMusicForReview() throws IOException {
        tools.installed = true;
        Path pdf = Files.writeString(folder.resolve("minuet.pdf"), "%PDF");

        call("pdf.read", "{\"path\":\"" + pdf + "\"}");

        JsonNode read = events.getLast();
        assertThat(read.get("method").asString()).isEqualTo("pdf.read");
        assertThat(read.at("/params/pdf").asString()).isEqualTo(pdf.toString());
        assertThat(read.at("/params/xml").asString()).contains("<step>C</step>");
        assertThat(Path.of(read.at("/params/musicXmlPath").asString())).hasFileName("minuet.musicxml").exists();
        assertThat(read.at("/params/error").isMissingNode()).isTrue();
    }

    @Test
    void playsNotesUnderAnOttavaWhereTheySound() throws IOException {
        tools.installed = true;
        tools.music = MELODY.replace("<note>", "<direction><direction-type><octave-shift type=\"down\" size=\"8\"/>"
                + "</direction-type></direction><note>");
        Path pdf = Files.writeString(folder.resolve("minuet.pdf"), "%PDF");

        call("pdf.read", "{\"path\":\"" + pdf + "\"}");

        JsonNode read = events.getLast().get("params");
        assertThat(read.get("xml").asString()).contains("<octave>6</octave>");
        assertThat(Files.readString(Path.of(read.get("musicXmlPath").asString()))).contains("<octave>6</octave>");
    }

    @Test
    void reportsWhenNoMusicCouldBeRead() throws IOException {
        tools.installed = true;
        tools.readFailure = "No music could be read from letter.pdf";
        Path pdf = Files.writeString(folder.resolve("letter.pdf"), "%PDF");

        call("pdf.read", "{\"path\":\"" + pdf + "\"}");

        assertThat(events.getLast().at("/params/error").asString()).isEqualTo("No music could be read from letter.pdf");
    }

    @Test
    void refusesToReadBeforeTheNoteReaderIsInstalled() throws IOException {
        Path pdf = Files.writeString(folder.resolve("minuet.pdf"), "%PDF");

        assertThat(call("pdf.read", "{\"path\":\"" + pdf + "\"}").at("/error/code").asInt()).isEqualTo(-32005);
        assertThat(events).isEmpty();
    }

    @Test
    void refusesFilesThatAreNotThereOrNotPdf() throws IOException {
        tools.installed = true;
        Path text = Files.writeString(folder.resolve("notes.txt"), "C D E");

        assertThat(call("pdf.read", "{\"path\":\"" + text + "\"}").at("/error/code").asInt()).isEqualTo(-32602);
        assertThat(call("pdf.read", "{\"path\":\"" + folder.resolve("gone.pdf") + "\"}").at("/error/code").asInt())
                .isEqualTo(-32003);
    }

    private JsonNode call(String method, String params) {
        String request = "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"" + method + "\",\"params\":" + params + "}";
        return JSON.readTree(server.handle(request).orElseThrow());
    }

    private static final class FakeTools implements PdfMethods.Tools {
        boolean installed;
        String installFailure;
        String readFailure;
        String music = MELODY;

        @Override
        public boolean installed() {
            return installed;
        }

        @Override
        public long downloadBytes() {
            return 78_000_000;
        }

        @Override
        public void install(Downloader.Progress progress) {
            progress.downloaded(39_000_000, 78_000_000);
            progress.downloaded(78_000_000, 78_000_000);
            if (installFailure != null) {
                throw new PdfImportException(installFailure);
            }
            installed = true;
        }

        @Override
        public Path read(Path pdf, Path outputFolder) {
            if (readFailure != null) {
                throw new PdfImportException(readFailure);
            }
            try {
                Files.createDirectories(outputFolder);
                return Files.writeString(outputFolder.resolve("minuet.xml"), music);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
    }
}
