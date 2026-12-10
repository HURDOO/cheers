import { buildTimeline, resolveMove, type MoveLibrary, type MoveSpec, type SongChoreo, type TimelineKey } from "./engine";
import { ARM, IDLE, MOVE_LIBRARY } from "./library";

/** songs/<song-id>.ts 파일 하나가 곡 하나입니다. 곡에서만 쓰는 동작은 moves에 데이터로 적습니다. */
interface SongModule {
  choreo: SongChoreo;
  moves?: MoveSpec[];
}

export interface SongMoves {
  choreo: SongChoreo;
  timeline: TimelineKey[];
  /** 공용 동작 사전에 곡 전용 동작을 더한 사전 */
  library: MoveLibrary;
}

const SONG_MODULES = Object.values(import.meta.glob<SongModule>("./songs/*.ts", { eager: true }));

function buildSongMoves({ choreo, moves = [] }: SongModule): SongMoves {
  const own = moves.map((spec) => {
    if (MOVE_LIBRARY[spec.id]) throw new Error(`곡 전용 동작 '${spec.id}'가 공용 동작과 이름이 같습니다.`);
    return resolveMove(spec, ARM, IDLE);
  });
  const library: MoveLibrary = { ...MOVE_LIBRARY, ...Object.fromEntries(own.map((move) => [move.id, move])) };
  return { choreo, timeline: buildTimeline(choreo, library, IDLE), library };
}

const cache = new Map<string, SongMoves>();

export function getSongMoves(songId: string): SongMoves | null {
  const cached = cache.get(songId);
  if (cached) return cached;
  const module = SONG_MODULES.find((item) => item.choreo.songId === songId);
  if (!module) return null;
  const songMoves = buildSongMoves(module);
  cache.set(songId, songMoves);
  return songMoves;
}
