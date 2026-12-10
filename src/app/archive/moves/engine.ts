/**
 * 응원 동작 캐릭터의 계산부입니다. 화면 요소에 의존하지 않는 순수 함수만 두어
 * Node 테스트에서도 그대로 불러올 수 있게 합니다. 다른 모듈은 타입만 가져옵니다.
 *
 * 좌표계: x는 화면 오른쪽, y는 위, z는 화면 밖(보는 사람 쪽)입니다.
 * 캐릭터는 보는 사람을 마주 보고(+z) 섭니다. 치수는 BODY에 모아 두었습니다.
 * 기본 표시는 거울 모드여서 데이터의 오른팔(right)이 화면 오른쪽에 그려집니다.
 */

export type Vec3 = readonly [number, number, number];

export interface ArmPose {
  /** 위팔 방향. [바깥, 위, 앞]이며 바깥은 몸 중심에서 멀어지는 쪽입니다. */
  upper: Vec3;
  /** 아래팔 방향. 위와 같은 축을 씁니다. */
  fore: Vec3;
  fist: boolean;
}

export interface Pose {
  /** 몸통 앞(+)·뒤(-) 숙임, 도 */
  bend: number;
  /** 몸통 옆 기울기, +는 화면 오른쪽, 도 */
  tilt: number;
  /** 몸통 비틀기, 도. +는 몸이 화면 오른쪽을 향해 돌아 오른쪽 어깨가 뒤로 갑니다. */
  twist: number;
  /** 고개 숙임(+)·젖힘(-), 도 */
  nod: number;
  /** 골반 좌우 이동, +는 화면 오른쪽 */
  shift: number;
  /** 점프 높이 */
  lift: number;
  /** 무릎 굽힘 0~1 */
  knee: number;
  /** 박자마다 무릎을 굽히는 정도 0~1 */
  bounce: number;
  left: ArmPose;
  right: ArmPose;
  /** 옆 사람과 어깨동무한 정도 0~1. 0이면 옆 사람을 숨깁니다. */
  partner: number;
  /** 양옆에 같은 동작을 하는 사람을 흐리게 보여 주는 정도 0~1. 여럿이 함께 하는 동작에 씁니다. */
  crowd: number;
  /** 주인공 오른손과 양옆 사람의 안쪽 손을 주인공 가슴 앞 한가운데로 모으는 정도 0~1 */
  gather: number;
  /** 입 벌림 0~1. 구호를 외칠 때 올립니다. */
  mouth: number;
}

export type Ease = "inOut" | "out" | "in" | "linear";

export interface MoveKey {
  /** 동작 시작 기준 박자 */
  at: number;
  pose: Pose;
  /** 직전 키에서 이 키로 넘어갈 때의 가속 */
  ease?: Ease;
}

export interface Move {
  id: string;
  name: string;
  summary: string;
  /** 한 번 하는 데 걸리는 박자 수. 키는 [0, beats) 구간에 둡니다. */
  beats: number;
  /** 멈춘 그림 한 장으로 보여 줄 때 쓰는 박자 */
  poster: number;
  keys: MoveKey[];
}

export type MoveLibrary = Readonly<Record<string, Move>>;

/** 곡 파일에 데이터로 적는 자세. 팔은 동작 사전의 이름(예: "punch")이나 방향값으로 적습니다. */
export type PoseSpec = Partial<Omit<Pose, "left" | "right">> & {
  left?: string | ArmPose;
  right?: string | ArmPose;
};

/** 곡 파일에 데이터로 적는 동작. 빠진 값은 기본 자세(IDLE)를 따릅니다. */
export interface MoveSpec extends Omit<Move, "keys"> {
  keys: Array<{ at: number; pose: PoseSpec; ease?: Ease }>;
}

/** 데이터로 적은 동작을 실제 자세로 바꿉니다. 모르는 팔 이름은 바로 오류로 알립니다. */
export function resolveMove(spec: MoveSpec, arms: Readonly<Record<string, ArmPose>>, base: Pose): Move {
  const arm = (value: string | ArmPose | undefined, fallback: ArmPose): ArmPose => {
    if (value === undefined) return fallback;
    if (typeof value !== "string") return value;
    const found = arms[value];
    if (!found) throw new Error(`동작 '${spec.id}'의 팔 자세 '${value}'를 찾을 수 없습니다.`);
    return found;
  };
  return {
    ...spec,
    keys: spec.keys.map(({ at, pose, ease }) => ({
      at,
      ...(ease ? { ease } : {}),
      pose: { ...base, ...pose, left: arm(pose.left, base.left), right: arm(pose.right, base.right) },
    })),
  };
}

