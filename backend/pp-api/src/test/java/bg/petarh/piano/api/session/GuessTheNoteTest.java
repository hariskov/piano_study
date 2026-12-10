package bg.petarh.piano.api.session;

import bg.petarh.piano.api.PianoApi;
import bg.petarh.piano.api.rpc.RpcServer;
import bg.petarh.piano.api.settings.InMemorySettings;
import bg.petarh.piano.midi.output.OutputEvent;
import bg.petarh.piano.midi.value.MidiChannel;
import bg.petarh.piano.midi.value.Velocity;
import bg.petarh.piano.midi.virtual.input.VirtualKeyboard;
import bg.petarh.piano.midi.virtual.output.SilentOutput;
import bg.petarh.piano.model.pitch.Pitch;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;

class GuessTheNoteTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final MidiChannel OWN_SOUND = MidiChannel.of(0);
    private static final String GUESS = "{\"input\":\"virtual:keyboard\",\"exercise\":\"random\",\"countIn\":0,"
            + "\"seed\":7,\"range\":\"C4-G4\",\"playTargets\":true,\"playback\":\"virtual:silent\"}";

    private final VirtualKeyboard keyboard = VirtualKeyboard.withClock(System::nanoTime);
    private final SilentOutput silent = SilentOutput.create();
    private final RpcServer server = new RpcServer();
    private final List<JsonNode> events = new CopyOnWriteArrayList<>();
    private final PianoApi api = PianoApi.create(server, keyboard.port(), silent.port(), System::nanoTime,
            (method, params) -> events.add(JSON.readTree(server.notification(method, params))), new InMemorySettings(),
            keyboard);

    @AfterEach
    void closeApi() {
        api.close();
    }

    @Test
    void playsEachTargetSoYouCanFindItByEar() {
        call("session.start", GUESS);

        Pitch first = Pitch.parse(await("session.target", 1).at("/params/notes/0/pitch").asString());

        assertThat(eventually(() -> played().contains(first))).isTrue();
    }

    @Test
    void playsTheTargetAgainWhenAsked() {
        call("session.start", GUESS);
        Pitch first = Pitch.parse(await("session.target", 1).at("/params/notes/0/pitch").asString());
        assertThat(eventually(() -> played().size() == 1)).isTrue();

        assertThat(call("session.replay", "{}").get("result").isNull()).isTrue();

        assertThat(eventually(() -> played().equals(List.of(first, first)))).isTrue();
    }

    @Test
    void playsTheTargetAgainAfterAWrongKey() {
        call("session.start", GUESS);
        Pitch first = Pitch.parse(await("session.target", 1).at("/params/notes/0/pitch").asString());
        assertThat(eventually(() -> played().size() == 1)).isTrue();

        keyboard.press(Pitch.of(first.midiNumber() == 60 ? 62 : 60), Velocity.of(64));

        assertThat(eventually(() -> played().equals(List.of(first, first)))).isTrue();
    }

    @Test
    void needsAnOutputToPlayOn() {
        JsonNode error = call("session.start", GUESS.replace(",\"playback\":\"virtual:silent\"", "")).get("error");

        assertThat(error.get("code").asInt()).isEqualTo(-32602);
        assertThat(error.get("message").asString()).isEqualTo("Guess the note needs a sound output to play the notes on");
    }

    private List<Pitch> played() {
        return silent.sentEvents().stream()
                .filter(event -> event instanceof OutputEvent.NoteOn on && on.channel().equals(OWN_SOUND))
                .map(event -> ((OutputEvent.NoteOn) event).pitch()).toList();
    }

    private static boolean eventually(Supplier<Boolean> condition) {
        long deadline = System.nanoTime() + 3_000_000_000L;
        while (System.nanoTime() < deadline) {
            if (condition.get()) {
                return true;
            }
            Thread.onSpinWait();
        }
        return condition.get();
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
