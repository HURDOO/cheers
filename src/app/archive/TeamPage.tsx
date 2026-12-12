import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getCheerSong, getOriginalSong } from "../../data/catalog";
import { isShown, type FactRow, type TeamFactPage } from "../../data/facts";
import type { CheerSong, OriginalSong, Team } from "../../data/types";
import { FactNotes, FactRows, FactSources } from "./FactSheet";
import { LyricCard, type Navigate } from "./LyricCard";
import { isCommissioned, isUnlinked, originalYearLabel, songsOfOriginal } from "./lib";
import { ListenButtons } from "./ListenButtons";

interface Lineage {
  song: CheerSong;
  original: OriginalSong;
  songs: CheerSong[];
}

/** 같은 원곡을 쓰는 응원가 묶음. 다른 팀 곡이 하나도 없으면 null. */
function lineageOf(song: CheerSong): Lineage | null {
  const original = getOriginalSong(song.originalSongId);
  if (!original || isUnlinked(original)) return null;
  const songs = songsOfOriginal(original.id);
  if (!songs.some((item) => item.teamId !== song.teamId)) return null;
  return { song, original, songs };
}

/** 카드 줄을 가로로 넘겨 이 팀 곡 카드가 왼쪽 여백에 오게 합니다(줄 끝이면 끝까지). */
function scrollToFocus(strip: HTMLElement) {
  const card = strip.querySelector<HTMLElement>(".lcard--focus");
  if (!card || strip.scrollWidth <= strip.clientWidth) return;
  const padding = Number.parseFloat(getComputedStyle(strip).paddingLeft) || 0;
  const left = strip.scrollLeft + card.getBoundingClientRect().left - strip.getBoundingClientRect().left - padding;
  strip.scrollTo({ left, behavior: "instant" });
}

/**
 * 카드 줄이 넘치면(폰 등) 처음부터 이 팀 곡 카드가 보이도록 가로 위치를 맞춥니다.
 * 레이아웃이 잡힌 다음 프레임과 글꼴을 다 받은 뒤에 한 번 더 맞추고, 사용자가 먼저 넘기면 손대지 않습니다.
 */
function useFocusScroll(key: unknown = null) {
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    let touched = false;
    const markTouched = () => { touched = true; };
    const align = () => { if (!touched) scrollToFocus(strip); };
    strip.addEventListener("pointerdown", markTouched, { passive: true });
    strip.addEventListener("wheel", markTouched, { passive: true });
    align();
    const frame = requestAnimationFrame(align);
    void document.fonts?.ready.then(align);
    return () => {
      cancelAnimationFrame(frame);
      touched = true;
      strip.removeEventListener("pointerdown", markTouched);
      strip.removeEventListener("wheel", markTouched);
    };
  }, [key]);
  return stripRef;
}

/** 홈의 '같은 원곡 묶음'과 같은 줄. 카드는 불린 순서대로 두고, 이 팀 곡은 대표 가사를 켜 둡니다. */
function LineageRow({ lineage, teamId, navigate }: { lineage: Lineage; teamId: string; navigate: Navigate }) {
  const { original, songs } = lineage;
  const stripRef = useFocusScroll();
  const commissioned = isCommissioned(songs[0], original);

  return (
    <article className="shared__row">
      <div className="shared__origin">
        <span className="shared__label">{commissioned ? "응원가로 만든 곡" : "원곡"}</span>
        <h3>{original.title}</h3>
        <p>{original.artist}</p>
        <span className="shared__count">{originalYearLabel(original)} · 응원가 {songs.length}곡</span>
      </div>
      <div className="shared__songs" ref={stripRef}>
        {songs.map((item) => (
          <LyricCard key={item.id} song={item} navigate={navigate} showOrigin={false} tone={item.teamId === teamId ? "focus" : undefined} />
        ))}
      </div>
    </article>
  );
}

/** 추천 순서 칸 수. CSS가 아니라 여기서 정해 줄 채우기 계산과 그리드가 같은 값을 씁니다. */
const COLUMN_QUERIES: [string, number][] = [["(min-width: 1200px)", 4], ["(min-width: 920px)", 3], ["(min-width: 600px)", 2]];

function currentColumns() {
  return COLUMN_QUERIES.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 1;
}

function useColumns() {
  const [columns, setColumns] = useState(currentColumns);
  useEffect(() => {
    const lists = COLUMN_QUERIES.map(([query]) => window.matchMedia(query));
    const update = () => setColumns(currentColumns());
    lists.forEach((list) => list.addEventListener("change", update));
    return () => lists.forEach((list) => list.removeEventListener("change", update));
  }, []);
  return columns;
}

interface MixItem {
  song: CheerSong;
  lineage: Lineage | null;
}