export interface ChoreoEntry {
  /** 곡 가사(lyrics) 배열의 줄 번호. 반복 구간은 앞의 줄을 다시 가리킬 수 있습니다. */
  line: number;
  /** 줄이 시작하는 박자 */
  beat: number;
  move: string;
  /** 이 줄에서 동작 이름을 다르게 부를 때 */
  label?: string;
}

export interface ChoreoSync {
  /** 박자 기준으로 맞춘 영상. 곡의 대표 영상과 같아야 영상 싱크를 씁니다. */
  videoId: string;
  /** 0번 박자가 나오는 영상 시각(초) */
  beat0: number;
  /** 한 박 길이(초) */
  beatSeconds: number;
  /**
   * 현장 녹화처럼 템포가 흔들리는 영상은 박자-영상 시각 기준점을 여러 개 둡니다.
   * 기준점 사이는 직선으로 잇고, 바깥은 beatSeconds로 늘립니다. 박자 순으로 적습니다.
   */
  anchors?: Array<{ beat: number; seconds: number }>;
}

export interface SongChoreo {
  songId: string;
  /** 어떤 자료를 보고 정리했는지 화면에 표시할 한 줄 */
  basis: string;
  /** 검토용 참고 자료. 화면에는 링크로 노출하지 않습니다. */
  references: Array<{ label: string; url: string }>;
  sync: ChoreoSync;
  entries: ChoreoEntry[];
  /** 마지막 동작이 끝나는 박자 */
  endBeat: number;
  /** 곡 페이지 카드에서 먼저 보여 줄 동작과 그때 부르는 가사 줄 */
  highlights: Array<{ move: string; line: number }>;
}

export interface TimelineKey {
  beat: number;
  pose: Pose;
  ease: Ease;
}

// ── 수학 ───────────────────────────────────────────────────────────────────

const RAD = Math.PI / 180;

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function length(a: Vec3) {
  return Math.sqrt(dot(a, a));
}

function normalize(a: Vec3): Vec3 {
  const size = length(a);
  return size > 1e-9 ? scale(a, 1 / size) : [0, -1, 0];
}

function rotX([x, y, z]: Vec3, degrees: number): Vec3 {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return [x, y * c - z * s, y * s + z * c];
}

function rotY([x, y, z]: Vec3, degrees: number): Vec3 {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return [x * c + z * s, y, -x * s + z * c];
}

