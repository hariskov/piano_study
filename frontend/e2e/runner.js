const tests = [];
const TIMEOUT_MS = 90_000;
function post(message) {
    const shell = window.webkit?.messageHandlers?.shell;
    shell?.postMessage(JSON.stringify(message));
}
window.addEventListener("error", (event) => post({ type: "e2e.log", text: `page error: ${event.message}` }));
export function log(text) {
    post({ type: "e2e.log", text });
}
export function test(name, run) {
    tests.push({ name, run });
}
export async function screenshot(name) {
    post({ type: "e2e.screenshot", name });
    await new Promise((resolve) => setTimeout(resolve, 300));
}
function withTimeout(run) {
    return Promise.race([
        run(),
        new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out after ${TIMEOUT_MS} ms`)), TIMEOUT_MS)),
    ]);
}
// Runs the tests in order, as one user would, and stops at the first failure since later ones depend on it.
export async function runAll() {
    for (const { name, run } of tests) {
        try {
            await withTimeout(run);
            post({ type: "e2e.log", text: `  ✓ ${name}` });
        }
        catch (error) {
            post({ type: "e2e.log", text: `  ✗ ${name}\n    ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}` });
            await screenshot("failed");
            post({ type: "e2e.done", failed: true });
            return;
        }
    }
    post({ type: "e2e.log", text: `${tests.length} passed` });
    post({ type: "e2e.done", failed: false });
}
