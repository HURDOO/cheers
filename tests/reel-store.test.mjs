import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { EditorialError } from "../scripts/content-editorial-store.mjs";
import { buildFilterGraph } from "../scripts/reel-renderer.mjs";
import { ReelStore, specDuration, textSlots } from "../scripts/reel-store.mjs";

async function fixture() {
  const projectRoot = await mkdtemp(path.join(tmpdir(), "cheers-reel-test-"));
  return { projectRoot, store: new ReelStore(projectRoot) };
}

function candidate(overrides = {}) {
  return {
    id: "demo-reel",
    title: "데모 릴스",
    concept: "테스트 컨셉",
    caption: "캡션 #태그",
    spec: {
      color: "red",
      credit: "영상 테스트 채널",
      segments: [
        { source: "https://www.youtube.com/watch?v=abcdefghijk", start: 10, end: 16, grade: "red", punches: [{ t: 4, shake: true }] },
        { source: "https://www.youtube.com/watch?v=lmnopqrstuv", start: 100, end: 104, grade: "blue" },
      ],
      stacks: [{ t0: 0, t1: 2.5, y: 830, items: [{ style: "kicker", text: "머리말" }, { style: "big", text: "첫 줄\n둘째 줄" }, { style: "bar" }] }],
      statusLines: [{ t0: 2.5, t1: 9, text: "반주 OFF", pulse: true }],
      lyrics: [{ t0: 3, t1: 5, text: "첫 가사", label: "2022" }, { t0: 5.1, t1: 8, text: "둘째 가사" }],
      bands: [{ t0: 2.5, t1: 9 }],
      flashes: [{ t: 6, a: 0.2 }],
      dims: [],
    },
    ...overrides,
  };
}

test("registers a candidate and lists every on-screen text slot in time order", async () => {
  const { store } = await fixture();
  const reel = await store.upsertCandidate(candidate());
  assert.equal(reel.status, "candidate");
  assert.equal(reel.revision, 1);
  assert.equal(reel.duration, 10);
  assert.deepEqual(reel.slots.map(({ path: slotPath }) => slotPath), [
    "credit",
    "stacks.0.items.0.text",
    "stacks.0.items.1.text",
    "statusLines.0.text",
    "lyrics.0.label",
    "lyrics.0.text",
    "lyrics.1.text",
  ]);
  assert.equal(reel.slots.find(({ kind }) => kind === "big").multiline, true);
  await assert.rejects(store.upsertCandidate(candidate()), (error) => error.code === "REEL_ID_CONFLICT");
});

test("admin edits may only change text slots and keep line breaks in big titles", async () => {
  const { store, projectRoot } = await fixture();
  const reel = await store.upsertCandidate(candidate());
  const saved = await store.save(reel.id, {
    caption: "새 캡션",
    edits: [{ path: "stacks.0.items.1.text", value: "새 첫 줄\r\n새 둘째 줄" }, { path: "lyrics.1.text", value: "  바뀐   가사 " }],
  }, reel.revision);
  assert.equal(saved.revision, 2);
  assert.equal(saved.spec.stacks[0].items[1].text, "새 첫 줄\n새 둘째 줄");
  assert.equal(saved.spec.lyrics[1].text, "바뀐 가사");
  assert.equal(saved.caption, "새 캡션");
  const stored = JSON.parse(await readFile(path.join(projectRoot, "content", "production", "reels", "demo-reel.json"), "utf8"));
  assert.equal(stored.slots, undefined, "runtime fields are not persisted");

  await assert.rejects(store.save(reel.id, { edits: [{ path: "segments.0.start", value: "0" }] }, saved.revision),
    (error) => error instanceof EditorialError && error.code === "INVALID_REEL_TEXT_PATH");
  await assert.rejects(store.save(reel.id, { edits: [{ path: "lyrics.1.text", value: "   " }] }, saved.revision),
    (error) => error.code === "REEL_TEXT_REQUIRED");
  await assert.rejects(store.save(reel.id, { caption: "x" }, reel.revision), (error) => error.code === "REVISION_CONFLICT");
});

test("requests move the reel through changes_requested, revised and back", async () => {
  const { store } = await fixture();
  const reel = await store.upsertCandidate(candidate());
  const { reel: requested, request } = await store.addRequest(reel.id, { target: "lyrics.0.text", time: 3.04, note: "가사를 더 짧게" });
  assert.equal(requested.specHash, reel.specHash, "requests do not change what the render shows");
  assert.equal(requested.status, "changes_requested");
  assert.equal(request.time, 3);
  await assert.rejects(store.addRequest(reel.id, { target: "nope", note: "x" }), (error) => error.code === "INVALID_REEL_TEXT_PATH");
  await assert.rejects(store.addRequest(reel.id, { note: "  " }), (error) => error.code === "REEL_REQUEST_EMPTY");

  const kept = await store.save(reel.id, { status: "candidate", caption: "캡션만 저장" }, requested.revision);
  assert.equal(kept.status, "changes_requested", "saving a form opened before the request keeps the request state");

  const open = await store.openRequests();
  assert.equal(open.length, 1);
  assert.equal(open[0].targetSlot.text, "첫 가사");

  const resolved = await store.resolveRequest(reel.id, request.id, "짧게 바꿈");
  assert.equal(resolved.status, "revised");
  assert.equal(resolved.requests[0].resolution, "짧게 바꿈");
  assert.equal((await store.openRequests()).length, 0);

  const { reel: again, request: second } = await store.addRequest(reel.id, { note: "전체 톤 조정" });
  assert.equal(again.status, "changes_requested");
  const withdrawn = await store.withdrawRequest(reel.id, second.id);
  assert.equal(withdrawn.status, "revised");
  assert.equal(withdrawn.requests.length, 1);
});

