import { useSpaceKey } from "../app/spaceKey";
import { Icon } from "../icons/Icon";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useBackend } from "../app/backendContext";
import type { AdjustParams, ApiEvents, PastSession, SessionStartParams, TargetEvent } from "../api/protocol";
import { PianoKeyboard } from "../keyboard/PianoKeyboard";
import { keyboardRange, type KeyRange } from "../keyboard/presets";
import { pitchName } from "../music/pitch";
import { TempoControl } from "../tempo/TempoControl";
import { InstrumentSelect } from "../devices/InstrumentSelect";
import { midiForKey } from "./computerKeys";
import { AccidentalsCheck, ChordLabelSelect, ChordTypeChecks, DisplaySelect, HandsSelect, LevelSelect, MixedCheck } from "./exerciseControls";
import { NoteLanes } from "./NoteLanes";
import { SheetMusic } from "../sheet/SheetMusic";
import { fraction, scorePosition } from "../sheet/scorePosition";
import type { SheetMark } from "../sheet/sheetFeedback";
import { staffMusicXml, type StaffItem } from "../sheet/staffMusicXml";
import { targetLabel } from "./chordLabel";
import { initialPractice, practiceReducer, type PlayedTarget, type PracticeAction } from "./practiceState";
import { ResultsView } from "./ResultsView";
import { SongPlayControls } from "./SongPlayControls";
import { switchedParams, type SongChange } from "./songSwitch";
import type { Setup } from "./setupForm";

interface Props {
  params: SessionStartParams;
  setup?: Setup;
  onSetupChange?: (setup: Setup) => void;
  onChangeSettings: () => void;
  active?: boolean;
}

const VIRTUAL_KEYBOARD = "virtual:keyboard";
const EVENTS: readonly (keyof ApiEvents)[] = [
  "session.state",
  "session.target",
  "eval",
  "input",
  "beat",
  "session.summary",
  "session.inputLost",
  "session.inputRestored",
];

const STAFF_HISTORY = 7;
const SWITCH_WAIT_MS = 2000;

type Hideable = "keyboard" | "sheet";

// Held keys show on the current note, or, with no note to show (as when guessing it), on a note of their own.
function staffItems(history: readonly PlayedTarget[], target: TargetEvent | undefined, pressed: ReadonlySet<number>): StaffItem[] {
  const played: StaffItem[] = history.slice(-STAFF_HISTORY).map((item) => ({ target: item.target, state: item.result }));
  if (target) {
    return [...played, { target, state: "current", pressed }];
  }
  return pressed.size > 0 ? [...played, { target: { start: "", notes: [] }, state: "played", pressed }] : played;
}

