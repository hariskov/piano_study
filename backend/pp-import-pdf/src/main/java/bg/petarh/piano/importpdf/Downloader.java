package bg.petarh.piano.importpdf;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Path;

public interface Downloader {

    interface Progress {
        void downloaded(long bytes, long total);
    }

    void download(URI uri, Path target, Progress progress) throws IOException;
}
