package bg.petarh.piano.importpdf;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

final class FakeCommands implements Commands {

    interface Action {
        Result run(List<String> command) throws IOException;
    }

    final List<List<String>> run = new ArrayList<>();
    private final Action action;

    FakeCommands(Action action) {
        this.action = action;
    }

    @Override
    public Result run(List<String> command, Duration timeout) throws IOException {
        run.add(command);
        return action.run(command);
    }
}