export function PracticeScreen({ params: given, setup, onSetupChange, onChangeSettings, active = true }: Props) {
  const client = useBackend();
  // A change of hands or follow mode during a song goes on in a new session; new params from outside start afresh.
  const [switched, setSwitched] = useState<{ from: SessionStartParams; to: SessionStartParams }>();
  const params = switched?.from === given ? switched.to : given;
  const switching = useRef(false);
  const [twoHands, setTwoHands] = useState(false);
  const [run, setRun] = useState(0);
  const [practice, dispatch] = useReducer(
    (state: typeof initialPractice, action: PracticeAction | "reset") =>
      action === "reset" ? initialPractice : practiceReducer(state, action),
    initialPractice,
  );
  const [tempo, setTempo] = useState(params.tempo ?? 90);
  const [current, setCurrent] = useState(setup);
  const [songTempo, setSongTempo] = useState<number>();
  const [notices, setNotices] = useState<string[]>([]);
  const [section, setSection] = useState<{ start?: string; passLength?: string }>({});
  const [bars, setBars] = useState<number[]>();
  const [sheet, setSheet] = useState<string>();
  const [history, setHistory] = useState<PastSession[]>([]);
  const [problem, setProblem] = useState<string>();
  const [range, setRange] = useState<KeyRange>(keyboardRange(undefined));
  const [hidden, setHidden] = useState<readonly Hideable[]>([]);
  const [keySound, setKeySound] = useState<number>();
  const virtual = params.input === VIRTUAL_KEYBOARD;

  useEffect(() => {
    const listening = params.mode === "listen" || params.mode === "play-along";
    if (!practice.summary || listening) {
      return;
    }
    const key = params.exercise === "song" ? { songId: params.songId } : { exercise: params.exercise };
    void client.request("progress.history", key).then(
      (result) => setHistory(result.sessions),
      () => setHistory([]),
    );
  }, [client, practice.summary, params.exercise, params.mode, params.songId]);

  useEffect(() => {
    if (params.exercise === "song" && params.songId) {
      void client.request("library.musicXml", { id: params.songId }).then(
        (result) => setSheet(result.xml),
        () => setSheet(undefined),
      );
      void client.request("library.open", { id: params.songId }).then(
        (song) => setTwoHands((song?.parts.find((part) => part.id === params.part) ?? song?.parts[0])?.staffCount === 2),
        () => setTwoHands(false),
      );
    }
  }, [client, params.exercise, params.songId, params.part]);

  useEffect(() => {
    void client.request("settings.get", {}).then((settings) => {
      setHidden(settings.hidden.filter((part): part is Hideable => part === "keyboard" || part === "sheet"));
      const heard = (settings.keySound && params.keysOutput !== undefined) || params.playback !== undefined;
      setKeySound(heard ? settings.instrument : undefined);
      try {
        setRange(keyboardRange(params.input ? settings.keyboards[params.input] : undefined));
      } catch {
        setRange(keyboardRange(undefined));
      }
    });
  }, [client, params.input, params.keysOutput, params.playback]);

  useEffect(() => {
    dispatch("reset");
    setProblem(undefined);
    switching.current = false;
    const unsubscribes = EVENTS.map((event) =>
      client.on(event, (eventParams) => {
        if (!switching.current) {
          dispatch({ event, params: eventParams } as PracticeAction);
        }
      }),
    );
    let finished = false;
    const stopOnSummary = client.on("session.summary", () => (finished = true));
    client.request("session.start", params).then(
      (started) => {
        setTempo(started.tempo);
        setSongTempo(started.songTempo);
        setNotices(started.notices);
        setSection({ start: started.sectionStart, passLength: started.passLength });
        setBars(started.barStarts?.map(fraction));
      },
      (error: Error) => {
        finished = true;
        setProblem(error.message);
      },
    );
    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe());
      stopOnSummary();
      if (!finished) {
        void client.request("session.stop", {}).catch(() => undefined);
      }
    };
  }, [client, params, run]);

  // The session waits in the background while another screen is open; a count-in still running is paused once it ends.
  useEffect(() => {
    if (!active && practice.state === "RUNNING") {
      void client.request("session.pause", {}).catch(() => undefined);
    }
  }, [client, active, practice.state]);

  useSpaceKey(() => {
    if (active && !practice.summary) {
      void client.request(practice.state === "PAUSED" ? "session.resume" : "session.pause", {}).catch(() => undefined);
    }
  });

  useEffect(() => {
    if (!virtual || !active) {
      return;
    }
    const isTyping = (event: KeyboardEvent) => event.target instanceof HTMLInputElement;
    const down = (event: KeyboardEvent) => {
      const midi = midiForKey(event.key);
      if (midi !== undefined && !event.repeat && !isTyping(event)) {
        void client.request("keyboard.press", { pitch: pitchName(midi) });
      }
    };
    const up = (event: KeyboardEvent) => {
      const midi = midiForKey(event.key);
      if (midi !== undefined && !isTyping(event)) {
        void client.request("keyboard.release", { pitch: pitchName(midi) });
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [client, virtual, active]);

  const lastPlayed = practice.history.at(-1);
  const sheetMark = useMemo<SheetMark | undefined>(
    () =>
      lastPlayed && {
        position: scorePosition(lastPlayed.target.start, section.start, section.passLength),
        state: lastPlayed.result,
        midis: lastPlayed.target.notes.map((note) => note.midi),
      },
    [lastPlayed, section],
  );
  const [heldTargetKeys, heldWrongKeys] = useMemo(() => {
    const wanted = new Set(practice.target?.notes.map((note) => note.midi));
    const pressed = [...practice.pressed];
    return [new Set(pressed.filter((midi) => wanted.has(midi))), new Set(pressed.filter((midi) => !wanted.has(midi)))];
  }, [practice.pressed, practice.target]);

  if (problem) {
    return (
      <section className="screen">
        <p role="alert" className="problem">
          {problem}
        </p>
        <button type="button" onClick={onChangeSettings}>
          <Icon name="settings" />
          Change settings
        </button>
      </section>
    );
  }
  if (practice.summary) {
    return <ResultsView summary={practice.summary} history={history} onAgain={() => setRun(run + 1)} onChangeSettings={onChangeSettings} />;
  }

  const adjust = (change: Partial<Setup> & AdjustParams) => {
    if (current === undefined) {
      return;
    }
    const next = { ...current, ...change };
    setCurrent(next);
    onSetupChange?.(next);
    void client.request("session.adjust", change).catch((error: Error) => setProblem(error.message));
  };
  const showDifferently = (change: Pick<Partial<Setup>, "chordLabels" | "display">) => {
    if (current !== undefined) {
      const next = { ...current, ...change };
      setCurrent(next);
      onSetupChange?.(next);
    }
  };
  const changeTempo = (bpm: number) => {
    setTempo(bpm);
    void client.request("session.changeTempo", { bpm }).catch(() => undefined);
  };
  // The stopped session's summary must not show as results: the song goes on from the same bar.
  const switchSong = async (change: SongChange) => {
    const position = target ? scorePosition(target.start, section.start, section.passLength) : undefined;
    const next = switchedParams(params, change, position, bars ?? []);
    switching.current = true;
    const stopped = new Promise<void>((resolve) => {
      const done = () => {
        stopSummary();
        clearTimeout(timer);
        resolve();
      };
      const stopSummary = client.on("session.summary", done);
      const timer = setTimeout(done, SWITCH_WAIT_MS);
    });
    await client.request("session.stop", {}).catch(() => undefined);
    await stopped;
    setSwitched({ from: given, to: next });
  };
  const changeInstrument = (instrument: number) => {
    setKeySound(instrument);
    void client.request("session.changeInstrument", { instrument }).catch(() => undefined);
  };
  const toggle = (part: Hideable) => {
    const next = hidden.includes(part) ? hidden.filter((shown) => shown !== part) : [...hidden, part].sort();
    setHidden(next);
    void client.request("settings.update", { hidden: [...next] }).catch(() => undefined);
  };
  const showNotes = !hidden.includes("sheet");
  const showKeyboard = !hidden.includes("keyboard");
  const target = practice.target;
  // Guess the note keeps the note to find hidden; notes already found are shown as usual.
  const guessing = params.playTargets === true;
  const shownTarget = guessing ? undefined : target;
  const targets = new Set(shownTarget?.notes.map((note) => note.midi) ?? []);
  const nowPlaying = target ? (guessing ? "?" : targetLabel(target, current?.chordLabels ?? "both")) : "";
  const onStaff = params.exercise !== "song" && (current?.display ?? "staff") === "staff";

  return (
    <section className="screen practice">
      <div className="practice-bar">
        <span key={practice.beat.count} className={practice.beat.accent ? "beat accent" : "beat"} aria-hidden="true" />
        <div className="practice-tempo">
          <TempoControl value={tempo} onChange={changeTempo} />
          {songTempo !== undefined && <span className="muted">{Math.round((tempo * 100) / songTempo)}% of the song</span>}
        </div>
        <div className="practice-buttons">
          {keySound !== undefined && (
            <label className="practice-sound">
              <Icon name="speaker" />
              <InstrumentSelect label="Instrument" value={keySound} onChange={changeInstrument} />
            </label>
          )}
          {params.exercise === "song" && (
            <SongPlayControls
              hands={params.hands ?? "right"}
              mode={params.mode ?? "wait"}
              twoHands={twoHands}
              canListen={params.playback !== undefined}
              onChange={(change) => void switchSong(change)}
            />
          )}
          <button type="button" className="toggle" aria-pressed={showNotes} onClick={() => toggle("sheet")}>
            <Icon name="sheet" />
            Notes
          </button>
          <button type="button" className="toggle" aria-pressed={showKeyboard} onClick={() => toggle("keyboard")}>
            <Icon name="devices" />
            Keyboard
          </button>
          {guessing && (
            <button type="button" className="primary" onClick={() => void client.request("session.replay", {}).catch(() => undefined)}>
              <Icon name="speaker" />
              Play again
            </button>
          )}
          {practice.state === "PAUSED" ? (
            <button type="button" className="primary" onClick={() => void client.request("session.resume", {})}>
              <Icon name="play" />
              Resume
            </button>
          ) : (
            <button type="button" onClick={() => void client.request("session.pause", {})}>
              <Icon name="pause" />
              Pause
            </button>
          )}
          <button type="button" onClick={() => void client.request("session.stop", {})}>
            <Icon name="stop" />
            Stop
          </button>
        </div>
      </div>
      {notices.length > 0 && (
        <ul className="notices">
          {notices.map((notice) => (
            <li key={notice}>{notice}</li>
          ))}
        </ul>
      )}
      {sheet !== undefined && showNotes && (
        <SheetMusic
          xml={sheet}
          position={target ? scorePosition(target.start, section.start, section.passLength) : undefined}
          mark={sheetMark}
          held={heldTargetKeys}
          wrong={heldWrongKeys}
          bars={bars}
        />
      )}
      <div className="practice-main">
      <div className="stage card">
        <div className="now-playing" aria-label="Now playing">
          {nowPlaying || "…"}
        </div>
        {practice.lastGrade && (
          <div className={`grade ${practice.lastGrade.grade.toLowerCase()}`}>
            {practice.lastGrade.grade.toLowerCase()}{" "}
            <small>
              {practice.lastGrade.offsetMs === 0
                ? "on time"
                : `${Math.abs(practice.lastGrade.offsetMs)} ms ${practice.lastGrade.offsetMs < 0 ? "early" : "late"}`}
            </small>
          </div>
        )}
        {showNotes &&
          (onStaff ? <SheetMusic xml={staffMusicXml(staffItems(practice.history, shownTarget, practice.pressed))} /> : <NoteLanes history={practice.history} target={shownTarget} />)}
        {practice.state === "COUNT_IN" && <div className="overlay">Get ready…</div>}
        {practice.state === "PAUSED" && <div className="overlay">Paused</div>}
        {practice.inputLost && (
          <div className="overlay problem">The piano was disconnected. Plug it back in, then resume.</div>
        )}
      </div>
      {current && params.exercise !== "song" && (
      <aside className="card adjust" aria-label="Adjust while playing">
        <h3>Adjust while playing</h3>
        {current.pattern === "" && <HandsSelect value={current.hands} onChange={(hands) => adjust({ hands })} />}
        {current.exercise !== "chords" ? (
          <>
            <LevelSelect value={current.level} onChange={(level) => adjust({ level })} />
            <AccidentalsCheck checked={current.accidentals} onChange={(accidentals) => adjust({ accidentals })} />
            <MixedCheck checked={current.mixed} onChange={(mixed) => adjust({ mixed })} />
          </>
        ) : (
          <>
            {current.style === "" && <ChordTypeChecks value={current.chordTypes} onChange={(chordTypes) => adjust({ chordTypes })} />}
            <ChordLabelSelect value={current.chordLabels} onChange={(chordLabels) => showDifferently({ chordLabels })} />
          </>
        )}
        <DisplaySelect value={current.display} onChange={(display) => showDifferently({ display })} />
        <p className="muted small">Changes apply from the next bar.</p>
      </aside>
      )}
      </div>
      {showKeyboard && (
      <div className="card keyboard-card">
        <PianoKeyboard
          low={range.low}
          high={range.high}
          pressed={practice.pressed}
          targets={targets}
          marks={practice.marks}
          onPress={virtual ? (midi) => void client.request("keyboard.press", { pitch: pitchName(midi) }) : undefined}
          onRelease={virtual ? (midi) => void client.request("keyboard.release", { pitch: pitchName(midi) }) : undefined}
        />
        {virtual && <p className="muted hint">Computer keys: A S D F G H J K L ; play C4–E5, W E T Y U O P the black keys.</p>}
      </div>
      )}
    </section>
  );
}

