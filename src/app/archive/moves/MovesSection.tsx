import { useCallback, useMemo } from "react";
import { PersonStanding } from "lucide-react";
import type { CheerSong } from "../../../data/types";
import { CheerFigure, LiveFigure, prefersReducedMotion, useInView } from "./CheerFigure";
import { loopTimeline, samplePose, type Move } from "./engine";
import type { SongMoves } from "./index";

/** 동작 하나를 실제 템포로 반복해서 보여 주는 카드입니다. 화면에 보일 때만 움직입니다. */
function MoveCard({ move, cue, beatSeconds }: { move: Move; cue: string; beatSeconds: number }) {
  const [ref, inView] = useInView<HTMLLIElement>();
  const timeline = useMemo(() => loopTimeline(move), [move]);
  const getBeat = useCallback(() => (performance.now() / 1000 / beatSeconds) % move.beats, [beatSeconds, move.beats]);
  const animate = inView && !prefersReducedMotion();

  return (
    <li ref={ref} className="move-card">
      <div className="move-card__stage">
        {animate ? (
          <LiveFigure timeline={timeline} getBeat={getBeat} />
        ) : (
          <CheerFigure pose={samplePose(timeline, move.poster)} beat={move.poster} />
        )}
      </div>
      <div className="move-card__text">
        <strong>{move.name}</strong>
        <q>{cue}</q>
        <p>{move.summary}</p>
      </div>
    </li>
  );
}

export function MovesSection({ song, moves, onPractice }: { song: CheerSong; moves: SongMoves; onPractice: () => void }) {
  const { choreo, library } = moves;

  return (
    <section className="moves-intro" aria-labelledby="moves-title">
      <div className="lyrics__head">
        <h2 id="moves-title" className="section-label">응원 동작</h2>
        <button type="button" className="sing-button sing-button--quiet" onClick={onPractice}>
          <PersonStanding size={15} /> 영상과 함께 배우기
        </button>
      </div>
      <p className="moves-intro__lead">
        핵심 동작 {choreo.highlights.length}가지예요. 화면 속 캐릭터와 같은 쪽 팔로 따라 하면 돼요.
      </p>
      <ul className="moves-intro__cards">
        {choreo.highlights.map(({ move, line }) => (
          <MoveCard key={move} move={library[move]} cue={song.lyrics[line] ?? ""} beatSeconds={choreo.sync.beatSeconds} />
        ))}
      </ul>
      <p className="moves-intro__basis">{choreo.basis}</p>
    </section>
  );
}
