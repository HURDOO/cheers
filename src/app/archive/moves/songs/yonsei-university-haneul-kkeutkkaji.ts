import type { ArmPose, Ease, MoveSpec, PoseSpec, SongChoreo, Vec3 } from "../engine";

/**
 * 하늘 끝까지 동작표 (학우 동작 기준)
 *
 * 박자: 2022 합동응원 현장 영상(epthGnKmHCU)의 밴드 음원을 박자 분석했습니다. 평균 약 139BPM이지만
 * 2절 '피어나라'(조용해지는 부분)에서 약 129BPM까지 느려져 기준점을 26개 두었습니다(추적한 박과 0.035초 안쪽).
 * 0번 박 = 470.70초(첫 '오오오오'). 가사 줄은 공식 음원(아카라카TV)과 박 단위로 맞춰 옮겼고,
 * 영상 자막 시각과 0~1박 안에서 맞습니다(자막: 아카라카 515.5초, 아라칭 518.5초, 랄랄라 522.0초, 헤이 연세 야 525.5초).
 *
 * 동작(사용자 검토): 무대 위 응원단 안무가 아니라 학우들이 하는 동작입니다.
 * - 곡 전체: 어깨동무하고 좌우로 출렁. 못갖춘마디라 '피어'는 여린박이고 '나'(줄 시작 4k박)에서 오른쪽으로 갑니다.
 *   '피어(나)라 (그)대(여)' → 오른쪽(4k) · 왼쪽(4k+2) · 오른쪽(4k+4).
 * - 맨 처음 '오오오'(0~40박)는 두 배 느리게, 한쪽에 4박씩(8k박 오른쪽, 8k+4박 왼쪽). '피어나라'부터 다시 2박씩.
 * - 마지막 '하늘 끝까지'(232박~)는 '하·늘·끝·까·지' 한 글자(2박)마다 오른쪽·왼쪽·오른쪽·왼쪽·오른쪽,
 *   남은 박에 왼쪽·오른쪽·왼쪽 하고 끝납니다. 보컬 음높이로 '하' 232, '늘' 234, '끝' 236, '까' 238, '지' 240박 무렵을 확인했습니다.
 * - '아카라카': 어깨동무를 풀고 단장 선창(104~107박)을 들은 뒤 후창(108~111박)에서 오른손을 들어 올리며 크게 외칩니다.
 *   현장 보컬 분리본에서 후창 음절이 108.2, 109.2, 110.2, 111.2박에 잡힙니다(관중은 박보다 0.2박쯤 늦게 들어감).
 * - 교호 8단어(아라칭 / 아라쵸 / 아라칭칭 / 쵸쵸쵸 / 랄랄라 / 시스붐바 / 연세선수 / 라플라): 한 단어에 오른손을 한 번씩 뻗습니다.
 *   보컬 세기가 112, 114, 116, 118, 120, 124박 정각에 끊기고 0.2박 뒤 다시 커져 단어가 2박마다 정박에 시작합니다.
 *   (122박 '시스'는 마찰음이라 약하고 '붐'이 123.2박에 잡힙니다.) 뻗은 정점은 단어 첫 박보다 0.1박 앞.
 * - '헤이 연세 야': '헤이 연'(128~129박)까지 오른손 한 번, '세'(129.4박 무렵)에서 두 팔을 아래로 내리고 살짝 웅크렸다가,
 *   '야'(131박, 보컬이 131.1박에 다시 커짐)에서 두 손을 번쩍 듭니다. 128.1~129.8박 연속 → 130~131박 잠잠 → 131.1박 '야'.
 * - 2절 '오오오'(136~165박): 어깨동무한 채 박마다 제자리 점프(정박에 착지). 166~167박은 노래가 멈춰 서서 숨을 고릅니다.
 * - 오오오가 끝나면 다시 어깨동무 출렁, 마지막 '하늘 끝까지'까지 같습니다.
 * - 반복분 '하늘 끝까지 (X2)'는 5~8번(2절 20~23번) 줄을 다시 가리키는 entry로 적었습니다.
 */

