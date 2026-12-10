import type { ArmPose, MoveSpec, PoseSpec, SongChoreo } from "../engine";

/**
 * 민족의 아리아 동작표
 *
 * 박자: 2023 입실렌티 현장 영상(NyGY9kQzO04)의 밴드 박자를 분석해 맞췄습니다. 0번 박 = 첫 소절 '타' (219.38초).
 * - 1절 벌스는 느린 반주(약 131BPM)라 한 줄이 16박, 후렴과 2절은 약 145BPM입니다. 구간마다 기준점을 두었습니다.
 * - 1절 벌스 뒤 밴드가 멈추는 구간(248.7~265.3초, 진행 멘트)은 가사 줄이 없어 40박으로 잡고 3번 줄 동작에 넣었습니다.
 * - 2절 후렴 첫 두 줄(311.7~325초)은 무반주 떼창입니다. 박이 없어 앞뒤 밴드 박자 사이를 직선으로 이었습니다.
 *
 * 동작 (사용자 검토 반영):
 * - 벌스: 오른손 하나만, 앞으로 뻗어 앞에서 올립니다. 길게 끄는 음절(자유~, 정의~, 진리~, 힘으로~)에 정점, 내리며 손을 가슴에.
 *   올리기 전 대기 자세는 팔을 편하게 내리고 무릎을 굽히지 않습니다(앞으로 내밀고 웅크리면 엉거주춤해 보입니다).
 *   옆 사람들과 손을 가운데로 모았다가 올리는 방식도 있어 카드로 따로 보여 줍니다(aria-rise-together).
 * - 후렴: 어깨동무한 채 2박마다 앞으로 숙였다 듭니다. '자 지 차 고 / 자 포 그 대 / 조 국 원 한 / 고 동 라 (쉼)',
 *   두 줄(32박)에 16번. 음절은 보컬 분리본 onset으로 짝수 박(줄 시작 0, 2, 4…)에 오는 것을 확인했습니다.
 *   영상 관중 와이드 샷(272초 무렵)에서도 어깨동무한 줄이 함께 숙이는 모습이 보입니다.
 * - 2절 후렴 무반주 두 줄: 숙이지 않고 어깨동무한 채 선 자리에서 좌우로 가볍게 흔듭니다(2박마다 한쪽).
 * - 간주 '고대' 연호: '고'에만 오른 주먹을 내밉니다. 모음 스펙트럼(ㅗ/ㅐ)으로 '고'가 168, 170 …박(짝수)에 오는 것을 확인했고,
 *   검토에 따라 182박까지 8번 합니다.
 * - 숙이기 정점은 음절 박에 맞춥니다(앞당기면 빨라 보인다는 검토 반영). 노래가 끝나면 따로 손을 들지 않습니다.
 */
