/**
 * 여러 곡이 함께 쓰는 동작 사전입니다. 자세는 거울 모드 기준이라
 * right는 따라 하는 사람의 오른팔, left는 어깨동무 상대 쪽 팔입니다.
 */
import type { ArmPose, Move, MoveKey, MoveLibrary, Pose, Vec3 } from "./engine";

const arm = (upper: Vec3, fore: Vec3, fist = false): ArmPose => ({ upper, fore, fist });

export const ARM = {
  /** 팔을 편하게 내립니다. 손이 앞으로 나오면 엉거주춤해 보여 아래팔을 거의 곧게 둡니다. */
  down: arm([0.35, -1, 0.04], [0.2, -1, 0.05]),
  /** 옆 사람 어깨에 팔을 두릅니다. */
  link: arm([0.9, 0.32, -0.05], [1, -0.2, -0.12]),
  /** 바깥 팔을 옆으로 쭉 뻗습니다. */
  wing: arm([1, 0.08, 0.04], [1, 0.16, 0.06]),
  /** 팔꿈치를 굽혀 주먹을 어깨 위에 준비합니다. */
  cock: arm([0.95, 0.05, 0.25], [0.15, 1, 0.12], true),
  /** 주먹을 대각선 위로 찌릅니다. 큰 머리에 가리지 않도록 바깥으로 벌립니다. */
  punch: arm([0.55, 1, 0.1], [0.4, 1, 0.06], true),
  /** 주먹을 가슴 앞에 둡니다. */
  chest: arm([0.25, -0.75, 0.55], [-0.35, 0.75, 0.55], true),
  clapOpen: arm([0.05, -0.45, 0.9], [-0.35, 0.5, 0.8]),
  clapShut: arm([0, -0.45, 0.9], [-0.85, 0.35, 0.4]),
  /** 팔꿈치를 내려 주먹을 어깨 앞으로 당깁니다. 만세 사이사이에 씁니다. */
  pull: arm([0.55, -0.7, 0.25], [0.1, 1, 0.15], true),
  /** 두 팔 만세 */
  victory: arm([0.6, 0.85, 0.12], [0.5, 0.9, 0.08], true),
} as const;

export const IDLE: Pose = {
  bend: 0,
  tilt: 0,
  twist: 0,
  nod: 0,
  shift: 0,
  lift: 0,
  knee: 0.06,
  bounce: 0,
  left: ARM.down,
  right: ARM.down,
  partner: 0,
  crowd: 0,
  gather: 0,
  mouth: 0,
};

const pose = (patch: Partial<Pose>): Pose => ({ ...IDLE, ...patch });
const key = (at: number, patch: Partial<Pose>, ease?: MoveKey["ease"]): MoveKey => ({ at, pose: pose(patch), ...(ease ? { ease } : {}) });

// ── 어깨동무 ─────────────────────────────────────────────────────────────────

const LINKED = { partner: 1, left: ARM.link, right: ARM.wing, bounce: 0.1 } as const;
const swayLeft = { ...LINKED, tilt: -7, shift: -0.04 };
const swayRight = { ...LINKED, tilt: 7, shift: 0.04 };

const swayKeys = (beats: number[]) => beats.map((at, index) => key(at, index % 2 === 0 ? swayLeft : swayRight));

/** '두산!'처럼 줄 끝 구호에서 바깥 팔 주먹을 올립니다. 어깨동무 상대도 반대 팔을 올려 V가 됩니다. */
const chantKeys = (after: Partial<Pose>): MoveKey[] => [
  key(4.9, { ...LINKED, right: ARM.cock }),
  key(5.3, { ...LINKED, tilt: 2, right: ARM.punch, nod: -8, mouth: 1 }, "out"),
  key(6.5, { ...LINKED, tilt: 2, right: ARM.punch, nod: -8, mouth: 0.8 }),
  key(7.3, after),
];

// ── 혼자 ─────────────────────────────────────────────────────────────────────

const CLAPS = [0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5];

function clapKeys(): MoveKey[] {
  const keys: MoveKey[] = [];
  CLAPS.forEach((beat, index) => {
    const previous = CLAPS[index - 1];
    if (previous !== undefined) keys.push(key(beat - Math.min(0.24, (beat - previous) / 2), { left: ARM.clapOpen, right: ARM.clapOpen, bounce: 0.12 }));
    keys.push(key(beat, { left: ARM.clapShut, right: ARM.clapShut, bounce: 0.12 }, "in"));
  });
  return keys;
}

/** '왔어 왔어 우리가 왔어 허슬두!'의 주먹 찌르기와 준비 자세 */
const punchSolo = (at: number, patch: Partial<Pose> = {}, ease?: MoveKey["ease"]) => key(at, { left: ARM.chest, right: ARM.punch, twist: -16, bounce: 0.12, mouth: 1, ...patch }, ease);
const cockSolo = (at: number, patch: Partial<Pose> = {}) => key(at, { left: ARM.chest, right: ARM.cock, twist: -6, bounce: 0.12, mouth: 0.2, ...patch });

