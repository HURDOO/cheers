// 응원가 가사 표기(docs/LYRICS_NOTATION.md)를 읽어 화면용 행 목록으로 바꾼다.
// 사이트와 Admin 미리보기가 같은 결과를 쓰도록 화면 모양(행·바·회차)까지 여기서 정한다.

const STANZA_REPEAT = /^\(?\s*[×xX]\s*(\d+)\s*\)?$/u;
const LINE_REPEAT = /^(.*?)\s*(?:\(\s*[×xX]\s*(\d+)\s*\)|[×xX]\s*(\d+))$/u;
const CLOSE_REPEAT = /^:\|\s*(?:\(?\s*[×xX]\s*(\d+)\s*\)?)?$/u;
const MARK_ONLY = /^\s*[×xX]\s*\d+\s*$/u;
const CALL_REPEAT = /^(.+?)\s*[×xX]\s*(\d{1,2})$/u;
const TOKEN = /\{([^{}|]*)\|([^{}]*)\}|\(([^()]*)\)|\[([^[\]]*)\]/gu;
const MAX_REPEAT = 16;

const cap = (value) => Math.max(1, Math.min(Number(value) || 1, MAX_REPEAT));
const isCueText = (text) => /^\[[^[\]]*\]$/u.test(String(text).trim());
const normalizeForEcho = (value) => String(value).replace(/[\s!~.,?·\-(){}[\]|*]/gu, "");

function balanced(value) {
  const depth = { "(": 0, "{": 0, "[": 0 };
  const opener = { ")": "(", "}": "{", "]": "[" };
  for (const character of value) {
    if (character in depth) depth[character] += 1;
    else if (character in opener) depth[opener[character]] -= 1;
  }
  return Object.values(depth).every((count) => count === 0);
}

function toText(lines) {
  return (Array.isArray(lines) ? lines.join("\n") : String(lines ?? "")).replace(/\r/gu, "");
}

/** 구호 안의 `어이 ×6`은 화면에서 여섯 번 펼친다. */
function expandCall(value) {
  const text = value.trim();
  const match = text.match(CALL_REPEAT);
  return match ? Array(Math.min(Number(match[2]), MAX_REPEAT)).fill(match[1].trim()).join(" ") : text;
}

/** `*단어*`(다 같이 연호하는 말)를 일반 글자와 나눈다. */
function textSegments(value) {
  return value.split(/(\*[^*]+\*)/u).filter(Boolean).map((part) => (
    /^\*[^*]+\*$/u.test(part) ? { type: "shout", text: part.slice(1, -1) } : { type: "text", text: part }
  ));
}

/** 한 줄을 가사·구호·지시문 조각으로 나눈다. */
export function tokenizeLyricLine(line) {
  const text = String(line).trim();
  let match = text.match(/^\(([^()]*)\)$/u);
  if (match && !MARK_ONLY.test(match[1])) return { kind: "call", segments: [{ type: "call", text: expandCall(match[1]), echo: false }] };
  match = text.match(/^\[([^[\]]*)\]$/u);
  if (match) return { kind: "cue", segments: [{ type: "cue", text: match[1].trim() }] };

  const segments = [];
  let last = 0;
  for (const token of text.matchAll(TOKEN)) {
    segments.push(...textSegments(text.slice(last, token.index)));
    if (token[1] !== undefined) {
      segments.push({ type: "overlap", lyric: textSegments(token[1].trim()), call: expandCall(token[2]) });
    } else if (token[3] !== undefined) {
      if (MARK_ONLY.test(token[3])) segments.push({ type: "marker", text: token[0] });
      else {
        const before = normalizeForEcho(text.slice(0, token.index));
        const call = normalizeForEcho(token[3]);
        segments.push({ type: "call", text: expandCall(token[3]), echo: call !== "" && before.endsWith(call) });
      }
    } else {
      segments.push({ type: "cue", text: token[4].trim() });
    }
    last = token.index + token[0].length;
  }
  segments.push(...textSegments(text.slice(last)));
  return { kind: "lyric", segments };
}

// ── 표기를 구조로 읽기 ────────────────────────────────────────────────