export const choreo: SongChoreo = {
  songId: "korea-university-minjogui-aria",
  basis: "2023 입실렌티 현장 영상(관중·응원단장)과 고려대 응원단 온라인 응원 OT를 보고 정리한 동작이에요.",
  references: [
    { label: "고려대학교 응원단 온라인 응원 OT - 민족의 아리아", url: "https://www.youtube.com/watch?v=85QCIqfj3Ew" },
    { label: "[2023 입실렌티] 민족의 아리아 떼창 (디카츄, 같은 공연 다른 카메라)", url: "https://www.youtube.com/watch?v=blzXqmXZntY" },
    { label: "[2026 합동응원전] 민족의 아리아 (디카츄, 가사 자막)", url: "https://www.youtube.com/watch?v=v4mp82NpLyk&t=163" },
    { label: "[음원] 고려대학교 응원가 - 민족의 아리아 (곡 구성 확인용)", url: "https://www.youtube.com/watch?v=wpRywAyeZkY" },
  ],
  sync: {
    videoId: "NyGY9kQzO04",
    beat0: 219.381,
    beatSeconds: 0.4142,
    anchors: [
      { beat: 0, seconds: 219.381 }, // 1절 '타오르는 자유'
      { beat: 16, seconds: 226.858 }, // '나아가는 정의'
      { beat: 32, seconds: 234.102 }, // '솟구치는 진리'
      { beat: 48, seconds: 241.3 }, // '민족의 힘으로'
      { beat: 64, seconds: 248.661 }, // 벌스 끝, 반주 멈춤(진행 멘트)
      { beat: 104, seconds: 265.344 }, // 후렴 '자!'
      { beat: 136, seconds: 278.533 }, // 후렴 둘째 '자!'
      { beat: 168, seconds: 291.791 }, // 간주 '고대!'
      { beat: 184, seconds: 298.525 }, // 2절 '타오르는 자유'
      { beat: 216, seconds: 311.69 }, // 2절 후렴 '자!' (곧 무반주)
      { beat: 248, seconds: 324.972 }, // 반주 다시 들어온 뒤 '자!'
      { beat: 296, seconds: 344.918 }, // 마지막 '되리라' 끝
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "aria-rise" },
    { line: 1, beat: 16, move: "aria-rise" },
    { line: 2, beat: 32, move: "aria-rise-quick" },
    { line: 3, beat: 48, move: "aria-rise-wait", label: "오른손 올리기 → 쉬고 어깨동무 준비" },
    { line: 5, beat: 104, move: "aria-bow", label: "어깨동무 숙이기 · 자 지 차 고 / 자 포 그 대" },
    { line: 6, beat: 120, move: "aria-bow-next", label: "어깨동무 숙이기 · 조 국 원 한 / 고 동 라" },
    { line: 7, beat: 136, move: "aria-bow", label: "어깨동무 숙이기 · 자 지 차 고 / 자 포 그 대" },
    { line: 8, beat: 152, move: "aria-bow-godae", label: "숙이기 → 간주 ‘고’마다 오른 주먹 (8번)" },
    { line: 11, beat: 184, move: "aria-rise-8" },
    { line: 12, beat: 192, move: "aria-rise-8" },
    { line: 13, beat: 200, move: "aria-rise-8-quick" },
    { line: 14, beat: 208, move: "aria-rise-8-link", label: "오른손 올리기 → 어깨동무" },
    { line: 16, beat: 216, move: "aria-sway", label: "무반주 · 어깨동무 좌우" },
    { line: 17, beat: 232, move: "aria-sway-bow", label: "무반주 · 어깨동무 좌우" },
    { line: 18, beat: 248, move: "aria-bow", label: "어깨동무 숙이기 · 자 지 차 고 / 자 포 그 대" },
    { line: 19, beat: 264, move: "aria-bow-next", label: "어깨동무 숙이기 · 조 국 원 한 / 고 동 라" },
    { line: 21, beat: 280, move: "aria-bow-end", label: "어깨동무 숙이기 · 조 국 원 한 / 고 동 라" },
  ],
  endBeat: 300,
  highlights: [
    { move: "aria-rise", line: 0 },
    { move: "aria-bow", line: 5 },
    { move: "aria-bow-godae", line: 8 },
    { move: "aria-rise-together", line: 0 },
  ],
};

// ── 자세 ─────────────────────────────────────────────────────────────────────

type Key = MoveSpec["keys"][number];
const key = (at: number, pose: PoseSpec, ease?: Key["ease"]): Key => ({ at, pose, ...(ease ? { ease } : {}) });
const arm = (upper: ArmPose["upper"], fore: ArmPose["fore"], fist = false): ArmPose => ({ upper, fore, fist });

/** 편 오른손을 높이 올립니다. 앞에서 올라온 그대로 살짝 앞쪽, 머리에 가리지 않게 조금 바깥으로 둡니다. */
const UP = arm([0.45, 1, 0.28], [0.3, 1, 0.2]);
/** 올리기 전에는 팔을 편하게 내려 둡니다(앞으로 내밀면 엉거주춤해 보입니다). */
const READY = "down";
/** 올라가는 중간: 팔을 앞으로 뻗어 가슴 높이 앞에서 올라갑니다. */
const FORWARD = arm([0.22, 0.05, 1], [0.16, 0.5, 0.85]);
/** 편 손을 가슴에 얹습니다. */
const HEART = arm([0.25, -0.75, 0.55], [-0.4, 0.7, 0.55]);

