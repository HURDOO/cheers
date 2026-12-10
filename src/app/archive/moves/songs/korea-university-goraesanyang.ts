import type { ArmPose, MoveSpec, PoseSpec, SongChoreo } from "../engine";

/**
 * 고래사냥 동작표 (시안)
 *
 * 박자: 2025 합동응원OT 3부 현장 영상(밴드 라이브)을 박자 분석해 약 145BPM(한 박 0.414초)으로 맞췄습니다.
 * 라이브라 147→142BPM으로 점점 느려져 16박마다 기준점을 두었습니다(직선 대비 최대 0.03초).
 * 0번 박 = 1절 첫 줄 ‘술마시고’(영상 745.00초). 절의 각 줄과 ‘(아 고래…)’는 8박, 후렴은 ‘자 떠나자…’ 16박,
 * ‘삼등 삼등…’ 24박(꼬리 4박 포함)입니다. 현장 순서는 전주 36박 → 1절 → 후렴 → 2절 → 후렴 → 후렴(X2)이고
 * 835초에 끝납니다. 마지막 후렴 반복은 17·18번 줄을 다시 가리켜 같은 동작을 반복합니다.
 *
 * 동작은 고려대 응원단 ‘곡교육(학우동작 ver.)’ 영상을 박자에 맞춰 반 박(필요하면 1/4박) 간격으로 보고 정리했습니다.
 * 이 영상은 같은 음원을 틀어 박 번호를 그대로 옮길 수 있고, 2절은 같은 행사 KODA 영상에서 1절과 같은 동작임을 확인했습니다.
 * - ‘술마시고 노래하고 춤을 춰봐도’: 다리 벌리고 한 팔을 머리 위로 휘감으며 몸을 돌리는 춤(현장에선 두 박마다 한 바퀴)
 * - ‘가슴에는 하나 가득 슬픔 뿐이네’: 한 손 가슴 + 한 팔 사선 → 두 팔 X자 → 다시 사선 → V
 * - ‘(아 고래 …)’: V로 ‘고래’마다 들썩 → 머리 위로 손 모아 고래 물줄기 → 웅크려 몸 돌리기
 * - ‘무엇을 할 것인가 둘러보아도’ / ‘보이는 건 …’: 두 팔을 앞으로 뻗고 몸을 좌우로 크게 돌리기
 * - 후렴: ‘자’에 쪼그려 앉았다가 ‘떠나자!’에 뛰어오르며 V, 이후 머리 위 모으기·V를 박마다 번갈아
 */

type Vec = [number, number, number];
const arm = (upper: Vec, fore: Vec, fist = false): ArmPose => ({ upper, fore, fist });

/** 한 팔을 머리 위로 둥글게 */
const CURVE = arm([0.6, 0.9, 0.05], [0.3, 1, 0.04]);
/** 아래 바깥으로 */
const LOW = arm([0.7, -0.75, 0.1], [0.75, -0.7, 0.1]);
/** 손을 턱 아래 앞으로 모음(돌 때) */
const NEAR_FACE = arm([0.5, -0.6, 0.6], [-0.3, 0.9, 0.3]);
/** 손바닥을 가슴에 */
const HEART = arm([0.3, -0.6, 0.6], [-0.8, 0.5, 0.4]);
/** 두 팔을 가슴 앞에서 X자로 */
const CROSS = arm([0.25, -0.5, 0.7], [-0.9, 0.6, 0.3]);
/** 사선 위 바깥으로 쭉 */
const DIAG = arm([0.75, 0.6, 0.1], [0.75, 0.7, 0.05]);
const OPEN_V = arm([0.75, 0.7, 0.08], [0.72, 0.8, 0.05]);
const HIGH_V = arm([0.6, 0.9, 0.05], [0.5, 1, 0.03]);
/** 머리 위로 두 손을 모음. 팔이 짧아 머리 위 양쪽 모서리에서 모입니다. */
const OVER = arm([0.55, 0.9, 0.06], [-0.12, 1, 0.05]);
/** 두 팔 앞으로 쭉 */
const FORWARD = arm([0.1, 0, 1], [0.1, 0, 1]);
/** 손바닥 펴서 어깨 옆으로 들기 */
const PALMS = arm([0.95, -0.1, 0.25], [0.1, 1, 0.1]);
/** 쪼그려 앉을 때 팔을 무릎 사이로 */
const DOWN_IN = arm([0.25, -1, 0.35], [0.1, -1, 0.45]);