const arm = (upper: Vec3, fore: Vec3, fist = false): ArmPose => ({ upper, fore, fist });

/** '세'에서 두 주먹을 아래로 내립니다. */
const DOWN_FIST = arm([0.32, -1, 0.14], [0.22, -1, 0.2], true);

type Key = MoveSpec["keys"][number];
const k = (at: number, pose: PoseSpec, ease?: Ease): Key => (ease ? { at, pose, ease } : { at, pose });

// ── 어깨동무 출렁 ────────────────────────────────────────────────────────────

/** 공용 'link-sway'와 같은 값: 화면 왼쪽 팔은 옆 사람 어깨에, 오른팔은 반대쪽 옆 사람 쪽으로 쭉 */
const LINKED: PoseSpec = { partner: 1, left: "link", right: "wing", bounce: 0.1 };
const SWAY_LEFT: PoseSpec = { ...LINKED, tilt: -7, shift: -0.04 };
const SWAY_RIGHT: PoseSpec = { ...LINKED, tilt: 7, shift: 0.04 };

/**
 * 0박에 오른쪽(first)부터 every박마다 좌우를 번갈아 갑니다.
 * 줄은 모두 4의 배수 박('나'·'승'·'하' 같은 센박)에서 시작하므로 줄이 바뀌어도 좌우 순서가 이어집니다.
 */
const swayKeys = (beats: number, { every = 2, first = "right", mouth = 0.6, bounce = 0.1 }: { every?: number; first?: "right" | "left"; mouth?: number; bounce?: number } = {}): Key[] =>
  Array.from({ length: Math.ceil(beats / every) }, (_, index) => {
    const right = (index % 2 === 0) === (first === "right");
    return k(index * every, { ...(right ? SWAY_RIGHT : SWAY_LEFT), bounce, mouth });
  });

const SWAY_NAME = "어깨동무 출렁";
const SWAY_SUMMARY = "옆 사람과 어깨동무하고, 바깥 팔은 옆으로 쭉 뻗은 채 두 박자씩 좌우로 출렁여요. ‘피어나라’의 ‘나’에서 오른쪽으로 가요.";
const SLOW_NAME = "어깨동무 출렁 (느리게)";
const SLOW_SUMMARY = "맨 처음 ‘오오오’는 어깨동무한 채 네 박자씩 느리게 좌우로 출렁여요. ‘피어나라’부터는 두 박자씩이에요.";

// ── 교호: 한 단어에 오른손 한 번 ─────────────────────────────────────────────

const PUNCH: PoseSpec = { right: "punch", twist: -10, nod: -8, bounce: 0.08, mouth: 1 };
const HOLD: PoseSpec = { right: "punch", twist: -8, nod: -6, bounce: 0.08, mouth: 0.8 };
const COCK: PoseSpec = { right: "cock", twist: -4, bounce: 0.08, mouth: 0.5 };

/**
 * 8박에 단어 넷(0·2·4·6박). 0박 단어의 정점은 앞 줄 동작 끝(-0.1박)에 이미 와 있어 0박에는 뻗은 채입니다.
 * 이 줄 끝(7.9박)에서 다음 줄 첫 단어를 미리 뻗습니다.
 */
const chantKeys = (): Key[] => [
  k(0, PUNCH),
  ...[0, 2, 4, 6].flatMap((word) => [
    ...(word === 0 ? [] : [k(word - 0.1, PUNCH, "out")]),
    k(word + 0.55, HOLD),
    k(word + 1.3, COCK),
  ]),
  k(7.9, PUNCH, "out"),
];

const CHANT_SUMMARY = "어깨동무를 풀고, ‘아라칭 / 아라쵸 / 아라칭칭 / 쵸쵸쵸 / 랄랄라 / 시스붐바 / 연세선수 / 라플라’ 한 단어마다 오른손을 한 번씩 뻗으며 외쳐요. 모두 8번이에요.";

