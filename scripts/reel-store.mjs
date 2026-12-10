import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { EditorialError } from "./content-editorial-store.mjs";

// Reel candidates are produced outside the Admin (spec + render), reviewed in the Admin, and revised on request.
// The spec is the render contract consumed by reel-renderer.mjs; the Admin may only change its on-screen text slots.

const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
export const REEL_STATUSES = ["candidate", "changes_requested", "revised", "approved", "published"];
const VALID_STATUSES = new Set(REEL_STATUSES);
const COLORS = new Set(["red", "blue"]);
const STACK_STYLES = new Set(["kicker", "big", "sub", "tag", "label", "line", "bar"]);
const MAX_TOTAL_SECONDS = 180;
const MAX_TEXT = 200;

export class ReelStore {
  constructor(projectRoot) {
    this.projectRoot = path.resolve(projectRoot);
    this.reelsDirectory = path.join(this.projectRoot, "content", "production", "reels");
    this.renderDirectory = path.join(this.projectRoot, ".local", "reel-renders");
  }

  async initialize() {
    await Promise.all([
      mkdir(this.reelsDirectory, { recursive: true }),
      mkdir(this.renderDirectory, { recursive: true }),
    ]);
  }

  async list() {
    await this.initialize();
    const entries = await readdir(this.reelsDirectory, { withFileTypes: true });
    const reels = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
      const reel = JSON.parse(await readFile(path.join(this.reelsDirectory, entry.name), "utf8"));
      validateReel(reel);
      reels.push(await this.#withRuntime(reel));
    }
    return reels.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt, "en"));
  }

  async get(id) {
    assertSafeId(id);
    try {
      const reel = JSON.parse(await readFile(this.#reelPath(id), "utf8"));
      validateReel(reel);
      return await this.#withRuntime(reel);
    } catch (error) {
      if (error?.code === "ENOENT") throw new EditorialError("REEL_NOT_FOUND", "릴스 후보를 찾을 수 없습니다.", 404);
      throw error;
    }
  }

  /** Registers a new candidate (or replaces the spec of an existing one when `replace` is set). */
  async upsertCandidate(input, { replace = false } = {}) {
    assertSafeId(input?.id);
    const now = new Date().toISOString();
    let current = null;
    try {
      current = stripRuntime(await this.get(input.id));
    } catch (error) {
      if (error?.code !== "REEL_NOT_FOUND") throw error;
    }
    if (current && !replace) throw new EditorialError("REEL_ID_CONFLICT", "이미 있는 릴스 ID입니다. 교체하려면 replace 옵션을 쓰세요.", 409);
    const reel = {
      id: input.id,
      title: text(input.title ?? current?.title, 120),
      concept: text(input.concept ?? current?.concept ?? "", 300),
      caption: multiline(input.caption ?? current?.caption ?? "", 2_200),
      status: current ? nextStatusAfterRevision(current) : "candidate",
      spec: normalizeSpec(input.spec),
      requests: current?.requests ?? [],
      revision: (current?.revision ?? 0) + 1,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    };
    validateReel(reel);
    await this.#write(reel);
    return this.#withRuntime(reel);
  }

  /** Admin edits: title/concept/caption/status and on-screen text slots only. */
  async save(id, changes, expectedRevision) {
    const current = stripRuntime(await this.get(id));
    assertRevision(current, expectedRevision);
    const spec = structuredClone(current.spec);
    const slots = new Map(textSlots(spec).map((slot) => [slot.path, slot]));
    for (const edit of changes?.edits ?? []) {
      const slot = slots.get(edit?.path);
      if (!slot) throw new EditorialError("INVALID_REEL_TEXT_PATH", `수정할 수 없는 문구 위치입니다: ${edit?.path}`);
      setPath(spec, slot.path, slot.multiline ? multiline(edit.value, MAX_TEXT) : text(edit.value, MAX_TEXT));
    }
    // An open request keeps the reel in "changes_requested" even if a stale form submits an earlier status.
    const requested = changes?.status ?? current.status;
    const hasOpen = current.requests.some((request) => request.status === "open");
    const status = hasOpen && ["candidate", "revised"].includes(requested) ? "changes_requested" : requested;
    const updated = {
      ...current,
      title: changes?.title !== undefined ? text(changes.title, 120) : current.title,
      concept: changes?.concept !== undefined ? text(changes.concept, 300) : current.concept,
      caption: changes?.caption !== undefined ? multiline(changes.caption, 2_200) : current.caption,
      status,
      spec,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    };
    validateReel(updated);
    await this.#write(updated);
    return this.#withRuntime(updated);
  }

  async addRequest(id, input) {
    const current = stripRuntime(await this.get(id));
    const note = multiline(input?.note, 1_000);
    if (!note) throw new EditorialError("REEL_REQUEST_EMPTY", "수정 요청 내용을 입력해 주세요.");
    const target = input?.target ? String(input.target) : null;
    if (target && !textSlots(current.spec).some((slot) => slot.path === target)) {
      throw new EditorialError("INVALID_REEL_TEXT_PATH", "요청 대상 문구를 찾을 수 없습니다.");
    }
    const time = Number.isFinite(input?.time) ? Math.round(input.time * 10) / 10 : null;
    const request = {
      id: `rq-${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`,
      target,
      time,
      note,
      status: "open",
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolution: null,
    };
    const updated = {
      ...current,
      requests: [...current.requests, request],
      status: "changes_requested",
      revision: current.revision + 1,
      updatedAt: request.createdAt,
    };
    validateReel(updated);
    await this.#write(updated);
    return { reel: await this.#withRuntime(updated), request };
  }

  async resolveRequest(id, requestId, resolution = "") {
    return this.#updateRequest(id, requestId, (request) => ({
      ...request,
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      resolution: multiline(resolution, 1_000) || null,
    }));
  }

  async withdrawRequest(id, requestId) {
    return this.#updateRequest(id, requestId, null);
  }

  async delete(id) {
    await this.get(id);
    await rm(this.#reelPath(id), { force: true });
    await rm(path.join(this.renderDirectory, id), { recursive: true, force: true });
    return { id, deleted: true };
  }

  async openRequests() {
    const reels = await this.list();
    return reels.flatMap((reel) => {
      const slots = new Map(reel.slots.map((slot) => [slot.path, slot]));
      return reel.requests
        .filter((request) => request.status === "open")
        .map((request) => ({ reelId: reel.id, reelTitle: reel.title, revision: reel.revision, ...request, targetSlot: slots.get(request.target) ?? null }));
    });
  }

  async readRenderStatus(id) {
    assertSafeId(id);
    try {
      const value = JSON.parse(await readFile(path.join(this.renderDirectory, id, "status.json"), "utf8"));
      return { ...emptyRenderStatus(), ...value };
    } catch (error) {
      if (error?.code === "ENOENT") return emptyRenderStatus();
      throw error;
    }
  }

  async writeRenderStatus(id, status) {
    assertSafeId(id);
    const current = await this.readRenderStatus(id);
    const next = { ...current, ...status, updatedAt: new Date().toISOString() };
    await writeJson(path.join(this.renderDirectory, id, "status.json"), next);
    return next;
  }

  /** Marks renders whose process is gone (e.g. the server restarted mid-render) as failed. */
  async recoverInterruptedRenders(isRunning = processIsRunning) {
    const recovered = [];
    for (const reel of await this.list()) {
      const render = reel.render;
      if (!["queued", "rendering"].includes(render.status)) continue;
      if (render.pid && isRunning(render.pid)) continue;
      await this.writeRenderStatus(reel.id, { status: "failed", phase: "중단됨", error: "렌더가 중간에 멈췄어요. 다시 렌더해 주세요." });
      recovered.push(reel.id);
    }
    return recovered;
  }

  outputPath(id) {
    assertSafeId(id);
    return path.join(this.renderDirectory, id, "output.mp4");
  }

  async #updateRequest(id, requestId, transform) {
    const current = stripRuntime(await this.get(id));
    const index = current.requests.findIndex((request) => request.id === requestId);
    if (index < 0) throw new EditorialError("REEL_REQUEST_NOT_FOUND", "수정 요청을 찾을 수 없습니다.", 404);
    const requests = [...current.requests];
    if (transform) requests[index] = transform(requests[index]);
    else requests.splice(index, 1);
    const hasOpen = requests.some((request) => request.status === "open");
    const status = current.status === "changes_requested" && !hasOpen
      ? (requests.some((request) => request.status === "resolved") ? "revised" : "candidate")
      : current.status;
    const updated = { ...current, requests, status, revision: current.revision + 1, updatedAt: new Date().toISOString() };
    validateReel(updated);
    await this.#write(updated);
    return this.#withRuntime(updated);
  }

  #reelPath(id) {
    assertSafeId(id);
    return path.join(this.reelsDirectory, `${id}.json`);
  }

  async #write(reel) {
    await writeJson(this.#reelPath(reel.id), reel);
  }

  async #withRuntime(reel) {
    return { ...reel, duration: specDuration(reel.spec), specHash: specHash(reel.spec), slots: textSlots(reel.spec), render: await this.readRenderStatus(reel.id) };
  }
}

