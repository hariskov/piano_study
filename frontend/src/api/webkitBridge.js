// The window shell (shell/piano-player.js) posts to the "shell" handler and calls window.piano.
export function installWebKitBridge(target = window) {
    const handler = target.webkit?.messageHandlers?.shell;
    if (handler === undefined) {
        return;
    }
    const post = (message) => handler.postMessage(JSON.stringify(message));
    const lineListeners = [];
    const exitListeners = [];
    const choices = new Map();
    let nextChoice = 0;
    target.piano = {
        line: (line) => lineListeners.forEach((listener) => listener(line)),
        exit: (code) => exitListeners.forEach((listener) => listener(code)),
        chosen: (id, path) => {
            choices.get(id)?.(path ?? undefined);
            choices.delete(id);
        },
    };
    target.backend = {
        send: (line) => post({ type: "line", line }),
        onLine: (listener) => lineListeners.push(listener),
        onExit: (listener) => exitListeners.push(listener),
        chooseSongFile: () => new Promise((resolve) => {
            const id = nextChoice++;
            choices.set(id, resolve);
            post({ type: "chooseSong", id });
        }),
    };
}
