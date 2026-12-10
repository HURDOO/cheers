import type { ArmPose, MoveSpec, PoseSpec, SongChoreo } from "../engine";

/**
 * 연세여 사랑한다 동작표 (시안)
 *
 * 싱크: 2023 아카라카 현장 영상(RQUCsN86KYQ). 226초부터 탱고 전주(약 100~108BPM)와
 * 응원단장 솔로 안무가 40초가량 이어지고, 266.05초 첫 '사랑한다'부터 관중이 부릅니다.
 * 반주는 약 142BPM이고 한 줄은 8박입니다. '사'가 줄의 0박, 반주의 강박은 줄의 2·6박('연'·'세')에 옵니다.
 * - 1절(0~64박): 반주와 함께 0~3줄, 5~8줄
 * - 64~100박: 단장 선창 '나는!' '연세를!' '사랑한다!'를 관중이 한 마디씩 따라 외치기, 두 번 (가사 표에 없는 구간)
 * - 100~132박: 반주를 끄고 관중 목소리만으로 0~3줄 다시 (템포가 느려져 줄마다 기준점을 둠)
 * - 132~164박: 반주가 다시 들어와 5~8줄 다시 → 164~180박: 마지막 줄
 *
 * 동작 (사용자 검토 반영):
 * - 곡 내내 옆 사람과 어깨동무하고 좌우로 출렁입니다. 한쪽에 2박씩, 줄의 짝수 박마다 끝까지 기웁니다
 *   (0·4박 오른쪽, 2·6박 왼쪽). 처음 시안(한쪽 4박)보다 두 배 빠릅니다.
 * - '나는 연세를 사랑한다' 구간은 어깨동무를 풀고 똑바로 선 채, 단장 구호가 끝날 때마다 오른손을 앞 위로 뻗으며
 *   따라 외칩니다. 단장 선창 세 마디 × 두 번 = 모두 6번. 허리를 숙이거나 젖히지 않습니다.
 *   관중이 외치기 시작하는 시각은 보컬 분리본에서 쟀습니다. 단장 목소리는 음높이가 또렷한 한 사람 소리,
 *   관중 응답은 음높이 없이 큰 함성으로 구분됩니다 (단장 294.1·296.1·298.3·300.5·302.4·약 304.2초 →
 *   관중 294.9·297.0·299.0·301.2·303.45·305.27초). 2026 응원 OT(청춘테이프) 자막 '나는 (나는) 연세를 (연세를)
 *   사랑한다 (사랑한다)'와 같은 주고받기 구조입니다.
 */

type Keys = MoveSpec["keys"];
const arm = (upper: ArmPose["upper"], fore: ArmPose["fore"], fist = false): ArmPose => ({ upper, fore, fist });

const LINKED = { partner: 1, left: "link", right: "wing", bounce: 0.06, knee: 0.1 } as const;
const MID: PoseSpec = LINKED;
const LEFT: PoseSpec = { ...LINKED, tilt: -8, shift: -0.045 };
const RIGHT: PoseSpec = { ...LINKED, tilt: 8, shift: 0.045 };

/**
 * 한 줄(8박) 출렁. 짝수 박마다 끝까지 기울어 한쪽에 2박씩 머뭅니다(0·4박 오른쪽, 2·6박 왼쪽).
 * 끝에서 끝으로 부드럽게(inOut) 넘어가 홀수 박에 가운데를 지납니다.
 */
const swayLine = (start: number): Keys => [0, 2, 4, 6].map((at) => ({ at: start + at, pose: at % 4 === 0 ? RIGHT : LEFT }));

const swayLines = (count: number): Keys => Array.from({ length: count }, (_, index) => swayLine(index * 8)).flat();

// ── '나는 연세를 사랑한다' 따라 외치기 ────────────────────────────────────────