// ── 2절 오오오: 어깨동무 점프 ────────────────────────────────────────────────

/** 정박에 착지(무릎 굽힘), 반 박에 떠오릅니다. */
const jumpKeys = (from: number, to: number): Key[] =>
  Array.from({ length: to - from }, (_, index) => from + index).flatMap((beat) => [
    k(beat, { ...LINKED, bounce: 0, knee: 0.32, nod: 3, mouth: 0.7 }, "in"),
    k(beat + 0.5, { ...LINKED, bounce: 0, knee: 0.02, lift: 0.07, nod: -2, mouth: 0.7 }, "out"),
  ]);

export const choreo: SongChoreo = {
  songId: "yonsei-university-haneul-kkeutkkaji",
  basis: "2022 합동응원 현장 영상에 박자를 맞추고, 학우들이 어깨동무로 함께 하는 동작을 기준으로 정리했어요.",
  references: [
    { label: "2024 연세대학교 신입생 응원OT [하늘끝까지] (KODA)", url: "https://www.youtube.com/watch?v=J8UN4RhS6ck" },
    { label: "2018 연세대 OT - 하늘끝까지 (KODA)", url: "https://www.youtube.com/watch?v=s6jdcQp_nSA" },
    { label: "2026 연세대학교 신입생 응원 오리엔테이션 (청춘테이프)", url: "https://www.youtube.com/watch?v=S0Q3J1kiTK4" },
    { label: "하늘끝까지 공식 음원 (아카라카TV) - 가사 줄·음절 위치 확인용", url: "https://www.youtube.com/watch?v=-UYGsQLVJgc" },
  ],
  sync: {
    videoId: "epthGnKmHCU",
    beat0: 470.696,
    beatSeconds: 0.432,
    anchors: [
      { beat: 0, seconds: 470.696 },
      { beat: 4, seconds: 472.473 },
      { beat: 8, seconds: 474.168 },
      { beat: 16, seconds: 477.546 },
      { beat: 24, seconds: 481.018 },
      { beat: 28, seconds: 482.689 },
      { beat: 32, seconds: 484.454 },
      { beat: 48, seconds: 491.397 },
      { beat: 56, seconds: 494.88 },
      { beat: 64, seconds: 498.34 },
      { beat: 80, seconds: 505.19 },
      { beat: 96, seconds: 512.016 },
      { beat: 112, seconds: 518.796 },
      { beat: 128, seconds: 525.623 },
      { beat: 144, seconds: 532.485 },
      { beat: 160, seconds: 539.416 },
      { beat: 168, seconds: 542.864 },
      { beat: 176, seconds: 546.509 },
      { beat: 180, seconds: 548.379 },
      { beat: 184, seconds: 550.167 },
      { beat: 192, seconds: 553.731 },
      { beat: 200, seconds: 557.144 },
      { beat: 208, seconds: 560.627 },
      { beat: 224, seconds: 567.5 },
      { beat: 240, seconds: 574.35 },
      { beat: 248, seconds: 577.822 },
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "haneul-slow-8" },
    { line: 1, beat: 8, move: "haneul-slow-12" },
    { line: 2, beat: 20, move: "haneul-slow-12-left" },
    { line: 3, beat: 32, move: "haneul-slow-8" },
    { line: 5, beat: 40, move: "haneul-sway" },
    { line: 6, beat: 48, move: "haneul-sway" },
    { line: 7, beat: 56, move: "haneul-sway" },
    { line: 8, beat: 64, move: "haneul-sway" },
    { line: 5, beat: 72, move: "haneul-sway" },
    { line: 6, beat: 80, move: "haneul-sway" },
    { line: 7, beat: 88, move: "haneul-sway" },
    { line: 8, beat: 96, move: "haneul-sway" },
    { line: 10, beat: 104, move: "haneul-akaraka", label: "어깨동무 풀고 · 선창 듣고 후창 아카라카!" },
    { line: 11, beat: 112, move: "haneul-chant", label: "단어마다 오른손 · 아라칭 아라쵸 아라칭칭 쵸쵸쵸" },
    { line: 12, beat: 120, move: "haneul-chant", label: "단어마다 오른손 · 랄랄라 시스붐바 연세선수 라플라" },
    { line: 13, beat: 128, move: "haneul-hey-ya" },
    { line: 15, beat: 136, move: "haneul-ooh-jump" },
    { line: 16, beat: 144, move: "haneul-ooh-jump" },
    { line: 17, beat: 152, move: "haneul-ooh-jump" },
    { line: 18, beat: 160, move: "haneul-ooh-jump-end" },
    { line: 20, beat: 168, move: "haneul-sway" },
    { line: 21, beat: 176, move: "haneul-sway" },
    { line: 22, beat: 184, move: "haneul-sway" },
    { line: 23, beat: 192, move: "haneul-sway" },
    { line: 20, beat: 200, move: "haneul-sway" },
    { line: 21, beat: 208, move: "haneul-sway" },
    { line: 22, beat: 216, move: "haneul-sway" },
    { line: 23, beat: 224, move: "haneul-sway" },
    { line: 25, beat: 232, move: "haneul-sway-end" },
  ],
  endBeat: 248,
  highlights: [
    { move: "haneul-sway", line: 5 },
    { move: "haneul-chant", line: 11 },
    { move: "haneul-hey-ya", line: 13 },
    { move: "haneul-ooh-jump", line: 15 },
  ],
};