type Key = { at: number; pose: PoseSpec; ease?: "inOut" | "out" | "in" | "linear" };
const key = (at: number, pose: PoseSpec, ease?: Key["ease"]): Key => ({ at, pose, ...(ease ? { ease } : {}) });

const spinUp = (side: "left" | "right"): PoseSpec =>
  side === "left"
    ? { left: CURVE, right: LOW, twist: 28, tilt: -7, shift: 0.03, knee: 0.22, mouth: 0.6 }
    : { left: LOW, right: CURVE, twist: -28, tilt: 7, shift: -0.03, knee: 0.22, mouth: 0.6 };
const turning = (twist: number): PoseSpec => ({ left: NEAR_FACE, right: NEAR_FACE, twist, knee: 0.3 });

const HEART_DIAG: PoseSpec = { left: HEART, right: DIAG, nod: -4, mouth: 0.7 };
const LOOK = (twist: number, knee = 0.22): PoseSpec => ({ left: FORWARD, right: FORWARD, twist, knee, shift: twist > 0 ? 0.02 : -0.02, mouth: 0.5 });
const SQUAT: PoseSpec = { left: DOWN_IN, right: DOWN_IN, knee: 0.75, bend: 35, nod: 15, mouth: 0.3 };

/** 후렴 한 번: 쪼그려(0) → 뛰며 V(1) → 머리 위·V를 박마다 번갈아 → 몸 돌려 휘두르고 다시 쪼그려 앉기 */
function jumpCycle(start: number, length: number, nextSquat = true): Key[] {
  const keys: Key[] = [
    key(start, SQUAT),
    key(start + 0.45, { ...SQUAT, knee: 0.7, bend: 30 }),
    key(start + 0.95, { left: OPEN_V, right: OPEN_V, lift: 0.08, knee: 0, nod: -10, mouth: 1 }, "out"),
  ];
  const swing = start + length - 1.2;
  for (let beat = start + 2; beat < swing; beat += 1) {
    const over = (beat - start) % 2 === 0;
    keys.push(key(beat - 0.1, over ? { left: OVER, right: OVER, nod: -6, knee: 0.1, bounce: 0.08, mouth: 0.8 } : { left: OPEN_V, right: OPEN_V, nod: -6, bounce: 0.08, mouth: 0.8 }));
  }
  keys.push(key(swing, { left: CURVE, right: LOW, twist: 25, knee: 0.3, bend: 8, mouth: 0.5 }));
  if (nextSquat) keys.push(key(start + length - 0.3, { ...SQUAT, knee: 0.6, bend: 26 }));
  return keys;
}

