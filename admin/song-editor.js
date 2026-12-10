import { parseInlineNotes, linkifyHttpUrls } from "../shared/inline-notes.mjs";
import { layoutLyrics } from "../shared/lyrics.mjs";

const escape = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const withBreaks = (value) => escape(value).replaceAll("\n", "<br>");

export function descriptionPreview(text) {
  if (!text.trim()) return '<p class="editor-empty">설명을 붙여 넣으면 여기에 표시돼요.</p>';
  let number = 0;
  return text.split(/\n{2,}/u).map((paragraph) => `<p>${parseInlineNotes(paragraph).map((token) => {
    if (token.type === "text") return withBreaks(token.value);
    const note = linkifyHttpUrls(token.value).map((part) => part.type === "link"
      ? `<a href="${escape(part.value)}" target="_blank" rel="noreferrer">${escape(part.value)}</a>`
      : withBreaks(part.value)).join("");
    return `<span class="editor-note"><button type="button" data-preview-note aria-label="주석 ${++number}" aria-expanded="false">[${number}]</button><span class="editor-note-body" hidden>${note}</span></span>`;
  }).join("")}</p>`).join("");
}

const AGAIN_COUNT = ["", "한", "두", "세", "네", "다섯"];

function lyricSegmentsHtml(segments) {
  return segments.map((segment) => {
    switch (segment.type) {
      case "text": return escape(segment.text);
      case "shout": return `<span class="lv-shout">${escape(segment.text)}</span>`;
      case "call": return `<span class="lv-call${segment.echo ? " is-echo" : ""}">${escape(segment.text)}</span>`;
      case "overlap": return `<span class="lv-ov"><span class="lv-ov__lyric">${lyricSegmentsHtml(segment.lyric)}</span><span class="lv-ov__call">${escape(segment.call)}</span></span>`;
      case "cue": return `<span class="lv-cue">${escape(segment.text)}</span>`;
      default: return `<span class="lv-mark">${escape(segment.text)}</span>`;
    }
  }).join("");
}

// 사이트 LyricsView와 같은 규칙(shared/lyrics.mjs)으로 그린다. 범위를 알 수 없는 반복 표기는 여기서만 경고한다.
export function lyricsPreview(text) {
  if (!text.trim()) return '<p class="editor-empty">가사를 붙여 넣으면 여기에 표시돼요.</p>';
  const rows = layoutLyrics(text).rows.map((row) => {
    if (row.type === "warning") return `<p class="lv-warning">${escape(row.text)}</p>`;
    if (row.type === "again") return `<div class="lv-row"><span class="lv-gut"></span><p class="lv-again">↻ 처음부터 ${AGAIN_COUNT[row.times] ?? row.times} 번 더</p></div>`;
    const bar = row.bar
      ? `<span class="lv-seg${row.bar.start ? " is-start" : ""}${row.bar.end ? " is-end" : ""}">${row.bar.label ? `<b>${escape(row.bar.label)}</b>` : ""}</span>`
      : "";
    const lines = row.lines.map((line) => (
      `<span class="lv-line${line.kind === "lyric" ? "" : ` lv-line--${line.kind}`}">${lyricSegmentsHtml(line.segments)}${line.times > 1 ? `<span class="lv-times">×${line.times}</span>` : ""}</span>`
    )).join("");
    return `<div class="lv-row${row.headCue ? " has-head" : ""}"><span class="lv-gut">${bar}</span><p class="lv-stanza">${lines}</p></div>`;
  });
  return `<div class="lv">${rows.join("")}</div>`;
}

export function readSongDraft(storage, key) {
  try {
    const draft = JSON.parse(storage.getItem(key));
    return draft?.version === 1 && draft.form && typeof draft.form.descriptionText === "string"
      && Array.isArray(draft.form.lyrics?.lines) && Array.isArray(draft.form.videos)
      ? draft : null;
  } catch {
    return null;
  }
}

// A stale draft stays readable, but cannot replace a newer saved revision.
export function canRestoreSongDraft(draft, revision) {
  return Boolean(draft && draft.revision === revision);
}

export function draftText(draft) {
  const song = draft.form;
  return [
    `곡: ${song.title}`, `별칭: ${(song.aliases ?? []).join(", ")}`,
    `대표 문구: ${(song.symbolicLines ?? []).join(" / ")}`,
    "", "설명", song.descriptionText, "", "가사", song.lyrics.lines.join("\n"),
    "", "영상", ...song.videos.map((video) => `${video.rank}. ${video.title}\n${video.channelName}\n${video.sourceUrl}\n${video.attributionText}`),
    "", "간단 정보", ...(song.quickFacts ?? []).map((fact) => `${fact.label}: ${fact.value}`),
    "", "원곡·응원가 관계", ...(song.relationships ?? []).map((item) => `${item.type}: ${item.targetId}`),
    "", `소속: ${song.organizationId}`, `작업 라벨: ${song.workflowStage}`, `조사 범위: ${song.scopeStatus}`,
  ].join("\n");
}
