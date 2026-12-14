export class RpcError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = "RpcError";
    }
}
export class RpcClient {
    transport;
    nextId = 1;
    pending = new Map();
    listeners = new Map();
    stopped;
    disconnectListeners = new Set();
    constructor(transport) {
        this.transport = transport;
        transport.onLine((line) => this.receive(line));
    }
    request(method, params) {
        if (this.stopped !== undefined) {
            return Promise.reject(new Error(this.stopped));
        }
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve: resolve, reject });
            this.transport.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
        });
    }
    on(event, listener) {
        const forEvent = this.listeners.get(event) ?? new Set();
        forEvent.add(listener);
        this.listeners.set(event, forEvent);
        return () => forEvent.delete(listener);
    }
    onDisconnect(listener) {
        this.disconnectListeners.add(listener);
        return () => this.disconnectListeners.delete(listener);
    }
    disconnect(reason) {
        this.stopped = reason;
        this.disconnectListeners.forEach((listener) => listener(reason));
        for (const waiting of this.pending.values()) {
            waiting.reject(new Error(reason));
        }
        this.pending.clear();
    }
    receive(line) {
        const message = JSON.parse(line);
        if (typeof message.id === "number" && this.pending.has(message.id)) {
            const waiting = this.pending.get(message.id);
            this.pending.delete(message.id);
            if (message.error) {
                waiting.reject(new RpcError(message.error.code, message.error.message));
            }
            else {
                waiting.resolve(message.result);
            }
        }
        else if (typeof message.method === "string") {
            this.listeners.get(message.method)?.forEach((listener) => listener(message.params));
        }
    }
}
