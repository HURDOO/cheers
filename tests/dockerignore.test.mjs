import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lines = readFileSync(path.join(root, ".dockerignore"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

// 이미지 빌드는 content/facts의 팀·곡 사실 시트로 팀 페이지와 곡 사실을 만듭니다.
// content 전체를 빼면 운영 이미지에서 /teams/<id>/가 사라집니다.
test(".dockerignore는 빌드가 읽는 content/facts를 이미지 빌드에 남긴다", () => {
  assert.ok(!lines.includes("content"), "content 폴더 전체를 빼면 안 됩니다");
  assert.ok(!lines.includes("content/facts"));
  const lastContentRule = lines.filter((line) => /^!?content\//u.test(line)).at(-1);
  assert.equal(lastContentRule, "!content/facts");
});