function rotZ([x, y, z]: Vec3, degrees: number): Vec3 {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return [x * c - y * s, x * s + y * c, z];
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return normalize([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
}

export function easeValue(ease: Ease, t: number) {
  const x = Math.min(1, Math.max(0, t));
  if (ease === "linear") return x;
  if (ease === "out") return 1 - (1 - x) ** 3;
  if (ease === "in") return x ** 3;
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

// ── 자세 보간 ───────────────────────────────────────────────────────────────

function lerpArm(a: ArmPose, b: ArmPose, t: number): ArmPose {
  return {
    upper: lerpVec(a.upper, b.upper, t),
    fore: lerpVec(a.fore, b.fore, t),
    fist: t < 0.5 ? a.fist : b.fist,
  };
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    bend: lerp(a.bend, b.bend, t),
    tilt: lerp(a.tilt, b.tilt, t),
    twist: lerp(a.twist, b.twist, t),
    nod: lerp(a.nod, b.nod, t),
    shift: lerp(a.shift, b.shift, t),
    lift: lerp(a.lift, b.lift, t),
    knee: lerp(a.knee, b.knee, t),
    bounce: lerp(a.bounce, b.bounce, t),
    left: lerpArm(a.left, b.left, t),
    right: lerpArm(a.right, b.right, t),
    partner: lerp(a.partner, b.partner, t),
    crowd: lerp(a.crowd, b.crowd, t),
    gather: lerp(a.gather, b.gather, t),
    mouth: lerp(a.mouth, b.mouth, t),
  };
}

/** 어깨동무한 옆 사람은 같은 쪽으로 출렁이고 팔만 좌우가 바뀝니다. */
export function partnerPose(pose: Pose): Pose {
  return { ...pose, left: pose.right, right: pose.left };
}

// ── 타임라인 ────────────────────────────────────────────────────────────────

/** 곡 동작표를 박자순 키 목록으로 펼칩니다. 각 줄의 동작은 다음 줄이 시작하기 전까지만 씁니다. */
export function buildTimeline(choreo: SongChoreo, moves: MoveLibrary, idle: Pose): TimelineKey[] {
  const entries = [...choreo.entries].sort((a, b) => a.beat - b.beat);
  const keys: TimelineKey[] = [];
  const first = entries[0]?.beat ?? 0;
  keys.push({ beat: first - 2, pose: idle, ease: "inOut" });

  entries.forEach((entry, index) => {
    const move = moves[entry.move];
    if (!move) throw new Error(`동작 '${entry.move}'을 찾을 수 없습니다.`);
    const end = entries[index + 1]?.beat ?? choreo.endBeat;
    move.keys.forEach((key) => {
      const beat = entry.beat + key.at;
      if (beat < end) keys.push({ beat, pose: key.pose, ease: key.ease ?? "inOut" });
    });
  });

  keys.push({ beat: choreo.endBeat + 1, pose: idle, ease: "inOut" });
  return keys.sort((a, b) => a.beat - b.beat);
}

/** 동작 하나를 반복 재생할 때 쓰는 타임라인입니다. 끝과 처음이 자연스럽게 이어집니다. */
export function loopTimeline(move: Move): TimelineKey[] {
  const keys = move.keys.map((key) => ({ beat: key.at, pose: key.pose, ease: key.ease ?? "inOut" }));
  const last = keys[keys.length - 1];
  const head = keys[0];
  return [
    { ...last, beat: last.beat - move.beats },
    ...keys,
    { ...head, beat: head.beat + move.beats },
  ];
}

export function samplePose(keys: TimelineKey[], beat: number): Pose {
  if (beat <= keys[0].beat) return keys[0].pose;
  const lastKey = keys[keys.length - 1];
  if (beat >= lastKey.beat) return lastKey.pose;
  let low = 0;
  let high = keys.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (keys[middle].beat <= beat) low = middle;
    else high = middle;
  }
  const from = keys[low];
  const to = keys[high];
  const span = to.beat - from.beat;
  const t = span > 0 ? easeValue(to.ease, (beat - from.beat) / span) : 1;
  return lerpPose(from.pose, to.pose, t);
}

/** beat 시점에 해당하는 동작표 줄 번호. 첫 줄 전이면 -1입니다. */
export function entryIndexAt(choreo: SongChoreo, beat: number) {
  let found = -1;
  choreo.entries.forEach((entry, index) => {
    if (entry.beat <= beat) found = index;
  });
  if (found >= 0 && beat >= choreo.endBeat + 1) return -1;
  return found;
}

function syncPoints(sync: ChoreoSync) {
  return sync.anchors && sync.anchors.length > 0 ? sync.anchors : [{ beat: 0, seconds: sync.beat0 }];
}

export function beatAt(sync: ChoreoSync, seconds: number) {
  const points = syncPoints(sync);
  const first = points[0];
  const last = points[points.length - 1];
  if (seconds <= first.seconds) return first.beat + (seconds - first.seconds) / sync.beatSeconds;
  if (seconds >= last.seconds) return last.beat + (seconds - last.seconds) / sync.beatSeconds;
  const index = points.findIndex((point) => point.seconds > seconds);
  const from = points[index - 1];
  const to = points[index];
  return from.beat + ((seconds - from.seconds) / (to.seconds - from.seconds)) * (to.beat - from.beat);
}

export function secondsAt(sync: ChoreoSync, beat: number) {
  const points = syncPoints(sync);
  const first = points[0];
  const last = points[points.length - 1];
  if (beat <= first.beat) return first.seconds + (beat - first.beat) * sync.beatSeconds;
  if (beat >= last.beat) return last.seconds + (beat - last.beat) * sync.beatSeconds;
  const index = points.findIndex((point) => point.beat > beat);
  const from = points[index - 1];
  const to = points[index];
  return from.seconds + ((beat - from.beat) / (to.beat - from.beat)) * (to.seconds - from.seconds);
}

// ── 골격 ────────────────────────────────────────────────────────────────────

/** 머리가 크고 팔다리가 짧은 2등신 비율입니다. */
export const BODY = {
  torso: 0.72,
  bodyRadius: 0.3,
  hipHalf: 0.14,
  shoulderHalf: 0.25,
  shoulderY: 0.52,
  head: 0.42,
  headLift: 0.3,
  upperArm: 0.32,
  foreArm: 0.3,
  thigh: 0.3,
  shin: 0.29,
  stance: 0.17,
} as const;

/** 두 사람이 어깨동무할 때 몸 중심 사이 거리 */
export const PAIR_GAP = 0.66;

export interface Skeleton {
  pelvis: Vec3;
  chestLow: Vec3;
  chestHigh: Vec3;
  head: Vec3;
  headForward: Vec3;
  headUp: Vec3;
  headSide: Vec3;
  shoulders: [Vec3, Vec3];
  elbows: [Vec3, Vec3];
  hands: [Vec3, Vec3];
  fists: [boolean, boolean];
  hips: [Vec3, Vec3];
  knees: [Vec3, Vec3];
  feet: [Vec3, Vec3];
  mouth: number;
}

function solveKnee(hip: Vec3, foot: Vec3): { knee: Vec3; foot: Vec3 } {
  const reach = BODY.thigh + BODY.shin;
  const toFoot = sub(foot, hip);
  const distance = length(toFoot);
  const direction = normalize(toFoot);
  if (distance >= reach - 1e-4) {
    // 점프로 발이 바닥에서 떨어지면 다리를 곧게 폅니다.
    const straightFoot = add(hip, scale(direction, reach));
    return { knee: add(hip, scale(direction, BODY.thigh)), foot: straightFoot };
  }
  const along = (BODY.thigh ** 2 - BODY.shin ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, BODY.thigh ** 2 - along ** 2));
  const forward: Vec3 = [0, 0, 1];
  const perpendicular = normalize(sub(forward, scale(direction, dot(forward, direction))));
  return { knee: add(add(hip, scale(direction, along)), scale(perpendicular, height)), foot };
}

