import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { CheerSong, YouTubeMedia } from "../../data/types";

/** 이어 듣기 큐의 한 곡. 각 곡의 대표 영상(재생 가능한 첫 영상)만 씁니다. */
export interface QueueItem {
  song: CheerSong;
  media: YouTubeMedia;
}

export type Repeat = "all" | "off";

export interface PlaylistState {
  /** 큐를 만든 학교·구단 */
  teamId: string;
  label: string;
  items: QueueItem[];
  /** 재생 순서(items 인덱스). 셔플이면 섞인 순서입니다. */
  order: number[];
  /** order 안의 현재 위치 */
  position: number;
  shuffle: boolean;
  repeat: Repeat;
}

export function representativeMedia(song: CheerSong): YouTubeMedia | null {
  return song.youtubeMediaList.find((item) => item.availability !== "unavailable") ?? null;
}

export function queueOf(songs: readonly CheerSong[]): QueueItem[] {
  return songs.flatMap((song) => {
    const media = representativeMedia(song);
    return media ? [{ song, media }] : [];
  });
}

function shuffled(count: number, first: number | null, random = Math.random) {
  const rest = Array.from({ length: count }, (_, index) => index).filter((index) => index !== first);
  for (let index = rest.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [rest[index], rest[swap]] = [rest[swap], rest[index]];
  }
  return first === null ? rest : [first, ...rest];
}

function straight(count: number) {
  return Array.from({ length: count }, (_, index) => index);
}

/** 다음 위치. 목록 끝에서 반복이 꺼져 있으면 null(멈춤)입니다. */
export function nextPosition(state: Pick<PlaylistState, "order" | "position" | "repeat">) {
  if (state.position + 1 < state.order.length) return state.position + 1;
  return state.repeat === "all" && state.order.length > 0 ? 0 : null;
}

export function previousPosition(state: Pick<PlaylistState, "order" | "position" | "repeat">) {
  if (state.position > 0) return state.position - 1;
  return state.repeat === "all" ? state.order.length - 1 : 0;
}

export function currentItem(state: PlaylistState | null): QueueItem | null {
  if (!state) return null;
  return state.items[state.order[state.position]] ?? null;
}

interface PlaylistContextValue {
  state: PlaylistState | null;
  /** 곡이 바뀔 때마다 늘어납니다. 같은 곡을 다시 틀 때도 플레이어가 새로 불러오게 합니다. */
  trackKey: number;
  /** 이어 듣기가 재생을 시작한 횟수. 곡 상세의 영상 플레이어가 이 값이 바뀌면 닫힙니다. */
  startCount: number;
  /** 곡 상세 영상이 재생을 시작한 횟수. 이어 듣기가 이 값이 바뀌면 일시정지합니다. */
  pageVideoCount: number;
  start: (options: { teamId: string; label: string; items: QueueItem[]; shuffle?: boolean; startAt?: number }) => void;
  jump: (position: number) => void;
  next: () => boolean;
  previous: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  close: () => void;
  notifyPageVideo: () => void;
  notifyPlaying: () => void;
}

const PlaylistContext = createContext<PlaylistContextValue | null>(null);

export function PlaylistProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlaylistState | null>(null);
  const [trackKey, setTrackKey] = useState(0);
  const [startCount, setStartCount] = useState(0);
  const [pageVideoCount, setPageVideoCount] = useState(0);
  const bump = useCallback(() => setTrackKey((key) => key + 1), []);

  const start = useCallback<PlaylistContextValue["start"]>(({ teamId, label, items, shuffle = false, startAt }) => {
    if (items.length === 0) return;
    const first = startAt ?? null;
    const order = shuffle ? shuffled(items.length, first) : straight(items.length);
    setState({ teamId, label, items, order, position: shuffle ? 0 : Math.max(0, first ?? 0), shuffle, repeat: "all" });
    bump();
  }, [bump]);

  const jump = useCallback((position: number) => {
    setState((current) => (current && position >= 0 && position < current.order.length ? { ...current, position } : current));
    bump();
  }, [bump]);

  const stateRef = useRef(state);
  stateRef.current = state;

  /** 다음 곡으로 넘깁니다. 목록 끝이고 반복이 꺼져 있으면 넘기지 않고 false를 돌려줍니다. */
  const next = useCallback(() => {
    const current = stateRef.current;
    const position = current ? nextPosition(current) : null;
    if (!current || position === null) return false;
    const moved = { ...current, position };
    stateRef.current = moved;
    setState(moved);
    bump();
    return true;
  }, [bump]);

  const previous = useCallback(() => {
    const current = stateRef.current;
    if (!current) return;
    const moved = { ...current, position: previousPosition(current) };
    stateRef.current = moved;
    setState(moved);
    bump();
  }, [bump]);

  // 셔플을 켜고 끄면 지금 곡은 그대로 두고 나머지 순서만 바꿉니다.
  const toggleShuffle = useCallback(() => {
    setState((current) => {
      if (!current) return current;
      const playing = current.order[current.position];
      if (current.shuffle) return { ...current, shuffle: false, order: straight(current.items.length), position: playing };
      return { ...current, shuffle: true, order: shuffled(current.items.length, playing), position: 0 };
    });
  }, []);

  const toggleRepeat = useCallback(() => {
    setState((current) => (current ? { ...current, repeat: current.repeat === "all" ? "off" : "all" } : current));
  }, []);

  const close = useCallback(() => setState(null), []);
  const notifyPageVideo = useCallback(() => setPageVideoCount((count) => count + 1), []);
  const notifyPlaying = useCallback(() => setStartCount((count) => count + 1), []);

  const value = useMemo(() => ({
    state, trackKey, startCount, pageVideoCount, start, jump, next, previous, toggleShuffle, toggleRepeat, close, notifyPageVideo, notifyPlaying,
  }), [state, trackKey, startCount, pageVideoCount, start, jump, next, previous, toggleShuffle, toggleRepeat, close, notifyPageVideo, notifyPlaying]);

  return <PlaylistContext.Provider value={value}>{children}</PlaylistContext.Provider>;
}

export function usePlaylist() {
  const value = useContext(PlaylistContext);
  if (!value) throw new Error("usePlaylist는 PlaylistProvider 안에서만 씁니다.");
  return value;
}
