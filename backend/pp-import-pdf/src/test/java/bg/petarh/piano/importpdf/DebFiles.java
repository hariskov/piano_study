package bg.petarh.piano.importpdf;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

final class DebFiles {

    private DebFiles() {
    }

    static byte[] deb(String dataName, byte[] data) {
        ByteArrayOutputStream archive = new ByteArrayOutputStream();
        archive.writeBytes("!<arch>\n".getBytes(StandardCharsets.US_ASCII));
        member(archive, "debian-binary", "2.0\n".getBytes(StandardCharsets.US_ASCII));
        member(archive, "control.tar.zst", new byte[]{1, 2, 3});
        member(archive, dataName, data);
        return archive.toByteArray();
    }

    private static void member(ByteArrayOutputStream archive, String name, byte[] data) {
        String header = String.format("%-16s%-12s%-6s%-6s%-8s%-10s`\n", name, "0", "0", "0", "100644", data.length);
        archive.writeBytes(header.getBytes(StandardCharsets.US_ASCII));
        archive.writeBytes(data);
        if (data.length % 2 == 1) {
            archive.write('\n');
        }
    }
}
