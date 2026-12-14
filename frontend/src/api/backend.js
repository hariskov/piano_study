import { RpcClient } from "./rpcClient";
export function connectToBackend(bridge = window.backend) {
    if (bridge === undefined) {
        return undefined;
    }
    const client = new RpcClient(bridge);
    bridge.onExit((code) => client.disconnect(`The backend stopped (exit code ${code ?? "unknown"})`));
    return client;
}