interface Placed extends MixItem {
  span: number;
  /** 묶음 카드가 한 줄 칸 수보다 많아 줄 전체를 넘기는 카드 줄로 둘 때 */
  strip: boolean;
}

/** 빈칸을 메울 한 장짜리 카드를 몇 곡 뒤까지 찾을지. 순서는 이 안에서만 잠깐 앞당겨집니다. */
const FILL_LOOKAHEAD = 4;

/**
 * 추천 순서대로 줄을 채웁니다. 묶음은 쪼개지 않습니다.
 * 다음 묶음이 남은 칸에 안 들어가 빈칸이 생기면 바로 뒤에 오는 한 장짜리 카드를 당겨 와 메우고,
 * 당겨 올 카드가 없으면(목록 끝) 이 줄 끝의 한 장짜리를 묶음 뒤로 미뤄 묶음이 이 줄에 들어가게 합니다.
 */
function placeItems(items: MixItem[], columns: number): Placed[] {
  const queue: Placed[] = items.map((item) => {
    const count = item.lineage?.songs.length ?? 1;
    const strip = count > columns;
    return { ...item, span: strip ? columns : count, strip };
  });
  const placed: Placed[] = [];
  let rowStart = 0;
  let used = 0;
  while (queue.length > 0) {
    const next = queue[0];
    if (used > 0 && used + next.span > columns) {
      for (let index = 1; index <= FILL_LOOKAHEAD && index < queue.length && used < columns;) {
        if (!queue[index].lineage) {
          placed.push(...queue.splice(index, 1));
          used += 1;
        } else {
          index += 1;
        }
      }
      const overflow = used + next.span - columns;
      const tail = placed.slice(placed.length - overflow);
      if (used < columns && overflow <= placed.length - rowStart && tail.every((item) => !item.lineage)) {
        placed.splice(placed.length - overflow, overflow);
        queue.splice(1, 0, ...tail);
        used -= overflow;
      } else {
        rowStart = placed.length;
        used = 0;
        continue;
      }
    }
    placed.push(next);
    queue.shift();
    used += next.span;
    if (used >= columns) {
      rowStart = placed.length;
      used = 0;
    }
  }
  return placed;
}

/** 추천 순서 안에서 다른 응원석과 같은 멜로디인 곡을 그 곡들과 한 묶음으로 놓습니다. */
function MixGroup({ lineage, teamId, span, strip, navigate }: {
  lineage: Lineage;
  teamId: string;
  span: number;
  strip: boolean;
  navigate: Navigate;
}) {
  const { original, songs } = lineage;
  const stripRef = useFocusScroll(strip);
  const commissioned = isCommissioned(songs[0], original);

  return (
    <div className={strip ? "tmix__group tmix__group--strip" : "tmix__group"} style={{ gridColumn: `span ${span}` }}>
      <p className="tmix__label" title={original.title}>
        <span>{commissioned ? "같은 멜로디" : "같은 원곡"}</span>
        <b>{original.title}</b>
      </p>
      <div className="tmix__cards" ref={stripRef}>
        {songs.map((item) => (
          <LyricCard key={item.id} song={item} navigate={navigate} showOrigin={false} tone={item.teamId === teamId ? "focus" : undefined} />
        ))}
      </div>
    </div>
  );
}

function OrderMix({ songs, teamId, navigate }: { songs: CheerSong[]; teamId: string; navigate: Navigate }) {
  const columns = useColumns();
  const items = useMemo(() => songs.map((song) => ({ song, lineage: lineageOf(song) })), [songs]);
  const placed = placeItems(items, columns);

  return (
    <div className="tmix" style={{ "--cols": columns } as CSSProperties}>
      {placed.map(({ song, lineage, span, strip }) => lineage
        ? <MixGroup key={song.id} lineage={lineage} teamId={teamId} span={span} strip={strip} navigate={navigate} />
        : (
          <div key={song.id} className="tmix__item" style={{ gridColumn: `span ${span}` }}>
            <LyricCard song={song} navigate={navigate} tone="focus" />
          </div>
        ))}
    </div>
  );
}

/** 실험: ?layout=split 이면 추천 순서 그리드 다음에 계보 줄을 따로 둡니다. 기본은 둘을 섞은 배치입니다. */
type Layout = "mix" | "split";

function readLayout(): Layout {
  return new URLSearchParams(window.location.search).get("layout") === "split" ? "split" : "mix";
}

