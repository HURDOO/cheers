import type { MoveSpec, SongChoreo } from "../engine";

/**
 * Forever 동작표 (시안, 검토 1차 반영)
 *
 * 박자: 대표 영상(2024 합동응원OT, 밴드 라이브)의 반주·현장음을 박자 분석해 평균 146BPM으로 맞췄습니다.
 * 라이브라 템포가 흔들려 16박마다(끝부분은 4박마다) 기준점을 두었습니다. 0번 박 = 구음 첫 '워-'(45.25초).
 * 한 줄은 16박이고, 후렴 '우리의'는 '우'가 반 박 먼저 나옵니다(리 = 0박). '신화 되리라'만 24박입니다.
 * 짝수 박에 스네어, 홀수 박에 킥이 와서 출렁임의 끝점은 홀수 박에 둡니다.
 *
 * 동작 (사용자 검토 반영)
 * - 곡 전체: 어깨동무하고 두 박자씩 좌우로 출렁. 뛰지 않습니다.
 * - '울려라 이곳에 Forever' 줄 끝 'For에버! 에버! 에버 에버 에버!': 박자에 맞춰 앞으로 다섯 번 숙이기.
 *   보컬 분리본에서 'ㅔ' 모음(1.5~2.6kHz 대역 비율)이 네 줄(80·112·208·240박) 평균으로 줄 시작 뒤
 *   9 · 11 · 13 · 14 · 15박에 솟고, 음절 시작은 그보다 0.1~0.25박 앞이라 가장 깊이 숙인 순간을 0.2박 앞에 둡니다.
 * - 간주 '(고대 연호)': 어깨동무를 풀고 '고'마다 오른손 주먹을 내밀고 '대'에 당기기. 휴대폰 불빛은 없습니다.
 *   이 영상은 간주 연호가 잘 들리지 않아 '고' 위치는 민족의 아리아(줄 첫 박 기준 짝수 박)와 같게 짝수 박으로 잡았습니다.
 * - '신화 되리라'에서 뒤로 젖혀 다음 줄 '울려'까지 버티고, '울려라'의 '라'(282박, 음높이가 B3→G#3로 바뀌는 곳)에서 풀기.
 * - 마지막 느린 '울려라 이곳에 Forever'는 어깨동무한 채 네 박자씩 천천히 살랑살랑.
 */

type Key = MoveSpec["keys"][number];
type PoseSpec = Key["pose"];

const key = (at: number, pose: PoseSpec, ease?: Key["ease"]): Key => (ease ? { at, pose, ease } : { at, pose });

/** 왼팔은 옆 사람 어깨에, 바깥 팔은 옆으로 뻗은 어깨동무 */
const LINK: PoseSpec = { partner: 1, left: "link", right: "wing" };

/**
 * 두 박자씩 좌우로 출렁입니다. 끝점은 홀수 박(킥)보다 0.1박 앞에 둡니다.
 * 줄 기준 1박(그리고 1+4n박)은 왼쪽, 3+4n박은 오른쪽이라 줄이 바뀌어도 좌우가 이어집니다.
 */
function swayKeys(from: number, to: number): Key[] {
  const keys: Key[] = [];
  for (let beat = from; beat < to; beat += 2) {
    const side = Math.floor((beat - 1) / 2) % 2 === 0 ? -1 : 1;
    keys.push(key(beat - 0.1, { ...LINK, tilt: 7 * side, shift: 0.04 * side, bounce: 0.1, mouth: 0.45 }));
  }
  return keys;
}

// ── 에버! 다섯 번 숙이기 ─────────────────────────────────────────────────────

/** 줄 시작 기준 '에' 음절 박: For-에버(9) 에버(11) 에버(13) 에버(14) 에버(15) */
const EVER_BEATS = [9, 11, 13, 14, 15];
const BOW: PoseSpec = { ...LINK, bend: 46, nod: 14, knee: 0.22, mouth: 1 };
const RISE: PoseSpec = { ...LINK, bend: 4, nod: -2, knee: 0.1, mouth: 0.5 };