export const moves: MoveSpec[] = [
  {
    // '피어나라 그대여'처럼 8박 줄: 센박 '나'(0)에서 오른쪽, 2박 왼쪽, 4박 오른쪽, 6박 왼쪽
    id: "haneul-sway",
    name: SWAY_NAME,
    summary: SWAY_SUMMARY,
    beats: 8,
    poster: 0,
    keys: swayKeys(8),
  },
  {
    // 맨 처음 '오오오' 8박 줄(0·32박): 오른쪽 0, 왼쪽 4
    id: "haneul-slow-8",
    name: SLOW_NAME,
    summary: SLOW_SUMMARY,
    beats: 8,
    poster: 0,
    keys: swayKeys(8, { every: 4, bounce: 0.06 }),
  },
  {
    // 맨 처음 '오오오' 둘째 줄(8박, 12박 길이): 오른쪽 0, 왼쪽 4, 오른쪽 8
    id: "haneul-slow-12",
    name: SLOW_NAME,
    summary: SLOW_SUMMARY,
    beats: 12,
    poster: 0,
    keys: swayKeys(12, { every: 4, bounce: 0.06 }),
  },
  {
    // 맨 처음 '오오오' 셋째 줄(20박, 12박 길이): 8박 주기가 이어지도록 왼쪽 0, 오른쪽 4, 왼쪽 8
    id: "haneul-slow-12-left",
    name: SLOW_NAME,
    summary: SLOW_SUMMARY,
    beats: 12,
    poster: 0,
    keys: swayKeys(12, { every: 4, first: "left", bounce: 0.06 }),
  },
  {
    // 마지막 '하늘 끝까지'(16박, 밴드가 느려짐): '하·늘·끝·까·지'(0·2·4·6·8박) 한 글자마다 오른쪽·왼쪽…,
    // 남은 박에 왼쪽(10)·오른쪽(12)·왼쪽(14) 하고 가운데에서 끝납니다.
    id: "haneul-sway-end",
    name: SWAY_NAME,
    summary: "마지막 ‘하·늘·끝·까·지’는 한 글자마다 오른쪽·왼쪽으로 출렁이고, 남은 박에 왼쪽·오른쪽·왼쪽 한 뒤 가운데에서 멈춰요.",
    beats: 16,
    poster: 0,
    keys: [
      // 2박마다 오른쪽부터 번갈아 가면 0·4·8박 오른쪽, 2·6박 왼쪽(하늘끝까지) → 10 왼쪽, 12 오른쪽, 14 왼쪽이 됩니다.
      ...swayKeys(16).map((key) => ({ ...key, pose: { ...key.pose, mouth: key.at <= 8 ? 0.8 : 0.4 } })),
      k(15.6, { ...LINKED, bounce: 0, mouth: 0.3 }),
    ],
  },
  {
    // 단장 선창 '아카라카!'(104~107박) → 학우 후창 '(아카라카!)'(108~111박). 끝에서 첫 교호 단어 '아라칭'을 미리 뻗습니다.
    id: "haneul-akaraka",
    name: "아카라카! 후창",
    summary: "어깨동무를 풀고 단장의 ‘아카라카!’ 선창을 들은 뒤, 오른손을 들어 올리며 다 같이 ‘아카라카!’ 크게 받아 외쳐요.",
    beats: 8,
    poster: 5,
    keys: [
      k(0, { ...LINKED, bounce: 0, mouth: 0.3 }),
      k(0.8, { knee: 0.1, mouth: 0.2 }),
      k(3.5, { knee: 0.12, mouth: 0.2 }),
      k(3.9, { ...PUNCH, knee: 0.06, bounce: 0.1 }, "out"),
      k(6.9, { ...HOLD, knee: 0.06, bounce: 0.1, mouth: 1 }),
      k(7.35, { ...COCK, mouth: 1 }),
      k(7.9, PUNCH, "out"),
    ],
  },
  {
    id: "haneul-chant",
    name: "한 단어에 오른손 한 번",
    summary: CHANT_SUMMARY,
    beats: 8,
    poster: 0.3,
    keys: chantKeys(),
  },
  {
    // 헤이 연(128~129) → 세(129.4) 두 팔 아래 → 야(131) 두 손 번쩍 → 어깨동무하고 오오오 점프 준비
    id: "haneul-hey-ya",
    name: "헤이 연세 야!",
    summary: "‘헤이 연’까지 오른손을 한 번 뻗고, ‘세’에서 두 팔을 아래로 내려 살짝 웅크렸다가, ‘야!’에서 두 손을 번쩍 들어요.",
    beats: 8,
    poster: 3,
    keys: [
      k(0, PUNCH),
      k(0.9, HOLD),
      k(1.3, { left: DOWN_FIST, right: DOWN_FIST, bend: 8, nod: 8, knee: 0.3, mouth: 0.8 }),
      k(2.4, { left: DOWN_FIST, right: DOWN_FIST, bend: 10, nod: 8, knee: 0.34, mouth: 0.3 }),
      k(2.85, { left: "victory", right: "victory", nod: -12, lift: 0.06, knee: 0, mouth: 1 }, "out"),
      k(4.3, { left: "victory", right: "victory", nod: -8, mouth: 0.8 }),
      k(5.6, { ...LINKED, bounce: 0, knee: 0.1, mouth: 0.3 }),
      k(7.5, { ...LINKED, bounce: 0, knee: 0.26, mouth: 0.5 }),
    ],
  },
  {
    id: "haneul-ooh-jump",
    name: "오오오 어깨동무 점프",
    summary: "‘헤이 연세 야!’ 다음 ‘오오오’는 어깨동무한 채 박자마다 제자리에서 뛰어요.",
    beats: 8,
    poster: 0.5,
    keys: jumpKeys(0, 8),
  },
  {
    // '오오오오오'(160~165박) 뒤 노래가 잠깐 멈추면 서서 숨을 고르고, 2절 '피어나라'부터 다시 출렁입니다.
    id: "haneul-ooh-jump-end",
    name: "오오오 어깨동무 점프",
    summary: "‘오오오’는 어깨동무한 채 박자마다 뛰고, 끝나면 그대로 서서 다음 출렁을 준비해요.",
    beats: 8,
    poster: 0.5,
    keys: [...jumpKeys(0, 5), k(5, { ...LINKED, bounce: 0, knee: 0.28, mouth: 0.5 }, "in"), k(6.2, { ...LINKED, bounce: 0, knee: 0.08, mouth: 0.3 })],
  },
];