/** 오른손 주먹을 바깥 대각선 위로 팔꿈치까지 쭉 뻗습니다. 큰 머리에 가리지 않게 바깥으로 벌리고 살짝 앞으로 내밉니다. */
const REACH = arm([0.78, 0.68, 0.25], [0.74, 0.7, 0.2], true);
/** 단장이 외치는 동안 주먹을 가슴 앞에 당겨 둡니다. */
const READY: PoseSpec = { partner: 0, left: "down", right: "chest", knee: 0.08, mouth: 0.1 };
const SHOUT: PoseSpec = { partner: 0, left: "down", right: REACH, knee: 0.05, nod: -6, mouth: 1 };
const SHOUT_HOLD: PoseSpec = { ...SHOUT, nod: -4, mouth: 0.6 };
const STAND: PoseSpec = { partner: 0, left: "down", right: "down", knee: 0.08 };

/**
 * 관중이 외치기 시작하는 박(at)에 손이 다 뻗어 있도록 0.15박 앞에 정점을 둡니다.
 * 한 박 가까이 뻗은 채 외치고, 다음 단장 구호 동안 가슴 앞으로 당깁니다.
 */
const shout = (at: number): Keys => [
  { at: at - 0.15, pose: SHOUT, ease: "out" },
  { at: at + 0.9, pose: SHOUT_HOLD },
  { at: at + 1.8, pose: READY },
];

// 줄 8('사랑이어라', 56박) 기준 관중 외침 박: 68.38 · 73.30 · 78.11 · 83.36 · 88.70 · 92.92
const SHOUTS = [12.38, 17.3, 22.11, 27.36, 32.7, 36.92];

export const choreo: SongChoreo = {
  songId: "yonsei-university-yonseiyeo-saranghanda",
  basis: "2023 아카라카 현장 영상과 연세대 응원 OT 영상을 보고 정리한 동작이에요.",
  references: [
    { label: "2024 연세대 신입생 응원 OT 응원곡 모음 (연세교육방송국 YBS), 10:24~10:40 관중 어깨동무", url: "https://www.youtube.com/watch?v=4xv5YO7c0ZY" },
    { label: "2023 고려대·연세대 합동응원 OT 연세여 사랑한다 (디카츄의 사진창고), 1:12~1:20 관중 어깨동무", url: "https://www.youtube.com/watch?v=HLXfHv1VVhk" },
    { label: "2026 연세대 신입생 응원 OT 하늘끝까지·연세여 사랑한다 (청춘테이프), 3:15~3:35 '나는(나는) 연세를(연세를) 사랑한다(사랑한다)'", url: "https://www.youtube.com/watch?v=S0Q3J1kiTK4" },
    { label: "2026 연세대 응원 OT 응원곡 모음 1부 (연세교육방송국 YBS), 10:46~ 가사 자막", url: "https://www.youtube.com/watch?v=wlcxZc5APPE" },
    { label: "연세대학교 응원단 공식 음원 (곡 구성 확인용)", url: "https://www.youtube.com/watch?v=cGdOCYiQNyg" },
  ],
  sync: {
    videoId: "RQUCsN86KYQ",
    beat0: 266.05,
    beatSeconds: 0.4222,
    anchors: [
      { beat: 0, seconds: 266.05 },
      { beat: 64, seconds: 293.06 },
      { beat: 88, seconds: 303.15 },
      // 무반주 구간: 관중이 숨을 쉬고 들어가는 '사'·'내' 위치
      { beat: 100, seconds: 308.32 },
      { beat: 108, seconds: 311.9 },
      { beat: 116, seconds: 315.5 },
      { beat: 124, seconds: 319.13 },
      // 반주 재진입 후 다시 일정한 박자
      { beat: 132, seconds: 322.77 },
      { beat: 164, seconds: 336.38 },
      { beat: 180, seconds: 343.18 },
    ],
  },
  entries: [
    { line: 0, beat: 0, move: "ysr-sway-start" },
    { line: 1, beat: 8, move: "ysr-sway" },
    { line: 2, beat: 16, move: "ysr-sway" },
    { line: 3, beat: 24, move: "ysr-sway" },
    { line: 5, beat: 32, move: "ysr-sway" },
    { line: 6, beat: 40, move: "ysr-sway" },
    { line: 7, beat: 48, move: "ysr-sway" },
    { line: 8, beat: 56, move: "ysr-nanun" },
    // 반복(가사의 X2): 무반주로 0~3줄, 반주가 돌아와 5~8줄. 공식 음원과 같은 순서이고 줄 시작은 숨 쉬는 지점(기준점)입니다.
    { line: 0, beat: 100, move: "ysr-sway", label: "무반주 · 어깨동무 출렁" },
    { line: 1, beat: 108, move: "ysr-sway", label: "무반주 · 어깨동무 출렁" },
    { line: 2, beat: 116, move: "ysr-sway", label: "무반주 · 어깨동무 출렁" },
    { line: 3, beat: 124, move: "ysr-sway", label: "무반주 · 어깨동무 출렁" },
    { line: 5, beat: 132, move: "ysr-sway" },
    { line: 6, beat: 140, move: "ysr-sway" },
    { line: 7, beat: 148, move: "ysr-sway" },
    { line: 8, beat: 156, move: "ysr-sway" },
    { line: 11, beat: 164, move: "ysr-finale" },
  ],
  endBeat: 180,
  highlights: [
    { move: "ysr-sway", line: 1 },
    { move: "ysr-nanun", line: 8 },
  ],
};