/** 박자 위치에 따른 무릎 반동. 정박에서 가장 깊게 굽힙니다. */
export function bouncePulse(beat: number) {
  return 0.5 + 0.5 * Math.cos(2 * Math.PI * beat);
}

/** 한 팔의 손을 정해진 지점(월드 좌표)으로 weight만큼 끌어당깁니다. */
export interface Reach {
  index: 0 | 1;
  target: Vec3;
  weight: number;
}

/**
 * 어깨에서 목표 지점까지 두 마디 팔을 펼칩니다(몸통 좌표). 닿지 않으면 목표 쪽으로 곧게 뻗고,
 * 팔꿈치는 아래 바깥으로 굽힙니다. 돌려주는 방향값은 ArmPose와 같은 [바깥, 위, 앞] 축입니다.
 */
function reachArm(shoulder: Vec3, target: Vec3, side: -1 | 1, fist: boolean): ArmPose {
  const toTarget = sub(target, shoulder);
  const distance = Math.min((BODY.upperArm + BODY.foreArm) * 0.999, Math.max(Math.abs(BODY.upperArm - BODY.foreArm) + 0.01, length(toTarget)));
  const direction = normalize(toTarget);
  const along = (BODY.upperArm ** 2 - BODY.foreArm ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, BODY.upperArm ** 2 - along ** 2));
  const pole: Vec3 = [side * 0.6, -1, -0.3];
  const perpendicular = normalize(sub(pole, scale(direction, dot(pole, direction))));
  const elbow = add(add(shoulder, scale(direction, along)), scale(perpendicular, height));
  const hand = add(shoulder, scale(direction, distance));
  const upper = normalize(sub(elbow, shoulder));
  const fore = normalize(sub(hand, elbow));
  return { upper: [side * upper[0], upper[1], upper[2]], fore: [side * fore[0], fore[1], fore[2]], fist };
}