export function TeamPage({ team, page, navigate }: { team: Team; page: TeamFactPage; navigate: Navigate }) {
  const songs = page.order.songIds
    .map((id) => getCheerSong(id))
    .filter((song): song is CheerSong => Boolean(song));
  const retiredSongs = (page.retired?.songIds ?? [])
    .map((id) => getCheerSong(id))
    .filter((song): song is CheerSong => Boolean(song));
  const lineages = songs.map(lineageOf).filter((lineage): lineage is Lineage => Boolean(lineage));
  const withLyrics = songs.filter((song) => song.lyrics.some((line) => line.trim())).length;
  const slogan = page.slogan && isShown(page.slogan) ? page.slogan : null;
  // 구호는 히어로에서는 배경 글씨로만 쓰고, 문구와 출처는 '알아 두기'에 둡니다.
  const rows: FactRow[] = slogan
    ? [{
      label: "슬로건",
      value: `${slogan.lines.join(" ")}${slogan.note ? ` (${slogan.note})` : ""}`,
      verdict: slogan.verdict,
      sources: slogan.sources,
    }, ...page.rows]
    : page.rows;
  const style = { "--c1": team.colors.primary, "--c2": team.colors.secondary } as CSSProperties;
  const layout = readLayout();
  const own = team.type === "baseball" ? "이 구단" : "이 학교";

  return (
    <article className="team" style={style}>
      <header className="song__hero team__hero">
        <div className="song__heading">
          <p className="song__meta">
            <span>{team.type === "baseball" ? "야구" : "대학"}</span>
            <span>{team.region}</span>
          </p>
          <h1 className="song__title">{page.title}</h1>
          <p className="team__lead">{page.lead}</p>
          <p className="team__stats">
            <span><b>{songs.length}</b>곡</span>
            <span>가사 <b>{withLyrics}</b>곡</span>
            {lineages.length > 0 && <span>다른 응원석과 같은 멜로디 <b>{lineages.length}</b>곡</span>}
          </p>
          <ListenButtons teamId={team.id} label={team.name} songs={songs} tone="hero" />
        </div>
        {slogan && (
          <p className="team__slogan" aria-hidden="true">
            {slogan.lines.map((line) => <span key={line}>{line}</span>)}
          </p>
        )}
      </header>

      <div className="browse">
        <section className="block" aria-labelledby="team-order-title">
          <header className="block__head">
            <div className="block__head--row">
              <h2 id="team-order-title" className="block__title">{page.order.label}</h2>
              <span className="block__count">{songs.length}곡</span>
            </div>
            {layout === "mix" && lineages.length > 0 && (
              <p className="block__desc">
                다른 응원석과 같은 멜로디인 곡은 그 곡들과 한 묶음으로, 불린 순서대로 붙여 두었습니다.
                가사가 켜진 카드가 {own} 응원가예요.
              </p>
            )}
          </header>
          {layout === "mix" ? (
            <OrderMix songs={songs} teamId={team.id} navigate={navigate} />
          ) : (
            <div className="grid">
              {songs.map((song) => <LyricCard key={song.id} song={song} navigate={navigate} />)}
            </div>
          )}
          <p className="fact-footnote">순서 기준: {page.order.basis}</p>
        </section>

        {layout === "split" && lineages.length > 0 && (
          <section className="block" aria-labelledby="team-shared-title">
            <header className="block__head">
              <p className="eyebrow">같은 멜로디, 다른 응원석</p>
              <h2 id="team-shared-title" className="block__title">다른 응원석과 이어진 응원가</h2>
              <p className="block__desc">
                같은 원곡을 먼저, 또는 나중에 부른 응원가까지 불린 순서대로 놓았습니다.
                가사가 밝게 켜진 카드가 {own} 응원가예요.
              </p>
            </header>
            <div className="shared">
              {lineages.map((lineage) => (
                <LineageRow key={lineage.song.id} lineage={lineage} teamId={team.id} navigate={navigate} />
              ))}
            </div>
          </section>
        )}

        {page.retired && retiredSongs.length > 0 && (
          <section className="block" aria-labelledby="team-retired-title">
            <header className="block__head">
              <div className="block__head--row">
                <h2 id="team-retired-title" className="block__title">{page.retired.label}</h2>
                <span className="block__count">{retiredSongs.length}곡</span>
              </div>
            </header>
            <div className="grid">
              {retiredSongs.map((song) => <LyricCard key={song.id} song={song} navigate={navigate} />)}
            </div>
            <p className="fact-footnote">기준: {page.retired.basis}</p>
          </section>
        )}

        <section className="block team__facts" aria-labelledby="team-facts-title">
          <header className="block__head">
            <h2 id="team-facts-title" className="block__title">알아 두기</h2>
          </header>
          <div className="team__facts-body">
            <FactRows rows={rows} sources={page.sources} />
            <div>
              <FactNotes notes={page.notes} sources={page.sources} />
              <FactSources sources={page.sources} checkedAt={page.checkedAt} />
            </div>
          </div>
        </section>
      </div>
    </article>
  );
}
