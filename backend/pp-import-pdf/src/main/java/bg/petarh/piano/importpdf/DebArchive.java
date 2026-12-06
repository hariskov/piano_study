package bg.petarh.piano.importpdf;

import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

// A .deb is an "ar" archive; its files are in the member named data.tar.<compression>.
final class DebArchive {

    private static final byte[] MAGIC = "!<arch>\n".getBytes(StandardCharsets.US_ASCII);
    private static final int HEADER = 60;
    private static final int NAME = 16;
    private static final int SIZE_AT = 48;
    private static final int SIZE = 10;

    private DebArchive() {
    }

    static Path extractData(Path deb, Path folder) throws IOException {
        try (DataInputStream in = new DataInputStream(Files.newInputStream(deb))) {
            byte[] magic = new byte[MAGIC.length];
            in.readFully(magic);
            if (!Arrays.equals(magic, MAGIC)) {
                throw new IOException(deb.getFileName() + " is not a Debian package");
            }
            byte[] header = new byte[HEADER];
            while (true) {
                try {
                    in.readFully(header);
                } catch (EOFException e) {
                    throw new IOException(deb.getFileName() + " has no data archive", e);
                }
                String name = new String(header, 0, NAME, StandardCharsets.US_ASCII).trim().replaceFirst("/$", "");
                long size = Long.parseLong(new String(header, SIZE_AT, SIZE, StandardCharsets.US_ASCII).trim());
                if (name.startsWith("data.tar")) {
                    Path data = folder.resolve(name);
                    try (OutputStream out = Files.newOutputStream(data)) {
                        copy(in, out, size);
                    }
                    return data;
                }
                in.skipNBytes(size + size % 2);
            }
        }
    }

    private static void copy(InputStream in, OutputStream out, long size) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        long left = size;
        while (left > 0) {
            int read = in.read(buffer, 0, (int) Math.min(buffer.length, left));
            if (read < 0) {
                throw new EOFException("The package ends early");
            }
            out.write(buffer, 0, read);
            left -= read;
        }
    }
}