/** 'Forever'(8박) 직전에 똑바로 서서, '에'마다 가장 깊이 숙이고 사이에 들어 올립니다. */
function bowKeys(offset: number): Key[] {
  return [
    key(offset + 8, { ...LINK, knee: 0.12, mouth: 0.6 }),
    ...EVER_BEATS.flatMap((beat, index) => {
      const apex = offset + beat - 0.2;
      const next = EVER_BEATS[index + 1];
      if (next === undefined) return [key(apex, BOW, "out"), key(apex + 0.75, { ...LINK, knee: 0.1, mouth: 0.4 })];
      if (next - beat > 1) return [key(apex, BOW, "out"), key(apex + 0.55, RISE), key(offset + next - 0.7, RISE)];
      return [key(apex, BOW, "out"), key(apex + 0.5, RISE)];
    }),
  ];
}

/** '울려라 이곳에 Forever' 한 줄(16박): 1~7박은 출렁, 끝에 에버 다섯 번 */
const everKeys = (offset: number): Key[] => [...swayKeys(offset + 1, offset + 8), ...bowKeys(offset)];

// ── 신화 되리라: 뒤로 젖히기 ─────────────────────────────────────────────────

const ARCH: PoseSpec = { ...LINK, bend: -36, nod: -22, knee: 0.06, mouth: 0.9 };

// ── 간주 '고대!' 주먹 ────────────────────────────────────────────────────────

/** '고'에 오른손 주먹을 위로 내밀고, '대'에 팔꿈치를 당깁니다. 민족의 아리아처럼 왼손은 내려 둡니다. */
const GO: PoseSpec = { right: "punch", twist: -12, nod: -8, knee: 0.04, mouth: 1 };
const DAE: PoseSpec = { right: "cock", twist: -4, knee: 0.2, mouth: 0.6 };
const READY: PoseSpec = { right: "cock", twist: -4, knee: 0.16, mouth: 0.3 };

/** 간주 시작 기준 '고' 박: 2, 4, … 58 (곡 130~186박) */
const GO_BEATS = Array.from({ length: 29 }, (_, index) => 2 + index * 2);

function godaeKeys(): Key[] {
  return GO_BEATS.flatMap((beat, index) => {
    const keys = [key(beat - 0.12, GO, "out"), key(beat + 0.95, DAE)];
    if (index < GO_BEATS.length - 1) keys.push(key(beat + 1.45, READY));
    return keys;
  });
}