/** Every piece of on-screen text in render order, with the path the Admin may edit. */
export function textSlots(spec) {
  const slots = [];
  (spec.stacks ?? []).forEach((stack, stackIndex) => {
    stack.items.forEach((item, itemIndex) => {
      if (item.style === "bar") return;
      slots.push({
        path: `stacks.${stackIndex}.items.${itemIndex}.text`,
        kind: item.style,
        time: stack.t0,
        end: stack.t1,
        text: item.text,
        multiline: item.style === "big",
      });
    });
  });
  (spec.statusLines ?? []).forEach((line, index) => {
    slots.push({ path: `statusLines.${index}.text`, kind: "status", time: line.t0, end: line.t1, text: line.text, multiline: false });
  });
  (spec.lyrics ?? []).forEach((lyric, index) => {
    if (lyric.label !== undefined) {
      slots.push({ path: `lyrics.${index}.label`, kind: "lyric-label", time: lyric.t0, end: lyric.t1, text: lyric.label, multiline: false });
    }
    slots.push({ path: `lyrics.${index}.text`, kind: "lyric", time: lyric.t0, end: lyric.t1, text: lyric.text, multiline: false });
  });
  slots.push({ path: "credit", kind: "credit", time: 0, end: specDuration(spec), text: spec.credit, multiline: false });
  return slots.sort((left, right) => left.time - right.time || kindOrder(left.kind) - kindOrder(right.kind));
}

