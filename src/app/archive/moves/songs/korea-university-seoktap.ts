import type { ArmPose, MoveSpec, PoseSpec, SongChoreo } from "../engine";

/**
 * 석탑 동작표 (시안)
 *
 * 박자: 2025 합동응원OT 3부 현장 영상(밴드 라이브)을 박자 분석해 약 148BPM(한 박 0.405초)으로 맞췄습니다.
 * 라이브라 템포가 145~151BPM 사이로 흔들려 16박마다 기준점을 두었습니다(검출한 박 대비 최대 0.045초, 중앙값 0.008초).
 * 0번 박 = 1절 첫 마디(‘하늘을’ 바로 앞 정박, 영상 427.70초). 한 줄은 16박이고 ‘은은한 너의 모습’ 줄만 꼬리
 * ‘빠밤 빰빰’ 4박이 붙어 20박, ‘아- 들려온다’ 줄은 28박입니다.
 * 현장 순서는 전주 → 1절 → 1절 반복 → 2절 → (1절 → 1절 반복 → 2절)을 한 번 더 하고 끝납니다(561초).
 * 반복 구간은 같은 가사 줄을 다시 가리켜 같은 동작을 그대로 반복합니다.
 *
 * 동작은 고려대 응원단 ‘곡교육(학우동작 ver.)’ 영상을 박자에 맞춰 반 박 간격으로 보고 정리했습니다.
 * 이 영상은 같은 음원을 틀어 현장 영상과 박 번호가 그대로 맞습니다. 2020 온라인 응원OT와 현장 영상으로 교차 확인했습니다.
 * - ‘하늘을 향해 … 거대한 돌덩이’ / ‘이름 모를 … 흘러내리네’: 한 팔 사선 → 다른 팔 옆 → V → 머리 위 탑 → 위·옆 번갈아
 * - ‘은은한 너의 모습’: 주먹 모아 살랑 → 머리 위로 → 마지막 V
 * - 2절 ‘바람이 놀다간’ · ‘석공의 땀이’: 손 모으고 박마다 숙였다 펴기(헤드뱅)
 * - ‘들려온다(고대!)’: 웅크려 몸 돌렸다가 주먹 위로 찌르기 세 번
 */

type Vec = [number, number, number];
const arm = (upper: Vec, fore: Vec, fist = false): ArmPose => ({ upper, fore, fist });

/** 사선 위로 쭉, 손바닥 편 채 */
const DIAG = arm([0.62, 0.85, 0.1], [0.55, 0.95, 0.05]);
/** 옆으로 수평 */
const SIDE = arm([1, 0.05, 0.05], [1, 0.12, 0.06]);
/** V자로 활짝 */
const OPEN_V = arm([0.75, 0.7, 0.08], [0.72, 0.8, 0.05]);
/** 두 팔 위로 Y자, 손은 머리 위에서 벌림 */
const UP = arm([0.6, 0.9, 0.05], [0.5, 1, 0.03]);
/** 머리 위에서 두 손을 모아 탑 모양. 팔이 짧아 손이 머리 위 양쪽 모서리에서 모입니다. */
const TOWER = arm([0.55, 0.9, 0.06], [-0.12, 1, 0.05]);
/** 팔꿈치 벌려 주먹을 머리 위로 */
const FIST_HIGH = arm([0.95, 0.45, 0.12], [-0.1, 1, 0.1], true);
/** 두 손을 아래 앞에서 맞잡음 */
const CLASP = arm([0.12, -1, 0.35], [-0.55, -0.45, 0.65]);
/** 아래 바깥으로 쭉 */
const LOW_OUT = arm([0.7, -0.75, 0.08], [0.75, -0.7, 0.08]);

type Key = { at: number; pose: PoseSpec; ease?: "inOut" | "out" | "in" | "linear" };
const key = (at: number, pose: PoseSpec, ease?: Key["ease"]): Key => ({ at, pose, ...(ease ? { ease } : {}) });

const READY: PoseSpec = { left: "chest", right: "chest", bounce: 0.08 };

/** 탑 다음 박부터 옆(from)·위(from+1)를 박마다 번갈아 */
const upSide = (from: number, to: number): Key[] => {
  const keys: Key[] = [];
  for (let beat = from; beat <= to; beat += 1) {
    const up = (beat - from) % 2 === 1;
    keys.push(key(beat - 0.15, up ? { left: UP, right: UP, nod: -6, bounce: 0.06, mouth: 0.6 } : { left: SIDE, right: SIDE, bounce: 0.06, mouth: 0.4 }));
  }
  return keys;
};

/** 손 모으고 박마다 숙였다 펴기. 정점(가장 깊이 숙인 순간)이 박보다 0.1박 앞에 옵니다. */
const bangKeys = (from: number, to: number, depth = 1): Key[] => {
  const keys: Key[] = [];
  for (let beat = from; beat < to; beat += 1) {
    const down = Math.max(0, beat - 0.1);
    keys.push(key(down, { left: CLASP, right: CLASP, bend: 26 * depth, nod: 18 * depth, knee: 0.32, mouth: 0.5 }, "out"));
    keys.push(key(beat + 0.45, { left: CLASP, right: CLASP, bend: 2, nod: -4, knee: 0.08, mouth: 0.2 }));
  }
  return keys;
};