export const choreo: SongChoreo = {
  songId: "korea-university-forever",
  basis: "2024 합동응원OT 영상과 고려대 응원단 응원 OT를 바탕으로, 실제 응원 방식에 맞게 다듬은 동작이에요.",
  references: [
    { label: "2024 고려대/연세대 합동응원OT FOREVER (디카츄의 사진창고, 싱크 기준)", url: "https://www.youtube.com/watch?v=ue2aWHrw4d8" },
    { label: "2026 고려대 신입생 응원OT - FOREVER 곡 교육 2:11~3:55 (디카츄의 사진창고)", url: "https://www.youtube.com/watch?v=JMVq-f9d1lE&t=131" },
    { label: "고려대학교 응원단 온라인 응원 OT - Forever (2020, 곡 구성·선율 기준)", url: "https://www.youtube.com/watch?v=GxSU75-9n4M" },
    { label: "2026 입실렌티 3부 FOREVER (디카츄의 사진창고)", url: "https://www.youtube.com/watch?v=0I68AUpqaqc&t=586" },
    { label: "2023 입실렌티 3부 Forever (Cheerss 치얼쓰)", url: "https://www.youtube.com/watch?v=LhvXKRLd3As" },
    { label: "나무위키 고려대학교/응원가/2000년대 - Forever 응원 콜", url: "https://namu.wiki/w/%EA%B3%A0%EB%A0%A4%EB%8C%80%ED%95%99%EA%B5%90/%EC%9D%91%EC%9B%90%EA%B0%80/2000%EB%85%84%EB%8C%80" },
  ],
  sync: {
    videoId: "ue2aWHrw4d8",
    beat0: 45.245,
    beatSeconds: 0.4105,
    anchors: [
      { beat: 0, seconds: 45.245 },
      { beat: 16, seconds: 51.86 },
      { beat: 32, seconds: 58.408 },
      { beat: 48, seconds: 65.007 },
      { beat: 64, seconds: 71.493 },
      { beat: 80, seconds: 77.964 },
      { beat: 96, seconds: 84.496 },
      { beat: 112, seconds: 91.019 },
      { beat: 128, seconds: 97.529 },
      { beat: 144, seconds: 104.113 },
      { beat: 160, seconds: 110.648 },
      { beat: 176, seconds: 117.225 },
      { beat: 192, seconds: 123.818 },
      { beat: 208, seconds: 130.369 },
      { beat: 224, seconds: 136.932 },
      { beat: 240, seconds: 143.651 },
      { beat: 248, seconds: 146.945 },
      { beat: 256, seconds: 150.133 },
      { beat: 272, seconds: 156.77 },
      { beat: 288, seconds: 163.293 },
      { beat: 296, seconds: 166.584 },
      { beat: 304, seconds: 169.733 },
      { beat: 308, seconds: 171.332 },
      { beat: 312, seconds: 173.026 },
      { beat: 316, seconds: 174.811 },
      { beat: 320, seconds: 176.604 },
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "forever-sway" },
    // 구음 2절(32박~)까지 포함합니다. 중간 '어깨동무!' '자, 뛰어!' 콜이 있어도 출렁만 합니다.
    { line: 1, beat: 16, move: "forever-sway-48" },
    { line: 3, beat: 64, move: "forever-sway" },
    // '울려라' + 반복 '우리의 함성은' + '울려라'
    { line: 4, beat: 80, move: "forever-ever-x2" },
    // 간주(시네마 천국 Love Theme) 64박
    { line: 6, beat: 128, move: "forever-godae" },
    { line: 8, beat: 192, move: "forever-sway" },
    { line: 9, beat: 208, move: "forever-ever-x2" },
    { line: 11, beat: 256, move: "forever-shinhwa" },
    { line: 12, beat: 280, move: "forever-release-ever" },
    { line: 13, beat: 296, move: "forever-finale" },
  ],
  endBeat: 320,
  highlights: [
    { move: "forever-sway", line: 3 },
    { move: "forever-ever", line: 4 },
    { move: "forever-shinhwa", line: 11 },
  ],
};

const SWAY_NAME = "어깨동무 출렁";
const SWAY_SUMMARY = "옆 사람과 어깨동무하고 두 박자씩 왼쪽, 오른쪽으로 출렁여요. Forever는 처음부터 끝까지 이 동작이 기본이에요.";
const EVER_NAME = "에버! 다섯 번 숙이기";

