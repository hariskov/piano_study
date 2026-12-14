import { vi } from "vitest";
const STOPS = [0, 0.25, 0.5, 0.75, 1, 1.25];
export class FakeOsmd {
    container;
    options;
    loaded;
    rendered = false;
    Sheet;
    zoom = 1;
    GraphicSheet = {
        nearest: undefined,
        domToSvg: (point) => point,
        svgToOsmd: (point) => point,
        GetNearestStaffEntry() {
            return this.nearest;
        },
    };
    cursor = {
        cursorElement: document.createElement("img"),
        shown: false,
        index: 0,
        get position() {
            return STOPS[this.index];
        },
        show() {
            this.shown = true;
        },
        hide() {
            this.shown = false;
        },
        next() {
            this.index = Math.min(this.index + 1, STOPS.length - 1);
        },
        reset() {
            this.index = 0;
        },
        under: [],
        GNotesUnderCursor() {
            return this.under;
        },
        get Iterator() {
            const index = this.index;
            return { currentTimeStamp: { RealValue: STOPS[index] }, EndReached: index >= STOPS.length - 1 };
        },
    };
    constructor(container, options = {}) {
        this.container = container;
        this.options = options;
        osmdInstances.push(this);
    }
    async load(xml) {
        if (globalThis.__osmdFailNextLoad) {
            throw new Error("not MusicXML");
        }
        this.loaded = xml;
    }
    render() {
        this.rendered = true;
    }
    clear() { }
}
export const osmdInstances = [];
vi.mock("opensheetmusicdisplay", () => ({ OpenSheetMusicDisplay: FakeOsmd }));
