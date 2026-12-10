import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlipHorizontal2, Pause, Play, Repeat, SkipBack, SkipForward, X } from "lucide-react";
import type { CheerSong } from "../../../data/types";
import { songStyle } from "../LyricCard";
import { CheerFigure, LiveFigure } from "./CheerFigure";
import { createLocalClock, createYouTubeClock, type PracticeClock } from "./clock";
import { beatAt, entryIndexAt, loopTimeline, samplePose, secondsAt, type ChoreoEntry, type MoveLibrary } from "./engine";
import type { SongMoves } from "./index";

const MIRROR_KEY = "cheers-moves-mirror";
const RATES = [1, 0.75, 0.5] as const;
/** 가사와 동작 안내를 조금 먼저 바꿔 미리 준비할 수 있게 합니다. */
const LEAD_BEATS = 0.35;

function readMirror() {
  try {
    return localStorage.getItem(MIRROR_KEY) !== "off";
  } catch {
    return true;
  }
}

function moveLabel(entry: ChoreoEntry, library: MoveLibrary) {
  return entry.label ?? library[entry.move]?.name ?? entry.move;
}

/** 다음 동작을 멈춘 그림 한 장으로 보여 줍니다. */
function MovePoster({ move: moveId, library, mirror }: { move: string; library: MoveLibrary; mirror: boolean }) {
  const move = library[moveId];
  const timeline = useMemo(() => loopTimeline(move), [move]);
  return <CheerFigure pose={samplePose(timeline, move.poster)} beat={move.poster} mirror={mirror} className="figure--poster" />;
}

