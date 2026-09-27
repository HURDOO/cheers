import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderReel } from "./reel-renderer.mjs";
import { ReelStore } from "./reel-store.mjs";

// Producer side of the reel review loop: register candidates, read the reviewer's requests, answer them.

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = process.env.CONTENT_PROJECT_ROOT
  ? path.resolve(process.env.CONTENT_PROJECT_ROOT)
  : path.resolve(scriptDirectory, "..");
const store = new ReelStore(projectRoot);
const [command, ...args] = process.argv.slice(2);
const flags = new Set(args.filter((value) => value.startsWith("--")));
const positional = args.filter((value) => !value.startsWith("--"));

const USAGE = `사용법:
  node scripts/reel-review-cli.mjs add <candidate.json> [--replace] [--render]
  node scripts/reel-review-cli.mjs export <reel-id> [out.json]
  node scripts/reel-review-cli.mjs show <reel-id>
  node scripts/reel-review-cli.mjs requests [reel-id]
  node scripts/reel-review-cli.mjs resolve <reel-id> <request-id> [답변]
  node scripts/reel-review-cli.mjs render <reel-id>`;

function time(value) {
  return Number.isFinite(value) ? `${value.toFixed(1).padStart(5)}s` : "   전체";
}

async function main() {
  if (command === "add") {
    const input = JSON.parse(await readFile(positional[0], "utf8"));
    const reel = await store.upsertCandidate(input, { replace: flags.has("--replace") });
    console.log(`등록: ${reel.id} (rev ${reel.revision}, ${reel.status}, ${reel.duration}s)`);
    if (flags.has("--render")) await render(reel.id);
    return;
  }
  if (command === "export") {
    const { render: _r, slots: _s, duration: _d, specHash: _h, ...reel } = await store.get(positional[0]);
    const output = `${JSON.stringify({ id: reel.id, title: reel.title, concept: reel.concept, caption: reel.caption, spec: reel.spec }, null, 2)}\n`;
    if (positional[1]) {
      await writeFile(positional[1], output, "utf8");
      console.log(`내보냄: ${positional[1]} (rev ${reel.revision})`);
    } else {
      process.stdout.write(output);
    }
    return;
  }
  if (command === "show") {
    const reel = await store.get(positional[0]);
    console.log(`${reel.id} · ${reel.title} · ${reel.status} · rev ${reel.revision} · ${reel.duration}s`);
    console.log(`렌더: ${reel.render.status}${reel.render.renderedRevision ? ` (rev ${reel.render.renderedRevision})` : ""}`);
    for (const slot of reel.slots) console.log(`${time(slot.time)}  ${slot.kind.padEnd(11)} ${slot.path.padEnd(24)} ${slot.text.replace(/\n/gu, " / ")}`);
    return;
  }
  if (command === "requests") {
    const requests = (await store.openRequests()).filter((request) => !positional[0] || request.reelId === positional[0]);
    if (requests.length === 0) {
      console.log("열린 수정 요청이 없습니다.");
      return;
    }
    for (const request of requests) {
      console.log(`[${request.reelId}] ${request.id}  ${time(request.time)}`);
      if (request.targetSlot) console.log(`  대상: ${request.targetSlot.kind} ${request.target} = "${request.targetSlot.text.replace(/\n/gu, " / ")}"`);
      console.log(`  요청: ${request.note.replace(/\n/gu, "\n        ")}`);
    }
    return;
  }
  if (command === "resolve") {
    const [reelId, requestId, ...note] = positional;
    const reel = await store.resolveRequest(reelId, requestId, note.join(" "));
    console.log(`해결: ${requestId} → ${reel.id} 상태 ${reel.status}`);
    return;
  }
  if (command === "render") {
    await render(positional[0]);
    return;
  }
  console.log(USAGE);
  process.exitCode = command ? 1 : 0;
}

async function render(reelId) {
  const started = Date.now();
  const result = await renderReel(projectRoot, reelId);
  console.log(`렌더 완료: ${result.outputPath} (rev ${result.revision}, ${Math.round((Date.now() - started) / 1000)}s)`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