export function buildSkeleton(pose: Pose, baseX: number, beat: number, reach?: Reach): Skeleton {
  const kneeBend = Math.min(1, Math.max(0, pose.knee + pose.bounce * bouncePulse(beat)));
  const legReach = BODY.thigh + BODY.shin;
  const pelvis: Vec3 = [baseX + pose.shift, legReach * (1 - 0.3 * kneeBend) + pose.lift, 0];

  const torso = (point: Vec3) => add(pelvis, rotZ(rotX(rotY(point, pose.twist), pose.bend), -pose.tilt));
  const toTorso = (world: Vec3) => rotY(rotX(rotZ(sub(world, pelvis), pose.tilt), -pose.bend), -pose.twist);
  const orient = (direction: Vec3) => normalize(sub(torso(direction), torso([0, 0, 0])));

  const head = torso(add([0, BODY.torso, 0], rotX([0, BODY.headLift, 0], pose.nod)));
  const headForward = orient(rotX([0, 0, 1], pose.nod));
  const headUp = orient(rotX([0, 1, 0], pose.nod));
  const headSide = orient([1, 0, 0]);

  const arm = (side: -1 | 1, posed: ArmPose) => {
    const shoulderLocal: Vec3 = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
    const pulled = reach && reach.index === (side < 0 ? 0 : 1) && reach.weight > 0;
    const armPose = pulled ? lerpArm(posed, reachArm(shoulderLocal, toTorso(reach.target), side, posed.fist), Math.min(1, reach.weight)) : posed;
    const upper = normalize([side * armPose.upper[0], armPose.upper[1], armPose.upper[2]]);
    const fore = normalize([side * armPose.fore[0], armPose.fore[1], armPose.fore[2]]);
    const elbowLocal = add(shoulderLocal, scale(upper, BODY.upperArm));
    const handLocal = add(elbowLocal, scale(fore, BODY.foreArm));
    return { shoulder: torso(shoulderLocal), elbow: torso(elbowLocal), hand: torso(handLocal) };
  };
  const leftArm = arm(-1, pose.left);
  const rightArm = arm(1, pose.right);

  const leg = (side: -1 | 1) => {
    const hip: Vec3 = [pelvis[0] + side * BODY.hipHalf, pelvis[1], 0];
    const ground: Vec3 = [baseX + side * BODY.stance, 0, 0.02];
    const solved = solveKnee(hip, ground);
    return { hip, knee: solved.knee, foot: solved.foot };
  };
  const leftLeg = leg(-1);
  const rightLeg = leg(1);

  return {
    pelvis,
    chestLow: torso([0, 0.16, 0]),
    chestHigh: torso([0, 0.5, 0]),
    head,
    headForward,
    headUp,
    headSide,
    shoulders: [leftArm.shoulder, rightArm.shoulder],
    elbows: [leftArm.elbow, rightArm.elbow],
    hands: [leftArm.hand, rightArm.hand],
    fists: [pose.left.fist, pose.right.fist],
    hips: [leftLeg.hip, rightLeg.hip],
    knees: [leftLeg.knee, rightLeg.knee],
    feet: [leftLeg.foot, rightLeg.foot],
    mouth: pose.mouth,
  };
}

// ── 투영과 그리기 목록 ───────────────────────────────────────────────────────

export interface Camera {
  /** false면 좌우를 뒤집어 실제로 마주 보는 모습으로 그립니다. */
  mirror: boolean;
  yaw: number;
  pitch: number;
}

export const DEFAULT_CAMERA: Camera = { mirror: true, yaw: -14, pitch: 16 };

export type FigurePart =
  | "jersey"
  | "skin"
  | "pants"
  | "shoe"
  | "hair"
  | "eye"
  | "shine"
  | "cheek"
  | "mouth"
  | "shadow";

interface PrimitiveBase {
  part: FigurePart;
  /** 겹친 부위가 구분되도록 외곽선을 그릴지 */
  edge: boolean;
}

export type Primitive = PrimitiveBase & (
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; width: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "path"; d: string; width: number; fill: boolean }
);

