import { jsx as _jsx } from "react/jsx-runtime";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";
import { FakeBackend } from "../testing/fakeBackend";
function shellBridge() {
    let exit = () => { };
    const bridge = {
        send: () => { },
        onLine: () => { },
        onExit: (listener) => (exit = listener),
        chooseSongFile: async () => undefined,
    };
    vi.stubGlobal("backend", bridge);
    return { exit: (code) => exit(code) };
}
function fakeBridge() {
    const fake = new FakeBackend()
        .answer("devices.list", () => ({ inputs: [{ id: "virtual:keyboard", name: "Keyboard", description: "" }], outputs: [] }))
        .answer("settings.get", () => ({ keyboards: {}, tempos: {}, latencyOffsetMs: 0, instrument: 0, keySound: false, hidden: [] }))
        .answer("session.start", () => ({ seed: 1, tempo: 80, notices: [] }))
        .answer("session.pause", () => null);
    vi.stubGlobal("backend", {
        send: (line) => fake.send(line),
        onLine: (listener) => fake.onLine(listener),
        onExit: () => { },
        chooseSongFile: async () => undefined,
    });
    return fake;
}
describe("App", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        window.history.replaceState(null, "", "/");
    });
    it("explains that it needs the desktop app outside the app window", () => {
        render(_jsx(App, {}));
        expect(screen.getByRole("alert").textContent).toContain("bin/ui");
    });
    it("says when the backend stops and where its log is", () => {
        const shell = shellBridge();
        render(_jsx(App, {}));
        act(() => shell.exit(1));
        const alert = screen.getByRole("alert");
        expect(alert.textContent).toContain("exit code 1");
        expect(alert.textContent).toContain("backend.log");
    });
    it("says when the window restarted the backend after a problem", () => {
        shellBridge();
        window.history.replaceState(null, "", "/?restarted=1#home");
        render(_jsx(App, {}));
        expect(screen.getByRole("status").textContent).toContain("restarted");
    });
    it("shows a picture on every menu button, for children who can't read yet", () => {
        shellBridge();
        render(_jsx(App, {}));
        for (const name of ["Home", "Practice", "Library", "Devices"]) {
            expect(screen.getByRole("button", { name }).querySelector("svg.icon")).not.toBeNull();
        }
    });
    it("goes back to the session being played, paused where it was, from the Now playing button", async () => {
        const fake = fakeBridge();
        window.history.replaceState(null, "", "/#practice");
        render(_jsx(App, {}));
        expect(screen.queryByRole("button", { name: "Now playing" })).toBeNull();
        fireEvent.click(await screen.findByRole("button", { name: "Start" }));
        await waitFor(() => expect(fake.callsOf("session.start")).toHaveLength(1));
        act(() => fake.emit("session.target", { start: "0", notes: [{ pitch: "E4", midi: 64, hand: "RIGHT" }] }));
        act(() => fake.emit("session.state", { state: "RUNNING" }));
        fireEvent.click(screen.getByRole("button", { name: "Devices" }));
        await waitFor(() => expect(fake.callsOf("session.pause")).toHaveLength(1));
        fireEvent.click(screen.getByRole("button", { name: "Now playing" }));
        expect(screen.getByLabelText("Now playing").textContent).toContain("E4");
        expect(fake.callsOf("session.start")).toHaveLength(1);
        expect(fake.callsOf("session.stop")).toHaveLength(0);
    });
});
