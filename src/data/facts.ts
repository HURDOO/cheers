/**
 * 조사 결과를 개조식으로 옮긴 정보 블록입니다(샘플).
 * 사용자 검토 없이 표시하므로 확인(verified)·보도(reported) 등급만 노출하고,
 * 항목마다 출처를 붙여 읽는 사람이 원문을 바로 열 수 있게 합니다.
 */

export type FactVerdict = "verified" | "reported";

export type FactSourceKind =
  | "cheer-squad"
  | "school"
  | "student-council"
  | "alumni"
  | "music"
  | "chart"
  | "fan"
  | "wiki"
  | "sns"
  | "club"
  | "comment"
  | "news";

export interface FactSource {
  id: string;
  kind: FactSourceKind;
  label: string;
  url: string;
}

interface FactItem {
  verdict: string;
  sources: string[];
}

export interface FactRow extends FactItem {
  label: string;
  value: string;
}

export interface FactNote extends FactItem {
  text: string;
}

/** 카탈로그에 원곡이 연결되지 않은 곡에서만 원곡 패널 대신 씁니다. */
export interface FactOrigin extends FactItem {
  kind: "commissioned" | "adaptation" | "derivative" | "unknown";
  title: string;
  artist?: string;
  meta?: string;
  note?: string;
}

export interface SongFactSheet {
  schemaVersion: 1;
  songId: string;
  checkedAt: string;
  basis: string;
  year?: number;
  /** 정확한 시작이 아니라 '늦어도 이때부터'처럼 기록상 연도일 때의 표기(예: "2008 확인"). */
  yearLabel?: string;
  tags: string[];
  origin?: FactOrigin;
  rows: FactRow[];
  notes: FactNote[];
  sources: FactSource[];
}

/** 팀 페이지 상단에 크게 띄우는 학교·구단의 구호(슬로건). 줄바꿈은 lines 그대로 씁니다. */
export interface TeamSlogan extends FactItem {
  lines: string[];
  label: string;
  note?: string;
}

export interface TeamFactPage {
  schemaVersion: 1;
  teamId: string;
  title: string;
  lead: string;
  checkedAt: string;
  slogan?: TeamSlogan;
  rows: FactRow[];
  notes: FactNote[];
  sources: FactSource[];
  order: { label: string; basis: string; songIds: string[] };
  /** 지금은 부르지 않는 예전 응원가. 추천 순서와 따로 보여 줍니다. */
  retired?: { label: string; basis: string; songIds: string[] };
}

export const SOURCE_KIND_LABEL: Record<FactSourceKind, string> = {
  "cheer-squad": "응원단 공식",
  school: "학교 공식",
  "student-council": "총학생회",
  alumni: "총동창회",
  music: "음원 정보",
  chart: "차트 기록",
  fan: "현장 영상",
  wiki: "나무위키",
  sns: "응원단 SNS",
  club: "구단 공식",
  comment: "댓글 제보",
  news: "언론 보도",
};

/**
 * verified: 공식 자료로 확인 · reported: 공식 표기나 가사 대조처럼 근거가 보이는 정보
 * community: 원곡처럼 공식 표기가 없어 팬 사이에서 알음알음 알려진 정보(출처 칩으로 구분해 보여 줌)
 */
const SHOWN_VERDICTS = new Set<string>(["verified", "reported", "community"]);

export function isShown(item: FactItem) {
  return SHOWN_VERDICTS.has(item.verdict);
}

const songModules = import.meta.glob<SongFactSheet>("../../content/facts/songs/*.json", { eager: true, import: "default" });
const teamModules = import.meta.glob<TeamFactPage>("../../content/facts/teams/*.json", { eager: true, import: "default" });

const sheetBySongId = new Map(Object.values(songModules).map((sheet) => [sheet.songId, sheet]));
const pageByTeamId = new Map(Object.values(teamModules).map((page) => [page.teamId, page]));

export function getSongFacts(songId: string) {
  return sheetBySongId.get(songId);
}

export function getTeamPage(teamId: string) {
  return pageByTeamId.get(teamId);
}

export function teamHref(teamId: string) {
  return `/teams/${encodeURIComponent(teamId)}/`;
}
