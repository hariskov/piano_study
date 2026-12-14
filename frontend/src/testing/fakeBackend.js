import { RpcClient, RpcError } from "../api/rpcClient";
export class FakeBackend {
    client;
    calls = [];
    handlers = new Map();
    listener = () => { };
    constructor() {
        this.client = new RpcClient(this);
    }
    answer(method, handler) {
        this.handlers.set(method, handler);
        return this;
    }
    fail(method, code, message) {
        this.handlers.set(method, () => {
            throw new RpcError(code, message);
        });
        return this;
    }
    emit(event, params) {
        this.listener(JSON.stringify({ jsonrpc: "2.0", method: event, params }));
    }
    callsOf(method) {
        return this.calls.filter((call) => call.method === method).map((call) => call.params);
    }
    send(line) {
        const request = JSON.parse(line);
        this.calls.push({ method: request.method, params: request.params });
        const handler = this.handlers.get(request.method) ?? (() => null);
        queueMicrotask(() => {
            try {
                this.listener(JSON.stringify({ jsonrpc: "2.0", id: request.id, result: handler(request.params) }));
            }
            catch (error) {
                const failure = error;
                this.listener(JSON.stringify({ jsonrpc: "2.0", id: request.id, error: { code: failure.code, message: failure.message } }));
            }
        });
    }
    onLine(listener) {
        this.listener = listener;
    }
}
