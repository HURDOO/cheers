export type LyricSegment =
  | { type: "text"; text: string }
  /** `*단어*`: 가사 중 다 같이 동시에 연호하는 말 */
  | { type: "shout"; text: string }
  /** `( )`: 뒤에 받는 구호. echo는 앞말을 그대로 따라 하는 메아리 */
  | { type: "call"; text: string; echo: boolean }
  /** `{가사|구호}`: 가사가 나오는 동안 동시에 외치는 다른 말 */
  | { type: "overlap"; lyric: Array<{ type: "text" | "shout"; text: string }>; call: string }
  /** `[ ]`: 부르지 않는 지시문 */
  | { type: "cue"; text: string }
  /** 줄 중간에 남은 반복 표기 */
  | { type: "marker"; text: string };

export interface LyricLine {
  kind: "lyric" | "call" | "cue";
  segments: LyricSegment[];
  /** 줄 끝 ×N */
  times: number;
}

export type LyricRow =
  | {
    type: "stanza";
    lines: LyricLine[];
    /** 절 맨 위 줄이 지시문이면 바를 그 아래부터 그린다. */
    headCue: boolean;
    bar: { label: string | null; start: boolean; end: boolean } | null;
  }
  | { type: "again"; times: number }
  | { type: "warning"; code: string; text: string };

export interface LyricLayout {
  rows: LyricRow[];
  hasCalls: boolean;
}

export function tokenizeLyricLine(line: string): Omit<LyricLine, "times">;
export function layoutLyrics(lines: readonly string[] | string): LyricLayout;
export function lyricsWarnings(lines: readonly string[] | string): string[];
export function plainLyricLines(lines: readonly string[] | string): string[];