export const moves: MoveSpec[] = [
  {
    id: "ysr-sway-start",
    name: "어깨동무하고 출렁",
    summary: "첫 ‘사랑한다’에 옆 사람과 어깨동무하고, 한쪽에 2박씩 좌우로 출렁이기 시작해요.",
    beats: 8,
    poster: 2,
    keys: swayLine(0),
  },
  {
    id: "ysr-sway",
    name: "어깨동무 출렁",
    summary: "옆 사람과 어깨동무한 채 박자에 맞춰 좌우로 출렁여요. 한쪽에 2박씩, 한 줄에 오른쪽 → 왼쪽을 두 번 오가요.",
    beats: 8,
    poster: 2,
    keys: swayLine(0),
  },
  {
    // 사랑이어라(0~8) 출렁 → 어깨동무 풀고 서기(9.5) → 단장 구호가 끝날 때마다 오른손 뻗으며 외치기 6번
    // → 마지막 '사랑한다~'를 끌고 어깨동무로 돌아와 무반주 반복을 준비
    id: "ysr-nanun",
    name: "나는! 연세를! 사랑한다!",
    summary: "어깨동무를 풀고 똑바로 서요. 단장이 ‘나는!’ ‘연세를!’ ‘사랑한다!’를 외칠 때마다, 끝나자마자 오른손을 앞 위로 쭉 뻗으며 따라 외쳐요. 두 번 반복해 모두 여섯 번이에요.",
    beats: 44,
    poster: 12.5,
    keys: [
      ...swayLine(0),
      { at: 8, pose: MID },
      { at: 9.5, pose: STAND },
      { at: SHOUTS[0] - 1.2, pose: READY },
      ...SHOUTS.slice(0, 5).flatMap(shout),
      // 마지막 '사랑한다~'는 길게 끌어 손을 오래 뻗고 있습니다.
      { at: SHOUTS[5] - 0.15, pose: SHOUT, ease: "out" },
      { at: SHOUTS[5] + 3.5, pose: SHOUT_HOLD },
      { at: 41.2, pose: STAND },
      { at: 42.6, pose: MID },
    ],
  },
  {
    // 내 가슴속에 영원히 남을(0~8) 사랑이어라(8~)
    id: "ysr-finale",
    name: "마지막 줄 출렁",
    summary: "‘내 가슴속에 영원히 남을 사랑이어라’를 한쪽 2박씩 출렁이며 부르고, 마지막 ‘어라’를 길게 끌면서 가운데로 돌아와요.",
    beats: 16,
    poster: 10,
    keys: [...swayLines(2), { at: 15.6, pose: MID }],
  },
];