/** Identifies what a render shows; requests and caption edits do not change it. */
export function specHash(spec) {
  return createHash("sha256").update(JSON.stringify(spec)).digest("hex").slice(0, 16);
}

export function specDuration(spec) {
  return Math.round((spec.segments ?? []).reduce((sum, segment) => sum + segment.end - segment.start, 0) * 1000) / 1000;
}

export function normalizeSpec(input) {
  if (!input || typeof input !== "object") throw new EditorialError("REEL_SPEC_REQUIRED", "릴스 렌더 스펙이 필요합니다.");
  const timed = (value) => ({ t0: number(value?.t0), t1: number(value?.t1) });
  return {
    color: String(input.color ?? "red"),
    credit: text(input.credit ?? "", MAX_TEXT),
    segments: (input.segments ?? []).map((segment) => ({
      source: String(segment?.source ?? "").trim(),
      start: number(segment?.start),
      end: number(segment?.end),
      grade: String(segment?.grade ?? input.color ?? "red"),
      ...(segment?.lift ? { lift: String(segment.lift) } : {}),
      punches: (segment?.punches ?? []).map((punch) => ({ t: number(punch?.t), ...(punch?.shake ? { shake: true } : {}) })),
    })),
    stacks: (input.stacks ?? []).map((stack) => ({
      ...timed(stack),
      y: number(stack?.y ?? 860),
      dim: stack?.dim !== false,
      items: (stack?.items ?? []).map((item) => ({
        style: String(item?.style ?? ""),
        text: item?.style === "big" ? multiline(item?.text, MAX_TEXT) : text(item?.text, MAX_TEXT),
        ...(item?.color ? { color: String(item.color) } : {}),
      })),
    })),
    statusLines: (input.statusLines ?? []).map((line) => ({ ...timed(line), text: text(line?.text, MAX_TEXT), ...(line?.pulse ? { pulse: true } : {}) })),
    lyrics: (input.lyrics ?? []).map((lyric) => ({
      ...timed(lyric),
      text: text(lyric?.text, MAX_TEXT),
      ...(lyric?.label !== undefined && lyric?.label !== null ? { label: text(lyric.label, MAX_TEXT) } : {}),
      ...(lyric?.color ? { color: String(lyric.color) } : {}),
    })),
    bands: (input.bands ?? []).map(timed),
    flashes: (input.flashes ?? []).map((flash) => ({ t: number(flash?.t), a: number(flash?.a ?? 0.35) })),
    dims: (input.dims ?? []).map((dim) => ({ t: number(dim?.t), a: number(dim?.a ?? 0.3), d: number(dim?.d ?? 0.5) })),
  };
}