/**
 * 화면 좌표(SVG, y는 아래로)와 깊이를 돌려줍니다. 깊이가 클수록 보는 사람에게 가깝습니다.
 * 좌우 반전·회전만 쓰므로 길이와 각도가 보존됩니다.
 */
export function project(point: Vec3, camera: Camera): [number, number, number] {
  const x = camera.mirror ? point[0] : -point[0];
  const [x1, y1, z1] = rotY([x, point[1], point[2]], camera.yaw);
  const c = Math.cos(camera.pitch * RAD);
  const s = Math.sin(camera.pitch * RAD);
  return [x1, -(y1 * c - z1 * s), y1 * s + z1 * c];
}

const round = (value: number) => Math.round(value * 1000) / 1000;

function polygonPath(points: Array<[number, number]>) {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}

/** 머리카락이 덮는 뒤통수 쪽이 정수리에서 얼마나 기울었는지(도). 앞머리선이 이마 위로 이만큼 올라갑니다. */
const HAIR_TILT = 38;

/**
 * 머리카락 영역(뒤로 기운 반구)이 화면에 보이는 모양을 다각형으로 만듭니다.
 * 보이는 쪽 머리 테두리 반원과, 반구 경계(대원) 중 앞쪽 절반을 이어 붙입니다.
 */
function hairOutline(center: [number, number], radius: number, hair: Vec3): Array<[number, number]> | "full" | null {
  const [hx, hy, hz] = hair;
  const planar = Math.hypot(hx, hy);
  if (planar < 1e-4) return hz > 0 ? "full" : null;
  const perp: Vec3 = [-hy / planar, hx / planar, 0];
  let across = normalize([hy * perp[2] - hz * perp[1], hz * perp[0] - hx * perp[2], hx * perp[1] - hy * perp[0]]);
  if (across[2] < 0) across = scale(across, -1);

  const steps = 18;
  const points: Array<[number, number]> = [];
  const start = Math.atan2(perp[1], perp[0]);
  const sweep = Math.cos(start + Math.PI / 2) * hx + Math.sin(start + Math.PI / 2) * hy > 0 ? 1 : -1;
  for (let index = 0; index <= steps; index += 1) {
    const angle = start + (sweep * Math.PI * index) / steps;
    points.push([center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]);
  }
  for (let index = steps - 1; index >= 1; index -= 1) {
    const t = (Math.PI * index) / steps;
    const point = add(scale(perp, Math.cos(t)), scale(across, Math.sin(t)));
    points.push([center[0] + radius * point[0], center[1] + radius * point[1]]);
  }
  return points;
}

/**
 * 그리는 순서를 고정합니다: 그림자 → 다리 → 몸통 → 위팔 → 머리 → 아래팔·손.
 * 매 프레임 깊이로 다시 정렬하면 동작 중에 앞뒤가 뒤바뀌며 깜빡이기 때문입니다.
 */
/** 아래팔과 손. 옆 사람 손을 주인공 앞에 겹쳐 그릴 때 따로 씁니다. */
export function forearmPrimitives(skeleton: Skeleton, camera: Camera, index: 0 | 1): Primitive[] {
  const [x1, y1] = project(skeleton.elbows[index], camera);
  const [x2, y2] = project(skeleton.hands[index], camera);
  return [
    { kind: "line", part: "skin", x1, y1, x2, y2, width: 0.15, edge: true },
    { kind: "circle", part: "skin", cx: x2, cy: y2, r: skeleton.fists[index] ? 0.11 : 0.095, edge: true },
  ];
}