function parseTree(lines) {
  const root = { type: "group", items: [], n: 1, closed: true };
  const stack = [root];
  let stanza = null;
  for (const raw of toText(lines).split("\n")) {
    const text = raw.trim();
    const top = stack[stack.length - 1];
    if (!text) { stanza = null; continue; }
    if (text === "|:") {
      stanza = null;
      const group = { type: "group", items: [], n: 2, closed: false };
      top.items.push(group);
      stack.push(group);
      continue;
    }
    let match = text.match(CLOSE_REPEAT);
    if (match) {
      stanza = null;
      if (stack.length > 1) {
        const group = stack.pop();
        group.n = cap(match[1] ?? 2);
        group.closed = true;
      } else {
        // 여는 |: 없이 닫으면 처음부터 되풀이한다. 앞에 같은 식으로 닫은 :|가 있으면 그다음부터.
        let start = top.items.length;
        while (start > 0 && !top.items[start - 1].bare) start -= 1;
        if (start < top.items.length) top.items.push({ type: "group", items: top.items.splice(start), n: cap(match[1] ?? 2), closed: true, bare: true });
      }
      continue;
    }
    match = text.match(STANZA_REPEAT);
    if (match) {
      if (stanza) stanza.rep = cap(match[1]);
      else top.items.push({ type: "warning", code: "LOOSE_REPEAT", text });
      stanza = null;
      continue;
    }
    let times = 1;
    let body = text;
    match = text.match(LINE_REPEAT);
    if (match && match[1].trim() && balanced(match[1])) {
      times = cap(match[2] ?? match[3]);
      body = match[1];
    }
    if (!stanza) {
      stanza = { type: "stanza", lines: [], rep: 1 };
      top.items.push(stanza);
    }
    stanza.lines.push({ t: body, n: times });
  }
  while (stack.length > 1) {
    stack.pop().n = 1;
    root.items.push({ type: "warning", code: "UNCLOSED_REPEAT", text: "|:" });
  }
  return root;
}

// 풀어 쓴 절이 바로 이어서 똑같이 나오면 반복으로 묶는다(줄 단위는 쓴 대로 둔다).
function autoGroup(items) {
  items.forEach((item) => { if (item.type === "group") item.items = autoGroup(item.items); });
  const key = (from, length) => JSON.stringify(items.slice(from, from + length));
  const result = [];
  let index = 0;
  while (index < items.length) {
    let used = 0;
    for (let length = 1; index + 2 * length <= items.length && !used; length += 1) {
      let count = 1;
      while (index + (count + 1) * length <= items.length && key(index + count * length, length) === key(index, length)) count += 1;
      if (count > 1) {
        const item = items[index];
        if (length === 1 && item.type === "stanza" && item.rep === 1) result.push({ ...item, rep: count });
        else result.push({ type: "group", items: items.slice(index, index + length), n: count, closed: true });
        used = count * length;
      }
    }
    if (used) index += used;
    else result.push(items[index++]);
  }
  return result;
}

// ── 화면용 행 만들기 ──────────────────────────────────────────────────

const lineCount = (items) => items.reduce((sum, item) => (
  sum + (item.type === "stanza" ? item.lines.length * item.rep : item.type === "group" ? lineCount(item.items) * item.n : 0)
), 0);