const MOVES: Move[] = [
  {
    id: "clap-chant",
    name: "박수 + 두산!",
    summary: "‘짝짝 짝짝짝 짝짝짝짝’ 박자대로 손뼉을 치고, ‘두산!’에서 주먹을 위로 올려요.",
    beats: 8,
    poster: 6.8,
    keys: [
      ...clapKeys(),
      key(6.0, { left: ARM.chest, right: ARM.cock }),
      key(6.6, { left: ARM.chest, right: ARM.punch, nod: -10, lift: 0.04, mouth: 1 }, "out"),
      key(7.3, { left: ARM.chest, right: ARM.punch, nod: -10, mouth: 0.8 }),
      key(7.7, { left: ARM.clapOpen, right: ARM.clapOpen, bounce: 0.12 }),
    ],
  },
  {
    id: "link-sway",
    name: "어깨동무 출렁",
    summary: "옆 사람과 어깨동무하고, 바깥 팔은 옆으로 쭉 뻗은 채 두 박자씩 좌우로 출렁여요.",
    beats: 8,
    poster: 2,
    keys: swayKeys([0, 2, 4, 6]),
  },
  {
    id: "link-sway-chant",
    name: "어깨동무 출렁 + 두산!",
    summary: "어깨동무한 채 좌우로 출렁이다가 ‘두산!’에서 바깥 팔 주먹을 위로 찔러요.",
    beats: 8,
    poster: 5.6,
    keys: [...swayKeys([0, 2, 4]), ...chantKeys(swayRight)],
  },
  {
    // 달(0)려 달(2)려 나(4)가자 야(5.5): 숙이고 → 들고 → 뒤로 꺾고 → 돌아오며 '야!'
    id: "bend-ya",
    name: "숙이고 들고 꺾고 야!",
    summary: "어깨동무한 채 ‘달려’에 숙이고, 다음 ‘달려’에 들고, ‘나가자’에 뒤로 꺾었다가 돌아오면서 ‘야!’ 외쳐요.",
    beats: 8,
    poster: 0.6,
    keys: [
      key(0, { ...LINKED, bounce: 0, bend: 45, nod: 12, knee: 0.2 }),
      key(0.6, { ...LINKED, bounce: 0, bend: 74, nod: 24, knee: 0.32 }),
      key(1.3, { ...LINKED, bounce: 0, bend: 70, nod: 22, knee: 0.3 }),
      key(2.0, { ...LINKED, bounce: 0, knee: 0.08 }, "out"),
      key(3.0, { ...LINKED, bounce: 0, knee: 0.08 }),
      key(4.0, { ...LINKED, bounce: 0, bend: -32, nod: -18, knee: 0.04 }),
      key(4.9, { ...LINKED, bounce: 0, bend: -28, nod: -16, right: ARM.cock, mouth: 0.2 }),
      key(5.5, { ...LINKED, bend: 4, nod: -6, right: ARM.punch, lift: 0.04, mouth: 1 }, "out"),
      key(6.4, { ...LINKED, right: ARM.punch, mouth: 0.7 }),
      key(7.3, { ...LINKED, bounce: 0 }),
    ],
  },
  {
    // 음원 보컬 기준 왔(-0.1)어(0.45) · 왔(1.85)어(2.4) · 우(3.9)리가 왔(5.4)어 · 허(6.35)슬(6.85)두
    id: "wasseo-punch",
    name: "왔어 왔어 주먹",
    summary: "어깨동무를 풀고 ‘왔어’마다 오른 주먹을 위로 찔러요. ‘우리가 왔어’는 ‘우’에 바로 올리고, ‘허슬두!’는 크게 한 번 더.",
    beats: 8,
    poster: 0.6,
    keys: [
      cockSolo(0),
      punchSolo(0.5, {}, "out"),
      cockSolo(1.4),
      punchSolo(2.5, {}, "out"),
      cockSolo(3.2),
      punchSolo(3.8, {}, "out"),
      punchSolo(5.5, { twist: -12 }),
      cockSolo(6.1, { knee: 0.22, bounce: 0, twist: -4 }),
      punchSolo(6.8, { twist: -18, nod: -12, lift: 0.06, bounce: 0 }, "out"),
      punchSolo(7.6, { twist: -12, nod: -8, mouth: 0.6 }),
    ],
  },
  {
    id: "finale-ya",
    name: "야! 야! 야! 만세 세 번",
    summary: "어깨동무를 풀고 숨을 고른 뒤, 마지막 ‘야야야!’에서 박자마다 두 팔을 세 번 번쩍 들어요.",
    beats: 8,
    poster: 4.9,
    keys: [
      key(0, { left: ARM.wing, right: ARM.wing, bounce: 0.1 }),
      key(3.6, { left: ARM.wing, right: ARM.wing, bounce: 0.1 }),
      key(4.3, { left: ARM.pull, right: ARM.pull, knee: 0.3, mouth: 0.2 }),
      ...[4.9, 5.9, 6.9].flatMap((at, index) => [
        key(at, { left: ARM.victory, right: ARM.victory, nod: -12, lift: index === 2 ? 0.14 : 0.06, knee: 0, mouth: 1 }, "out"),
        ...(index < 2 ? [key(at + 0.5, { left: ARM.pull, right: ARM.pull, knee: 0.26, mouth: 0.3 })] : []),
      ]),
      key(7.6, { left: ARM.victory, right: ARM.victory, nod: -10, mouth: 0.8 }),
    ],
  },
];

export const MOVE_LIBRARY: MoveLibrary = Object.fromEntries(MOVES.map((move) => [move.id, move]));
