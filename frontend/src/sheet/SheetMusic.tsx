import { useEffect, useMemo, useRef, useState } from "react";
import type { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { SheetFeedback, type NoteCursor, type SheetMark } from "./sheetFeedback";
import { sheetPosition, songPosition, type SheetBar } from "./barPosition";
import { paintStretch, type PickedNote } from "./sectionPick";
import { ownHead } from "./ownHead";
import { sheetScrollTop } from "./sheetScroll";
import { ledgerLines, staffStepsBetween } from "./staffSteps";
import { sheetZoom } from "./sheetZoom";

interface Props {
  xml: string;
  position?: number;
  mark?: SheetMark;
  held?: ReadonlySet<number>;
  wrong?: ReadonlySet<number>;
  // Where the song's bars start, in whole notes, so the cursor can follow it bar by bar.
  bars?: readonly number[];
  // Clicking a note picks it, in the song's whole notes; the stretch is marked out on the sheet.
  onPick?: (note: PickedNote) => void;
  stretch?: { from: number; to: number };
}

const STRETCH_COLOUR = "#1e6fd9";

interface StaffEntry {
  getAbsoluteTimestamp(): { RealValue: number };
  graphicalVoiceEntries: { notes: { sourceNote: { Length: { RealValue: number }; isRest(): boolean } }[] }[];
}

interface ClickableSheet {
  domToSvg(point: { x: number; y: number }): { x: number; y: number };
  svgToOsmd(point: { x: number; y: number }): { x: number; y: number };
  GetNearestStaffEntry(point: { x: number; y: number }): StaffEntry | undefined;
}

function noteAt(osmd: OpenSheetMusicDisplay, x: number, y: number): PickedNote | undefined {
  const sheet = osmd.GraphicSheet as unknown as ClickableSheet | undefined;
  const entry = sheet?.GetNearestStaffEntry(sheet.svgToOsmd(sheet.domToSvg({ x, y })));
  if (!entry) {
    return undefined;
  }
  const lengths = entry.graphicalVoiceEntries.flatMap((voice) => voice.notes).filter((note) => !note.sourceNote.isRest()).map((note) => note.sourceNote.Length.RealValue);
  const start = entry.getAbsoluteTimestamp().RealValue;
  return { start, end: start + (lengths.length > 0 ? Math.min(...lengths) : 0) };
}

const NO_KEYS: ReadonlySet<number> = new Set();
const NO_BARS: readonly number[] = [];

function sheetBars(osmd: OpenSheetMusicDisplay): SheetBar[] {
  return (osmd.Sheet?.SourceMeasures ?? []).map((measure) => ({
    start: measure.AbsoluteTimestamp.RealValue,
    length: measure.Duration.RealValue,
  }));
}
// OSMD counts half tones from C0, MIDI from C-1.
const MIDI_OF_HALF_TONE = 12;

interface DrawnNote {
  sourceNote: { halfTone: number; isRest(): boolean; Pitch?: { FundamentalNote: number; Octave: number } };
  getNoteheadSVGs(): HTMLElement[];
  Clef?(): { ClefType: number; Line: number };
  parentVoiceEntry?: { notes: { sourceNote: { halfTone: number } }[] };
}

function headOf(note: DrawnNote): HTMLElement | undefined {
  const chord = note.parentVoiceEntry?.notes.map((other) => other.sourceNote.halfTone) ?? [note.sourceNote.halfTone];
  return ownHead(note.getNoteheadSVGs(), chord, note.sourceNote.halfTone);
}

// OSMD counts octaves from 3 below MusicXML's, and draws a staff space 10 units high.
const OCTAVE_XML_DIFFERENCE = 3;
const HALF_SPACE = 5;
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);
const SVG = "http://www.w3.org/2000/svg";

function paintHead(head: Element, colour: string | undefined) {
  (head as HTMLElement).style.fill = colour ?? "";
  (head as HTMLElement).style.stroke = colour ?? "";
}

function svg(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
  return element;
}

function ghostOf(note: DrawnNote, midi: number, colour: string, aside: boolean): () => void {
  const head = headOf(note);
  const pitch = note.sourceNote.Pitch;
  if (!head?.parentNode || !pitch) {
    return () => undefined;
  }
  const written = { letter: pitch.FundamentalNote, octave: pitch.Octave + OCTAVE_XML_DIFFERENCE };
  const box = "getBBox" in head ? (head as unknown as SVGGraphicsElement).getBBox() : undefined;
  const shift = box && aside ? box.width * 1.1 : 0;
  const ghost = svg("g", { class: "wrong-key" });
  const placed = svg("g", { transform: `translate(${shift} ${-staffStepsBetween(written, midi) * HALF_SPACE})` });
  const copy = head.cloneNode(true) as Element;
  paintHead(copy, colour);
  placed.appendChild(copy);
  if (box) {
    if (BLACK_KEYS.has(midi % 12)) {
      const sharp = svg("text", { x: box.x - box.width * 0.9, y: box.y + box.height * 0.9, "font-size": box.height * 2, fill: colour });
      sharp.textContent = "♯";
      placed.appendChild(sharp);
    }
    const clef = note.Clef?.();
    const middle = box.y + box.height / 2;
    (clef ? ledgerLines(written, { sign: clef.ClefType, line: clef.Line }, midi) : []).forEach((step) =>
      ghost.appendChild(
        svg("line", {
          x1: shift + box.x - box.width * 0.3,
          x2: shift + box.x + box.width * 1.3,
          y1: middle - step * HALF_SPACE,
          y2: middle - step * HALF_SPACE,
          stroke: colour,
          "stroke-width": 1.4,
        }),
      ),
    );
  }
  ghost.appendChild(placed);
  head.parentNode.appendChild(ghost);
  return () => ghost.remove();
}