function numberRows(rows, from, to, skipKeys) {
  const cueLine = (line) => isCueText(line.t);
  const rowKey = (row) => JSON.stringify(row.lines.filter((line) => !cueLine(line)));
  const rowSize = (row) => row.lines.filter((line) => !cueLine(line)).length;

  const elements = [];
  for (let index = from; index < to; index += 1) {
    const row = rows[index];
    if (!row.lines || row.lines.every(cueLine)) { elements.push(null); continue; }
    const key = rowKey(row);
    const pass = row.chain[0];
    const previous = elements[elements.length - 1];
    if (pass && previous?.pass === pass) {
      previous.rows.push(index);
      previous.key += key;
      previous.size += rowSize(row);
      continue;
    }
    elements.push({ rows: [index], key, size: rowSize(row), pass });
  }

  // 여러 절짜리 회차 안의 절이 바깥에서 따로 또 나오면, 그 회차를 절 단위로 나눠 절마다 센다.
  const looseKeys = new Set(elements.filter((element) => element && !element.pass).map((element) => element.key));
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element?.pass || element.rows.length < 2) continue;
    const parts = element.rows.map((row) => ({ rows: [row], key: rowKey(rows[row]), size: rowSize(rows[row]), pass: {} }));
    if (parts.some((part) => looseKeys.has(part.key))) elements.splice(index, 1, ...parts);
  }

  const units = [];
  elements.forEach((element) => {
    if (!element?.pass) return;
    element.unit = { key: element.key, rows: element.rows, size: element.size, pass: element.pass };
    units.push(element.unit);
  });
  const loose = (element) => element && !element.pass && !element.unit;
  const runKey = (at, length) => elements.slice(at, at + length).map((element) => element.key).join("");
  for (let index = 0; index < elements.length; index += 1) {
    if (!loose(elements[index])) continue;
    let best = 1;
    let matches = [];
    for (let length = 1; index + length <= elements.length && elements.slice(index, index + length).every(loose); length += 1) {
      const key = runKey(index, length);
      const found = [];
      for (let next = index + length; next + length <= elements.length;) {
        if (elements.slice(next, next + length).every(loose) && runKey(next, length) === key) { found.push(next); next += length; } else next += 1;
      }
      if (!found.length && !units.some((unit) => unit.pass && unit.key === key)) break;
      best = length;
      matches = found;
    }
    for (const start of [index, ...matches]) {
      const part = elements.slice(start, start + best);
      const unit = { key: runKey(start, best), rows: part.flatMap((element) => element.rows), size: part.reduce((sum, element) => sum + element.size, 0) };
      part.forEach((element) => { element.unit = unit; });
      units.push(unit);
    }
    index += best - 1;
  }
  units.sort((left, right) => left.rows[0] - right.rows[0]);

  // 3줄 이상이고 딱 한 줄만 다른 덩어리는 같은 덩어리의 변형으로 보고 이어서 센다.
  const unitLines = (unit) => unit.rows.flatMap((row) => rows[row].lines.filter((line) => !cueLine(line)).map((line) => `${line.t}|${line.n}`));
  const family = new Map();
  const representatives = [];
  for (const unit of units) {
    if (family.has(unit.key)) continue;
    const lines = unitLines(unit);
    const near = lines.length >= 3 && representatives.find((candidate) => (
      candidate.lines.length === lines.length && candidate.lines.filter((line, index) => line !== lines[index]).length === 1
    ));
    family.set(unit.key, near ? family.get(near.key) : unit.key);
    if (!near) representatives.push({ key: unit.key, lines });
  }

  const byFamily = new Map();
  units.forEach((unit) => {
    const key = family.get(unit.key);
    byFamily.set(key, [...(byFamily.get(key) ?? []), unit]);
  });
  for (const list of byFamily.values()) {
    if (list.length < 2 || list.some((unit) => skipKeys.has(unit.key))) continue;
    // 떨어져서만 나오는 2줄 이하 덩어리는 눈으로 보이니 번호를 달지 않는다.
    if (!list.some((unit) => unit.pass) && list[0].size < 3) continue;
    list.forEach((unit, index) => {
      const bar = unit.pass ?? {};
      bar.label = `${index + 1}/${list.length}`;
      unit.rows.forEach((row) => { rows[row].chain = [bar]; });
    });
  }
  return new Set(units.map((unit) => unit.key));
}

const WARNING_TEXT = {
  LOOSE_REPEAT: (text) => `‘${text}’가 절 바로 밑에 붙어 있지 않아서 어디를 반복할지 알 수 없어요. 절 바로 밑에 붙이거나 도돌이표(|: … :|)로 감싸 주세요.`,
  UNCLOSED_REPEAT: () => "‘|:’를 닫는 ‘:|’가 없어요.",
};

/**
 * 가사 표기를 화면용 행 목록으로 바꾼다.
 * - stanza: 한 절. bar가 있으면 왼쪽 바와 회차 번호(label)를 단다.
 * - again: "처음부터 N번 더"
 * - warning: 범위를 알 수 없는 반복 표기(편집 화면에서만 보여 준다)
 */
