package bg.petarh.piano.api.session;

import bg.petarh.piano.api.PianoApi;
import bg.petarh.piano.api.rpc.RpcServer;
import bg.petarh.piano.api.settings.InMemorySettings;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.midi.virtual.input.VirtualKeyboard;
import bg.petarh.piano.midi.virtual.output.SilentOutput;
import bg.petarh.piano.model.pitch.Pitch;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class ProgressionSessionTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final VirtualKeyboard keyboard = VirtualKeyboard.withClock(System::nanoTime);
    private final RpcServer server = new RpcServer();
    private final List<JsonNode> events = new CopyOnWriteArrayList<>();
    private final PianoApi api = PianoApi.create(server, keyboard.port(), SilentOutput.create().port(), System::nanoTime,
            (method, params) -> events.add(JSON.readTree(server.notification(method, params))), new InMemorySettings(),
            keyboard);

    @AfterEach
    void closeApi() {
        api.close();
    }

    @Test
    void practisesAStylesProgressionInOrderNamingEachChordInTheKey() {
        call("session.start", "{\"input\":\"virtual:keyboard\",\"exercise\":\"chords\",\"progression\":\"jazz\","
                + "\"key\":\"F\",\"noteValue\":\"whole\",\"countIn\":0,\"notes\":3,\"keyboard\":\"88\"}");

        List<String> names = new ArrayList<>();
        List<String> notes = new ArrayList<>();
        for (int chord = 1; chord <= 3; chord++) {
            JsonNode target = await("session.target", chord).get("params");
            names.add(target.get("name").asString().replaceAll("/[^ ]*", ""));
            target.get("notes").forEach(note -> notes.add(note.get("pitch").asString().replaceAll("-?\\d", "")));
            target.get("notes").forEach(note -> keyboard.press(Pitch.parse(note.get("pitch").asString()), Velocity.of(64)));
            target.get("notes").forEach(note -> keyboard.release(Pitch.parse(note.get("pitch").asString())));
        }

        assertThat(names).containsExactly("Gm7 · ii7", "C7 · V7", "Fmaj7 · Imaj7");
        assertThat(notes).contains("Bb").doesNotContain("A#");
    }

    @Test
    void playsALeftHandPatternOnTheStylesChords() {
        call("session.start", "{\"input\":\"virtual:keyboard\",\"exercise\":\"chords\",\"progression\":\"blues\","
                + "\"pattern\":\"boogie\",\"hands\":\"left\",\"range\":\"C2-C4\",\"countIn\":0,\"notes\":8,"
                + "\"keyboard\":\"88\"}");

        List<String> notes = new ArrayList<>();
        for (int step = 1; step <= 8; step++) {
            JsonNode target = await("session.target", step).get("params");
            assertThat(target.get("name").asString()).isEqualTo("C7 · I7");
            JsonNode note = target.get("notes").get(0);
            notes.add(note.get("pitch").asString());
            keyboard.press(Pitch.parse(note.get("pitch").asString()), Velocity.of(64));
            keyboard.release(Pitch.parse(note.get("pitch").asString()));
        }

        assertThat(notes).containsExactly("C2", "E2", "G2", "A2", "Bb2", "A2", "G2", "E2");
    }

    @Test
    void needsAStyleForALeftHandPattern() {
        JsonNode error = call("session.start", "{\"input\":\"virtual:keyboard\",\"exercise\":\"chords\","
                + "\"pattern\":\"boogie\",\"hands\":\"left\"}").get("error");

        assertThat(error.get("code").asInt()).isEqualTo(-32602);
        assertThat(error.get("message").asString()).contains("needs a style");
    }

    @Test
    void refusesAnUnknownStyle() {
        JsonNode error = call("session.start", "{\"input\":\"virtual:keyboard\",\"exercise\":\"chords\","
                + "\"progression\":\"polka\"}").get("error");

        assertThat(error.get("code").asInt()).isEqualTo(-32602);
        assertThat(error.get("message").asString()).contains("Unknown style: polka");
    }

    private JsonNode call(String method, String params) {
        String request = "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"" + method + "\",\"params\":" + params + "}";
        return JSON.readTree(server.handle(request).orElseThrow());
    }

    private JsonNode await(String method, int occurrence) {
        long deadline = System.nanoTime() + 5_000_000_000L;
        while (true) {
            if (System.nanoTime() > deadline) {
                throw new AssertionError("No " + method + " #" + occurrence + " in time; events: " + events);
            }
            List<JsonNode> matching = events.stream()
                    .filter(event -> event.get("method").asString().equals(method)).toList();
            if (matching.size() >= occurrence) {
                return matching.get(occurrence - 1);
            }
            Thread.onSpinWait();
        }
    }
}