/** detached에 넣은 팔(0: 왼팔, 1: 오른팔)은 아래팔과 손을 빼고 그립니다. */
export function figurePrimitives(skeleton: Skeleton, camera: Camera, detached: ReadonlyArray<0 | 1> = []): Primitive[] {
  const p = (point: Vec3) => project(point, camera);
  const items: Primitive[] = [];

  const line = (part: FigurePart, a: Vec3, b: Vec3, width: number, edge = true) => {
    const [x1, y1] = p(a);
    const [x2, y2] = p(b);
    items.push({ kind: "line", part, x1, y1, x2, y2, width, edge });
  };
  const circle = (part: FigurePart, center: Vec3, r: number, edge = true) => {
    const [cx, cy] = p(center);
    items.push({ kind: "circle", part, cx, cy, r, edge });
  };

  // 그림자
  const [footLX] = p(skeleton.feet[0]);
  const [footRX] = p(skeleton.feet[1]);
  const [groundX, groundY] = p([(skeleton.feet[0][0] + skeleton.feet[1][0]) / 2, 0, 0]);
  items.push({ kind: "ellipse", part: "shadow", cx: groundX, cy: groundY + 0.03, rx: Math.abs(footRX - footLX) / 2 + 0.26, ry: 0.07, edge: false });

  // 다리와 신발
  [0, 1].forEach((index) => {
    line("pants", skeleton.hips[index], skeleton.knees[index], 0.2);
    line("pants", skeleton.knees[index], skeleton.feet[index], 0.19);
  });
  [0, 1].forEach((index) => circle("shoe", add(skeleton.feet[index], [0, 0.02, 0.05]), 0.11));

  // 몸통은 둥근 콩 모양 유니폼, 위팔은 소매입니다.
  line("jersey", skeleton.chestLow, skeleton.chestHigh, BODY.bodyRadius * 2);
  [0, 1].forEach((index) => line("jersey", skeleton.shoulders[index], skeleton.elbows[index], 0.18));

  // 머리: 살색 원 위에 머리카락 반구를 얹고, 얼굴이 보이는 쪽에만 이목구비를 그립니다.
  const { head, headForward: forward, headUp: up, headSide: side } = skeleton;
  const r = BODY.head;
  const [hcx, hcy] = p(head);
  // 머리숱: 고개 각도와 상관없이 정수리 쪽으로 살짝 비어져 나와, 젖혀도 머리카락 윤곽이 남습니다.
  circle("hair", add(head, [0, 0.07, -0.03]), r * 1.05);
  circle("skin", head, r);

  const toScreen = (direction: Vec3): Vec3 => {
    const [ax, ay, az] = p(head);
    const [bx, by, bz] = p(add(head, direction));
    return [bx - ax, by - ay, bz - az];
  };
  const hairDirection = toScreen(normalize(add(scale(up, Math.cos(HAIR_TILT * RAD)), scale(forward, -Math.sin(HAIR_TILT * RAD)))));
  const hair = hairOutline([hcx, hcy], r * 1.03, hairDirection);
  if (hair === "full") items.push({ kind: "circle", part: "hair", cx: hcx, cy: hcy, r: r * 1.03, edge: false });
  else if (hair) items.push({ kind: "path", part: "hair", d: polygonPath(hair), width: 0, fill: true, edge: false });

  const onFace = (theta: number, phi: number) => add(head, add(add(
    scale(forward, r * Math.cos(phi * RAD) * Math.cos(theta * RAD)),
    scale(side, r * Math.cos(phi * RAD) * Math.sin(theta * RAD)),
  ), scale(up, r * Math.sin(phi * RAD))));
  const visible = (point: Vec3) => p(point)[2] - p(head)[2] > r * 0.3;
  const shouting = skeleton.mouth > 0.45;

  [-1, 1].forEach((sideSign) => {
    const eye = onFace(sideSign * 24, -2);
    if (visible(eye)) {
      if (shouting) {
        // 외칠 때는 눈웃음(^ ^)으로 바꿉니다.
        const left = onFace(sideSign * 24 - 9, -7);
        const top = onFace(sideSign * 24, 1);
        const right = onFace(sideSign * 24 + 9, -7);
        line("eye", left, top, 0.045, false);
        line("eye", top, right, 0.045, false);
      } else {
        circle("eye", eye, 0.055, false);
        circle("shine", onFace(sideSign * 24 - 5, 3), 0.018, false);
      }
    }
    const cheek = onFace(sideSign * 42, -20);
    if (visible(cheek)) circle("cheek", cheek, 0.065, false);
  });

  const mouthCenter = onFace(0, -26);
  if (visible(mouthCenter)) {
    if (shouting) {
      const [cx, cy] = p(mouthCenter);
      items.push({ kind: "ellipse", part: "mouth", cx, cy, rx: 0.06, ry: 0.03 + 0.045 * skeleton.mouth, edge: false });
    } else {
      const [ax, ay] = p(onFace(-13, -22));
      const [qx, qy] = p(onFace(0, -32));
      const [bx, by] = p(onFace(13, -22));
      items.push({ kind: "path", part: "mouth", d: `M${round(ax)} ${round(ay)}Q${round(qx)} ${round(qy)} ${round(bx)} ${round(by)}`, width: 0.035, fill: false, edge: false });
    }
  }

  // 아래팔과 손은 맨 위에 그려 주먹이 머리에 가려지지 않게 합니다.
  ([0, 1] as const).forEach((index) => {
    if (!detached.includes(index)) items.push(...forearmPrimitives(skeleton, camera, index));
  });

  return items;
}

