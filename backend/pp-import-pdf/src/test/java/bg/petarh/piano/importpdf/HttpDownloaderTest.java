package bg.petarh.piano.importpdf;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class HttpDownloaderTest {

    private static final byte[] BODY = new byte[200_000];

    @TempDir
    Path folder;

    private ServerSocket server;

    @AfterEach
    void stop() throws IOException {
        server.close();
    }

    @Test
    void savesTheFileAndReportsProgress() throws IOException {
        URI uri = serve("200 OK", BODY);
        List<Long> seen = new ArrayList<>();

        new HttpDownloader().download(uri, folder.resolve("file"), (bytes, total) -> {
            seen.add(bytes);
            assertThat(total).isEqualTo(BODY.length);
        });

        assertThat(Files.size(folder.resolve("file"))).isEqualTo(BODY.length);
        assertThat(seen.getLast()).isEqualTo(BODY.length);
    }

    @Test
    void failsOnAnHttpError() throws IOException {
        URI uri = serve("404 Not Found", new byte[0]);

        assertThatThrownBy(() -> new HttpDownloader().download(uri, folder.resolve("file"), (bytes, total) -> { }))
                .isInstanceOf(IOException.class).hasMessageContaining("404");
    }

    // One answer to one request is all a download needs; the JDK's HTTP server would need extra module flags.
    private URI serve(String status, byte[] body) throws IOException {
        server = new ServerSocket(0, 1, InetAddress.getLoopbackAddress());
        Thread.ofVirtual().start(() -> {
            try (Socket client = server.accept()) {
                client.getInputStream().read(new byte[8192]);
                OutputStream out = client.getOutputStream();
                out.write(("HTTP/1.1 " + status + "\r\nContent-Length: " + body.length + "\r\nConnection: close\r\n\r\n")
                        .getBytes(StandardCharsets.US_ASCII));
                out.write(body);
            } catch (IOException e) {
                // The test fails on its own when the answer doesn't arrive.
            }
        });
        return URI.create("http://127.0.0.1:" + server.getLocalPort() + "/file");
    }
}