export const moves: MoveSpec[] = [
  {
    id: "forever-sway",
    name: SWAY_NAME,
    summary: SWAY_SUMMARY,
    beats: 16,
    poster: 0.9,
    keys: [key(0, { ...LINK, mouth: 0.4 }), ...swayKeys(1, 16)],
  },
  {
    // 구음 1절 둘째 줄과 구음 2절(48박)
    id: "forever-sway-48",
    name: SWAY_NAME,
    summary: SWAY_SUMMARY,
    beats: 48,
    poster: 0.9,
    keys: swayKeys(1, 48),
  },
  {
    id: "forever-ever",
    name: EVER_NAME,
    summary: "어깨동무하고 출렁이다가 ‘For에버! 에버! 에버 에버 에버!’에 맞춰 앞으로 다섯 번 꾸벅 숙여요. 앞의 두 번은 두 박자 간격, 끝의 세 번은 한 박자 간격이에요.",
    beats: 16,
    poster: 8.8,
    keys: everKeys(0),
  },
  {
    id: "forever-ever-x2",
    name: `${EVER_NAME} (두 번)`,
    summary: "‘울려라 이곳에 Forever’ 끝의 ‘에버!’ 다섯 번에 맞춰 숙이고, 사이의 ‘우리의 함성은’은 출렁, 다시 ‘에버!’ 다섯 번 숙여요.",
    beats: 48,
    poster: 8.8,
    keys: [...everKeys(0), ...swayKeys(17, 32), ...everKeys(32)],
  },
  {
    id: "forever-godae",
    name: "고대! 주먹 내밀기",
    summary: "간주에는 어깨동무를 풀고 ‘고대! 고대!’ 외치며 ‘고’마다 오른손 주먹을 위로 내밀고 ‘대’에 당겨요. 간주가 끝나기 전에 다시 어깨동무해요.",
    beats: 64,
    poster: 2,
    keys: [
      key(0, { ...LINK, knee: 0.1, mouth: 0.4 }),
      key(1.2, READY),
      ...godaeKeys(),
      key(60.2, { ...LINK, knee: 0.1, mouth: 0.4 }),
      key(63.3, { ...LINK, knee: 0.12, mouth: 0.5 }),
    ],
  },
  {
    // 우리의 함성은(0~6) 신(6) 화(7) 되(8) 리(9) 라~(높은 음, 다음 줄 직전까지)
    id: "forever-shinhwa",
    name: "신화 되리라 — 뒤로 젖히기",
    summary: "출렁이다가 ‘신화 되리라’에서 어깨동무한 채 허리를 뒤로 크게 젖히고, 다음 줄 ‘울려’까지 버텨요. ‘울려라’의 ‘라’에서 돌아와요.",
    beats: 24,
    poster: 12,
    keys: [
      ...swayKeys(1, 6),
      key(5.9, { ...LINK, bend: -6, nod: -6, knee: 0.1, mouth: 0.6 }),
      key(7.9, { ...LINK, bend: -22, nod: -14, knee: 0.08, mouth: 0.8 }),
      key(9.6, { ...ARCH, bend: -38, nod: -24, knee: 0.04, mouth: 1 }, "out"),
      key(14, { ...ARCH, bend: -37, mouth: 1 }),
      key(19, { ...ARCH }),
      key(23.6, { ...ARCH }),
    ],
  },
  {
    // 울(0) 려(1) 라(2): '울려'까지 젖힌 채, '라'에서 똑바로. 이어서 출렁과 에버 다섯 번
    id: "forever-release-ever",
    name: `젖힌 채 버티기 → ${EVER_NAME}`,
    summary: "‘울려’까지 뒤로 젖힌 채 버티다가 ‘라’에서 똑바로 돌아오고, 출렁이다가 ‘에버!’ 다섯 번에 맞춰 숙여요.",
    beats: 16,
    poster: 0.5,
    keys: [
      key(0, ARCH),
      key(1.1, { ...ARCH, bend: -34, nod: -20 }),
      key(1.9, { ...LINK, knee: 0.1, mouth: 0.6 }),
      ...swayKeys(3, 8),
      ...bowKeys(0),
    ],
  },
  {
    // 느려진 마지막 줄: 울(0) 려(1.5) 이(5.75) 곳~(7~13.5) For(13.75) e(15.75) ver~(16.5~21.75)
    id: "forever-finale",
    name: "마지막 느린 출렁",
    summary: "느려진 마지막 ‘울려라 이곳에 Forever’는 어깨동무한 채 네 박자씩 천천히, 살랑살랑 좌우로 흔들어요.",
    beats: 24,
    poster: 2.9,
    keys: [
      key(0, { ...LINK, knee: 0.08, mouth: 0.5 }),
      ...[2.9, 6.9, 10.9, 14.9, 18.9].map((at, index) => {
        const side = index % 2 === 0 ? -1 : 1;
        return key(at, { ...LINK, tilt: 4.5 * side, shift: 0.025 * side, bounce: 0.04, mouth: 0.5 });
      }),
      key(22.9, { ...LINK, knee: 0.06, mouth: 0.4 }),
    ],
  },
];