export function validateReel(reel) {
  assertSafeId(reel?.id);
  if (!text(reel.title, 120)) throw new EditorialError("REEL_TITLE_REQUIRED", "릴스 제목이 필요합니다.");
  if (!VALID_STATUSES.has(reel.status)) throw new EditorialError("INVALID_REEL_STATUS", "릴스 검토 상태가 올바르지 않습니다.");
  if (!Number.isInteger(reel.revision) || reel.revision < 1) throw new EditorialError("INVALID_REEL_REVISION", "릴스 revision이 올바르지 않습니다.");
  if (!Array.isArray(reel.requests)) throw new EditorialError("INVALID_REEL_REQUESTS", "수정 요청 목록이 올바르지 않습니다.");
  const spec = reel.spec;
  if (!spec || !COLORS.has(spec.color)) throw new EditorialError("INVALID_REEL_COLOR", "스펙 색상은 red 또는 blue여야 합니다.");
  if (!spec.credit) throw new EditorialError("REEL_CREDIT_REQUIRED", "화면 출처 문구가 필요합니다.");
  if (!Array.isArray(spec.segments) || spec.segments.length === 0 || spec.segments.length > 12) {
    throw new EditorialError("INVALID_REEL_SEGMENTS", "영상 구간은 1~12개여야 합니다.");
  }
  for (const segment of spec.segments) {
    if (!isHttpUrl(segment.source)) throw new EditorialError("INVALID_REEL_SOURCE_URL", "영상 구간의 원본은 http(s) URL이어야 합니다.");
    if (!(segment.start >= 0 && segment.end > segment.start)) throw new EditorialError("INVALID_REEL_SEGMENT", "영상 구간의 시작·종료가 올바르지 않습니다.");
    if (!COLORS.has(segment.grade)) throw new EditorialError("INVALID_REEL_GRADE", "구간 색보정은 red 또는 blue여야 합니다.");
    for (const punch of segment.punches) {
      if (!(punch.t >= 0 && punch.t <= segment.end - segment.start)) throw new EditorialError("INVALID_REEL_PUNCH", "줌 포인트가 구간 밖에 있습니다.");
    }
  }
  const duration = specDuration(spec);
  if (duration > MAX_TOTAL_SECONDS) throw new EditorialError("REEL_TOO_LONG", "전체 영상은 180초를 넘을 수 없습니다.");
  const inRange = (item) => item.t0 >= 0 && item.t1 > item.t0 && item.t0 <= duration;
  for (const stack of spec.stacks) {
    if (!inRange(stack)) throw new EditorialError("INVALID_REEL_TIMING", "문구 묶음의 표시 시간이 올바르지 않습니다.");
    for (const item of stack.items) {
      if (!STACK_STYLES.has(item.style)) throw new EditorialError("INVALID_REEL_STYLE", `알 수 없는 문구 스타일입니다: ${item.style}`);
      if (item.style !== "bar" && !item.text) throw new EditorialError("REEL_TEXT_REQUIRED", "비어 있는 화면 문구가 있습니다.");
      if (item.color && !COLORS.has(item.color)) throw new EditorialError("INVALID_REEL_COLOR", "문구 색상은 red 또는 blue여야 합니다.");
    }
  }
  for (const item of [...spec.lyrics, ...spec.statusLines]) {
    if (!inRange(item)) throw new EditorialError("INVALID_REEL_TIMING", "가사·상태 문구의 표시 시간이 올바르지 않습니다.");
    if (!item.text) throw new EditorialError("REEL_TEXT_REQUIRED", "비어 있는 화면 문구가 있습니다.");
    if (item.color && !COLORS.has(item.color)) throw new EditorialError("INVALID_REEL_COLOR", "가사 색상은 red 또는 blue여야 합니다.");
  }
  return reel;
}

