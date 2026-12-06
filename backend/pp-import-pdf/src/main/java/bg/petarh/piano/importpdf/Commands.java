package bg.petarh.piano.importpdf;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

public interface Commands {

    record Result(int exitCode, String output) {
    }

    Result run(List<String> command, Duration timeout) throws IOException;
}
