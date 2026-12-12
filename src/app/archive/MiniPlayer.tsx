import { useEffect, useRef, useState } from "react";
import { ListMusic, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, X } from "lucide-react";
import type { Navigate } from "./LyricCard";
import { songHref } from "./lib";
import { currentItem, usePlaylist } from "./playlist";

/* YouTube IFrame Player API에서 쓰는 부분만 적어 둡니다. */
interface YTPlayer {
  loadVideoById(options: { videoId: string; startSeconds?: number; endSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  destroy(): void;
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: {
    host?: string;
    width?: string | number;
    height?: string | number;
    videoId?: string;
    playerVars?: Record<string, string | number>;
    events?: {
      onReady?: (event: { target: YTPlayer }) => void;
      onStateChange?: (event: { data: number; target: YTPlayer }) => void;
      onError?: (event: { data: number }) => void;
    };
  }) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube 플레이어를 불러오지 못했습니다."));
    };
    document.head.append(script);
  });
  return apiPromise;
}

/** 사이트 아래에 붙는 이어 듣기 플레이어. 페이지를 옮겨도 App에 남아 재생을 이어 갑니다. */
export function MiniPlayer({ navigate }: { navigate: Navigate }) {
  const { state, trackKey, pageVideoCount, next, previous, jump, toggleShuffle, toggleRepeat, close, notifyPlaying } = usePlaylist();
  const notifyPlayingRef = useRef(notifyPlaying);
  notifyPlayingRef.current = notifyPlaying;
  const item = currentItem(state);
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  // 한 곡에서 끝 처리(끝 초 도달·영상 끝·오류)가 겹쳐도 한 번만 넘기도록 곡마다 표시합니다.
  const advancedFor = useRef(-1);
  const errorsInRow = useRef(0);
  // 새 곡을 불러온 직후에는 플레이어가 잠깐 이전 곡의 위치를 돌려주므로, 이 곡이 실제로 재생된 뒤에만 끝 초를 봅니다.
  const startedFor = useRef(-1);
  const nextRef = useRef(next);
  nextRef.current = next;
  const itemRef = useRef(item);
  itemRef.current = item;
  const lengthRef = useRef(0);
  lengthRef.current = state?.order.length ?? 0;
  const trackRef = useRef(trackKey);
  trackRef.current = trackKey;
  const active = Boolean(item);

  function advance(fromError: boolean) {
    if (advancedFor.current === trackRef.current) return;
    advancedFor.current = trackRef.current;
    errorsInRow.current = fromError ? errorsInRow.current + 1 : 0;
    // 영상이 연달아 막혀 있으면(목록 전체 또는 5곡) 계속 돌지 않고 멈춥니다.
    if (fromError && errorsInRow.current >= Math.min(lengthRef.current, 5)) {
      setFailed(true);
      setPlaying(false);
      return;
    }
    // 반복을 끈 목록의 끝이면 멈춥니다. '다음'을 눌러 여기 왔으면 영상이 아직 나오고 있으니 직접 멈춥니다.
    if (!nextRef.current()) {
      playerRef.current?.pauseVideo();
      setPlaying(false);
      // 넘기지 못했으니 표시를 풀어, 반복을 켠 뒤 '다음'을 누르면 다시 넘어가게 합니다.
      advancedFor.current = -1;
    }
  }
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  // 큐가 생기면 플레이어를 만들고, 큐를 닫으면 없앱니다.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const host = hostRef.current;
    const first = itemRef.current;
    if (!host || !first) return;
    const mount = document.createElement("div");
    host.replaceChildren(mount);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(mount, {
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        videoId: first.media.videoId,
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          ...(first.media.startSeconds ? { start: first.media.startSeconds } : {}),
          ...(first.media.endSeconds ? { end: first.media.endSeconds } : {}),
        },
        events: {
          onReady: (event) => {
            // 플레이어가 준비되는 사이에 곡이 바뀌었으면 지금 곡을 불러옵니다.
            const current = itemRef.current;
            if (current && current !== first) event.target.loadVideoById(loadOptions(current.media));
            else event.target.playVideo();
          },
          onStateChange: (event) => {
            if (event.data === PLAYING) {
              startedFor.current = trackRef.current;
              setPlaying(true);
              notifyPlayingRef.current();
              setFailed(false);
              errorsInRow.current = 0;
            } else if (event.data === PAUSED) setPlaying(false);
            // 새 곡을 불러온 뒤 늦게 도착한 이전 곡의 '끝남'은 무시합니다.
            else if (event.data === ENDED && startedFor.current === trackRef.current) advanceRef.current(false);
          },
          onError: () => advanceRef.current(true),
        },
      });
    }).catch(() => setFailed(true));
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      setPlaying(false);
    };
  }, [active]);

  // 곡이 바뀌면 그 곡의 시작~끝 구간을 불러옵니다.
  useEffect(() => {
    const current = itemRef.current;
    if (!current) return;
    advancedFor.current = -1;
    startedFor.current = -1;
    playerRef.current?.loadVideoById(loadOptions(current.media));
  }, [trackKey]);

  // endSeconds에서 멈추면 보통 '끝남' 상태가 오지만, 오지 않는 경우를 대비해 위치도 봅니다.
  useEffect(() => {
    const end = item?.media.endSeconds;
    if (!playing || !end) return;
    const start = item?.media.startSeconds ?? 0;
    const timer = window.setInterval(() => {
      if (startedFor.current !== trackRef.current) return;
      const time = playerRef.current?.getCurrentTime() ?? 0;
      if (time >= start && time >= end - 0.25) advanceRef.current(false);
    }, 500);
    return () => window.clearInterval(timer);
  }, [playing, item?.media.endSeconds, trackKey]);

  // 곡 상세의 영상을 틀면 이어 듣기는 잠시 멈춥니다.
  useEffect(() => {
    if (pageVideoCount > 0) playerRef.current?.pauseVideo();
  }, [pageVideoCount]);

  useEffect(() => {
    document.documentElement.classList.toggle("has-miniplayer", active);
    return () => document.documentElement.classList.remove("has-miniplayer");
  }, [active]);

  useEffect(() => {
    if (!active) setShowQueue(false);
  }, [active]);

  if (!state || !item) return null;

  const total = state.order.length;
  const togglePlay = () => {
    if (playing) playerRef.current?.pauseVideo();
    else playerRef.current?.playVideo();
  };

  return (
    <aside className="mini" aria-label={`${state.label} 이어 듣기`}>
      {showQueue && (
        <ol className="mini__queue" aria-label="재생 목록">
          {state.order.map((itemIndex, position) => {
            const entry = state.items[itemIndex];
            return (
              <li key={entry.song.id}>
                <button type="button" aria-current={position === state.position ? "true" : undefined} onClick={() => jump(position)}>
                  <span className="mini__queue-no">{position + 1}</span>
                  <span className="mini__queue-title">{entry.song.title}</span>
                  {!entry.media.endSeconds && <span className="mini__queue-note" title="끝 지점이 정해지지 않아 영상 끝까지 재생해요">영상 끝까지</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mini__bar">
        <div className="mini__video" ref={hostRef} />
        <div className="mini__info">
          <p className="mini__label">{state.label} 이어 듣기 · {state.position + 1}/{total}</p>
          <a
            className="mini__title"
            href={songHref(item.song.id)}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
              event.preventDefault();
              navigate(item.song.id);
            }}
          >
            {item.song.title}
          </a>
          {failed && <p className="mini__error">재생할 수 없는 영상이 이어져 멈췄어요.</p>}
        </div>
        <div className="mini__controls">
          <button type="button" className="mini__btn mini__btn--toggle" aria-pressed={state.shuffle} onClick={toggleShuffle} aria-label="섞어 듣기" title="섞어 듣기">
            <Shuffle size={16} />
          </button>
          <button type="button" className="mini__btn" onClick={previous} aria-label="이전 곡" title="이전 곡">
            <SkipBack size={18} fill="currentColor" />
          </button>
          <button type="button" className="mini__btn mini__btn--main" onClick={togglePlay} aria-label={playing ? "일시정지" : "재생"}>
            {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button type="button" className="mini__btn" onClick={() => advance(false)} aria-label="다음 곡" title="다음 곡">
            <SkipForward size={18} fill="currentColor" />
          </button>
          <button type="button" className="mini__btn mini__btn--toggle" aria-pressed={state.repeat === "all"} onClick={toggleRepeat} aria-label="목록 반복" title="목록 반복">
            <Repeat size={16} />
          </button>
          <button type="button" className="mini__btn mini__btn--toggle" aria-pressed={showQueue} onClick={() => setShowQueue((open) => !open)} aria-label="재생 목록" title="재생 목록">
            <ListMusic size={17} />
          </button>
          <button type="button" className="mini__btn" onClick={close} aria-label="이어 듣기 닫기" title="닫기">
            <X size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function loadOptions(media: { videoId: string; startSeconds?: number; endSeconds?: number }) {
  return {
    videoId: media.videoId,
    ...(media.startSeconds ? { startSeconds: media.startSeconds } : {}),
    ...(media.endSeconds ? { endSeconds: media.endSeconds } : {}),
  };
}
