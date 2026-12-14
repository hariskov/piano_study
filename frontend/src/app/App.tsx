import { Icon, type IconName } from "../icons/Icon";
import { useEffect, useMemo, useState } from "react";
import { connectToBackend } from "../api/backend";
import type { SessionStartParams, SongDetails } from "../api/protocol";
import { DevicesScreen } from "../devices/DevicesScreen";
import { LibraryScreen } from "../library/LibraryScreen";
import { SongSetup } from "../library/SongSetup";
import { PracticeScreen } from "../practice/PracticeScreen";
import { SetupScreen } from "../practice/SetupScreen";
import type { Setup } from "../practice/setupForm";
import { BackendContext } from "./backendContext";
import { HomeScreen } from "./HomeScreen";

export type Screen = "home" | "playing" | "library" | "devices" | "practice";

const NAVIGATION: readonly { screen: Screen; label: string; icon: IconName }[] = [
  { screen: "home", label: "Home", icon: "home" },
  { screen: "playing", label: "Now playing", icon: "play" },
  { screen: "practice", label: "Practice", icon: "practice" },
  { screen: "library", label: "Library", icon: "songs" },
  { screen: "devices", label: "Devices", icon: "devices" },
];

const LOG_FILE = "~/.local/state/piano-player/backend.log";

export function App() {
  const client = useMemo(() => connectToBackend(), []);
  const [stopped, setStopped] = useState<string>();
  const [restarted, setRestarted] = useState(() => new URLSearchParams(window.location.search).has("restarted"));
  useEffect(() => client?.onDisconnect(setStopped), [client]);
  const [screen, setScreen] = useState<Screen>(screenFromHash);
  // The session stays open, paused, while other screens are used, until another one starts or its settings are changed.
  const [started, setStarted] = useState<{ params: SessionStartParams; song?: SongDetails }>();
  const [lastSetup, setLastSetup] = useState<Setup>();
  const [songToPractise, setSongToPractise] = useState<SongDetails>();
  const open = (next: Screen) => {
    window.location.hash = next;
    setScreen(next);
  };
  const start = (params: SessionStartParams, song?: SongDetails) => {
    setStarted({ params, song });
    open("playing");
  };

  if (client === undefined) {
    return (
      <main className="app">
        <p role="alert" className="problem">
          Not running inside the Piano Player app, so there is no backend to talk to. Start it with bin/ui.
        </p>
      </main>
    );
  }

  return (
    <BackendContext.Provider value={client}>
      <div className="app">
        <header className="topbar">
          <span className="brand">Piano Player</span>
          <nav>
            {NAVIGATION.filter((item) => item.screen !== "playing" || started).map((item) => (
              <button
                key={item.screen}
                type="button"
                className={item.screen === screen ? "nav active" : "nav"}
                onClick={() => {
                  setSongToPractise(undefined);
                  open(item.screen);
                }}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </header>
        <main>
          {stopped && (
            <p role="alert" className="problem banner">
              {stopped}. Close Piano Player and start it again; the details are in {LOG_FILE}.
            </p>
          )}
          {restarted && !stopped && (
            <p role="status" className="notice banner">
              The music engine stopped unexpectedly and was restarted, so any session in progress was ended. The details
              are in {LOG_FILE}.{" "}
              <button type="button" onClick={() => setRestarted(false)}>
                <Icon name="ok" />
                OK
              </button>
            </p>
          )}
          {screen === "home" && <HomeScreen onOpen={open} />}
          {screen === "devices" && <DevicesScreen />}
          {screen === "library" && (
            <LibraryScreen
              chooseFile={() => window.backend?.chooseSongFile() ?? Promise.resolve(undefined)}
              onPractise={(song) => {
                setSongToPractise(song);
                open("practice");
              }}
            />
          )}
          {started && (
            <div className="playing" hidden={screen !== "playing"}>
              <PracticeScreen
                params={started.params}
                setup={started.params.exercise === "song" ? undefined : lastSetup}
                onSetupChange={setLastSetup}
                active={screen === "playing"}
                onChangeSettings={() => {
                  setSongToPractise(started.song);
                  setStarted(undefined);
                  open("practice");
                }}
              />
            </div>
          )}
          {screen === "practice" &&
            (songToPractise ? (
              <SongSetup song={songToPractise} onStart={(params) => start(params, songToPractise)} onBack={() => {
                setSongToPractise(undefined);
                open("library");
              }} />
            ) : (
              <SetupScreen
                previous={lastSetup}
                onStart={(params, setup) => {
                  setLastSetup(setup);
                  start(params);
                }}
                onChooseDevice={() => open("devices")}
              />
            ))}
        </main>
      </div>
    </BackendContext.Provider>
  );
}

function screenFromHash(): Screen {
  const hash = window.location.hash.slice(1);
  return NAVIGATION.find((item) => item.screen === hash && item.screen !== "playing")?.screen ?? "home";
}
