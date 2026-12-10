import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadShareSongs, loadShareTeams, songShareImagePath, songSharePath, teamSharePath } from "../share/song-share.mjs";
import { shareMetaBlock, songSharePages } from "../share/vite-song-pages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(path.join(root, "src/data/generated/catalog.json"), "utf8"));

test("공개 카탈로그의 모든 곡에 공유 정보가 만들어진다", () => {
  const songs = loadShareSongs(root);
  assert.equal(songs.length, catalog.songs.length);
  songs.forEach((song) => {
    assert.ok(song.pageTitle.includes(song.title), song.id);
    assert.ok(song.description.length > 0, `${song.id} 설명이 비어 있습니다.`);
    assert.ok(!song.description.includes("[*"), `${song.id} 설명에 주석 표기가 남았습니다.`);
  });
});

test("원곡이 있는 곡은 설명 첫머리에 원곡을 밝힌다", () => {
  const song = loadShareSongs(root).find(({ id }) => id === "korea-university-minjogui-aria");
  assert.ok(song);
  assert.match(song.description, /^원곡 Melodramma — Andrea Bocelli\./u);
});

test("공유 주소와 이미지 경로는 곡 ID로 정해진다", () => {
  assert.equal(songSharePath("a-b"), "/songs/a-b/");
  assert.equal(songShareImagePath("a-b"), "/og/songs/a-b.jpg");
});

test("공유 메타 태그는 값을 이스케이프하고 절대 주소를 쓴다", () => {
  const block = shareMetaBlock({ title: 'A "B" <C>', description: "x & y", pagePath: "/songs/a/", imagePath: "/og/songs/a.jpg" });
  assert.match(block, /content="A &quot;B&quot; &lt;C&gt;"/u);
  assert.match(block, /content="x &amp; y"/u);
  assert.match(block, /og:url" content="https:\/\/cheers\.app\.hurdoo\.kr\/songs\/a\/"/u);
  assert.match(block, /og:image" content="https:\/\/cheers\.app\.hurdoo\.kr\/og\/songs\/a\.jpg"/u);
});

test("운영 빌드는 팀 페이지마다 정적 index.html을 만든다", (t) => {
  // 운영 Nginx는 try_files $uri $uri/ =404라서 /teams/<id>/에도 실제 파일이 있어야 한다.
  const teamIds = readdirSync(path.join(root, "content/facts/teams"))
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(path.join(root, "content/facts/teams", file), "utf8")).teamId);
  assert.deepEqual(loadShareTeams(root).map(({ id }) => id).sort(), [...teamIds].sort());

  const outDir = mkdtempSync(path.join(tmpdir(), "cheers-pages-"));
  t.after(() => rmSync(outDir, { recursive: true, force: true }));
  writeFileSync(path.join(outDir, "index.html"), [
    "<html><head><title>응원가 아카이브</title>",
    '<meta name="description" content="" />',
    "<!-- share-meta --><!-- /share-meta -->",
    "</head><body></body></html>",
  ].join("\n"));
  const plugin = songSharePages();
  plugin.configResolved({ root, build: { outDir }, publicDir: path.join(root, "public") });
  plugin.closeBundle();

  for (const team of loadShareTeams(root)) {
    assert.equal(teamSharePath(team.id), `/teams/${team.id}/`);
    const file = path.join(outDir, "teams", team.id, "index.html");
    assert.ok(existsSync(file), `${team.id} 팀 페이지 파일이 없습니다.`);
    const html = readFileSync(file, "utf8");
    assert.ok(html.includes(`<title>${team.pageTitle} — 응원가 아카이브</title>`));
    assert.ok(html.includes(`/teams/${team.id}/`));
  }
  assert.ok(readFileSync(path.join(outDir, "sitemap.xml"), "utf8").includes("/teams/sogang-university/"));
});