export function layoutLyrics(lines) {
  const root = parseTree(lines);
  root.items = autoGroup(root.items);

  // 처음부터 되풀이하고 뒤에 남는 가사가 2줄 이하면 한 번만 쓰고 "처음부터 한 번 더"를 단다.
  let again = 0;
  let rest = [];
  const head = root.items[0];
  if (head?.type === "group" && head.n > 1 && lineCount(root.items.slice(1)) <= 2) {
    again = head.n - 1;
    rest = root.items.slice(1);
    root.items = head.items;
  } else if (root.items.length === 1 && head?.type === "stanza" && head.rep > 1) {
    again = head.rep - 1;
    root.items = [{ ...head, rep: 1 }];
  }

  const rows = [];
  // 바는 한 겹만: 반복 안의 반복은 바 없이 풀어 쓴다.
  const visit = (items, chain) => {
    for (const item of items) {
      if (item.type === "warning") { rows.push({ warning: item, chain }); continue; }
      const count = item.type === "stanza" ? item.rep : item.n;
      for (let pass = 1; pass <= count; pass += 1) {
        const own = count > 1 && !chain.length ? [{ label: `${pass}/${count}` }] : chain;
        if (item.type === "stanza") rows.push({ lines: item.lines, chain: own });
        else visit(item.items, own);
      }
    }
  };
  visit(root.items, []);
  let restFrom = 0;
  if (again) {
    rows.push({ again, chain: [] });
    restFrom = rows.length;
    visit(rest, []);
  }

  // 같은 덩어리는 이 곡에서 몇 번째로 부르는지 센다. "처음부터 한 번 더"로 접힌 덩어리는 횟수가 틀어지므로 그 뒤에서 세지 않는다.
  const headKeys = numberRows(rows, 0, restFrom ? restFrom - 1 : rows.length, new Set());
  if (restFrom) numberRows(rows, restFrom, rows.length, headKeys);

  let hasCalls = false;
  const result = rows.map((row, index) => {
    if (row.again) return { type: "again", times: row.again };
    if (row.warning) return { type: "warning", code: row.warning.code, text: WARNING_TEXT[row.warning.code](row.warning.text) };
    const lines = row.lines.map((line) => ({ ...tokenizeLyricLine(line.t), times: line.n }));
    if (lines.some((line) => line.kind !== "lyric" || line.segments.some((segment) => segment.type !== "text" && segment.type !== "shout" && segment.type !== "marker"))) hasCalls = true;
    const bar = row.chain[0];
    const start = Boolean(bar) && rows[index - 1]?.chain?.[0] !== bar;
    const end = Boolean(bar) && rows[index + 1]?.chain?.[0] !== bar;
    return {
      type: "stanza",
      lines,
      headCue: lines.length > 1 && lines[0].kind === "cue",
      bar: bar ? { label: start ? bar.label : null, start, end } : null,
    };
  });
  return { rows: result, hasCalls };
}

/** 범위를 알 수 없는 반복 표기 등 편집자가 고쳐야 할 점. */
export function lyricsWarnings(lines) {
  return layoutLyrics(lines).rows.filter((row) => row.type === "warning").map((row) => row.text);
}

/** 표기·구호·지시문을 뺀 가사 줄(카드 대표 가사, 검색, 행사 페이지용). 절 사이는 빈 줄. */
export function plainLyricLines(lines) {
  const result = [];
  for (const raw of toText(lines).split("\n")) {
    const text = raw.trim();
    if (!text) {
      if (result.length && result[result.length - 1] !== "") result.push("");
      continue;
    }
    if (text === "|:" || CLOSE_REPEAT.test(text) || STANZA_REPEAT.test(text)) continue;
    let line = text;
    const match = text.match(LINE_REPEAT);
    if (match && match[1].trim() && balanced(match[1])) line = match[1];
    line = line
      .replace(/\{([^{}|]*)\|[^{}]*\}/gu, "$1")
      .replace(/\([^()]*\)|\[[^[\]]*\]/gu, "")
      .replace(/\*([^*]+)\*/gu, "$1")
      .replace(/\s+/gu, " ")
      .trim();
    if (line) result.push(line);
  }
  while (result[result.length - 1] === "") result.pop();
  return result;
}