/** 어깨동무: 화면 왼쪽 팔은 옆 사람 어깨에, 오른팔은 반대쪽 옆 사람 쪽으로 쭉 */
const LINK: PoseSpec = { partner: 1, left: "link", right: "wing" };

// ── 벌스: 오른손 올리기 ──────────────────────────────────────────────────────

/**
 * 줄 첫 음절(0박)에 오른손을 내려 두었다가, 앞으로 뻗어 앞에서 올려 길게 끄는 마지막 음절(apex박)에 정점.
 * 키는 음절보다 0.15박 앞에 둡니다. 정점을 holdTo박까지 버티고 heartAt박에 손을 가슴으로.
 * extra에는 양옆 사람과 함께 할 때의 값(crowd)을, gatherUntil에는 손을 가운데에 모아 두는 박을 넣습니다.
 */
function riseKeys(apex: number, holdTo: number, heartAt?: number, extra: PoseSpec = {}, gatherUntil?: number): Key[] {
  const gathering = gatherUntil !== undefined;
  return [
    key(0, { ...extra, ...(gathering ? { gather: 1 } : {}), right: READY, mouth: 0.4 }),
    ...(gathering ? [key(gatherUntil, { ...extra, gather: 1, right: READY, mouth: 0.5 })] : []),
    key((apex + (gatherUntil ?? 0)) * 0.5, { ...extra, right: FORWARD, mouth: 0.5 }),
    key(apex - 0.15, { ...extra, right: UP, knee: 0.03, nod: -10, mouth: 0.8 }, "out"),
    key(holdTo, { ...extra, right: UP, knee: 0.04, nod: -6, mouth: 0.6 }),
    ...(heartAt === undefined ? [] : [key(heartAt, { ...extra, right: HEART, nod: 4, mouth: 0.2 })]),
  ];
}

const RISE_NAME = "오른손 올리기";
const RISE_SUMMARY = "오른손을 앞으로 뻗어 앞에서 올리고, 길게 끄는 끝 음절(자유~·정의~·진리~·힘으로~)에 맞춰 높이 들었다가 내리면서 가슴에 얹어요. 왼손은 내려 둬요.";

// ── 후렴: 어깨동무 숙이기 ────────────────────────────────────────────────────

const bowed = (mouth: number): PoseSpec => ({ ...LINK, bend: 46, nod: 14, knee: 0.22, mouth });
const RISEN: PoseSpec = { ...LINK, bend: 2, nod: -2, knee: 0.08, mouth: 0.35 };

/**
 * 2박마다 음절에 숙였다가 1박 뒤에 듭니다. 가장 깊이 숙인 순간이 음절 박(+0.05)에 오도록,
 * 숙이고 드는 움직임을 고르게(inOut) 나눕니다. (정점을 음절보다 앞에 두면 숙이기가 빨라 보인다는 검토를 반영)
 * shouts: '자!'처럼 크게 외치는 음절의 박
 */
function bowKeys(count: number, shouts: number[]): Key[] {
  return Array.from({ length: count }, (_, index) => index * 2).flatMap((beat) => [
    key(beat + 0.05, bowed(shouts.includes(beat) ? 1 : 0.7)),
    key(beat + 1.05, RISEN),
  ]);
}

const BOW_NAME = "어깨동무 숙이기";
const BOW_SUMMARY = "옆 사람과 어깨동무한 채 음절마다 앞으로 숙였다 들어요. ‘자·지·차·고 / 자·포·그·대 / 조·국·원·한 / 고·동·라·(쉼)’, 두 줄에 16번이에요.";

