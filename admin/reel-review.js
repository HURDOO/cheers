// Reel review board: candidates arrive rendered from the producer; the reviewer edits on-screen text,
// leaves change requests, and approves. Pure helpers so the markup and change capture stay testable.

export const REEL_STATUS_LABELS = {
  candidate: "후보",
  changes_requested: "수정 요청",
  revised: "수정 완료",
  approved: "승인",
  published: "업로드 완료",
};
export const REEL_STATUS_COLORS = {
  candidate: "blue",
  changes_requested: "orange",
  revised: "purple",
  approved: "green",
  published: "gray",
};
const SLOT_KIND_LABELS = {
  credit: "출처",
  kicker: "머리말",
  label: "라벨",
  big: "큰 제목",
  line: "가사 카드",
  sub: "부제",
  tag: "태그",
  status: "상단 상태",
  "lyric-label": "가사 라벨",
  lyric: "가사",
};

const html = (value) => String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

export function formatTimecode(seconds) {
  if (!Number.isFinite(seconds)) return "전체";
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${(whole - minutes * 60).toFixed(1).padStart(4, "0")}`;
}

export function openRequests(reel) {
  return (reel.requests ?? []).filter((request) => request.status === "open");
}

/** "stale" when the saved spec differs from what the last finished render shows. */
export function renderState(reel) {
  const render = reel.render ?? { status: "idle" };
  if (["queued", "rendering"].includes(render.status)) return { key: "rendering", label: `렌더 중 ${Math.round(render.progress ?? 0)}%`, color: "blue" };
  if (render.status === "failed") return { key: "failed", label: "렌더 실패", color: "red" };
  if (!render.outputReady) return { key: "none", label: "영상 없음", color: "gray" };
  const rendered = render.renderedSpecHash ? render.renderedSpecHash === reel.specHash : render.renderedRevision === reel.revision;
  if (!rendered) return { key: "stale", label: "다시 렌더 필요", color: "orange" };
  return { key: "fresh", label: "최신 영상", color: "green" };
}

export function reelRowHtml(reel) {
  const state = renderState(reel);
  const open = openRequests(reel).length;
  return `
    <tr class="row-clickable" data-reel-row="${html(reel.id)}" tabindex="0">
      <td><div class="entity-primary"><span class="entity-avatar reel-avatar">9:16</span><div class="entity-primary-copy"><strong>${html(reel.title)}</strong><small>${html(reel.concept || reel.id)}</small></div></div></td>
      <td><span class="pill ${REEL_STATUS_COLORS[reel.status] ?? "gray"}">${html(REEL_STATUS_LABELS[reel.status] ?? reel.status)}</span></td>
      <td>${open ? `<span class="pill orange">열린 요청 ${open}</span>` : `<span class="muted-cell">없음</span>`}</td>
      <td><div class="render-state-cell"><span class="pill ${state.color}">${html(state.label)}</span>${state.key === "rendering" ? `<small>${html(reel.render.phase ?? "")}</small>` : ""}</div></td>
      <td><div class="stage-cell"><span>${html(formatTimecode(reel.duration))}</span><small>rev ${reel.revision}</small></div></td>
    </tr>`;
}

function slotField(slot) {
  const name = `slot:${slot.path}`;
  if (slot.multiline) {
    return `<textarea name="${html(name)}" rows="${Math.max(2, slot.text.split("\n").length)}" maxlength="200" data-slot-input>${html(slot.text)}</textarea>`;
  }
  return `<input name="${html(name)}" value="${html(slot.text)}" maxlength="200" data-slot-input />`;
}

function requestItem(request, slots) {
  const slot = slots.find(({ path }) => path === request.target);
  const where = [Number.isFinite(request.time) ? formatTimecode(request.time) : null, slot ? `${SLOT_KIND_LABELS[slot.kind] ?? slot.kind} "${slot.text.replace(/\n/gu, " ")}"` : null]
    .filter(Boolean).join(" · ") || "영상 전체";
  return `
    <li class="reel-request ${request.status === "open" ? "is-open" : "is-resolved"}">
      <div class="reel-request-head">
        <span class="pill ${request.status === "open" ? "orange" : "green"}">${request.status === "open" ? "요청 중" : "반영됨"}</span>
        ${Number.isFinite(request.time) ? `<button type="button" class="reel-timecode" data-seek="${request.time}">${html(formatTimecode(request.time))}</button>` : ""}
        <small>${html(where)}</small>
        ${request.status === "open" ? `<button type="button" class="text-button" data-withdraw-request="${html(request.id)}">요청 취소</button>` : ""}
      </div>
      <p>${html(request.note)}</p>
      ${request.resolution ? `<p class="reel-request-resolution">↳ ${html(request.resolution)}</p>` : ""}
    </li>`;
}

export function requestListHtml(reel) {
  const requests = [...(reel.requests ?? [])].reverse();
  if (requests.length === 0) return `<p class="field-help">아직 수정 요청이 없어요.</p>`;
  return `<ul class="reel-request-list">${requests.map((request) => requestItem(request, reel.slots ?? [])).join("")}</ul>`;
}

export function playerHtml(reel) {
  const render = reel.render ?? {};
  if (render.outputReady) {
    return `<video id="reel-player" controls playsinline preload="metadata" src="/api/reels/${encodeURIComponent(reel.id)}/output?v=${html(render.completedAt ?? "")}"></video>`;
  }
  return `<div class="reel-player-empty">${renderState(reel).key === "rendering" ? "렌더 중이에요" : "아직 렌더된 영상이 없어요"}</div>`;
}

export function renderCardHtml(reel, { toolsReady }) {
  const state = renderState(reel);
  const render = reel.render ?? {};
  const busyRender = state.key === "rendering";
  return `
        <div class="reel-render-card ${state.key === "failed" ? "is-failed" : ""}">
          <div><strong><span class="pill ${state.color}">${html(state.label)}</span></strong><span>${render.renderedRevision ? `영상 rev ${render.renderedRevision} · 문서 rev ${reel.revision}` : `문서 rev ${reel.revision}`}</span></div>
          ${busyRender ? `<div class="render-progress"><span style="width:${Math.max(0, Math.min(100, render.progress ?? 0))}%"></span></div><p>${html(render.phase ?? "")}</p>` : ""}
          ${state.key === "failed" ? `<p>${html(render.error ?? "")}</p>` : ""}
          ${state.key === "stale" ? `<p>저장된 문구가 영상보다 새로워요. 다시 렌더하면 반영돼요.</p>` : ""}
          <div class="reel-render-actions">
            <button type="button" class="button button-primary" data-render-reel ${toolsReady && !busyRender ? "" : "disabled"}>${busyRender ? "렌더 중…" : "저장하고 다시 렌더"}</button>
            ${render.outputReady ? `<a class="button button-secondary" href="/api/reels/${encodeURIComponent(reel.id)}/output" download="${html(reel.id)}.mp4">MP4</a>` : ""}
          </div>
          ${toolsReady ? "" : `<p class="field-help">이 Mac에 ffmpeg · yt-dlp · swift가 있어야 렌더할 수 있어요.</p>`}
        </div>`;
}

export function reelReviewHtml(reel, { toolsReady }) {
  const openBySlot = new Map();
  for (const request of openRequests(reel)) if (request.target) openBySlot.set(request.target, (openBySlot.get(request.target) ?? 0) + 1);
  return `
    <div class="reel-review">
      <aside class="reel-review-player">
        <div id="reel-player-slot">${playerHtml(reel)}</div>
        <div id="reel-render-slot">${renderCardHtml(reel, { toolsReady })}</div>
      </aside>
      <div class="reel-review-main">
        <section class="form-section">
          <header class="form-section-header"><div><h3>개요</h3><p>${html(reel.concept || "컨셉 설명 없음")}</p></div></header>
          <div class="field-grid">
            <label class="field field-wide"><span>제목</span><input name="title" value="${html(reel.title)}" maxlength="120" required /></label>
            <label class="field"><span>검토 상태</span><select name="status">${Object.entries(REEL_STATUS_LABELS).map(([value, label]) => `<option value="${value}" ${value === reel.status ? "selected" : ""}>${label}</option>`).join("")}</select></label>
          </div>
        </section>
        <section class="form-section">
          <header class="form-section-header"><div><h3>화면 문구</h3><p>시간을 누르면 그 장면으로 이동해요. 문구는 바로 고치고, 그 밖의 변경은 요청으로 남겨 주세요.</p></div></header>
          <ol class="reel-slot-list">
            ${(reel.slots ?? []).map((slot) => `
              <li class="reel-slot" data-slot="${html(slot.path)}">
                <div class="reel-slot-meta">
                  <button type="button" class="reel-timecode" data-seek="${slot.time}">${html(formatTimecode(slot.time))}</button>
                  <span class="reel-slot-kind">${html(SLOT_KIND_LABELS[slot.kind] ?? slot.kind)}</span>
                  ${openBySlot.has(slot.path) ? `<span class="pill orange">요청 ${openBySlot.get(slot.path)}</span>` : ""}
                </div>
                <div class="reel-slot-field">${slotField(slot)}</div>
                <button type="button" class="text-button" data-open-slot-request="${html(slot.path)}">요청</button>
                <div class="reel-slot-request" hidden>
                  <textarea rows="2" maxlength="1000" placeholder="이 문구에 대한 수정 요청" data-request-note></textarea>
                  <button type="button" class="button button-secondary" data-submit-request="${html(slot.path)}" data-request-time="${slot.time}">요청 남기기</button>
                </div>
              </li>`).join("")}
          </ol>
        </section>
        <section class="form-section">
          <header class="form-section-header"><div><h3>수정 요청</h3><p>타이밍·장면·컨셉처럼 문구 밖의 변경은 여기에 남겨 주세요. 채팅으로 알려 주면 반영해요.</p></div></header>
          <div class="reel-general-request">
            <textarea rows="3" maxlength="1000" placeholder="예: 도입 제목을 더 짧게, 2023 장면을 다른 컷으로" data-request-note></textarea>
            <div class="reel-general-request-actions">
              <label class="checkbox-inline"><input type="checkbox" data-request-attach-time checked /> 현재 재생 시점 첨부</label>
              <button type="button" class="button button-secondary" data-submit-request="">요청 남기기</button>
            </div>
          </div>
          <div id="reel-request-list">${requestListHtml(reel)}</div>
        </section>
        <section class="form-section">
          <header class="form-section-header"><div><h3>게시물 본문</h3><p>인스타그램 캡션과 해시태그예요.</p></div></header>
          <label class="field field-wide"><span class="sr-only">게시물 본문</span><textarea name="caption" rows="9" maxlength="2200">${html(reel.caption)}</textarea></label>
        </section>
      </div>
    </div>`;
}

/** Collects title/status/caption and only the text slots that actually changed. */
export function captureReelChanges(formData, reel) {
  const edits = [];
  for (const slot of reel.slots ?? []) {
    const value = formData.get(`slot:${slot.path}`);
    if (value === null) continue;
    const normalized = String(value).replace(/\r\n/gu, "\n");
    if (normalized.trim() !== slot.text) edits.push({ path: slot.path, value: normalized });
  }
  return {
    title: String(formData.get("title") ?? reel.title).trim(),
    status: String(formData.get("status") ?? reel.status),
    caption: String(formData.get("caption") ?? reel.caption),
    edits,
  };
}
