/**
 * 동작 배우기 화면의 시계입니다. YouTube IFrame API로 영상 재생 위치를 읽고,
 * 보고되는 시각 사이를 performance.now()로 메워 캐릭터가 끊기지 않게 움직입니다.
 * 영상을 쓸 수 없으면 같은 인터페이스의 내부 시계로 박자만 맞춰 연습합니다.
 */

export interface PracticeClock {
  /** 영상 기준 현재 시각(초) */
  now(): number;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  setRate(rate: number): void;
  destroy(): void;
}

export interface ClockEvents {
  onReady?: () => void;
  onPlaying?: (playing: boolean) => void;
  onRate?: (rate: number) => void;
  onError?: () => void;
}

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  setPlaybackRate(rate: number): void;
  destroy(): void;
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: Record<string, unknown>) => YTPlayer;
}

type YTWindow = Window & { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };

const PLAYING = 1;
const BUFFERING = 3;

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(timeoutMs = 10_000): Promise<YTNamespace> {
  const win = window as YTWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("YouTube API 시간 초과")), timeoutMs);
    const previous = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previous?.();
      window.clearTimeout(timer);
      if (win.YT?.Player) resolve(win.YT);
      else reject(new Error("YouTube API를 찾을 수 없습니다."));
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("YouTube API를 불러오지 못했습니다."));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    apiPromise = null;
    throw error;
  });
  return apiPromise;
}

/** 재생 중에는 경과 시간으로 앞서 나가고, 새 보고값이 오면 조금씩 맞춥니다. */
class SmoothTime {
  private base = 0;
  private at = performance.now();
  rate = 1;
  playing = false;

  estimate() {
    return this.playing ? this.base + ((performance.now() - this.at) / 1000) * this.rate : this.base;
  }

  set(seconds: number) {
    this.base = seconds;
    this.at = performance.now();
  }

  correct(reported: number) {
    const drift = reported - this.estimate();
    if (!this.playing || Math.abs(drift) > 0.3) this.set(reported);
    else this.set(this.estimate() + drift * 0.2);
  }

  setPlaying(playing: boolean, seconds: number) {
    this.playing = playing;
    this.set(seconds);
  }

  setRate(rate: number) {
    this.set(this.estimate());
    this.rate = rate;
  }
}

/** startSeconds: 여러 곡이 이어지는 현장 영상에서 이 곡이 시작하는 위치 */
export function createYouTubeClock(host: HTMLElement, videoId: string, startSeconds: number, events: ClockEvents): PracticeClock {
  const time = new SmoothTime();
  time.set(startSeconds);
  let player: YTPlayer | null = null;
  let lastReported = Number.NaN;
  let seekGuardUntil = 0;
  let destroyed = false;

  const mount = document.createElement("div");
  host.appendChild(mount);

  loadYouTubeApi()
    .then((YT) => {
      if (destroyed) return;
      player = new YT.Player(mount, {
        host: "https://www.youtube-nocookie.com",
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0, origin: window.location.origin, start: Math.floor(startSeconds) },
        events: {
          onReady: () => events.onReady?.(),
          onStateChange: (event: { data: number }) => {
            const playing = event.data === PLAYING;
            time.setPlaying(playing, player?.getCurrentTime() ?? time.estimate());
            // 버퍼링 중에는 시간을 멈추되 재생 버튼 모양은 바꾸지 않습니다.
            if (event.data !== BUFFERING) events.onPlaying?.(playing);
          },
          onPlaybackRateChange: (event: { data: number }) => {
            time.setRate(event.data);
            events.onRate?.(event.data);
          },
          onError: () => events.onError?.(),
        },
      });
    })
    .catch(() => {
      if (!destroyed) events.onError?.();
    });

  return {
    now() {
      if (player && time.playing) {
        const reported = player.getCurrentTime();
        // 이동 직후에는 이전 위치가 한두 번 더 보고되므로 크게 어긋난 값은 잠시 무시합니다.
        const stale = performance.now() < seekGuardUntil && Math.abs(reported - time.estimate()) > 0.3;
        if (reported !== lastReported && !stale) {
          lastReported = reported;
          time.correct(reported);
        }
      }
      return time.estimate();
    },
    play: () => player?.playVideo(),
    pause: () => player?.pauseVideo(),
    seek(seconds) {
      player?.seekTo(Math.max(0, seconds), true);
      lastReported = Number.NaN;
      seekGuardUntil = performance.now() + 600;
      time.set(Math.max(0, seconds));
    },
    setRate: (rate) => player?.setPlaybackRate(rate),
    destroy() {
      destroyed = true;
      player?.destroy();
      mount.remove();
      host.replaceChildren();
    },
  };
}

/** 영상 없이 박자만 흐르는 시계입니다. */
export function createLocalClock(events: ClockEvents, startSeconds: number, duration: number): PracticeClock {
  const time = new SmoothTime();
  time.set(startSeconds);
  let timer = 0;

  const stopAtEnd = () => {
    window.clearTimeout(timer);
    if (!time.playing) return;
    const remaining = ((duration - time.estimate()) / time.rate) * 1000;
    timer = window.setTimeout(() => {
      time.setPlaying(false, duration);
      events.onPlaying?.(false);
    }, Math.max(0, remaining));
  };

  window.setTimeout(() => events.onReady?.(), 0);

  return {
    now: () => time.estimate(),
    play() {
      if (time.estimate() >= duration) time.set(startSeconds);
      time.setPlaying(true, time.estimate());
      events.onPlaying?.(true);
      stopAtEnd();
    },
    pause() {
      time.setPlaying(false, time.estimate());
      events.onPlaying?.(false);
      window.clearTimeout(timer);
    },
    seek(seconds) {
      time.set(Math.min(duration, Math.max(0, seconds)));
      stopAtEnd();
    },
    setRate(rate) {
      time.setRate(rate);
      events.onRate?.(rate);
      stopAtEnd();
    },
    destroy: () => window.clearTimeout(timer),
  };
}
