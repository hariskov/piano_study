package bg.petarh.piano.api;

import bg.petarh.piano.api.devices.DeviceList;
import bg.petarh.piano.api.devices.DeviceMethods;
import bg.petarh.piano.api.devices.DeviceMonitor;
import bg.petarh.piano.api.devices.InputMessage;
import bg.petarh.piano.api.keyboard.KeyboardMethods;
import bg.petarh.piano.api.library.LibraryMethods;
import bg.petarh.piano.api.pdf.PdfMethods;
import bg.petarh.piano.api.devices.DeviceScanner;
import bg.petarh.piano.api.rpc.ApiEvent;
import bg.petarh.piano.api.rpc.EventSink;
import bg.petarh.piano.api.rpc.RpcServer;
import bg.petarh.piano.api.session.Messages;
import bg.petarh.piano.api.session.SessionMethods;
import bg.petarh.piano.api.settings.SettingsMethods;
import bg.petarh.piano.api.settings.SettingsService;
import bg.petarh.piano.api.sound.SoundMethods;
import bg.petarh.piano.library.settings.SettingsStore;
import bg.petarh.piano.api.progress.ProgressMethods;
import bg.petarh.piano.library.progress.SessionHistory;
import bg.petarh.piano.library.songs.LoadedSong;
import bg.petarh.piano.library.songs.SongLibrary;
import bg.petarh.piano.model.score.Score;
import bg.petarh.piano.midi.input.MidiInputPort;
import bg.petarh.piano.midi.input.TimestampSource;
import bg.petarh.piano.midi.output.MidiOutputPort;
import bg.petarh.piano.midi.virtual.input.VirtualKeyboard;

import java.time.InstantSource;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;

public final class PianoApi implements AutoCloseable {

    public static final List<ApiEvent<?>> EVENTS = List.of(Messages.STATE, Messages.TARGET, Messages.EVAL,
            InputMessage.EVENT, Messages.BEAT, Messages.SUMMARY, Messages.INPUT_LOST, Messages.INPUT_RESTORED,
            DeviceList.CHANGED, PdfMethods.INSTALL_PROGRESS, PdfMethods.INSTALLED, PdfMethods.READ);

    private final SessionMethods sessions;
    private final DeviceMonitor monitor;

    private PianoApi(SessionMethods sessions, DeviceMonitor monitor) {
        this.sessions = sessions;
        this.monitor = monitor;
    }

    public static PianoApi create(RpcServer server, MidiInputPort inputs, MidiOutputPort outputs,
                                  TimestampSource clock, EventSink events, SettingsStore store) {
        return create(server, inputs, outputs, clock, events, store, VirtualKeyboard.withClock(clock));
    }

    public static PianoApi create(RpcServer server, MidiInputPort inputs, MidiOutputPort outputs,
                                  TimestampSource clock, EventSink events, SettingsStore store,
                                  VirtualKeyboard keyboard, SongLibrary library) {
        return create(server, inputs, outputs, clock, events, store, keyboard, library, SessionHistory.none(),
                InstantSource.system());
    }

    public static PianoApi create(RpcServer server, MidiInputPort inputs, MidiOutputPort outputs,
                                  TimestampSource clock, EventSink events, SettingsStore store,
                                  VirtualKeyboard keyboard, SongLibrary library, SessionHistory history,
                                  InstantSource now) {
        LibraryMethods.register(server, library);
        PdfMethods.register(server, PdfMethods.audiveris(library.folder().resolveSibling("audiveris")), events,
                command -> Thread.ofVirtual().name("pdf-import").start(command));
        ProgressMethods.register(server, history);
        return create(server, inputs, outputs, clock, events, store, keyboard,
                id -> library.load(id).map(LoadedSong::score), history, now);
    }

    public static PianoApi create(RpcServer server, MidiInputPort inputs, MidiOutputPort outputs,
                                  TimestampSource clock, EventSink events, SettingsStore store,
                                  VirtualKeyboard keyboard) {
        return create(server, inputs, outputs, clock, events, store, keyboard, id -> Optional.empty(),
                SessionHistory.none(), InstantSource.system());
    }

    private static PianoApi create(RpcServer server, MidiInputPort inputs, MidiOutputPort outputs,
                                   TimestampSource clock, EventSink events, SettingsStore store,
                                   VirtualKeyboard keyboard, Function<String, Optional<Score>> songs,
                                   SessionHistory history, InstantSource now) {
        SettingsService settings = new SettingsService(store);
        DeviceMonitor monitor = new DeviceMonitor(inputs, outputs, events, settings::current);
        DeviceMethods.register(server, inputs, outputs, monitor);
        KeyboardMethods.register(server, keyboard);
        SettingsMethods.register(server, settings);
        SoundMethods.register(server, outputs, settings);
        SessionMethods sessions = SessionMethods.register(server, inputs, outputs, clock, events, settings, monitor,
                songs, history, now);
        DeviceScanner scanner = new DeviceScanner(inputs, outputs, events, sessions::inputsChanged);
        server.register("devices.rescan", Void.class, DeviceList.class, ignored -> scanner.rescan());
        return new PianoApi(sessions, monitor);
    }

    @Override
    public void close() {
        monitor.close();
        sessions.close();
    }
}
