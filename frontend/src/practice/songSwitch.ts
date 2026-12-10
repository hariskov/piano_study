import type { SessionStartParams } from "../api/protocol";
import { wholeNotes } from "../sheet/sectionPick";
import { fraction } from "../sheet/scorePosition";

const EPSILON = 1e-9;

export interface SongChange {
  hands?: string;
  mode?: string;
}

function barStartAt(position: number, bars: readonly number[]): number {
  return bars.filter((start) => start <= position + EPSILON).at(-1) ?? 0;
}

// Hands and follow mode are fixed for a session, so a change starts a new one from the bar being played.
export function switchedParams(
  params: SessionStartParams,
  change: SongChange,
  position: number | undefined,
  bars: readonly number[],
): SessionStartParams {
  const { fromBar, toBar, repeats: _repeats, from, to, ...kept } = params;
  const sectionStart = from !== undefined ? fraction(from) : bars[(fromBar ?? 1) - 1] ?? 0;
  const start = position !== undefined ? Math.max(barStartAt(position, bars), sectionStart) : sectionStart;
  const end = to ?? (toBar !== undefined && bars[toBar] !== undefined ? wholeNotes(bars[toBar]) : undefined);
  const next: SessionStartParams = { ...kept, ...change, from: wholeNotes(start) };
  if (end !== undefined) {
    next.to = end;
  }
  return next;
}
