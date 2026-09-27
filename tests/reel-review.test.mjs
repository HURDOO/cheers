import assert from "node:assert/strict";
import test from "node:test";
import { captureReelChanges, formatTimecode, reelReviewHtml, reelRowHtml, renderState } from "../admin/reel-review.js";

const reel = {
  id: "demo-reel",
  title: "데모 <릴스>",
  concept: "컨셉",
  caption: "캡션",
  status: "changes_requested",
  revision: 4,
  duration: 12.5,
  slots: [
    { path: "credit", kind: "credit", time: 0, text: "영상 채널", multiline: false },
    { path: "stacks.0.items.1.text", kind: "big", time: 0, text: "첫 줄\n둘째 줄", multiline: true },
    { path: "lyrics.0.text", kind: "lyric", time: 3.2, text: "가사", multiline: false },
  ],
  requests: [
    { id: "rq-1", target: "lyrics.0.text", time: 3.2, note: "짧게", status: "open", resolution: null },
    { id: "rq-2", target: null, time: null, note: "톤", status: "resolved", resolution: "바꿈" },
  ],
  render: { status: "completed", outputReady: true, renderedRevision: 3, completedAt: "2026-09-27T00:00:00Z" },
};

test("render state flags a finished render that is older than the saved revision", () => {
  assert.equal(renderState(reel).key, "stale");
  assert.equal(renderState({ ...reel, render: { ...reel.render, renderedRevision: 4 } }).key, "fresh");
  // With spec hashes, a revision bump from requests alone keeps the render fresh.
  assert.equal(renderState({ ...reel, specHash: "abc", render: { ...reel.render, renderedSpecHash: "abc" } }).key, "fresh");
  assert.equal(renderState({ ...reel, specHash: "abd", render: { ...reel.render, renderedRevision: 4, renderedSpecHash: "abc" } }).key, "stale");
  assert.equal(renderState({ ...reel, render: { status: "rendering", progress: 41.6 } }).label, "렌더 중 42%");
  assert.equal(renderState({ ...reel, render: { status: "idle", outputReady: false } }).key, "none");
});

test("captures only text slots that changed, keeping line breaks", () => {
  const form = new FormData();
  form.set("title", " 새 제목 ");
  form.set("status", "approved");
  form.set("caption", "새 캡션");
  form.set("slot:credit", "영상 채널");
  form.set("slot:stacks.0.items.1.text", "첫 줄\r\n바뀐 줄");
  form.set("slot:lyrics.0.text", "가사 ");
  assert.deepEqual(captureReelChanges(form, reel), {
    title: "새 제목",
    status: "approved",
    caption: "새 캡션",
    edits: [{ path: "stacks.0.items.1.text", value: "첫 줄\n바뀐 줄" }],
  });
});

test("markup escapes text, marks slots with open requests and links timecodes", () => {
  const row = reelRowHtml(reel);
  assert.match(row, /데모 &lt;릴스&gt;/u);
  assert.match(row, /열린 요청 1/u);
  assert.match(row, /다시 렌더 필요/u);
  const review = reelReviewHtml(reel, { toolsReady: true });
  assert.match(review, /<textarea name="slot:stacks\.0\.items\.1\.text"[^>]*>첫 줄\n둘째 줄<\/textarea>/u);
  assert.match(review, /data-seek="3\.2">0:03\.2</u);
  assert.match(review, /<span class="pill orange">요청 1<\/span>/u);
  assert.match(review, /↳ 바꿈/u);
  assert.match(review, /data-withdraw-request="rq-1"/u);
  assert.doesNotMatch(review, /data-withdraw-request="rq-2"/u);
  assert.match(reelReviewHtml(reel, { toolsReady: false }), /data-render-reel disabled/u);
});

test("formats timecodes", () => {
  assert.equal(formatTimecode(0), "0:00.0");
  assert.equal(formatTimecode(71.25), "1:11.3");
  assert.equal(formatTimecode(null), "전체");
});