/** 그림 전체가 들어가는 SVG viewBox. 어깨동무 상대까지 포함합니다. */
export const FIGURE_VIEWBOX = "-1.42 -2.2 2.84 2.34";

export interface PairFrame {
  main: Primitive[];
  /** 주인공 뒤에 흐리게 그리는 옆 사람들 */
  partner: Primitive[];
  partnerOpacity: number;
  /** 주인공 위에 흐리게 겹쳐 그리는 옆 사람 손(가운데로 손을 모을 때) */
  front: Primitive[];
}

/** 여럿이 함께 할 때 양옆 사람의 몸 중심까지 거리. 머리가 크게 겹치지 않을 만큼 벌립니다. */
export const CROWD_GAP = 0.86;

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** 옆 사람이 안쪽 손을 들 때 주인공 머리·손과 겹치지 않도록 곧게 위로 올립니다. */
function innerArm(arm: ArmPose): ArmPose {
  return { ...arm, upper: [Math.min(arm.upper[0], -0.04), arm.upper[1], arm.upper[2]], fore: [Math.min(arm.fore[0], -0.04), arm.fore[1], arm.fore[2]] };
}

/** 양옆 사람과 함께: 왼쪽 사람은 오른손, 오른쪽 사람은 왼손(둘 다 주인공 쪽 손)으로 주인공 오른손과 맞춥니다. */
function crowdFrame(pose: Pose, beat: number, camera: Camera, crowd: number): PairFrame {
  const gather = unit(pose.gather);
  const solo = buildSkeleton(pose, 0, beat);
  const chest = scale(add(solo.chestLow, solo.chestHigh), 0.5);
  const target = add(chest, [0.04, -0.02, BODY.bodyRadius + 0.08]);
  const main = figurePrimitives(buildSkeleton(pose, 0, beat, { index: 1, target, weight: gather }), camera);
  // 손을 모을 때는 양옆 사람이 주인공 쪽으로 몸을 기울여 다가옵니다.
  const lean = (side: -1 | 1) => ({ shift: pose.shift - side * 0.08 * gather, tilt: pose.tilt - side * 8 * gather });
  const leftSkeleton = buildSkeleton({ ...pose, ...lean(-1), right: innerArm(pose.right) }, -CROWD_GAP, beat, { index: 1, target, weight: gather });
  const rightSkeleton = buildSkeleton({ ...pose, ...lean(1), left: innerArm(pose.right), right: pose.left }, CROWD_GAP, beat, { index: 0, target, weight: gather });
  return {
    main,
    partner: [...figurePrimitives(leftSkeleton, camera, [1]), ...figurePrimitives(rightSkeleton, camera, [0])],
    partnerOpacity: crowd,
    front: [...forearmPrimitives(leftSkeleton, camera, 1), ...forearmPrimitives(rightSkeleton, camera, 0)],
  };
}

/** 주인공과 어깨동무 상대(또는 양옆 사람)를 함께 계산합니다. 혼자일 때는 주인공이 가운데로 옵니다. */
export function pairFrame(pose: Pose, beat: number, camera: Camera): PairFrame {
  const linked = unit(pose.partner);
  const crowd = unit(pose.crowd);
  if (crowd > 0.02 && linked <= 0.02) return crowdFrame(pose, beat, camera, crowd);
  const mainX = (PAIR_GAP / 2) * linked;
  const main = figurePrimitives(buildSkeleton(pose, mainX, beat), camera);
  const partner = linked > 0.02
    ? figurePrimitives(buildSkeleton(partnerPose(pose), mainX - PAIR_GAP, beat), camera)
    : [];
  return { main, partner, partnerOpacity: linked, front: [] };
}
