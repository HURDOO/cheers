import { ExternalLink } from "lucide-react";
import type { CheerSong } from "../../data/types";
import { openSongLink, type Navigate } from "./LyricCard";
import { songHref } from "./lib";
import {
  SOURCE_KIND_LABEL,
  isShown,
  type FactNote,
  type FactOrigin,
  type FactRow,
  type FactSource,
} from "../../data/facts";

/** 항목에 붙는 출처 표시. 같은 종류는 한 번만, 최대 두 개까지 보여 줍니다. */
export function SourceChips({ ids, sources }: { ids: string[]; sources: FactSource[] }) {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const seenKinds = new Set<string>();
  const chips = ids
    .map((id) => byId.get(id))
    .filter((source): source is FactSource => {
      if (!source || seenKinds.has(source.kind)) return false;
      seenKinds.add(source.kind);
      return true;
    })
    .slice(0, 2);

  if (!chips.length) return null;
  return (
    <span className="src-chips">
      {chips.map((source) => (
        <a key={source.id} className="src-chip" href={source.url} target="_blank" rel="noreferrer" title={source.label}>
          {SOURCE_KIND_LABEL[source.kind]}
        </a>
      ))}
    </span>
  );
}

export function FactRows({ rows, sources, extra = [] }: {
  rows: FactRow[];
  sources: FactSource[];
  extra?: Array<{ label: string; value: string }>;
}) {
  return (
    <dl className="facts">
      {rows.filter(isShown).map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>
            {row.value}
            <SourceChips ids={row.sources} sources={sources} />
          </dd>
        </div>
      ))}
      {extra.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FactNotes({ notes, sources }: { notes: FactNote[]; sources: FactSource[] }) {
  const shown = notes.filter(isShown);
  if (!shown.length) return null;
  return (
    <div className="fact-notes">
      <h3>알고 보면</h3>
      <ul>
        {shown.map((note) => (
          <li key={note.text}>
            {note.text}
            <SourceChips ids={note.sources} sources={sources} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 정보 블록에 쓴 출처 전체. 기본은 접어 둡니다. */
export function FactSources({ sources, checkedAt }: { sources: FactSource[]; checkedAt: string }) {
  const [year, month] = checkedAt.split("-");
  return (
    <details className="fact-sources">
      <summary>출처 {sources.length}개 · {year}년 {Number(month)}월 확인</summary>
      <ul>
        {sources.map((source) => (
          <li key={source.id}>
            <a href={source.url} target="_blank" rel="noreferrer">
              <span>{SOURCE_KIND_LABEL[source.kind]}</span>
              {source.label}
              <ExternalLink size={12} />
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** 원곡은 공식 표기가 드물어서, 확인 수준에 따라 머리말을 달리합니다. */
function originLabel(origin: FactOrigin) {
  if (origin.kind === "commissioned") return "응원가로 새로 만든 곡";
  if (origin.kind === "derivative") return "바탕이 된 응원가";
  if (origin.kind === "unknown") return "원곡";
  if (origin.verdict === "verified") return "이 응원가의 원곡";
  return origin.verdict === "community" ? "알려진 원곡 · 팬 제보" : "알려진 원곡";
}

/** 정보 블록의 원곡 근거로 패널을 채웁니다. 먼저 불린 응원가가 있으면 그 곡으로 이어 줍니다. */
export function FactOriginPanel({ origin, sources, sourceCheer, navigate }: {
  origin: FactOrigin;
  sources: FactSource[];
  sourceCheer?: CheerSong;
  navigate?: Navigate;
}) {
  return (
    <section className={`origin ${origin.kind === "unknown" ? "origin--pending" : ""}`} aria-label="원곡">
      <span className="origin__label">{originLabel(origin)}</span>
      <p className="origin__title">{origin.title}</p>
      {origin.artist && <p className="origin__artist">{origin.artist}</p>}
      {origin.meta && <p className="origin__meta">{origin.meta}</p>}
      {origin.note && <p className="origin__note">{origin.note}</p>}
      {sourceCheer && navigate && (
        <ul className="origin__extra">
          <li>
            <span>먼저 불린 응원가</span>
            <a href={songHref(sourceCheer.id)} onClick={(event) => openSongLink(event, sourceCheer.id, navigate)}>
              {sourceCheer.title} · {sourceCheer.team}
            </a>
          </li>
        </ul>
      )}
      <p className="origin__sources">
        <SourceChips ids={origin.sources} sources={sources} />
      </p>
    </section>
  );
}