function noteCursor(osmd: OpenSheetMusicDisplay): NoteCursor {
  const cursor = osmd.cursor;
  return {
    timestamp: () => cursor.Iterator.currentTimeStamp.RealValue,
    atEnd: () => cursor.Iterator.EndReached,
    next: () => cursor.next(),
    reset: () => cursor.reset(),
    notes: () =>
      (cursor.GNotesUnderCursor() as unknown as DrawnNote[])
        .filter((note) => !note.sourceNote.isRest())
        .map((note) => ({
          midi: note.sourceNote.halfTone + MIDI_OF_HALF_TONE,
          paint: (colour) => {
            const head = headOf(note);
            if (head) {
              paintHead(head, colour);
            }
          },
          ghost: (midi, colour, aside) => ghostOf(note, midi, colour, aside),
        })),
  };
}

export function SheetMusic({ xml, position, mark, held = NO_KEYS, wrong = NO_KEYS, bars = NO_BARS, onPick, stretch }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState<OpenSheetMusicDisplay>();
  const [osmd, setOsmd] = useState<OpenSheetMusicDisplay>();
  const [problem, setProblem] = useState<string>();
  const feedback = useRef(new SheetFeedback());

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { OpenSheetMusicDisplay } = await import("opensheetmusicdisplay");
        if (current && container.current) {
          setDisplay(
            new OpenSheetMusicDisplay(container.current, {
              backend: "svg",
              autoResize: false,
              drawTitle: false,
              drawPartNames: true,
              followCursor: false,
              autoBeam: true,
            }),
          );
        }
      } catch (error) {
        if (current) {
          setProblem(`The sheet music couldn't be drawn: ${(error as Error).message}`);
        }
      }
    })();
    return () => {
      current = false;
    };
  }, []);

  // Drawing again replaces the painted notes, so the feedback starts afresh.
  const draw = (shown: OpenSheetMusicDisplay) => {
    shown.zoom = sheetZoom(container.current?.clientWidth ?? 0);
    shown.render();
    feedback.current = new SheetFeedback();
  };

  // The same display is reused when the score changes, as it does after every note on the exercise staff.
  useEffect(() => {
    if (!display) {
      return;
    }
    let current = true;
    setOsmd(undefined);
    setProblem(undefined);
    display.load(xml).then(
      () => {
        if (current) {
          draw(display);
          setOsmd(display);
        }
      },
      (error: Error) => {
        if (current) {
          setProblem(`The sheet music couldn't be drawn: ${error.message}`);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [display, xml]);

  useEffect(() => {
    if (!osmd) {
      return;
    }
    let frame = 0;
    const resized = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => draw(osmd));
    };
    window.addEventListener("resize", resized);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resized);
    };
  }, [osmd]);

  // The feedback colours a mark once, knowing it by identity, so it keeps one mapped mark per mark.
  const sheetMark = useMemo(
    () => mark && osmd && { ...mark, position: sheetPosition(mark.position, bars, sheetBars(osmd)) },
    [mark, osmd, bars],
  );

  useEffect(() => {
    if (!osmd) {
      return;
    }
    if (position === undefined) {
      osmd.cursor.hide();
      return;
    }
    osmd.cursor.show();
    feedback.current.update(noteCursor(osmd), sheetPosition(position, bars, sheetBars(osmd)), sheetMark, held, wrong);
    const view = sheet.current;
    const cursor = osmd.cursor.cursorElement;
    if (view && cursor) {
      const top = sheetScrollTop(
        { top: view.getBoundingClientRect().top, height: view.clientHeight, scrollTop: view.scrollTop },
        cursor.getBoundingClientRect(),
      );
      if (top !== undefined) {
        view.scrollTop = top;
      }
    }
  }, [osmd, position, sheetMark, held, wrong, bars]);

  useEffect(() => {
    if (!osmd || !stretch) {
      return;
    }
    const shown = sheetBars(osmd);
    return paintStretch(noteCursor(osmd), sheetPosition(stretch.from, bars, shown), sheetPosition(stretch.to, bars, shown), STRETCH_COLOUR);
  }, [osmd, stretch, bars]);

  const pick =
    onPick &&
    ((event: React.MouseEvent) => {
      const note = osmd && noteAt(osmd, event.clientX, event.clientY);
      if (note) {
        const shown = sheetBars(osmd);
        const start = songPosition(note.start, bars, shown);
        onPick({ start, end: start + (note.end - note.start) });
      }
    });

  return (
    <div ref={sheet} className={onPick ? "card sheet-music pickable" : "card sheet-music"} aria-label="Sheet music">
      {problem && <p className="problem">{problem}</p>}
      <div ref={container} onClick={pick} />
    </div>
  );
}
