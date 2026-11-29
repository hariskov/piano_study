package bg.petarh.piano.app.cli;

import bg.petarh.piano.midi.device.DeviceDescriptor;
import bg.petarh.piano.midi.device.DeviceId;
import bg.petarh.piano.midi.input.InputConnection;
import bg.petarh.piano.midi.input.InputListener;
import bg.petarh.piano.midi.input.MidiInputPort;
import bg.petarh.piano.midi.virtual.output.SilentOutput;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@Timeout(5)
class ApiCommandTest {

    @TempDir
    Path folder;

    private Path settingsFile;
    private final ByteArrayOutputStream stdout = new ByteArrayOutputStream();
    private final StringWriter out = new StringWriter();

    @Test
    void servesJsonRpcOnStandardInputAndOutputUntilTheInputEnds() {
        int exitCode = run("""
                {"jsonrpc":"2.0","id":1,"method":"devices.list"}
                {"jsonrpc":"2.0","id":2,"method":"nope"}
                """);

        assertThat(exitCode).isZero();
        assertThat(stdout.toString(StandardCharsets.UTF_8).lines().toList())
                .hasSize(2)
                .satisfiesExactly(
                        first -> assertThat(first).startsWith("{\"jsonrpc\":\"2.0\",\"id\":1,\"result\":{\"inputs\":["),
                        second -> assertThat(second).contains("\"id\":2", "-32601"));
        assertThat(out.toString()).isEmpty();
    }

    @Test
    void keepsSettingsInTheGivenFile() {
        run("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"settings.update\",\"params\":{\"input\":\"jdk:Piano\"}}\n");

        assertThat(settingsFile).content().contains("jdk:Piano");
    }

    @Test
    void leavesTheConnectedPianosOutWhenAskedToUseOnlyTheVirtualKeyboard() {
        String listing = "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"devices.list\"}\n";

        run(listing);
        assertThat(stdout.toString(StandardCharsets.UTF_8)).contains("jdk:Piano");
        stdout.reset();
        run(listing, "--virtual-only");

        assertThat(stdout.toString(StandardCharsets.UTF_8)).doesNotContain("jdk:Piano").contains("virtual:keyboard");
    }

    private int run(String input, String... options) {
        settingsFile = folder.resolve("settings.json");
        CliEnvironment environment = new CliEnvironment(
                piano(), SilentOutput.create().port(), System::nanoTime,
                new ScriptedLifetime(), new ByteArrayInputStream(input.getBytes(StandardCharsets.UTF_8)), stdout);
        List<String> arguments = new ArrayList<>(List.of(
                "api", "--settings", settingsFile.toString(), "--library", folder.resolve("musicFiles").toString()));
        arguments.addAll(List.of(options));
        return PianoCli.create(environment, new PrintWriter(out, true), new PrintWriter(new StringWriter(), true))
                .execute(arguments.toArray(String[]::new));
    }

    private static MidiInputPort piano() {
        return new MidiInputPort() {
            @Override
            public List<DeviceDescriptor> devices() {
                return List.of(new DeviceDescriptor(DeviceId.of("jdk:Piano"), "Piano", "Digital Piano"));
            }

            @Override
            public InputConnection open(DeviceId id, InputListener listener) {
                throw new UnsupportedOperationException("not needed here");
            }
        };
    }
}
