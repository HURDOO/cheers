import { Play, Shuffle } from "lucide-react";
import type { CheerSong } from "../../data/types";
import { queueOf, usePlaylist } from "./playlist";

/** 학교·구단 응원가를 이어 듣기로 트는 버튼 한 쌍. 영상이 있는 곡만 큐에 넣습니다. */
export function ListenButtons({ teamId, label, songs, tone }: {
  teamId: string;
  label: string;
  songs: readonly CheerSong[];
  /** hero: 팀 색 배경 위, plain: 일반 목록 위 */
  tone: "hero" | "plain";
}) {
  const playlist = usePlaylist();
  const queue = queueOf(songs);
  if (queue.length === 0) return null;
  const listening = playlist.state?.teamId === teamId;
  const listen = (shuffle: boolean) => playlist.start({ teamId, label, items: queue, shuffle });

  return (
    <div className={`listen listen--${tone}`}>
      <button type="button" className="listen__main" onClick={() => listen(false)}>
        <Play size={16} fill="currentColor" /> {listening ? "처음부터 다시 듣기" : "이어 듣기"}
        <small>{queue.length}곡</small>
      </button>
      <button type="button" className="listen__shuffle" onClick={() => listen(true)}>
        <Shuffle size={16} /> 섞어 듣기
      </button>
    </div>
  );
}
