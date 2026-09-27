import { createHash } from "node:crypto";
import { access, mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { EditorialError } from "./content-editorial-store.mjs";
import { ReelStore, specDuration, specHash, validateReel } from "./reel-store.mjs";

// Renders a reel spec: graded 9:16 crops of the source videos + original audio + a PNG-sequence text overlay
// produced by reel-overlay.swift. Sources and fonts are cached under .local/ and fetched on first use.

const TOOL_CANDIDATES = {
  ffmpeg: [process.env.REEL_FFMPEG_PATH, "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "ffmpeg"],
  ffprobe: [process.env.REEL_FFPROBE_PATH, "/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe", "ffprobe"],
  ytdlp: [process.env.REEL_YTDLP_PATH, "/opt/homebrew/bin/yt-dlp", "/usr/local/bin/yt-dlp", "yt-dlp"],
  swift: [process.env.REEL_SWIFT_PATH, "/usr/bin/swift", "swift"],
};
const FONT_FILES = ["Pretendard-Black.otf", "Pretendard-ExtraBold.otf", "Pretendard-Bold.otf", "Pretendard-SemiBold.otf"];
const FONT_ARCHIVE = "https://github.com/orioncactus/pretendard/releases/download/v1.3.9/Pretendard-1.3.9.zip";
// 4K VP9 first: the AV1 DASH stream has dropped out mid-read when seeking over HTTP.
const VIDEO_FORMATS = ["315/bv*[height<=2160][vcodec^=vp9]", "bv*[height<=2160]", "bv*[height<=1080]"];
const TINTS = { red: "colorbalance=rh=0.06:rm=0.02:bs=0.02", blue: "colorbalance=bs=0.08:bm=0.03:rh=-0.02" };

/** Hardware H.264 (VideoToolbox) when this ffmpeg has it, otherwise a fast software preset. */
export function videoCodecArgs(hardware) {
  return hardware
    ? ["-c:v", "h264_videotoolbox", "-b:v", "16M", "-maxrate", "20M", "-bufsize", "32M", "-profile:v", "high"]
    : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-profile:v", "high"];
}

function hasVideoToolbox(ffmpeg) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-encoders"], { encoding: "utf8" });
  return !result.error && /h264_videotoolbox/u.test(result.stdout ?? "");
}

export function detectReelTools() {
  const tools = Object.fromEntries(Object.entries(TOOL_CANDIDATES).map(([name, candidates]) => [
    name, detectTool(candidates, name === "swift" ? ["--version"] : name === "ytdlp" ? ["--version"] : ["-version"]),
  ]));
  return { ready: Object.values(tools).every(Boolean), ...tools };
}

/** ffmpeg filter graph for the spec; `inputs` are [{video, audio, videoFrom}] aligned with spec.segments. */
export function buildFilterGraph(spec, inputs, gains) {
  const video = [];
  const audio = [];
  spec.segments.forEach((segment, index) => {
    const d = round(segment.end - segment.start);
    let zoom = `1.0+0.06*t/${d}`;
    let shakeX = "0";
    let shakeY = "0";
    for (const punch of segment.punches ?? []) {
      zoom += `+gte(t,${punch.t})*0.12*exp(-(t-${punch.t})*7)`;
      if (punch.shake) {
        shakeX += `+gte(t,${punch.t})*26*sin(t*83)*exp(-(t-${punch.t})*6)`;
        shakeY += `+gte(t,${punch.t})*18*sin(t*71)*exp(-(t-${punch.t})*6)`;
      }
    }
    const from = round(segment.start - inputs[index].videoFrom);
    const lift = segment.lift ? `,${segment.lift}` : "";
    video.push(
      `[${index * 2}:v]trim=${from}:${round(from + d)},setpts=PTS-STARTPTS,crop='trunc(ih*9/32)*2':ih,`
      + `scale=w='trunc(1080*(${zoom})/2)*2':h='trunc(1920*(${zoom})/2)*2':eval=frame:flags=bicubic,`
      + `crop=1080:1920:x='(iw-1080)/2+${shakeX}':y='(ih-1920)/2+${shakeY}',`
      + `eq=contrast=1.14:saturation=1.22:gamma=0.96,${TINTS[segment.grade]}${lift},`
      + `noise=alls=5:allf=t+u,setsar=1,fps=30[v${index}]`,
    );
    const fadeIn = index === 0 ? 0.3 : 0.04;
    const fadeOut = index === spec.segments.length - 1 ? 1.2 : 0.04;
    audio.push(
      `[${index * 2 + 1}:a]atrim=${segment.start}:${segment.end},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,`
      + `volume=${gains[index].toFixed(2)}dB,afade=t=in:d=${fadeIn},afade=t=out:st=${round(d - fadeOut)}:d=${fadeOut}[a${index}]`,
    );
  });
  const count = spec.segments.length;
  const overlayIndex = count * 2;
  return [
    ...video,
    ...audio,
    `${video.map((_, index) => `[v${index}]`).join("")}concat=n=${count}:v=1:a=0,format=yuv420p[bg]`,
    `${audio.map((_, index) => `[a${index}]`).join("")}concat=n=${count}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[a]`,
    `[bg][${overlayIndex}:v]overlay=0:0:format=auto,format=yuv420p[v]`,
  ].join(";");
}

export async function renderReel(projectRoot, reelId) {
  const store = new ReelStore(projectRoot);
  await store.initialize();
  const reel = await store.get(reelId);
  validateReel(reel);
  const tools = detectReelTools();
  if (!tools.ready) throw new EditorialError("REEL_TOOLS_MISSING", "렌더에는 ffmpeg, ffprobe, yt-dlp, swift가 필요합니다.", 503, [{ tools }]);

  const status = (value) => store.writeRenderStatus(reel.id, value);
  const workDirectory = path.join(store.renderDirectory, reel.id);
  const cacheDirectory = path.join(projectRoot, ".local", "reel-sources");
  await Promise.all([mkdir(workDirectory, { recursive: true }), mkdir(cacheDirectory, { recursive: true })]);
  const spec = reel.spec;
  const duration = specDuration(spec);
  await status({
    // outputReady stays as it was: the previous video remains playable until the new file replaces it.
    status: "rendering", progress: 1, phase: "폰트·소스 준비", error: null,
    renderingRevision: reel.revision, pid: process.pid, startedAt: new Date().toISOString(), completedAt: null,
  });

  const timings = {};
  let mark = Date.now();
  const lap = (name) => { timings[name] = Math.round((Date.now() - mark) / 100) / 10; mark = Date.now(); };
  try {
    const fontsDirectory = await ensureFonts(projectRoot);
    const inputs = [];
    for (const [index, segment] of spec.segments.entries()) {
      await status({ progress: Math.round(3 + (index / spec.segments.length) * 37), phase: `소스 ${index + 1}/${spec.segments.length} 준비` });
      const clip = await ensureVideoClip(tools, cacheDirectory, segment);
      const audioPath = await ensureAudio(tools, cacheDirectory, segment.source);
      inputs.push({ video: clip.path, videoFrom: clip.from, audio: audioPath });
    }

    lap("sources");
    await status({ progress: 42, phase: "화면 문구 렌더" });
    const overlayDirectory = path.join(workDirectory, "overlay");
    const overlaySpecPath = path.join(workDirectory, "overlay-spec.json");
    await writeFile(overlaySpecPath, `${JSON.stringify({ ...spec, duration })}\n`, "utf8");
    const moduleCache = path.join(projectRoot, ".local", "swift-module-cache");
    await mkdir(moduleCache, { recursive: true });
    await run(tools.swift, ["-module-cache-path", moduleCache, "-O", path.join(projectRoot, "scripts", "reel-overlay.swift"), fontsDirectory, overlaySpecPath, overlayDirectory]);

    lap("overlay");
    const gains = [];
    for (const [index, segment] of spec.segments.entries()) gains.push(-20 - await meanVolume(tools.ffmpeg, inputs[index].audio, segment));

    await status({ progress: 55, phase: "최종 영상 인코딩" });
    const outputPath = store.outputPath(reel.id);
    const temporaryOutput = path.join(workDirectory, "output.tmp.mp4");
    const hardware = hasVideoToolbox(tools.ffmpeg);
    const decode = hardware ? ["-hwaccel", "videotoolbox"] : [];
    let lastProgress = 55;
    let writes = Promise.resolve();
    await run(tools.ffmpeg, [
      "-y",
      ...inputs.flatMap(({ video, audio }) => [...decode, "-i", video, "-i", audio]),
      "-framerate", "30", "-i", path.join(overlayDirectory, "%05d.png"),
      "-filter_complex", buildFilterGraph(spec, inputs, gains),
      "-map", "[v]", "-map", "[a]", "-r", "30", ...videoCodecArgs(hardware), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(duration),
      "-metadata", `title=${reel.title}`, "-progress", "pipe:1", "-nostats", temporaryOutput,
    ], ({ outTimeSeconds }) => {
      const progress = Math.min(98, Math.round(55 + (outTimeSeconds / Math.max(1, duration)) * 43));
      if (progress < lastProgress + 2) return;
      lastProgress = progress;
      writes = writes.then(() => status({ progress }));
    });
    await writes;
    lap("encode");
    await rename(temporaryOutput, outputPath);
    await rm(overlayDirectory, { recursive: true, force: true });
    const completedAt = new Date().toISOString();
    await status({ status: "completed", progress: 100, phase: "완료", outputReady: true, error: null, renderedRevision: reel.revision, renderedSpecHash: specHash(spec), timings, encoder: hardware ? "videotoolbox" : "libx264", completedAt });
    return { reelId: reel.id, outputPath, revision: reel.revision, completedAt };
  } catch (error) {
    await status({ status: "failed", phase: "실패", error: error instanceof Error ? error.message : String(error), completedAt: new Date().toISOString() });
    throw error;
  }
}

async function ensureFonts(projectRoot) {
  const directory = path.join(projectRoot, ".local", "reel-fonts");
  await mkdir(directory, { recursive: true });
  const missing = [];
  for (const name of FONT_FILES) if (!(await exists(path.join(directory, name)))) missing.push(name);
  if (missing.length === 0) return directory;
  const response = await fetch(FONT_ARCHIVE);
  if (!response.ok) throw new Error(`Pretendard 폰트를 받지 못했습니다 (${response.status}).`);
  const archive = path.join(directory, "pretendard.zip");
  await writeFile(archive, Buffer.from(await response.arrayBuffer()));
  await run("unzip", ["-o", "-j", archive, ...missing.map((name) => `public/static/${name}`), "-d", directory]);
  await rm(archive, { force: true });
  return directory;
}

async function ensureVideoClip(tools, cacheDirectory, segment) {
  const from = Math.max(0, Math.floor(segment.start) - 1);
  const to = Math.ceil(segment.end) + 1;
  // Cached clips are named <source hash>.<from>-<to>.mp4; any clip of the same source that covers the range is reused.
  const sourceKey = hash(segment.source);
  for (const name of await readdir(cacheDirectory)) {
    const match = name.match(/^([0-9a-f]{24})\.(\d+)-(\d+)\.mp4$/u);
    if (match && match[1] === sourceKey && Number(match[2]) <= segment.start && Number(match[3]) >= segment.end) {
      return { path: path.join(cacheDirectory, name), from: Number(match[2]) };
    }
  }
  const key = `${sourceKey}.${from}-${to}`;
  const target = path.join(cacheDirectory, `${key}.mp4`);
  const temporary = path.join(cacheDirectory, `${key}.tmp.mp4`);
  let lastError = null;
  for (const format of VIDEO_FORMATS) {
    try {
      const { stdout } = await run(tools.ytdlp, ["--no-playlist", "--no-warnings", "-g", "-f", format, segment.source]);
      const streamUrl = stdout.trim().split("\n")[0];
      if (!streamUrl) throw new Error("영상 스트림 주소를 찾지 못했습니다.");
      await run(tools.ffmpeg, ["-y", "-v", "error", "-ss", String(from), "-i", streamUrl, "-t", String(to - from), "-an", "-r", "30",
        "-c:v", "libx264", "-crf", "15", "-preset", "veryfast", "-pix_fmt", "yuv420p", temporary]);
      // A dropped HTTP read still exits 0 with a short file, so check the length.
      if ((await probeDuration(tools.ffprobe, temporary)) < to - from - 0.5) throw new Error("영상 구간이 끝까지 받아지지 않았습니다.");
      await rename(temporary, target);
      return { path: target, from };
    } catch (error) {
      lastError = error;
      await rm(temporary, { force: true });
    }
  }
  throw lastError;
}

async function ensureAudio(tools, cacheDirectory, source) {
  const key = `${hash(source)}.audio`;
  const existing = (await readdir(cacheDirectory)).find((name) => name.startsWith(`${key}.`) && !/\.(part|ytdl)$/u.test(name));
  if (existing) return path.join(cacheDirectory, existing);
  const { stdout } = await run(tools.ytdlp, ["--no-playlist", "--no-warnings", "--no-progress", "-f", "ba",
    "-o", path.join(cacheDirectory, `${key}.%(ext)s`), "--print", "after_move:filepath", source]);
  const downloaded = stdout.trim().split("\n").filter(Boolean).at(-1);
  if (!downloaded) throw new Error("오디오를 받지 못했습니다.");
  return downloaded;
}

async function meanVolume(ffmpeg, audioPath, segment) {
  const { stderr } = await run(ffmpeg, ["-hide_banner", "-ss", String(segment.start), "-t", String(segment.end - segment.start),
    "-i", audioPath, "-af", "volumedetect", "-f", "null", "-"]);
  const match = stderr.match(/mean_volume: (-?[\d.]+) dB/u);
  return match ? Number(match[1]) : -20;
}

async function probeDuration(ffprobe, filePath) {
  const { stdout } = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", filePath]);
  return Number.parseFloat(stdout) || 0;
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}

function run(command, args, onProgress = null) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      if (onProgress) {
        const value = [...chunk.matchAll(/out_time_ms=(\d+)/gu)].at(-1)?.[1];
        if (value) onProgress({ outTimeSeconds: Number(value) / 1_000_000 });
      }
    });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${path.basename(command)} 실행 실패 (${code}): ${stderr.trim().slice(-1600)}`));
    });
  });
}

function detectTool(candidates, args) {
  for (const candidate of candidates.filter(Boolean)) {
    const result = spawnSync(candidate, args, { stdio: "ignore" });
    if (!result.error && result.status === 0) return candidate;
  }
  return null;
}
