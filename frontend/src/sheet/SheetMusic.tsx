import { useEffect, useRef, useState } from "react";
import type { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { SheetFeedback, type NoteCursor, type SheetMark } from "./sheetFeedback";
import { sheetScrollTop } from "./sheetScroll";
import { sheetZoom } from "./sheetZoom";

interface Props {
  xml: string;
  position?: number;
  mark?: SheetMark;
  held?: ReadonlySet<number>;
}

const NO_KEYS: ReadonlySet<number> = new Set();
// OSMD counts half tones from C0, MIDI from C-1.
const MIDI_OF_HALF_TONE = 12;

interface DrawnNote {
  sourceNote: { halfTone: number; isRest(): boolean };
  getNoteheadSVGs(): HTMLElement[];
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
          paint: (colour) =>
            note.getNoteheadSVGs().forEach((head) => {
              head.style.fill = colour ?? "";
              head.style.stroke = colour ?? "";
            }),
        })),
  };
}

export function SheetMusic({ xml, position, mark, held = NO_KEYS }: Props) {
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

  useEffect(() => {
    if (!osmd) {
      return;
    }
    if (position === undefined) {
      osmd.cursor.hide();
      return;
    }
    osmd.cursor.show();
    feedback.current.update(noteCursor(osmd), position, mark, held);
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
  }, [osmd, position, mark, held]);

  return (
    <div ref={sheet} className="card sheet-music" aria-label="Sheet music">
      {problem && <p className="problem">{problem}</p>}
      <div ref={container} />
    </div>
  );
}
