import { Fragment, useState } from "react";
import type { LyricLayout, LyricLine, LyricSegment } from "../../../shared/lyrics.mjs";

const CALLS_KEY = "cheers-show-calls";
const AGAIN_COUNT = ["", "한", "두", "세", "네", "다섯"];

/** 구호·지시문 표시 여부. 곡 페이지와 따라 부르기가 같은 값을 쓰고, 다음 방문에도 기억합니다. */
export function useShowCalls() {
  const [showCalls, setShowCalls] = useState(() => {
    try {
      return localStorage.getItem(CALLS_KEY) !== "off";
    } catch {
      return true;
    }
  });

  function toggleCalls() {
    setShowCalls((current) => {
      const next = !current;
      try {
        localStorage.setItem(CALLS_KEY, next ? "on" : "off");
      } catch {
        // 저장이 막힌 브라우저에서는 이번에만 적용합니다.
      }
      return next;
    });
  }

  return [showCalls, toggleCalls] as const;
}

function Segments({ segments, showCalls }: { segments: LyricSegment[]; showCalls: boolean }) {
  return (
    <>
      {segments.map((segment, index) => {
        switch (segment.type) {
          case "text":
            return <Fragment key={index}>{segment.text}</Fragment>;
          case "shout":
            return <span key={index} className="lv-shout">{segment.text}</span>;
          case "call":
            return showCalls ? <span key={index} className={`lv-call${segment.echo ? " is-echo" : ""}`}>{segment.text}</span> : null;
          case "overlap":
            return showCalls ? (
              <span key={index} className="lv-ov">
                <span className="lv-ov__lyric"><Segments segments={segment.lyric} showCalls /></span>
                <span className="lv-ov__call">{segment.call}</span>
              </span>
            ) : <Segments key={index} segments={segment.lyric} showCalls={false} />;
          case "cue":
            return showCalls ? <span key={index} className="lv-cue">{segment.text}</span> : null;
          case "marker":
            return <span key={index} className="lv-mark">{segment.text}</span>;
        }
      })}
    </>
  );
}

/** "1/3" → "3번 중 1번째" (화면 낭독용) */
function passLabel(label: string) {
  const [pass, total] = label.split("/");
  return `${total}번 중 ${pass}번째`;
}

function hasVisibleText(line: LyricLine, showCalls: boolean) {
  if (showCalls) return true;
  if (line.kind !== "lyric") return false;
  return line.segments.some((segment) => (
    segment.type === "shout" || segment.type === "overlap" || segment.type === "marker" || (segment.type === "text" && segment.text.trim() !== "")
  ));
}

function Line({ line, showCalls }: { line: LyricLine; showCalls: boolean }) {
  const times = line.times > 1 ? <span className="lv-times">×{line.times}</span> : null;
  if (line.kind === "cue") {
    return <span className="lv-line lv-line--cue"><Segments segments={line.segments} showCalls /></span>;
  }
  if (line.kind === "call") {
    return <span className="lv-line lv-line--call"><Segments segments={line.segments} showCalls />{times}</span>;
  }
  return <span className="lv-line"><Segments segments={line.segments} showCalls={showCalls} />{times}</span>;
}

/**
 * 가사 표기(docs/LYRICS_NOTATION.md)를 그립니다. 반복은 풀어 쓰고,
 * 같은 덩어리를 몇 번째 부르는지 왼쪽에 1/3처럼 표시합니다.
 */
export function LyricsView({ layout, showCalls, className = "" }: { layout: LyricLayout; showCalls: boolean; className?: string }) {
  return (
    <div className={`lv ${className}`}>
      {layout.rows.map((row, index) => {
        if (row.type === "warning") return null;
        if (row.type === "again") {
          return (
            <div key={index} className="lv-row">
              <span className="lv-gut" aria-hidden="true" />
              <p className="lv-again">↻ 처음부터 {AGAIN_COUNT[row.times] ?? row.times} 번 더</p>
            </div>
          );
        }

        const lines = row.lines.filter((line) => hasVisibleText(line, showCalls));
        if (!lines.length) return null;
        const head = showCalls && row.headCue;
        return (
          <div key={index} className={`lv-row${head ? " has-head" : ""}`}>
            <span className="lv-gut" aria-hidden="true">
              {row.bar && (
                <span className={`lv-seg${row.bar.start ? " is-start" : ""}${row.bar.end ? " is-end" : ""}`}>
                  {row.bar.label && <b>{row.bar.label}</b>}
                </span>
              )}
            </span>
            <p className="lv-stanza">
              {row.bar?.label && <span className="sr-only">{passLabel(row.bar.label)} </span>}
              {lines.map((line, lineIndex) => <Line key={lineIndex} line={line} showCalls={showCalls} />)}
            </p>
          </div>
        );
      })}
    </div>
  );
}
