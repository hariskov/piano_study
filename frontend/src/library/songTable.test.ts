import { describe, expect, it } from "vitest";
import { addedOn, sortSongs } from "./songTable";
import type { SongSummary } from "../api/protocol";

const song = (title: string, measureCount: number, importedAt: string, format = "MIDI"): SongSummary => ({
  id: title.toLowerCase(),
  title,
  fileName: `${title}.musicxml`,
  partCount: 1,
  measureCount,
  sourceFile: `${title}.mid`,
  format,
  importedAt,
  warnings: [],
  favourite: false,
});

const SONGS = [
  song("beta", 30, "2026-12-01T10:00:00Z"),
  song("Alpha", 8, "2026-12-10T10:00:00Z", "MusicXML"),
  song("gamma", 120, "2026-11-29T10:00:00Z"),
];

describe("sortSongs", () => {
  it("sorts by name, ignoring case", () => {
    expect(sortSongs(SONGS, { column: "title", ascending: true }).map((s) => s.title)).toEqual(["Alpha", "beta", "gamma"]);
    expect(sortSongs(SONGS, { column: "title", ascending: false }).map((s) => s.title)).toEqual(["gamma", "beta", "Alpha"]);
  });

  it("sorts bars as numbers and dates by time", () => {
    expect(sortSongs(SONGS, { column: "measureCount", ascending: true }).map((s) => s.measureCount)).toEqual([8, 30, 120]);
    expect(sortSongs(SONGS, { column: "importedAt", ascending: false }).map((s) => s.title)).toEqual(["Alpha", "beta", "gamma"]);
  });

  it("keeps songs of the same type in name order", () => {
    expect(sortSongs(SONGS, { column: "format", ascending: true }).map((s) => s.title)).toEqual(["beta", "gamma", "Alpha"]);
  });
});

describe("favourites", () => {
  it("come first in any order", () => {
    const starred = [...SONGS, { ...song("zeta", 1, "2026-01-01T00:00:00Z"), favourite: true }];
    expect(sortSongs(starred, { column: "title", ascending: true }).map((s) => s.title)).toEqual(["zeta", "Alpha", "beta", "gamma"]);
    expect(sortSongs(starred, { column: "measureCount", ascending: false })[0].title).toBe("zeta");
  });
});

describe("addedOn", () => {
  it("gives the day a song was added as year-month-day", () => {
    expect(addedOn("2026-12-10T11:17:13.588Z")).toMatch(/^2026-12-1[01]$/);
  });
});