export const moves: MoveSpec[] = [
  {
    // 술(0)마시고 노래(2)하고 춤을(4) 춰봐도(6)
    id: "gorae-spin",
    name: "팔 휘감고 빙글",
    summary: "다리를 벌리고 한 팔을 머리 위로 둥글게 휘감으며 몸을 돌려요. 두 박마다 팔과 방향을 바꿔요.",
    beats: 8,
    poster: 0,
    keys: [
      key(0, spinUp("left")),
      key(0.95, turning(-15)),
      key(1.85, spinUp("right"), "out"),
      key(2.95, turning(15)),
      key(3.85, spinUp("left"), "out"),
      key(4.95, turning(-15)),
      key(5.85, spinUp("right"), "out"),
      key(6.8, turning(0)),
      key(7.75, HEART_DIAG),
    ],
  },
  {
    // 가슴(0)에는 하나(2) 가득(4) 슬픔 뿐(6)이네
    id: "gorae-heart",
    name: "가슴 → X자 → V",
    summary: "한 손은 가슴에, 다른 팔은 사선 위로 뻗어요. 두 팔을 가슴 앞에 X자로 모았다가 다시 사선, 마지막엔 두 팔을 V로 활짝 펴요.",
    beats: 8,
    poster: 0.5,
    keys: [
      key(0, HEART_DIAG),
      key(1.2, { ...HEART_DIAG, mouth: 0.4 }),
      key(1.85, { left: CROSS, right: CROSS, nod: 8, bend: 6, mouth: 0.6 }, "out"),
      key(2.7, { left: CROSS, right: CROSS, nod: 6, bend: 4, mouth: 0.5 }),
      key(3.35, { ...HEART_DIAG, mouth: 0.8 }, "out"),
      key(4.6, HEART_DIAG),
      key(5.35, { left: OPEN_V, right: OPEN_V, nod: -8, mouth: 1 }, "out"),
      key(6.6, { left: OPEN_V, right: OPEN_V, nod: -6, bounce: 0.08, mouth: 0.8 }),
      key(7.6, { left: OPEN_V, right: OPEN_V, nod: -6, mouth: 0.8 }),
    ],
  },
  {
    // 아(0) 고래(1) 아(2) 고래(3) 아(4) 고래고래고래고래(5~7)
    id: "gorae-spout",
    name: "V → 고래 물줄기",
    summary: "두 팔을 V로 벌린 채 ‘고래’마다 더 높이 들썩이고, 이어서 머리 위로 손을 모아 물줄기를 만든 뒤 웅크려 몸을 돌려요.",
    beats: 8,
    poster: 4,
    keys: [
      key(0, { left: OPEN_V, right: OPEN_V, nod: -4, mouth: 1 }),
      key(0.85, { left: HIGH_V, right: HIGH_V, nod: -10, lift: 0.03, mouth: 1 }, "out"),
      key(1.6, { left: OPEN_V, right: OPEN_V, nod: -4, mouth: 0.6 }),
      key(2.85, { left: HIGH_V, right: HIGH_V, nod: -10, lift: 0.03, mouth: 1 }, "out"),
      key(3.85, { left: OVER, right: OVER, nod: -10, lift: 0.04, mouth: 1 }, "out"),
      key(5.3, { left: OVER, right: OVER, nod: -8, mouth: 0.8 }),
      key(6.3, { left: FORWARD, right: FORWARD, twist: -15, knee: 0.35, bend: 15, mouth: 0.4 }),
      key(7.75, LOOK(-40)),
    ],
  },
  {
    // 무엇(0)을 할(2) 것인가(4) 둘러(6)보아도
    id: "gorae-look",
    name: "팔 뻗고 둘러보기",
    summary: "두 팔을 앞으로 뻗어 한쪽을 가리켰다가 반대쪽으로 쓸고, 그대로 몸을 크게 돌려(현장에선 한 바퀴) 다시 처음 쪽을 가리켜요.",
    beats: 8,
    poster: 0,
    keys: [
      key(0, LOOK(-40)),
      key(0.9, LOOK(-32)),
      key(1.85, LOOK(40)),
      key(2.5, { left: NEAR_FACE, right: NEAR_FACE, twist: 65, knee: 0.3, nod: 5 }),
      key(3.3, { left: NEAR_FACE, right: NEAR_FACE, twist: -15, knee: 0.35, nod: 5 }),
      key(3.85, LOOK(-40), "out"),
      key(4.9, LOOK(-32)),
      key(5.85, LOOK(40)),
      key(6.5, { left: NEAR_FACE, right: NEAR_FACE, twist: 65, knee: 0.3, nod: 5 }),
      key(7.3, { left: NEAR_FACE, right: NEAR_FACE, twist: -15, knee: 0.35, nod: 5 }),
      key(7.85, LOOK(-35, 0.32), "out"),
    ],
  },
  {
    // 보이는(0) 건 모두(2) 다 돌아(4) 앉았네(6)
    id: "gorae-turnaway",
    name: "팔 뻗고 좌우로 돌기",
    summary: "다리를 넓게 벌리고 두 팔을 앞으로 뻗은 채 두 박마다 몸을 좌우로 크게 돌려요.",
    beats: 8,
    poster: 0,
    keys: [
      key(0, { ...LOOK(-35, 0.32), tilt: -3, bounce: 0.1 }),
      key(1.85, { ...LOOK(35, 0.32), tilt: 3, bounce: 0.1 }),
      key(3.85, { ...LOOK(-35, 0.32), tilt: -3, bounce: 0.1 }),
      key(5.85, { ...LOOK(35, 0.32), tilt: 3, bounce: 0.1 }),
      key(7.75, { ...LOOK(-35, 0.32), tilt: -3, bounce: 0.1 }),
    ],
  },
  {
    // 아(0) 고래(1) 아(2) 고래(3) 아(4) 고래고래고래고래(5~7) — 다음 줄 후렴 ‘자’에 쪼그려 앉기
    id: "gorae-jazz",
    name: "좌우로 돌다 손바닥 흔들기",
    summary: "두 팔을 앞으로 뻗고 좌우로 한 번씩 돈 뒤, 손바닥을 펴서 어깨 옆으로 들고 박마다 흔들어요. 끝에 팔을 휘두르며 쪼그려 앉을 준비를 해요.",
    beats: 8,
    poster: 4,
    keys: [
      key(0, { ...LOOK(-35, 0.32), tilt: -3 }),
      key(1.85, { ...LOOK(35, 0.32), tilt: 3 }),
      key(3.0, { left: PALMS, right: PALMS, knee: 0.1, mouth: 0.6 }),
      key(3.85, { left: PALMS, right: PALMS, tilt: -4, bounce: 0.15, mouth: 1 }, "out"),
      key(4.85, { left: PALMS, right: PALMS, tilt: 4, bounce: 0.15, mouth: 1 }),
      key(5.85, { left: PALMS, right: PALMS, tilt: -4, bounce: 0.15, mouth: 1 }),
      key(6.6, { left: PALMS, right: PALMS, mouth: 0.6 }),
      key(7.2, { left: CURVE, right: LOW, twist: 20, knee: 0.35, bend: 10 }),
      key(7.7, { ...SQUAT, knee: 0.6, bend: 26 }),
    ],
  },
  {
    // 자(0) 떠나자!(1) (어디로) / 동해(8) 떠나(9)바다로 (어떻게)
    id: "gorae-jump16",
    name: "쪼그렸다 뛰어 V",
    summary: "‘자’에 쪼그려 앉았다가 ‘떠나자!’에 뛰어오르며 두 팔을 V로 펴요. 이어서 머리 위로 손 모으기와 V를 박마다 번갈아 하고, 팔을 휘두르며 다시 쪼그려 앉아요.",
    beats: 16,
    poster: 1,
    keys: [...jumpCycle(0, 8), ...jumpCycle(8, 8)],
  },
  {
    // 삼등(0) 삼등(2) 완행(4) 열차(6) (뭐타고)(8) 기차를(12) 타고(14) … 꼬리 4박
    id: "gorae-jump24",
    name: "쪼그렸다 뛰어 V (길게)",
    summary: "‘자 떠나자’와 같은 동작을 한 번 하고, 두 번째는 머리 위·V를 더 길게 이어 간 뒤 마지막 네 박은 팔을 휘감으며 몸을 돌려요.",
    beats: 24,
    poster: 1,
    keys: [
      ...jumpCycle(0, 8),
      ...jumpCycle(8, 11, false),
      key(18.8, { left: LOW, right: CURVE, twist: -25, knee: 0.3, bend: 8, mouth: 0.5 }),
      key(19.85, spinUp("right"), "out"),
      key(20.9, turning(15)),
      key(21.85, spinUp("left"), "out"),
      key(22.9, turning(-10)),
      key(23.6, { ...spinUp("left"), twist: 18 }),
    ],
  },
];