export function MovesPractice({ song, moves, onClose }: { song: CheerSong; moves: SongMoves; onClose: () => void }) {
  const { choreo, timeline, library } = moves;
  const { sync, entries } = choreo;
  const media = song.youtubeMediaList.find((item) => item.videoId === sync.videoId && item.availability !== "unavailable");
  const endSeconds = secondsAt(sync, choreo.endBeat + 2);
  // 영상에 정해 둔 시작 위치가 있으면 거기서, 없으면 첫 동작 두 박 전부터 시작합니다.
  const startSeconds = Math.max(0, media?.startSeconds ?? secondsAt(sync, (entries[0]?.beat ?? 0) - 2));

  const hostRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const clockRef = useRef<PracticeClock | null>(null);
  const [source, setSource] = useState<"video" | "beat">(media ? "video" : "beat");
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [mirror, setMirror] = useState(readMirror);
  const [loopIndex, setLoopIndex] = useState<number | null>(null);
  const [position, setPosition] = useState({ entry: -1, beat: -1 });
  const [tapHint, setTapHint] = useState(false);

  const playingRef = useRef(playing);
  const loopRef = useRef(loopIndex);
  playingRef.current = playing;
  loopRef.current = loopIndex;

  useEffect(() => {
    setReady(false);
    setPlaying(false);
    const events = {
      onReady: () => setReady(true),
      onPlaying: (next: boolean) => {
        setPlaying(next);
        if (next) {
          setStarted(true);
          setTapHint(false);
        }
      },
      onRate: (next: number) => setRate(next),
      onError: () => setSource("beat"),
    };
    const host = hostRef.current;
    const clock = source === "video" && media && host
      ? createYouTubeClock(host, media.videoId, startSeconds, events)
      : createLocalClock(events, startSeconds, endSeconds);
    clockRef.current = clock;
    return () => {
      clock.destroy();
      clockRef.current = null;
    };
  }, [source, media, startSeconds, endSeconds]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, []);

  const getBeat = useCallback(() => beatAt(sync, clockRef.current?.now() ?? 0), [sync]);

  const seekToEntry = useCallback((index: number, autoplay = true) => {
    const entry = entries[index];
    const clock = clockRef.current;
    if (!entry || !clock) return;
    clock.seek(secondsAt(sync, entry.beat - 1));
    if (autoplay && !playingRef.current) clock.play();
  }, [entries, sync]);

  const handleFrame = useCallback((beat: number) => {
    const loop = loopRef.current;
    const loopEnd = loop !== null ? entries[loop + 1]?.beat ?? choreo.endBeat : Number.POSITIVE_INFINITY;
    // 줄 반복 중에는 다음 줄을 미리 보여 주지 않습니다.
    const lead = Math.min(beat + LEAD_BEATS, loopEnd - 0.01);
    const entry = entryIndexAt(choreo, lead);
    const beatInLine = entry >= 0 ? Math.floor(lead - entries[entry].beat) : -1;
    setPosition((previous) => (previous.entry === entry && previous.beat === beatInLine ? previous : { entry, beat: beatInLine }));

    if (loop !== null && playingRef.current && (beat >= loopEnd || beat < entries[loop].beat - 2)) {
      seekToEntry(loop, false);
    }
  }, [choreo, entries, seekToEntry]);

  const togglePlay = useCallback(() => {
    const clock = clockRef.current;
    if (!clock) return;
    if (playingRef.current) {
      clock.pause();
      return;
    }
    clock.play();
    // 휴대폰 브라우저는 영상을 직접 한 번 눌러야 재생되는 경우가 있습니다.
    if (source === "video") {
      window.setTimeout(() => {
        if (!playingRef.current) setTapHint(true);
      }, 1500);
    }
  }, [source]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === " " && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        togglePlay();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, togglePlay]);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !item || list.clientHeight === 0) return;
    const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTo({ top: list.scrollTop + offset - list.clientHeight / 2 + item.clientHeight / 2, behavior: "smooth" });
  }, [position.entry]);

  function changeRate() {
    const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length];
    setRate(next);
    clockRef.current?.setRate(next);
  }

  function toggleMirror() {
    const next = !mirror;
    setMirror(next);
    try {
      localStorage.setItem(MIRROR_KEY, next ? "on" : "off");
    } catch {
      // 저장이 막힌 브라우저에서는 이번에만 적용합니다.
    }
  }

  function toggleLoop() {
    setLoopIndex((current) => (current !== null ? null : Math.max(0, position.entry)));
  }

  function jump(step: number) {
    const target = Math.min(entries.length - 1, Math.max(0, position.entry + step));
    if (loopIndex !== null) setLoopIndex(target);
    seekToEntry(target);
  }

  const current = position.entry >= 0 ? entries[position.entry] : null;
  const next = entries[position.entry + 1] ?? null;
  const currentMove = current ? library[current.move] : null;
  const lineBeats = current ? (next?.beat ?? choreo.endBeat) - current.beat : 8;
  // 이름이 같은 동작(박만 다른 변형)으로 넘어갈 때는 남은 박을 세지 않습니다.
  const changeIn = current && next && moveLabel(next, library) !== moveLabel(current, library) ? lineBeats - position.beat : null;

  return (
    <div className="practice" role="dialog" aria-modal="true" aria-label={`${song.title} 동작 배우기`} style={songStyle(song)}>
      <header className="practice__bar">
        <div className="practice__heading">
          <strong>{song.title} · 동작 배우기</strong>
          <span>{song.team} · 시안</span>
        </div>
        <div className="practice__tools">
          <button type="button" onClick={toggleMirror} aria-pressed={mirror} title="거울 모드: 화면 속 캐릭터와 같은 쪽 팔을 쓰면 됩니다">
            <FlipHorizontal2 size={17} /> <span>거울</span>
          </button>
          <button ref={closeRef} type="button" className="practice__close" onClick={onClose} aria-label="동작 배우기 닫기">
            <X size={20} />
          </button>
        </div>
      </header>

      <div className="practice__body">
        <section className="practice__media" aria-label="영상">
          {source === "video" ? (
            <div className="practice__video">
              <div ref={hostRef} className="practice__player" />
              {!ready && <p className="practice__loading">영상을 불러오는 중…</p>}
            </div>
          ) : (
            <div className="practice__video practice__video--beat">
              <p>
                <strong>영상 없이 박자만 맞춰 연습 중이에요</strong>
                <span>{media ? "영상을 불러오지 못했어요." : "동작을 맞춘 영상이 지금 대표 영상과 달라요."} 재생하면 140BPM 박자에 맞춰 캐릭터가 움직여요.</span>
              </p>
            </div>
          )}
          {tapHint && <p className="practice__hint">재생되지 않으면 영상 화면을 한 번 눌러 주세요.</p>}

          <ol ref={listRef} className="practice__lines" aria-label="가사와 동작">
            {entries.map((entry, index) => (
              <li key={`${entry.line}-${entry.beat}`}>
                <button
                  type="button"
                  aria-current={index === position.entry ? "true" : undefined}
                  onClick={() => {
                    if (loopIndex !== null) setLoopIndex(index);
                    seekToEntry(index);
                  }}
                >
                  <span className="practice__line-text">{song.lyrics[entry.line]}</span>
                  <span className="practice__line-move">{moveLabel(entry, library)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="practice__stage" aria-label="동작">
          <div className="practice__figure">
            <LiveFigure timeline={timeline} getBeat={getBeat} onFrame={handleFrame} mirror={mirror} className="figure--live" />
            {!started && (
              <button type="button" className="practice__start" onClick={togglePlay} disabled={!ready}>
                <Play size={20} fill="currentColor" /> {ready ? "재생하고 따라 하기" : "영상 준비 중"}
              </button>
            )}
          </div>

          <div className="practice__cue" aria-live="polite">
            <div className="practice__now">
              <span>{current ? "지금" : "곧 시작"}</span>
              <strong>{current ? moveLabel(current, library) : moveLabel(entries[0], library)}</strong>
              <p>{(currentMove ?? library[entries[0].move]).summary}</p>
            </div>
            {next && (
              <div className="practice__next">
                <div className="practice__next-figure">
                  <MovePoster move={next.move} library={library} mirror={mirror} />
                </div>
                <div>
                  <span>{changeIn !== null ? `${changeIn}박 뒤` : "다음"}</span>
                  <strong>{moveLabel(next, library)}</strong>
                </div>
              </div>
            )}
          </div>

          <div className="practice__beats" aria-hidden="true">
            {Array.from({ length: lineBeats }, (_, index) => (
              <span key={index} className={index === position.beat ? "is-on" : index < position.beat ? "is-past" : ""} />
            ))}
          </div>

          <div className="practice__lyric">
            <p>{current ? song.lyrics[current.line] : " "}</p>
            <span>{next ? song.lyrics[next.line] : " "}</span>
          </div>

          <div className="practice__controls">
            <button type="button" onClick={() => jump(-1)} aria-label="이전 줄">
              <SkipBack size={18} />
            </button>
            <button type="button" className="practice__play" onClick={togglePlay} disabled={!ready} aria-label={playing ? "일시정지" : "재생"}>
              {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
            </button>
            <button type="button" onClick={() => jump(1)} aria-label="다음 줄">
              <SkipForward size={18} />
            </button>
            <button type="button" className="practice__chip" onClick={changeRate} aria-label={`재생 속도 ${rate}배`}>
              {rate}x
            </button>
            <button type="button" className="practice__chip" onClick={toggleLoop} aria-pressed={loopIndex !== null}>
              <Repeat size={15} /> 이 줄 반복
            </button>
          </div>
          <p className="practice__basis">{choreo.basis} 응원단 공식 안무 자료가 아니라서 현장과 조금 다를 수 있어요.</p>
        </section>
      </div>
    </div>
  );
}
