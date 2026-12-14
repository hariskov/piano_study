import { useEffect, useRef } from "react";
function isSpace(event) {
    return event.code === "Space" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;
}
function isTyping(event) {
    const target = event.target;
    return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}
// Space is the play key: it must not also press the button that has the focus (on its release) or scroll the page.
export function useSpaceKey(action) {
    const latest = useRef(action);
    latest.current = action;
    useEffect(() => {
        const down = (event) => {
            if (!isSpace(event) || isTyping(event)) {
                return;
            }
            event.preventDefault();
            if (!event.repeat) {
                latest.current();
            }
        };
        const up = (event) => {
            if (isSpace(event) && !isTyping(event)) {
                event.preventDefault();
            }
        };
        window.addEventListener("keydown", down, true);
        window.addEventListener("keyup", up, true);
        return () => {
            window.removeEventListener("keydown", down, true);
            window.removeEventListener("keyup", up, true);
        };
    }, []);
}