export const choreo: SongChoreo = {
  songId: "korea-university-goraesanyang",
  basis: "고려대 응원단 곡교육(학우동작) 영상과 2025 합동응원 현장 영상을 보고 정리한 동작이에요.",
  references: [
    { label: "고려대학교 응원단 곡교육 (학우동작 ver.) 2021 — 고래사냥 2:43~", url: "https://www.youtube.com/watch?v=Jgr4K6if3Y0&t=163" },
    { label: "2025.03.14 합동 응원OT [고래사냥(KU)] (KODA, 같은 행사 다른 카메라)", url: "https://www.youtube.com/watch?v=-n6e9Eoxv_E" },
    { label: "고래사냥 | 고려대학교 응원단 온라인 응원 OT (2020)", url: "https://www.youtube.com/watch?v=xXxzgjWz1zI" },
    { label: "[음원] 고려대학교 응원가 - 고래사냥 - 가사", url: "https://www.youtube.com/watch?v=oJmh9oPvBag" },
  ],
  sync: {
    videoId: "EY_OjeeKpeg",
    beat0: 744.999,
    beatSeconds: 0.415157,
    anchors: [
      { beat: -32, seconds: 731.928 },
      { beat: -16, seconds: 738.463 },
      { beat: 0, seconds: 744.999 },
      { beat: 16, seconds: 751.58 },
      { beat: 32, seconds: 758.174 },
      { beat: 48, seconds: 764.78 },
      { beat: 64, seconds: 771.421 },
      { beat: 80, seconds: 778.107 },
      { beat: 96, seconds: 784.734 },
      { beat: 112, seconds: 791.386 },
      { beat: 128, seconds: 798.014 },
      { beat: 144, seconds: 804.684 },
      { beat: 160, seconds: 811.375 },
      { beat: 176, seconds: 818.09 },
      { beat: 192, seconds: 824.815 },
      { beat: 208, seconds: 831.553 },
      { beat: 214, seconds: 834.057 },
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "gorae-spin" },
    { line: 1, beat: 8, move: "gorae-heart" },
    { line: 2, beat: 16, move: "gorae-spout" },
    { line: 3, beat: 24, move: "gorae-look" },
    { line: 4, beat: 32, move: "gorae-turnaway" },
    { line: 5, beat: 40, move: "gorae-jazz" },
    { line: 7, beat: 48, move: "gorae-jump16" },
    { line: 8, beat: 64, move: "gorae-jump24" },
    { line: 10, beat: 88, move: "gorae-spin" },
    { line: 11, beat: 96, move: "gorae-heart" },
    { line: 12, beat: 104, move: "gorae-spout" },
    { line: 13, beat: 112, move: "gorae-look" },
    { line: 14, beat: 120, move: "gorae-turnaway" },
    { line: 15, beat: 128, move: "gorae-jazz" },
    { line: 17, beat: 136, move: "gorae-jump16" },
    { line: 18, beat: 152, move: "gorae-jump24" },
    // 마지막 후렴 반복(X2, 영상 818~835초)
    { line: 17, beat: 176, move: "gorae-jump16" },
    { line: 18, beat: 192, move: "gorae-jump24" },
  ],
  endBeat: 216,
  highlights: [
    { move: "gorae-jump16", line: 7 },
    { move: "gorae-heart", line: 1 },
    { move: "gorae-spout", line: 2 },
  ],
};