/** 무반주: 어깨동무한 채 2박마다 왼쪽·오른쪽으로 가볍게 */
const SWAY_LEFT: PoseSpec = { ...LINK, tilt: -6, shift: -0.035, knee: 0.08, mouth: 0.5 };
const SWAY_RIGHT: PoseSpec = { ...LINK, tilt: 6, shift: 0.035, knee: 0.08, mouth: 0.5 };
const swayKeys = (count: number): Key[] => Array.from({ length: count }, (_, index) => key(index * 2, index % 2 === 0 ? SWAY_LEFT : SWAY_RIGHT));

// ── 간주 '고대' 주먹 ─────────────────────────────────────────────────────────

/** '고'에 오른 주먹을 위로 내밀고, '대'에서 어깨 위로 당겨 다음 '고'를 준비합니다. */
function godaeKeys(first: number, count: number): Key[] {
  return Array.from({ length: count }, (_, index) => first + index * 2).flatMap((beat) => [
    key(beat - 0.12, { right: "punch", twist: -8, nod: -8, knee: 0.04, mouth: 1 }, "out"),
    key(beat + 0.45, { right: "punch", twist: -6, nod: -6, knee: 0.06, mouth: 0.7 }),
    key(beat + 1.2, { right: "cock", twist: -2, knee: 0.16, mouth: 0.4 }),
  ]);
}

