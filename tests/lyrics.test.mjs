import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { layoutLyrics, lyricsWarnings, plainLyricLines, tokenizeLyricLine } from "../shared/lyrics.mjs";

const lines = (text) => text.split("\n");
const text = (line) => line.segments.map((segment) => (
  segment.type === "overlap" ? segment.lyric.map((part) => part.text).join("") : segment.text
)).join("");

/** 행마다 [회차 번호, 첫 줄] — 바 없는 행은 번호 자리에 "", 처음부터 한 번 더는 "↻". */
function outline(source) {
  return layoutLyrics(lines(source)).rows.map((row) => {
    if (row.type === "again") return ["↻", `${row.times}`];
    if (row.type === "warning") return ["!", row.code];
    return [row.bar ? row.bar.label ?? "┃" : "", text(row.lines.find((line) => line.kind !== "cue") ?? row.lines[0])];
  });
}

test("구호·메아리·동시 구호·지시문·연호를 조각으로 나눈다", () => {
  assert.deepEqual(tokenizeLyricLine("들어라! (들어라!) 그리고! (어이!)").segments, [
    { type: "text", text: "들어라! " },
    { type: "call", text: "들어라!", echo: true },
    { type: "text", text: " 그리고! " },
    { type: "call", text: "어이!", echo: false },
  ]);
  assert.deepEqual(tokenizeLyricLine("아아 {외쳐라 하늘이 듣도록|어이x6}").segments[1], {
    type: "overlap",
    lyric: [{ type: "text", text: "외쳐라 하늘이 듣도록" }],
    call: "어이 어이 어이 어이 어이 어이",
  });
  assert.deepEqual(tokenizeLyricLine("우리는 *승리한다*").segments, [
    { type: "text", text: "우리는 " },
    { type: "shout", text: "승리한다" },
  ]);
  assert.equal(tokenizeLyricLine("[고대 연호]").kind, "cue");
  assert.deepEqual(tokenizeLyricLine("(고대! ×8)"), { kind: "call", segments: [{ type: "call", text: Array(8).fill("고대!").join(" "), echo: false }] });
});

test("이어지는 반복과 떨어진 반복을 곡 전체에서 이어서 센다", () => {
  // 성대 승리를 위하여: 한 번, 연호, 그리고 ×2 → 1/3, 2/3, 3/3
  const verse = "오오오 오오오 오오오오\n오오 오오오 오오오오 (어깨동무!)\n외쳐라 그대여 우리의 승리를\n빛나라 그대여 영원히";
  assert.deepEqual(outline(`${verse}\n\n[성대 연호]\n\n${verse}\n×2`).map(([label]) => label), ["1/3", "", "2/3", "3/3"]);

  // 한양을 위하여: 지시문이 붙은 회차도 같은 절로 센다
  const hanyang = "한양의 승리를 위하여\n오늘도 힘차게 외치자\n하늘에 소리쳐 우리의 함성을\n한양의 승리를 위하여";
  const layout = layoutLyrics(lines(`오~오오오 (애국한양!)\n\n${hanyang}\n\n${hanyang}\n\n[무반주]\n${hanyang}\n\n${hanyang}`));
  assert.deepEqual(layout.rows.map((row) => row.bar?.label ?? ""), ["", "1/4", "2/4", "3/4", "4/4"]);
  assert.equal(layout.rows[3].headCue, true);
});

test("떨어져서만 나오는 짧은 후렴은 번호를 달지 않는다", () => {
  const refrain = "싱글! 싱글벙글!\n싱글! 싱글벙글!";
  const source = `너의 얼굴은 싱글벙글\n\n${refrain}\n\n집에가지마 안암으로 와\n신촌은 골로골로 골로간다\n×4\n\n${refrain}`;
  assert.deepEqual(outline(source).map(([label]) => label), ["", "", "1/4", "2/4", "3/4", "4/4", ""]);
});