test("re-registering a spec answers open requests and keeps request history", async () => {
  const { store } = await fixture();
  const reel = await store.upsertCandidate(candidate());
  await store.addRequest(reel.id, { note: "도입 줄이기" });
  const current = await store.get(reel.id);
  await store.save(reel.id, { status: "approved" }, current.revision);
  const replaced = await store.upsertCandidate(candidate({ title: "데모 릴스 v2" }), { replace: true });
  assert.equal(replaced.status, "revised");
  assert.equal(replaced.revision, 4);
  assert.equal(replaced.requests.length, 1);
  assert.equal(replaced.createdAt, reel.createdAt);
});

test("rejects invalid specs", async () => {
  const { store } = await fixture();
  const bad = (spec) => store.upsertCandidate(candidate({ id: "bad-reel", spec: { ...candidate().spec, ...spec } }));
  await assert.rejects(bad({ color: "green" }), (error) => error.code === "INVALID_REEL_COLOR");
  await assert.rejects(bad({ segments: [] }), (error) => error.code === "INVALID_REEL_SEGMENTS");
  await assert.rejects(bad({ segments: [{ source: "file:///x.mp4", start: 0, end: 5, grade: "red" }] }), (error) => error.code === "INVALID_REEL_SOURCE_URL");
  await assert.rejects(bad({ segments: [{ source: "https://youtu.be/x", start: 5, end: 5, grade: "red" }] }), (error) => error.code === "INVALID_REEL_SEGMENT");
  await assert.rejects(bad({ segments: [{ source: "https://youtu.be/x", start: 0, end: 5, grade: "red", punches: [{ t: 9 }] }] }), (error) => error.code === "INVALID_REEL_PUNCH");
  await assert.rejects(bad({ segments: [{ source: "https://youtu.be/x", start: 0, end: 200, grade: "red" }] }), (error) => error.code === "REEL_TOO_LONG");
  await assert.rejects(bad({ stacks: [{ t0: 0, t1: 1, items: [{ style: "fancy", text: "x" }] }] }), (error) => error.code === "INVALID_REEL_STYLE");
  await assert.rejects(bad({ lyrics: [{ t0: 3, t1: 2, text: "x" }] }), (error) => error.code === "INVALID_REEL_TIMING");
  await assert.rejects(bad({ lyrics: [{ t0: 3, t1: 5, text: "x", color: "green" }] }), (error) => error.code === "INVALID_REEL_COLOR");
});

test("keeps a per-lyric school color for reels that mix both schools", async () => {
  const { store } = await fixture();
  const spec = candidate().spec;
  const reel = await store.upsertCandidate(candidate({ spec: { ...spec, lyrics: [{ ...spec.lyrics[0], color: "blue" }, spec.lyrics[1]] } }));
  assert.equal(reel.spec.lyrics[0].color, "blue");
  assert.equal("color" in reel.spec.lyrics[1], false);
});

test("renders left running by a dead process are marked failed on recovery", async () => {
  const { store } = await fixture();
  await store.upsertCandidate(candidate());
  await store.upsertCandidate(candidate({ id: "live-reel" }));
  await store.writeRenderStatus("demo-reel", { status: "rendering", progress: 63, pid: 111 });
  await store.writeRenderStatus("live-reel", { status: "rendering", progress: 10, pid: 222 });
  const recovered = await store.recoverInterruptedRenders((pid) => pid === 222);
  assert.deepEqual(recovered, ["demo-reel"]);
  assert.equal((await store.readRenderStatus("demo-reel")).status, "failed");
  assert.equal((await store.readRenderStatus("live-reel")).status, "rendering");
});

test("delete removes the candidate", async () => {
  const { store } = await fixture();
  await store.upsertCandidate(candidate());
  await store.delete("demo-reel");
  assert.deepEqual(await store.list(), []);
  await assert.rejects(store.get("demo-reel"), (error) => error.code === "REEL_NOT_FOUND");
});

test("filter graph trims each cached clip relative to its download start and joins audio per segment", () => {
  const spec = candidate().spec;
  assert.equal(specDuration(spec), 10);
  assert.equal(textSlots(spec).length, 7);
  const graph = buildFilterGraph(spec, [{ videoFrom: 9 }, { videoFrom: 99 }], [-3, 1.5]);
  assert.match(graph, /\[0:v\]trim=1:7,/u);
  assert.match(graph, /\[2:v\]trim=1:5,/u);
  assert.match(graph, /\[1:a\]atrim=10:16,.*volume=-3\.00dB,afade=t=in:d=0\.3/u);
  assert.match(graph, /\[3:a\]atrim=100:104,.*volume=1\.50dB,afade=t=in:d=0\.04,afade=t=out:st=2\.8:d=1\.2/u);
  assert.match(graph, /gte\(t,4\)\*26\*sin/u, "shake is applied to the punched segment");
  assert.match(graph, /colorbalance=bs=0\.08/u, "blue grade on the second segment");
  assert.match(graph, /\[bg\]\[4:v\]overlay/u, "overlay is the input after all segment pairs");
});