export const moves: MoveSpec[] = [
  {
    // 1절 '타오르는 자유', '나아가는 정의': 끝 음절 '유'·'의'가 6박에 길게 들어갑니다.
    id: "aria-rise",
    name: RISE_NAME,
    summary: RISE_SUMMARY,
    beats: 16,
    poster: 7,
    keys: riseKeys(6, 9.5, 12.4),
  },
  {
    // 1절 '솟구치는 진리': 앞 소절이 빨라 '리'가 3.3박에 옵니다.
    id: "aria-rise-quick",
    name: RISE_NAME,
    summary: RISE_SUMMARY,
    beats: 16,
    poster: 5,
    keys: riseKeys(3.3, 9.5, 12.4),
  },
  {
    // 1절 '민족의 힘으로'(가장 높은 '으'가 3.7박) + 반주가 멈춘 진행 멘트 40박 + 후렴 첫 '자!'에 숙이기
    id: "aria-rise-wait",
    name: RISE_NAME,
    summary: "‘힘으로~’에 오른손을 올렸다가 내리고, 반주가 멈춘 동안 쉬어요. 후렴 직전에 옆 사람과 어깨동무하고 첫 ‘자!’에 숙여요.",
    beats: 56,
    poster: 5,
    keys: [
      ...riseKeys(3.7, 9.5, 12.4),
      key(17, { knee: 0.06 }),
      key(50, { knee: 0.06 }),
      key(53, { ...LINK, knee: 0.1 }),
      key(55, RISEN),
    ],
  },
  {
    // 2절 벌스(한 줄 8박): 끝 음절이 4박 무렵
    id: "aria-rise-8",
    name: RISE_NAME,
    summary: RISE_SUMMARY,
    beats: 8,
    poster: 4.5,
    keys: riseKeys(3.9, 5.2, 6.5),
  },
  {
    // 2절 '솟구치는 진리': '리'가 2.65박
    id: "aria-rise-8-quick",
    name: RISE_NAME,
    summary: RISE_SUMMARY,
    beats: 8,
    poster: 3.5,
    keys: riseKeys(2.65, 5.2, 6.5),
  },
  {
    // 2절 '민족의 힘으로' 뒤 바로 무반주 후렴이라 마지막 박에 어깨동무합니다.
    id: "aria-rise-8-link",
    name: RISE_NAME,
    summary: "‘힘으로~’에 오른손을 올렸다가, 곧바로 옆 사람과 어깨동무해요.",
    beats: 8,
    poster: 4.5,
    keys: [...riseKeys(3.9, 5), key(6.3, { ...LINK, knee: 0.1 }), key(7.4, { ...LINK, tilt: 2, shift: 0.01, knee: 0.08, mouth: 0.4 })],
  },
  {
    // '자 지축을 박차고 자 포효하라 그대': 0·2·4·6 / 8·10·12·14박
    id: "aria-bow",
    name: BOW_NAME,
    summary: BOW_SUMMARY,
    beats: 16,
    poster: 0,
    keys: bowKeys(8, [0, 8]),
  },
  {
    // '조국의 영원한 고동이 되리라 (쉼)': 0·2·4·6 / 8·10·12·14박
    id: "aria-bow-next",
    name: BOW_NAME,
    summary: BOW_SUMMARY,
    beats: 16,
    poster: 0,
    keys: bowKeys(8, []),
  },
  {
    // '조국의 영원한 고동이 되리라'(16박) 뒤 간주: '고대' 연호의 '고'(16, 18 … 30박, 8번)마다 오른 주먹
    id: "aria-bow-godae",
    name: "숙이기 → ‘고’마다 주먹",
    summary: "‘되리라’까지 어깨동무하고 숙이다가, 간주에서 어깨동무를 풀고 ‘고대’ 연호의 ‘고’마다 오른 주먹을 위로 내밀어요. ‘대’에서는 당겨요.",
    beats: 32,
    poster: 18,
    keys: [
      ...bowKeys(8, []),
      key(15.3, { right: "cock", knee: 0.14, mouth: 0.4 }),
      // 마지막 8번째 '고'(30박) 뒤에는 당기지 않고 그대로 2절 벌스로 넘어갑니다.
      ...godaeKeys(16, 8).slice(0, -1),
    ],
  },
  {
    // 무반주 '자 지축을 박차고 자 포효하라 그대' (16박): 숙이지 않고 좌우로
    id: "aria-sway",
    name: "무반주 · 어깨동무 좌우",
    summary: "반주가 멈추고 다 같이 부를 때는 숙이지 않고, 어깨동무한 채 선 자리에서 2박마다 왼쪽·오른쪽으로 가볍게 흔들어요.",
    beats: 16,
    poster: 0,
    keys: swayKeys(8),
  },
  {
    // 무반주 '조국의 영원한 고동이 되리라' (16박) 뒤 반주가 들어오며 '자!'에 숙이기 시작
    id: "aria-sway-bow",
    name: "무반주 · 어깨동무 좌우",
    summary: "반주가 멈추고 다 같이 부를 때는 숙이지 않고, 어깨동무한 채 선 자리에서 2박마다 왼쪽·오른쪽으로 가볍게 흔들어요. 반주가 다시 들어오는 ‘자!’부터 숙여요.",
    beats: 16,
    poster: 0,
    keys: [...swayKeys(8), key(15, { ...RISEN, mouth: 0.5 })],
  },
  {
    // 마지막 '조국의 영원한 고동이 되리라~ (쉼)'까지 숙이고, 노래가 끝나면 어깨동무를 풀고 섭니다.
    id: "aria-bow-end",
    name: BOW_NAME,
    summary: "마지막 ‘조국의 영원한 고동이 되리라~’까지 어깨동무하고 숙이고, 노래가 끝나면 어깨동무를 풀어요.",
    beats: 20,
    poster: 0,
    keys: [...bowKeys(8, []), key(16.5, { ...LINK, knee: 0.08, mouth: 0.3 }), key(18.5, { mouth: 0 })],
  },
  {
    // 카드 전용: 옆 사람들과 손을 가운데로 모았다가 올리는 방식. 어느 줄에서 하는지 확인되면 동작표에 넣습니다.
    id: "aria-rise-together",
    name: "함께 모아 올리기",
    summary: "벌스에서 이렇게도 해요. 옆 사람들과 오른손을 가슴 앞 한가운데로 모았다가, 끝 음절에 맞춰 각자 높이 올려요.",
    beats: 16,
    poster: 1,
    keys: riseKeys(6, 9.5, 12.4, { crowd: 1 }, 2.4),
  },
];