/** 웅크리며 몸을 크게 돌렸다가(현장에선 한 바퀴) 주먹을 찌를 준비 */
const windUp = (at: number): Key[] => [
  key(at, { left: SIDE, right: LOW_OUT, twist: -38, knee: 0.3, bend: 10 }),
  key(at + 0.9, { left: "chest", right: "chest", twist: 22, knee: 0.45, bend: 22, nod: 10, mouth: 1 }),
  key(at + 1.5, { left: "cock", right: "chest", twist: 6, knee: 0.3, bend: 8 }),
];

const PUNCH_UP: PoseSpec = { left: "punch", right: LOW_OUT, nod: -10, tilt: -3, lift: 0.04, knee: 0.14, mouth: 1 };

export const moves: MoveSpec[] = [
  {
    // 하(0.5)늘을 향(2)해 불쑥 솟아오른 거대한 돌덩이 (돌덩이!)
    id: "seoktap-tower",
    name: "사선 → 탑 쌓기",
    summary: "‘향해’에 한 팔을 사선 위로 뻗고, 다른 팔을 옆·V로 올려 머리 위에서 손을 모아 탑을 만든 뒤 위·옆을 박마다 번갈아요.",
    beats: 16,
    poster: 7.9,
    keys: [
      key(0, READY),
      key(0.9, { ...READY, knee: 0.14, mouth: 0.4 }),
      key(1.8, { left: DIAG, right: "down", tilt: -3, nod: -8, mouth: 1 }, "out"),
      key(4.8, { left: DIAG, right: "down", tilt: -3, nod: -4, mouth: 0.6 }),
      key(5.85, { left: DIAG, right: SIDE, mouth: 0.6 }),
      key(6.85, { left: OPEN_V, right: OPEN_V, nod: -4, mouth: 0.8 }),
      key(7.8, { left: TOWER, right: TOWER, nod: -10, lift: 0.03, mouth: 1 }, "out"),
      ...upSide(9, 13),
      key(13.85, { left: TOWER, right: TOWER, nod: -10, lift: 0.03, mouth: 1 }, "out"),
      key(14.6, { left: OPEN_V, right: OPEN_V, mouth: 0.4 }),
      key(15.45, READY),
    ],
  },
  {
    // 은(0)은한 너의 모습~ (아 너의 모습) 은(8)은한 너의 모습~ (너의 모습~ 빠밤 빰빰)
    id: "seoktap-eunhan",
    name: "살랑 → 주먹 머리 위 → V",
    summary: "주먹을 가슴 앞에 모으고 두 박씩 살랑이다가 ‘모습~’에서 주먹을 머리 위로 올려요. 두 번째는 그대로 V로 활짝 펴서 ‘빠밤 빰빰’까지 버텨요.",
    beats: 20,
    poster: 15.5,
    keys: [
      key(0, { left: "chest", right: "chest", tilt: -5, shift: -0.03, bounce: 0.1, mouth: 0.6 }),
      key(2, { left: "chest", right: "chest", tilt: 5, shift: 0.03, bounce: 0.1, mouth: 0.6 }),
      key(4, { left: "chest", right: "chest", tilt: -5, shift: -0.03, bounce: 0.1, mouth: 0.6 }),
      key(5.85, { left: FIST_HIGH, right: FIST_HIGH, nod: -8, mouth: 1 }, "out"),
      key(6.6, { left: FIST_HIGH, right: FIST_HIGH, nod: -6, mouth: 0.7 }),
      key(7.6, { left: "chest", right: "chest", bounce: 0.1, mouth: 0.4 }),
      key(9.9, { left: "chest", right: "chest", tilt: 5, shift: 0.03, bounce: 0.1, mouth: 0.6 }),
      key(11.9, { left: "chest", right: "chest", tilt: -5, shift: -0.03, bounce: 0.1, mouth: 0.6 }),
      key(13.35, { left: FIST_HIGH, right: FIST_HIGH, nod: -8, mouth: 1 }, "out"),
      key(14.85, { left: OPEN_V, right: OPEN_V, nod: -10, lift: 0.02, mouth: 1 }, "out"),
      key(16.9, { left: OPEN_V, right: OPEN_V, nod: -6, bounce: 0.12, mouth: 0.8 }),
      key(18.6, { left: OPEN_V, right: OPEN_V, nod: -4, bounce: 0.12, mouth: 0.6 }),
      key(19.6, READY),
    ],
  },
  {
    // 바(-0.5)람이 놀(2)다간 … / 석(-0.5)공의 땀(2)이 어린 …: 박마다 숙였다 펴기
    id: "seoktap-bang",
    name: "손 모으고 헤드뱅",
    summary: "두 손을 아래 앞에서 맞잡고, 박자마다 무릎을 굽히며 상체와 고개를 숙였다 펴요.",
    beats: 16,
    poster: 3.9,
    keys: bangKeys(0, 16),
  },
  {
    // 아~(0) 들려온다(8) (고대!)(10) 들려온다!(12) (고대!)(14) 들려-온-다!(16)
    id: "seoktap-deullyeo",
    name: "들려온다! 주먹 찌르기",
    summary: "손 모으고 리듬 타다가 웅크리며 몸을 돌리고, ‘들려온다!’마다 주먹을 위로 찔러요. ‘고대!’에서는 주먹을 당겼다가 다시 찌르고, 마지막 ‘들려-온-다!’는 길게 버텨요.",
    beats: 28,
    poster: 8.2,
    keys: [
      ...bangKeys(0, 6, 0.6),
      ...windUp(6.2),
      key(7.85, PUNCH_UP, "out"),
      key(9.6, { ...PUNCH_UP, lift: 0, mouth: 0.6 }),
      key(10.4, { left: "pull", right: "pull", knee: 0.22, nod: -6, mouth: 1 }, "out"),
      key(11.2, { left: "cock", right: "chest", knee: 0.18, mouth: 0.3 }),
      key(11.85, PUNCH_UP, "out"),
      key(13.4, { ...PUNCH_UP, lift: 0, mouth: 0.6 }),
      ...windUp(14.1),
      key(15.85, { ...PUNCH_UP, lift: 0.08, nod: -14 }, "out"),
      key(19, { ...PUNCH_UP, lift: 0, nod: -10, mouth: 0.9 }),
      key(23.5, { ...PUNCH_UP, lift: 0, nod: -6, mouth: 0.5 }),
      key(26.5, { left: "down", right: "down", bounce: 0.06 }),
    ],
  },
];