function nextStatusAfterRevision(current) {
  // A re-registered spec answers the open requests; keep terminal states otherwise.
  if (current.status === "changes_requested" || current.requests.some((request) => request.status === "open")) return "revised";
  if (current.status === "published") return "published";
  return current.status === "approved" ? "revised" : current.status;
}

function kindOrder(kind) {
  return ["credit", "kicker", "label", "big", "line", "sub", "tag", "status", "lyric-label", "lyric"].indexOf(kind);
}

function setPath(target, dottedPath, value) {
  const keys = dottedPath.split(".");
  let node = target;
  for (const key of keys.slice(0, -1)) node = node[/^\d+$/u.test(key) ? Number(key) : key];
  node[keys.at(-1)] = value;
}

function text(value, maxLength) {
  return String(value ?? "").replace(/\s+/gu, " ").trim().slice(0, maxLength);
}

function multiline(value, maxLength) {
  return String(value ?? "").replace(/\r\n/gu, "\n").split("\n").map((line) => line.replace(/[ \t]+/gu, " ").trim()).join("\n").trim().slice(0, maxLength);
}

function number(value) {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(parsed) ? Math.round(parsed * 1000) / 1000 : Number.NaN;
}

function isHttpUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function assertSafeId(id) {
  if (!SAFE_ID.test(String(id ?? ""))) throw new EditorialError("INVALID_REEL_ID", "릴스 ID는 영문 소문자·숫자·하이픈만 사용할 수 있습니다.");
}

function assertRevision(current, expectedRevision) {
  if (!Number.isInteger(expectedRevision) || current.revision !== expectedRevision) {
    throw new EditorialError("REVISION_CONFLICT", "릴스가 변경되었습니다. 새로고침한 뒤 다시 시도해 주세요.", 409);
  }
}

function stripRuntime(reel) {
  const { render: _render, slots: _slots, duration: _duration, specHash: _specHash, ...value } = reel;
  return value;
}

async function writeJson(filePath, value) {
  const directory = path.dirname(filePath);
  await mkdir(directory, { recursive: true });
  const temporaryPath = path.join(directory, `.${path.basename(filePath)}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`);
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

function processIsRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}

function emptyRenderStatus() {
  return {
    status: "idle", progress: 0, phase: "대기", error: null, outputReady: false,
    renderedRevision: null, renderedSpecHash: null, startedAt: null, completedAt: null, updatedAt: null,
  };
}
