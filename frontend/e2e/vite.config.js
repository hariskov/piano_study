import { defineConfig } from "vite";
import path from "node:path";
export default defineConfig({
    define: {
        "process.env.NODE_ENV": JSON.stringify("production"),
        SONG_FILE: JSON.stringify(path.resolve(import.meta.dirname, "../../backend/pp-musicxml/src/test/resources/scores/piano.musicxml")),
        MIDI_FILE: JSON.stringify(path.resolve(import.meta.dirname, "fixtures/little-tune.mid")),
        GOLDEN_SCORES: JSON.stringify(path.resolve(import.meta.dirname, "../../backend/pp-musicxml/src/test/resources/scores")),
        GOLDEN_MIDI: JSON.stringify(path.resolve(import.meta.dirname, "../../backend/pp-import-midi/src/test/resources/midi/bach-minuet-in-g.mid")),
        LARGE_SCORE: JSON.stringify(path.resolve(import.meta.dirname, "fixtures/chopin-fantaisie-impromptu.mid")),
    },
    build: {
        outDir: path.resolve(import.meta.dirname, "../dist/e2e"),
        emptyOutDir: true,
        lib: { entry: path.resolve(import.meta.dirname, "smoke.ts"), formats: ["iife"], name: "smoke", fileName: () => "smoke.js" },
    },
});