export const choreo: SongChoreo = {
  songId: "korea-university-seoktap",
  basis: "고려대 응원단 곡교육(학우동작) 영상과 2025 합동응원 현장 영상을 보고 정리한 동작이에요.",
  references: [
    { label: "고려대학교 응원단 곡교육 (학우동작 ver.) 2021 — 석탑 1:39~", url: "https://www.youtube.com/watch?v=Jgr4K6if3Y0&t=99" },
    { label: "석탑 | 고려대학교 응원단 온라인 응원 OT (2020)", url: "https://www.youtube.com/watch?v=1--FIQPdAwo" },
    { label: "[음원] 고려대학교 응원가 - 석탑 - 가사", url: "https://www.youtube.com/watch?v=fj1iLU4df_k" },
  ],
  sync: {
    videoId: "EY_OjeeKpeg",
    beat0: 427.702,
    beatSeconds: 0.407062,
    anchors: [
      { beat: -32, seconds: 414.93 },
      { beat: -16, seconds: 421.36 },
      { beat: 0, seconds: 427.702 },
      { beat: 16, seconds: 434.166 },
      { beat: 32, seconds: 440.62 },
      { beat: 48, seconds: 447.052 },
      { beat: 64, seconds: 453.539 },
      { beat: 80, seconds: 460.04 },
      { beat: 96, seconds: 466.497 },
      { beat: 112, seconds: 473.0 },
      { beat: 128, seconds: 479.581 },
      { beat: 144, seconds: 486.184 },
      { beat: 160, seconds: 492.708 },
      { beat: 176, seconds: 499.224 },
      { beat: 192, seconds: 505.759 },
      { beat: 208, seconds: 512.239 },
      { beat: 224, seconds: 518.778 },
      { beat: 240, seconds: 525.383 },
      { beat: 256, seconds: 531.89 },
      { beat: 272, seconds: 538.423 },
      { beat: 288, seconds: 545.017 },
      { beat: 304, seconds: 551.618 },
      { beat: 320, seconds: 558.205 },
      { beat: 323, seconds: 559.437 },
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "seoktap-tower" },
    { line: 1, beat: 16, move: "seoktap-tower" },
    { line: 2, beat: 32, move: "seoktap-eunhan" },
    // 1절 반복
    { line: 0, beat: 52, move: "seoktap-tower" },
    { line: 1, beat: 68, move: "seoktap-tower" },
    { line: 2, beat: 84, move: "seoktap-eunhan" },
    { line: 5, beat: 104, move: "seoktap-bang" },
    { line: 6, beat: 120, move: "seoktap-bang" },
    { line: 7, beat: 136, move: "seoktap-deullyeo" },
    // 곡 전체 반복(영상 494~561초)
    { line: 0, beat: 164, move: "seoktap-tower" },
    { line: 1, beat: 180, move: "seoktap-tower" },
    { line: 2, beat: 196, move: "seoktap-eunhan" },
    { line: 0, beat: 216, move: "seoktap-tower" },
    { line: 1, beat: 232, move: "seoktap-tower" },
    { line: 2, beat: 248, move: "seoktap-eunhan" },
    { line: 5, beat: 268, move: "seoktap-bang" },
    { line: 6, beat: 284, move: "seoktap-bang" },
    { line: 7, beat: 300, move: "seoktap-deullyeo" },
  ],
  endBeat: 328,
  highlights: [
    { move: "seoktap-tower", line: 0 },
    { move: "seoktap-deullyeo", line: 7 },
    { move: "seoktap-bang", line: 5 },
  ],
};