test("곡 끝에서 처음부터 되풀이하면 한 번만 쓰고 처음부터 한 번 더를 단다", () => {
  // 고밟꿈: 묶음 두 개를 |: :|로 반복하고, 맨 끝 :|로 곡 전체를 한 번 더
  const source = "|:\n저기 고대 겁도 없구나 ×2\n꽉꽉 밟아라\n:|\n|:\n고대가 꿈틀거리네\n꽉 밟아라~~~\n:|\n:|";
  assert.deepEqual(outline(source).map(([label]) => label), ["1/2", "2/2", "1/2", "2/2", "↻"]);

  // 연세여 사랑한다: 뒤에 마무리 한 줄만 남으면 접는다
  assert.deepEqual(outline("사랑한다 연세\n되어라\n\n사랑한다 연세\n이어라\n:|\n\n남을 사랑이어라").map(([label]) => label), ["", "", "↻", ""]);

  // 파란: 뒤에 많이 남으면 풀어 쓰고, 묶음 안 절이 바깥에 또 나오면 절마다 센다
  const blue = "오오~\n파란 수평선 너머 울리는 함성을\n파란 수평선 너머 울리는 메아리";
  const paran = `${blue}\n\nWe can! We do!\nWe can! we go!\n:|\n\n나 나나나\n\n${blue}\n\n파란 수평선 넘어 힘차게 나가자`;
  assert.deepEqual(outline(paran).map(([label]) => label), ["1/3", "1/2", "2/3", "2/2", "", "3/3", ""]);
});

test("바는 한 겹만 두고 안쪽 반복은 풀어 쓴다", () => {
  // 석탑: 첫 절 ×2를 포함한 곡 전체 ×2 → 곡은 한 번, 첫 절에만 1/2·2/2
  const source = "하늘을 향해\n이름모를\n은은한\n×2\n\n바람이 놀다간\n석공의\n들려온다\n:|";
  assert.deepEqual(outline(source).map(([label]) => label), ["1/2", "2/2", "", "↻"]);
});

test("한 줄만 다른 3줄 이상 덩어리는 같은 후렴으로 센다", () => {
  const a = "We are Young Tigers\nWe are Young Tigers\n우리는 아직 어려\n더 높이 뛰는 거야";
  const b = "We are Young Tigers\nWe are Young Tigers\n우리는 아직 어려\n더 높이 더 멀리 뛰는 거야";
  const source = `${a}\n\n${b}\n\n우리의! 빛나는! 오늘을!\n\n${a}\n×2\n\n${b}`;
  assert.deepEqual(outline(source).map(([label]) => label), ["1/5", "2/5", "", "3/5", "4/5", "5/5"]);
});

test("한 줄 반복은 한 줄로 두고 횟수만 단다", () => {
  const [row] = layoutLyrics(["알레 알레 알레 ×4"]).rows;
  assert.equal(row.lines.length, 1);
  assert.equal(row.lines[0].times, 4);
});

test("범위를 알 수 없는 반복 표기를 경고한다", () => {
  assert.equal(lyricsWarnings(lines("가사\n\n(X2)")).length, 1);
  assert.equal(lyricsWarnings(lines("가사\n|:\n다음")).length, 1);
  assert.deepEqual(lyricsWarnings(lines("가사\nX2")), []);
});

test("표기·구호·지시문을 뺀 가사 줄을 만든다", () => {
  assert.deepEqual(plainLyricLines(lines("[구절마다 따라 하기]\n\n새파란 하늘 아래 (새파란 하늘 아래)\n아아 {외쳐라|어이 ×6}\n우리는 *승리한다* ×2\n×2\n\n|:\n알레\n:|")), [
    "새파란 하늘 아래",
    "아아 외쳐라",
    "우리는 승리한다",
    "",
    "알레",
  ]);
});

test("편집본 가사는 모두 범위가 분명한 표기만 쓴다", async () => {
  const songsDirectory = path.join(import.meta.dirname, "..", "content", "editorial", "songs");
  const problems = [];
  for (const id of await readdir(songsDirectory)) {
    if (id.startsWith(".")) continue;
    const { song } = JSON.parse(await readFile(path.join(songsDirectory, id, "song.json"), "utf8"));
    const warnings = lyricsWarnings(song.lyrics?.lines ?? []);
    if (warnings.length) problems.push(`${id}: ${warnings.join(" / ")}`);
  }
  assert.deepEqual(problems, []);
});
