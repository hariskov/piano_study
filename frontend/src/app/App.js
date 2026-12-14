import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "../icons/Icon";
import { useEffect, useMemo, useState } from "react";
import { connectToBackend } from "../api/backend";
import { DevicesScreen } from "../devices/DevicesScreen";
import { LibraryScreen } from "../library/LibraryScreen";
import { SongSetup } from "../library/SongSetup";
import { PracticeScreen } from "../practice/PracticeScreen";
import { SetupScreen } from "../practice/SetupScreen";
import { BackendContext } from "./backendContext";
import { HomeScreen } from "./HomeScreen";
const NAVIGATION = [
    { screen: "home", label: "Home", icon: "home" },
    { screen: "playing", label: "Now playing", icon: "play" },
    { screen: "practice", label: "Practice", icon: "practice" },
    { screen: "library", label: "Library", icon: "songs" },
    { screen: "devices", label: "Devices", icon: "devices" },
];
const LOG_FILE = "~/.local/state/piano-player/backend.log";
export function App() {
    const client = useMemo(() => connectToBackend(), []);
    const [stopped, setStopped] = useState();
    const [restarted, setRestarted] = useState(() => new URLSearchParams(window.location.search).has("restarted"));
    useEffect(() => client?.onDisconnect(setStopped), [client]);
    const [screen, setScreen] = useState(screenFromHash);
    // The session stays open, paused, while other screens are used, until another one starts or its settings are changed.
    const [started, setStarted] = useState();
    const [lastSetup, setLastSetup] = useState();
    const [songToPractise, setSongToPractise] = useState();
    const open = (next) => {
        window.location.hash = next;
        setScreen(next);
    };
    const start = (params, song) => {
        setStarted({ params, song });
        open("playing");
    };
    if (client === undefined) {
        return (_jsx("main", { className: "app", children: _jsx("p", { role: "alert", className: "problem", children: "Not running inside the Piano Player app, so there is no backend to talk to. Start it with bin/ui." }) }));
    }
    return (_jsx(BackendContext.Provider, { value: client, children: _jsxs("div", { className: "app", children: [_jsxs("header", { className: "topbar", children: [_jsx("span", { className: "brand", children: "Piano Player" }), _jsx("nav", { children: NAVIGATION.filter((item) => item.screen !== "playing" || started).map((item) => (_jsxs("button", { type: "button", className: item.screen === screen ? "nav active" : "nav", onClick: () => {
                                    setSongToPractise(undefined);
                                    open(item.screen);
                                }, children: [_jsx(Icon, { name: item.icon }), _jsx("span", { children: item.label })] }, item.screen))) })] }), _jsxs("main", { children: [stopped && (_jsxs("p", { role: "alert", className: "problem banner", children: [stopped, ". Close Piano Player and start it again; the details are in ", LOG_FILE, "."] })), restarted && !stopped && (_jsxs("p", { role: "status", className: "notice banner", children: ["The music engine stopped unexpectedly and was restarted, so any session in progress was ended. The details are in ", LOG_FILE, ".", " ", _jsxs("button", { type: "button", onClick: () => setRestarted(false), children: [_jsx(Icon, { name: "ok" }), "OK"] })] })), screen === "home" && _jsx(HomeScreen, { onOpen: open }), screen === "devices" && _jsx(DevicesScreen, {}), screen === "library" && (_jsx(LibraryScreen, { chooseFile: () => window.backend?.chooseSongFile() ?? Promise.resolve(undefined), onPractise: (song) => {
                                setSongToPractise(song);
                                open("practice");
                            } })), started && (_jsx("div", { hidden: screen !== "playing", children: _jsx(PracticeScreen, { params: started.params, setup: started.params.exercise === "song" ? undefined : lastSetup, onSetupChange: setLastSetup, active: screen === "playing", onChangeSettings: () => {
                                    setSongToPractise(started.song);
                                    setStarted(undefined);
                                    open("practice");
                                } }) })), screen === "practice" &&
                            (songToPractise ? (_jsx(SongSetup, { song: songToPractise, onStart: (params) => start(params, songToPractise), onBack: () => {
                                    setSongToPractise(undefined);
                                    open("library");
                                } })) : (_jsx(SetupScreen, { previous: lastSetup, onStart: (params, setup) => {
                                    setLastSetup(setup);
                                    start(params);
                                }, onChooseDevice: () => open("devices") })))] })] }) }));
}
function screenFromHash() {
    const hash = window.location.hash.slice(1);
    return NAVIGATION.find((item) => item.screen === hash && item.screen !== "playing")?.screen ?? "home";
}
