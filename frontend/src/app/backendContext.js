import { createContext, useContext } from "react";
export const BackendContext = createContext(undefined);
export function useBackend() {
    const client = useContext(BackendContext);
    if (client === undefined) {
        throw new Error("useBackend needs a BackendContext provider");
    }
    return client;
}
