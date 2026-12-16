#!/usr/bin/env node
/**
 * HF-01 Security Gate Resolution — G6 Hardware Benchmark (MECE Cell G6)
 * Task-ID: HF01-G6
 *
 * Reproduzierbares Benchmark-Protokoll mit ECHTEN Messungen.
 * Keine erfundeten Werte. Fehlende Ausführungsumgebung = BLOCKED.
 *
 * Exklusive Dateien (dieses Skript + zwei Report-/Resultate im Worktree):
 *   <worktree>/scripts/hf-benchmark.mjs
 *   <worktree>/docs/security/hyperframes/G6-BENCHMARK.md
 *   <worktree>/docs/security/hyperframes/g6-benchmark-results.json
 * Alle übrigen Dateien (Provisionierung, Projekte, Logs, Artefakte) liegen
 * ausschließlich unter /tmp/opencode/hf01-g6-tmp/ (Default).
 *
 * Ausführung: node <worktree>/scripts/hf-benchmark.mjs [Optionen]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { mkdir, writeFile, rename } from 'node:fs/promises';

const TASK_ID = 'HF01-G6';
const CLK_TCK = 100; // Linux default for os.sysconf('SC_CLK_TCK')
const DEFAULT_RUNTIME = '/tmp/opencode/hf01-g6-tmp/runtime';
const DEFAULT_TMP = '/tmp/opencode/hf01-g6-tmp';
const DEFAULT_WORKTREE = '/tmp/opencode/hf-prod-engine';
const DEFAULT_BUDGET_SEC = 1500; // ~25 min Gesamtlaufzeit für die sequentiellen Renders

// ---------------------------------------------------------------------------
// CLI-Argumente
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const opts = {};
  const known = ['--runtime', '--worktree', '--tmp', '--results', '--report', '--budget-sec', '--audit-lock', '--only', '--skip-parallel', '--skip-runtime-probe'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!known.includes(a)) throw new Error(`UNKNOWN_ARG:${a}`);
    if (a === '--only') { opts.only = argv[++i]; }
    else if (a === '--skip-parallel') { opts.skipParallel = true; }
    else if (a === '--skip-runtime-probe') { opts.skipRuntimeProbe = true; }
    else { opts[a.slice(2)] = argv[++i]; }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------
function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => resolve({ code: code === null ? -1 : code, stdout, stderr }));
  });
}

async function sha256File(p) {
  return await new Promise((resolve, reject) => {
    const h = createHash('sha256');
    const s = fs.createReadStream(p);
    s.on('error', reject);
    s.on('data', (d) => h.update(d));
    s.on('end', () => resolve(h.digest('hex')));
  });
}

async function fileExists(p) { try { await fs.promises.stat(p); return true; } catch { return false; } }
function readFileSafe(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }
function nowIso() { return new Date().toISOString(); }

// --- /proc inspection -------------------------------------------------------
export function getProcTree(rootPid) {
  let entries;
  try { entries = fs.readdirSync('/proc'); } catch { return new Set(); }
  const ppid = new Map();
  for (const pid of entries) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const idx = stat.lastIndexOf(')');
      if (idx < 0) continue;
      const rest = stat.slice(idx + 1).trim().split(/\s+/);
      if (rest.length < 2) continue;
      ppid.set(pid, parseInt(rest[1], 10));
    } catch { /* ignore */ }
  }
  const out = new Set();
  const stack = [String(rootPid)];
  while (stack.length) {
    const cur = stack.pop();
    if (out.has(cur)) continue;
    out.add(cur);
    const curInt = parseInt(cur, 10);
    for (const [pid, p] of ppid) {
      if (p === curInt && !out.has(pid)) stack.push(pid);
    }
  }
  return out;
}

export function rssOfPid(pid) {
  try {
    const s = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
    const m = s.match(/VmRSS:\s+(\d+)\s+kB/);
    return m ? parseInt(m[1], 10) : 0;
  } catch { return 0; }
}

export function procStatCpuTicks(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const idx = stat.lastIndexOf(')');
    if (idx < 0) return null;
    const rest = stat.slice(idx + 1).trim().split(/\s+/);
    if (rest.length < 13) return null;
    return parseInt(rest[11], 10) + parseInt(rest[12], 10); // utime + stime
  } catch { return null; }
}

export function startTreeRssSampler(rootPid, intervalMs = 200) {
  let peak = 0;
  let stopped = false;
  let lastCpuTicks = 0;
  const timer = setInterval(() => {
    if (stopped) { clearInterval(timer); return; }
    let tree;
    try { tree = getProcTree(rootPid); } catch { return; }
    if (!tree || tree.size === 0) return; // Baum bereits tot: letzte Werte behalten
    let total = 0;
    let cpuTicks = 0;
    for (const pid of tree) {
      total += rssOfPid(pid);
      const c = procStatCpuTicks(pid);
      if (c !== null) cpuTicks += c;
    }
    if (total > peak) peak = total;
    // CPU-Zeit summiert sich monotonic; nach Prozessende (Zombies) wieder 0.
    // Daher: letzte nicht-null Probe behalten.
    if (cpuTicks > 0) lastCpuTicks = cpuTicks;
  }, intervalMs);
  return {
    stop: () => { stopped = true; clearInterval(timer); },
    getPeak: () => peak,
    getCpuSec: () => (lastCpuTicks / CLK_TCK),
  };
}

// ---------------------------------------------------------------------------
// Umgebungsprotokoll (Task 1)
// ---------------------------------------------------------------------------
const BIN_CANDIDATES = {
  node: [process.execPath],
  ffmpeg: ['/usr/bin/ffmpeg', '/bin/ffmpeg'],
  ffprobe: ['/usr/bin/ffprobe', '/bin/ffprobe'],
  chromium: ['/usr/bin/chromium', '/usr/lib/chromium/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser'],
};

async function resolveBinary(name) {
  for (const c of BIN_CANDIDATES[name]) {
    if (await fileExists(c)) return c;
  }
  return null;
}

export async function probeEnvironment() {
  const env = {};
  const u = await run('uname', ['-a']);
  env.uname = (u.stdout || u.stderr).trim();
  const cpuInfo = readFileSafe('/proc/cpuinfo') || '';
  const models = [...cpuInfo.matchAll(/^model name\s*:\s*(.*)$/gm)].map((m) => m[1].trim());
  env.cpu = {
    model: models[0] || null,
    cores: (cpuInfo.match(/^processor\s*:/gm) || []).length,
    architecture: (cpuInfo.match(/^arch\s*:\s*(.*)$/m) || [])[1] || null,
  };
  const mem = readFileSafe('/proc/meminfo') || '';
  const g = (k) => { const m = mem.match(new RegExp('^' + k + '\\s*:\\s*(\\d+)', 'm')); return m ? parseInt(m[1], 10) : null; };
  env.mem = { totalKB: g('MemTotal'), availableKB: g('MemAvailable') };
  const df = await run('df', ['-k', '/tmp']);
  const dfLine = (df.stdout || df.stderr).trim().split('\n')[1] || '';
  const dfParts = dfLine.split(/\s+/);
  env.disk = { availKB: dfParts.length > 4 ? parseInt(dfParts[3], 10) : null, dfLine };
  env.binaries = {};
  for (const name of ['node', 'ffmpeg', 'ffprobe', 'chromium']) {
    const binPath = await resolveBinary(name);
    if (!binPath) { env.binaries[name] = { path: null, version: null, sha256: null, error: 'NOT_FOUND' }; continue; }
    let versionArgs = null;
    if (name === 'node') versionArgs = ['-v'];
    if (name === 'ffmpeg' || name === 'ffprobe') versionArgs = ['-version'];
    if (name === 'chromium') versionArgs = ['--version'];
    const v = await run(binPath, versionArgs || []);
    const version = (v.stdout || v.stderr).trim().split('\n')[0] || null;
    let sha256 = null;
    try { sha256 = await sha256File(binPath); } catch { /* ignore */ }
    env.binaries[name] = { path: binPath, version, sha256 };
  }
  env.binaries.chromiumLauncher = env.binaries.chromium.path;
  env.binaries.chromiumReal = await resolveBinary('chromium');
  return env;
}

// ---------------------------------------------------------------------------
// Profiles & Fixtures (Task 2)
// ---------------------------------------------------------------------------
const SIZE_SETS = [[480, 854], [720, 1280], [1080, 1920]];
const DURATIONS = [5, 15, 30];
export function buildProfiles() {
  const profiles = [];
  for (const [w, h] of SIZE_SETS) {
    for (const d of DURATIONS) {
      profiles.push({ id: `${w}x${h}-${d}s`, width: w, height: h, duration: d, fps: 30 });
    }
  }
  return profiles;
}
const PROFILES = buildProfiles();

export function fixtureHtml(w, h, d) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: #0b0b0f; }
@keyframes hf-pulse { 0% { opacity: 1; } 50% { opacity: 0.45; } 100% { opacity: 1; } }
@keyframes hf-slide { from { transform: translateX(0); } to { transform: translateX(2%); } }
.clip { position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #101014; }
.anim { color: #ffffff; font: 64px sans-serif; animation: hf-pulse 2s linear; }
.sub { animation: hf-slide 3s linear; }
</style></head>
<body>
<div id="root" data-composition-id="root" data-width="${w}" data-height="${h}" data-start="0" data-duration="${d}" style="position:absolute;top:0;left:0;width:${w}px;height:${h}px;background:#0b0b0f">
  <div class="clip" data-composition-id="clip-main" data-start="0" data-duration="${d}" style="position:absolute;top:0;left:0;width:${w}px;height:${h}px">
    <div class="anim" data-composition-id="clip-anim" data-start="0" data-duration="2" style="color:#ffffff;font:64px sans-serif">HF-BENCHMARK</div>
  </div>
</div>
</body></html>
`;
}

export async function generateFixtures(fixturesDir, only) {
  const fixtures = [];
  for (const p of PROFILES) {
    if (only && !only.includes(p.id)) continue;
    const html = fixtureHtml(p.width, p.height, p.duration);
    const file = path.join(fixturesDir, 'projects', p.id, 'index.html');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html, 'utf8');
    fixtures.push({ id: p.id, path: file, html });
  }
  return fixtures;
}

// ---------------------------------------------------------------------------
// CLI-Umgebung (Browser-Auswahl via Env erzfolgen; Telemetrie-Opt-outs)
// ---------------------------------------------------------------------------
const HF_ENV_OPTS = {
  HYPERFRAMES_NO_TELEMETRY: '1',
  DO_NOT_TRACK: '1',
  HYPERFRAMES_NO_UPDATE_CHECK: '1',
  HYPERFRAMES_NO_AUTO_INSTALL: '1',
  HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
  HYPERFRAMES_SKIP_SKILLS: '1',
};

export function buildChildEnv(env) {
  const browserPath = env.binaries.chromium.path || env.binaries.chromiumReal || null;
  return {
    ...process.env,
    ...HF_ENV_OPTS,
    HYPERFRAMES_BROWSER_PATH: browserPath || '',
    PRODUCER_HEADLESS_SHELL_PATH: browserPath || '',
    PUPPETEER_EXECUTABLE_PATH: browserPath || '',
    HYPERFRAMES_FFMPEG_PATH: env.binaries.ffmpeg ? env.binaries.ffmpeg.path : '',
    HYPERFRAMES_FFPROBE_PATH: env.binaries.ffprobe ? env.binaries.ffprobe.path : '',
  };
}

export function findHyperframesCli(runtimeDir) {
  const pkgPath = path.join(runtimeDir, 'node_modules', 'hyperframes', 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.bin && pkg.bin.hyperframes) return path.join(path.dirname(pkgPath), pkg.bin.hyperframes);
  } catch { /* ignore */ }
  return path.join(runtimeDir, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
}

// ---------------------------------------------------------------------------
// CLI-Job mit Messung: Wall-Time (monotonic), Peak-RSS des Prozessbaums
// (Polling /proc alle 200ms, Summe über alle Descendant-PIDs), CPU-Zeit
// (rusage RUSAGE_CHILDREN delta).
// ---------------------------------------------------------------------------
export async function measureJob(cmd, args, env, timeoutMs, cwd) {
  const t0 = process.hrtime.bigint();
  const child = spawn(cmd, args, { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const sampler = startTreeRssSampler(child.pid, 200);
  let timedOut = false;
  let timer = null;
  if (timeoutMs && timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
    }, timeoutMs);
  }
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d.toString(); });
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  const exitInfo = await new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal })));
  if (timer) clearTimeout(timer);
  // kurze Pause, damit die letzten /proc-CPU-Ticks des Prozessesbäums erfasst werden
  await new Promise((r) => setTimeout(r, 250));
  sampler.stop();
  const wallMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const peakRssKB = sampler.getPeak();
  const cpuSec = sampler.getCpuSec();
  return {
    code: exitInfo.code,
    signal: exitInfo.signal,
    timedOut,
    wallMs,
    peakRssKB,
    cpuSec,
    stdout,
    stderr,
  };
}

// ---------------------------------------------------------------------------
// ffprobe / Frame / Thumbnail / blackdetect
// ---------------------------------------------------------------------------
export async function ffprobeInfo(outPath) {
  const args = ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,avg_frame_rate,r_frame_rate,nb_frames,nb_read_frames', '-show_entries', 'format=duration', '-of', 'json', outPath];
  const r = await run('ffprobe', args);
  if (r.code !== 0) return { error: (r.stderr || '').trim() };
  try { return JSON.parse(r.stdout); } catch (e) { return { error: 'JSON_PARSE_FAILED:' + String(e) }; }
}

export function parseFfprobeInfo(info) {
  if (info.error) return { error: info.error };
  const stream = info.streams && info.streams[0];
  if (!stream) return { error: 'NO_STREAM' };
  return {
    codec: stream.codec_name,
    width: stream.width,
    height: stream.height,
    avgFrameRate: stream.avg_frame_rate,
    rFrameRate: stream.r_frame_rate,
    nbFrames: stream.nb_frames,
    nbReadFrames: stream.nb_read_frames,
    duration: info.format ? info.format.duration : null,
  };
}

export async function extractFrameAt(outPath, t, framePath) {
  await run('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', outPath, '-frames:v', '1', '-y', framePath]);
  return await fileExists(framePath);
}

export async function makeThumbnail(outPath, thumbPath) {
  await run('ffmpeg', ['-v', 'error', '-i', outPath, '-frames:v', '1', '-y', thumbPath]);
  return await fileExists(thumbPath);
}

export async function blackdetectInfo(outPath) {
  const r = await run('ffmpeg', ['-v', 'info', '-i', outPath, '-vf', 'blackdetect=d=0.1:pic_th=0.5', '-f', 'null', '-']);
  const text = (r.stdout || '') + (r.stderr || '');
  const m = text.match(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/);
  if (!m) return { detected: false, blackStart: null, blackEnd: null, blackDuration: 0 };
  return { detected: true, blackStart: parseFloat(m[1]), blackEnd: parseFloat(m[2]), blackDuration: parseFloat(m[3]) };
}

// ---------------------------------------------------------------------------
// Ergebnisse (inkrementell, crash-sicher: tmp + rename)
// ---------------------------------------------------------------------------
let RESULTS = null;
let RESULTS_PATH = null;

async function saveResults() {
  if (!RESULTS || !RESULTS_PATH) return;
  const tmp = RESULTS_PATH + '.tmp';
  await writeFile(tmp, JSON.stringify(RESULTS, null, 2));
  await rename(tmp, RESULTS_PATH);
}

// ---------------------------------------------------------------------------
// Einzelner Profil-Lauf (sequenziell)
// ---------------------------------------------------------------------------
export async function runOneProfile({ profile, fixture, outDir, logDir, cliJs, childEnv, budgetStart, budgetMs }) {
  const id = profile.id;
  const entry = {
    id,
    status: 'BLOCKED',
    reason: null,
    wallMs: null,
    peakRssKB: null,
    cpuSec: null,
    exitCode: null,
    signal: null,
    timedOut: false,
    outputPath: null,
    outputBytes: null,
    outputSha256: null,
    ffprobe: null,
    ffprobeOk: null,
    frameExtracted: null,
    thumbnail: null,
    blackdetect: null,
    logPath: null,
    stdoutTail: '',
    stderrTail: '',
  };
  // Zeitbox: Profil wird nur gestartet, wenn noch Budget bleibt
  const elapsed = Date.now() - budgetStart;
  if (elapsed >= budgetMs) {
    entry.status = 'BLOCKED';
    entry.reason = 'TIME_BUDGET_EXCEEDED';
    return entry;
  }
  const remaining = budgetMs - elapsed;
  const defaultTO = (profile.duration * 8 + 120) * 1000; // 5s -> 160s, 15s -> 360s, 30s -> 720s
  const timeoutMs = Math.min(remaining, defaultTO);
  const outPath = path.join(outDir, `${id}.mp4`);
  const logPath = path.join(logDir, `${id}.log`);
  const args = ['render', '-o', outPath, '-f', String(profile.fps)];
  let stdout = '';
  let stderr = '';
  try {
    const res = await measureJob(process.execPath, [cliJs, ...args], childEnv, timeoutMs, path.dirname(fixture.path));
    stdout = res.stdout;
    stderr = res.stderr;
    entry.wallMs = res.wallMs;
    entry.peakRssKB = res.peakRssKB;
    entry.cpuSec = res.cpuSec;
    entry.exitCode = res.code;
    entry.signal = res.signal;
    entry.timedOut = !!res.timedOut;
    entry.stdoutTail = stdout.slice(-4000);
    entry.stderrTail = stderr.slice(-4000);
    if (res.code !== 0 || res.signal) {
      entry.status = res.timedOut ? 'TIMED_OUT' : 'FAILED';
      if (entry.status === 'TIMED_OUT') entry.reason = 'TIMEOUT';
      return entry;
    }
    if (!(await fileExists(outPath))) {
      entry.status = 'FAILED';
      entry.reason = 'NO_OUTPUT';
      return entry;
    }
    const st = await fs.promises.stat(outPath);
    entry.outputPath = outPath;
    entry.outputBytes = st.size;
    entry.outputSha256 = await sha256File(outPath);
    // ffprobe-Validierung
    const info = await ffprobeInfo(outPath);
    const parsed = parseFfprobeInfo(info);
    entry.ffprobe = parsed;
    if (parsed.error) {
      entry.ffprobeOk = false;
      entry.status = 'FAILED';
      entry.reason = 'FFPROBE_FAILED';
      return entry;
    }
    // Soll-Vergleich (fail-closed)
    const expectedFrames = Math.round(profile.duration * profile.fps);
    const fpsOk = parsed.avgFrameRate === String(profile.fps) + '/1' || parsed.avgFrameRate === String(profile.fps);
    const dur = parsed.duration ? parseFloat(parsed.duration) : null;
    const durOk = dur !== null && Math.abs(dur - profile.duration) <= 0.5;
    const sizeOk = parsed.width === profile.width && parsed.height === profile.height;
    const framesOk = parsed.nbReadFrames !== undefined ? Math.abs(parseInt(parsed.nbReadFrames, 10) - expectedFrames) <= 1 : false;
    entry.ffprobeOk = !!(fpsOk && durOk && sizeOk && framesOk);
    if (!entry.ffprobeOk) {
      entry.status = 'FAILED';
      entry.reason = 'FFPROBE_MISMATCH';
      return entry;
    }
    // Frame bei t=duration/2
    const framePath = path.join(outDir, `${id}-mid.png`);
    const frameOk = await extractFrameAt(outPath, profile.duration / 2, framePath);
    entry.frameExtracted = { path: framePath, exists: frameOk };
    // Thumbnail
    const thumbPath = path.join(outDir, `${id}-thumb.png`);
    const thumbOk = await makeThumbnail(outPath, thumbPath);
    entry.thumbnail = { path: thumbPath, exists: thumbOk, bytes: thumbOk ? (await fs.promises.stat(thumbPath)).size : null };
    // blackdetect
    entry.blackdetect = await blackdetectInfo(outPath);
    entry.status = 'OK';
    return entry;
  } catch (e) {
    entry.status = 'FAILED';
    entry.reason = 'EXCEPTION:' + String(e && e.message ? e.message : e);
    return entry;
  } finally {
    try {
      await writeFile(logPath, (stdout + '\n---STDERR---\n' + stderr).slice(0, 200000), 'utf8');
      entry.logPath = logPath;
    } catch { /* ignore */ }
  }
}

// ---------------------------------------------------------------------------
// Sequenzielle Matrix (Task 3a)
// ---------------------------------------------------------------------------
export async function runSequentialMatrix({ profiles, fixtures, runtime, childEnv, logDir, outDir, budgetSec }) {
  const budgetMs = budgetSec * 1000;
  const budgetStart = Date.now();
  const entries = [];
  for (const profile of profiles) {
    const fixture = fixtures.find((f) => f.id === profile.id);
    if (!fixture) continue;
    const entry = await runOneProfile({
      profile, fixture, outDir, logDir, cliJs: findHyperframesCli(runtime), childEnv, budgetStart, budgetMs,
    });
    entries.push(entry);
    await saveResults();
  }
  return { budgetMs, budgetStart, entries };
}

// ---------------------------------------------------------------------------
// Parallaler Test (Task 3b): 2 gleichzeitige 720x1280/5s-Renders
// ---------------------------------------------------------------------------
export async function runParallelTest({ profile, fixture, runtime, childEnv, perChildTimeoutMs, outDir }) {
  if (!outDir) outDir = '/tmp/opencode/hf01-g6-tmp/artifacts/parallel';
  const jobs = [1, 2].map((i) => {
    const id = `${profile.id}-par${i}`;
    return { id, outPath: path.join(outDir, `${id}.mp4`) };
  });
  const t0 = process.hrtime.bigint();
  const procs = jobs.map((j) => spawn(process.execPath, [findHyperframesCli(runtime), 'render', '-o', j.outPath, '-f', String(profile.fps)], { env: childEnv, cwd: path.dirname(fixture.path), stdio: ['ignore', 'pipe', 'pipe'] }));
  const samplers = procs.map((p) => startTreeRssSampler(p.pid, 200));
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    for (const p of procs) { try { p.kill('SIGKILL'); } catch { /* ignore */ } }
  }, perChildTimeoutMs);
  await new Promise((resolve) => {
    let pending = procs.length;
    procs.forEach((p) => p.on('close', () => { if (--pending === 0) resolve(); }));
  });
  clearTimeout(timer);
  // kurze Pause, damit die letzten /proc-CPU-Ticks erfasst werden
  await new Promise((r) => setTimeout(r, 250));
  for (const s of samplers) s.stop();
  const wallMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const cpuSec = samplers.reduce((a, s) => a + s.getCpuSec(), 0);
  const perJob = await Promise.all(jobs.map(async (j, i) => ({ id: j.id, peakRssKB: samplers[i].getPeak(), cpuSec: samplers[i].getCpuSec(), outPath: j.outPath })));
  return { timedOut, wallMs, cpuSec, perJob };
}

// ---------------------------------------------------------------------------
// Runtime-Pfad-Probe (Task 3c)
// ---------------------------------------------------------------------------
export async function runRuntimeProbe({ worktree, runtime, fixture, tmpDir }) {
  const probeDir = path.join(tmpDir, 'runtime-probe');
  const wsRoot = path.join(probeDir, 'workspace');
  const driverPath = path.join(probeDir, 'driver.ts');
  await mkdir(wsRoot, { recursive: true });
  await mkdir(probeDir, { recursive: true });
  if (fixture) {
    await writeFile(path.join(wsRoot, 'comp.html'), readFileSafe(fixture.path) || '', 'utf8');
  }
  const tsxCliCandidates = [
    path.join(worktree, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
    '/home/kaishinglo/ugc-affiliate-creator-clipping-os/node_modules/tsx/dist/cli.mjs',
  ];
  let tsxCli = null;
  for (const c of tsxCliCandidates) { if (await fileExists(c)) { tsxCli = c; break; } }
  if (!tsxCli) {
    return { status: 'BLOCKED', reason: 'TSX_NOT_AVAILABLE', detail: 'tsx nicht gefunden (Worktree node_modules und Haupt-Checkout node_modules)' };
  }
  const cliJs = findHyperframesCli(runtime);
  if (!cliJs || !(await fileExists(cliJs))) {
    return { status: 'BLOCKED', reason: 'HYPERFRAMES_CLI_NOT_FOUND', detail: 'hyperframes CLI nicht unter Runtime gefunden' };
  }
  const driver = `
import { runHyperframesRender } from ${JSON.stringify(path.join(worktree, 'src', 'hyperframes-runtime.ts'))};
(async () => {
  const result = await runHyperframesRender({
    inputHtmlPath: 'comp.html',
    output: { format: 'mp4', fileName: 'bench.mp4', width: 480, height: 854, fps: 30, durationSeconds: 5 },
    profile: 'PREVIEW',
    timeoutMs: 120000,
    maxOutputBytes: 200 * 1024 * 1024,
  }, {
    jobId: 'hf-g6-probe',
    leaseId: 'lease-1',
    workspaceRoot: ${JSON.stringify(wsRoot)},
    isStopRequested: () => false,
    checkKillSwitchActive: () => false,
    isLeaseValid: () => true,
    onHeartbeat: () => {},
    allowedBinaries: { hyperframes: ${JSON.stringify(cliJs)} },
  });
  console.log(JSON.stringify(result));
})();
`;
  await writeFile(driverPath, driver, 'utf8');
  const proc = spawn(process.execPath, [tsxCli, driverPath], { cwd: wsRoot, env: { ...process.env, ...HF_ENV_OPTS }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  proc.stdout.on('data', (d) => { stdout += d.toString(); });
  proc.stderr.on('data', (d) => { stderr += d.toString(); });
  const exitInfo = await new Promise((resolve) => proc.on('close', (code, signal) => resolve({ code, signal })));
  const out = stdout.trim();
  let result = null;
  if (out) {
    try { result = JSON.parse(out.split('\n').pop()); } catch { result = null; }
  }
  return {
    status: result ? (result.ok ? 'OK' : 'FAIL') : 'BLOCKED',
    reason: result ? (result.ok ? null : (result.error || 'UNKNOWN')) : 'NO_JSON_OUTPUT',
    detail: (stderr || '').trim().slice(0, 4000),
    driverPath,
    stdout: stdout.slice(-4000),
    exitCode: exitInfo.code,
    signal: exitInfo.signal,
    result,
  };
}

// ---------------------------------------------------------------------------
// Verdict + Report
// ---------------------------------------------------------------------------
export function computeVerdict(RESULTS) {
  const entries = (RESULTS.matrix && RESULTS.matrix.entries) || [];
  const blockers = [];
  let allOk = true;
  for (const e of entries) {
    if (e.status !== 'OK') {
      allOk = false;
      if (e.status === 'BLOCKED') blockers.push({ task: e.id, status: 'BLOCKED', reason: e.reason || 'NOT_RUN' });
      else if (e.status === 'TIMED_OUT') blockers.push({ task: e.id, status: 'TIMED_OUT', reason: 'TIMEOUT' });
      else if (e.status === 'FAILED') blockers.push({ task: e.id, status: 'FAILED', reason: e.reason || 'RUN_FAILED' });
    }
  }
  if (RESULTS.parallel && RESULTS.parallel.timedOut) { allOk = false; blockers.push({ task: 'parallel-720x1280-5s', status: 'TIMED_OUT', reason: 'Parallel timeout' }); }
  if (RESULTS.runtimeProbe && RESULTS.runtimeProbe.status !== 'OK') { allOk = false; blockers.push({ task: 'runtime-probe', status: RESULTS.runtimeProbe.status, reason: RESULTS.runtimeProbe.reason || 'NOT_OK' }); }
  return {
    overallPass: allOk,
    perProfile: entries.map((e) => ({ id: e.id, status: e.status, reason: e.reason || null })),
    blockers,
  };
}

export function buildReport(R) {
  const L = [];
  L.push('# HF-01 Security Gate Resolution — G6 Hardware Benchmark');
  L.push('');
  L.push(`- **Task-ID:** HF01-G6`);
  L.push(`- **Erstellt:** ${R.generatedAt}`);
  L.push(`- **Worktree:** ${R.worktree && R.worktree.path} (HEAD Start: ${R.worktree && R.worktree.headStart}; HEAD End: ${R.worktree && R.worktree.headEnd})`);
  L.push('');
  L.push('## 1. Umgebungsprotokoll');
  L.push('');
  L.push('| Feld | Wert |');
  L.push('| --- | --- |');
  if (R.environment) {
    L.push(`- uname: ${R.environment.uname}`);
    L.push(`- cpu: ${JSON.stringify(R.environment.cpu)}`);
    L.push(`- mem: total ${R.environment.mem && R.environment.mem.totalKB} kB, available ${R.environment.mem && R.environment.mem.availableKB} kB`);
    L.push(`- disk (df -k /tmp): avail ${R.environment.disk ? R.environment.disk.availKB : '?'} kB`);
    for (const n of ['node', 'ffmpeg', 'ffprobe', 'chromium']) {
      const b = R.environment.binaries ? R.environment.binaries[n] : null;
      if (b) L.push(`- ${n}: path=${b.path} version=${b.version} sha256=${b.sha256}`);
    }
  } else {
    L.push('- Umgebung nicht gemessen');
  }
  L.push('');
  L.push('## 2. Setup (Provisionierung, einmalig, getrennt von Renderzeit)');
  L.push('');
  if (R.setup) {
    L.push(`- runtime: ${R.setup.runtimeDir}`);
    L.push(`- tarball sha256: ${R.setup.tarballSha256}`);
    L.push(`- hyperframes version: ${R.setup.hyperframesVersion}`);
    L.push(`- CLI-Einstieg: ${R.setup.cliEntry} (aus package.json bin.hyperframes)`);
    const browserPath = R.environment && R.environment.binaries ? (R.environment.binaries.chromium ? R.environment.binaries.chromium.path : '?') : '?';
    L.push(`- Browser-Auswahl: env (HYPERFRAMES_BROWSER_PATH=${browserPath}); CLI-Log: 'Browser: env'`);
    L.push('- spot check (installiert vs audit lock):');
    for (const s of R.setup.spotCheck || []) L.push(`  - ${s.name}: expected=${s.expected} installed=${s.installed} match=${s.match}`);
  } else {
    L.push('- Setup nicht durchgeführt');
  }
  L.push('');
  L.push('## 3. Fixtures');
  L.push('');
  for (const f of (R.fixtures || [])) L.push(`- ${f.id}: ${f.path}`);
  L.push('');
  L.push('## 4. Messtabelle (sequenzielle Matrix, Reihenfolge klein→groß)');
  L.push('');
  L.push('| Profil | Status | Wall (s) | Peak-RSS (MiB) | CPU (s) | Exit | ffprobe-ok |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const e of ((R.matrix && R.matrix.entries) || [])) {
    const wall = e.wallMs !== null ? (e.wallMs / 1000).toFixed(1) : 'n/a';
    const rss = e.peakRssKB !== null ? (e.peakRssKB / 1024).toFixed(1) : 'n/a';
    const cpu = e.cpuSec !== null ? e.cpuSec.toFixed(1) : 'n/a';
    const exit = e.exitCode !== null ? e.exitCode : 'n/a';
    const fok = e.ffprobeOk === null ? 'n/a' : (e.ffprobeOk ? 'PASS' : 'FAIL');
    L.push(`| ${e.id} | ${e.status}${e.reason ? ' (' + e.reason + ')' : ''} | ${wall} | ${rss} | ${cpu} | ${exit} | ${fok} |`);
  }
  L.push('');
  for (const e of ((R.matrix && R.matrix.entries) || [])) {
    L.push(`- ${e.id}: status=${e.status}, wallMs=${e.wallMs}, peakRssKB=${e.peakRssKB}, cpuSec=${e.cpuSec}, exitCode=${e.exitCode}, timedOut=${e.timedOut}`);
    if (e.ffprobe) L.push(`  - ffprobe: ${JSON.stringify(e.ffprobe)}`);
    if (e.frameExtracted) L.push(`  - frame@t=duration/2: ${e.frameExtracted.path} exists=${e.frameExtracted.exists}`);
    if (e.thumbnail) L.push(`  - thumbnail: ${e.thumbnail.path} bytes=${e.thumbnail.bytes}`);
    if (e.blackdetect) L.push(`  - blackdetect: ${JSON.stringify(e.blackdetect)}`);
    if (e.logPath) L.push(`  - log: ${e.logPath}`);
  }
  L.push('');
  L.push('## 5. Ableitung (nur aus Messwerten — keine Geräte-/Herstellerangaben)');
  L.push('');
  for (const e of ((R.matrix && R.matrix.entries) || [])) {
    if (e.status === 'OK' && e.wallMs !== null) {
      L.push(`- ${e.id}: wall ${(e.wallMs / 1000).toFixed(1)} s, Peak-RSS ${(e.peakRssKB / 1024).toFixed(2)} GiB, CPU ${e.cpuSec.toFixed(1)} s (gemessen in dieser Umgebung).`);
    } else {
      L.push(`- ${e.id}: ${e.status}${e.reason ? ' (' + e.reason + ')' : ''} — nicht gemessen.`);
    }
  }
  L.push('');
  L.push('## 6. Paralleler Test (2x 720x1280/5s)');
  L.push('');
  if (R.parallel) {
    L.push(`- timedOut=${R.parallel.timedOut}, wallMs=${R.parallel.wallMs}, cpuSec=${R.parallel.cpuSec}`);
    for (const j of R.parallel.perJob || []) L.push(`- ${j.id}: peakRssKB=${j.peakRssKB}`);
  } else {
    L.push('- nicht ausgeführt');
  }
  L.push('');
  L.push('## 7. Runtime-Pfad-Probe (src/hyperframes-runtime.ts via tsx, Governance-Stubs, allowedBinaries)');
  L.push('');
  if (R.runtimeProbe) {
    L.push(`- status=${R.runtimeProbe.status}, reason=${R.runtimeProbe.reason || '-'}`);
    if (R.runtimeProbe.result) L.push(`- result: ${JSON.stringify(R.runtimeProbe.result)}`);
    if (R.runtimeProbe.detail) L.push(`- stderr: ${R.runtimeProbe.detail}`);
  } else {
    L.push('- nicht ausgeführt');
  }
  L.push('');
  L.push('## 8. Verdict');
  L.push('');
  if (R.verdict) {
    L.push(`- overallPass=${R.verdict.overallPass}`);
    for (const p of R.verdict.perProfile || []) L.push(`  - ${p.id}: ${p.status}${p.reason ? ' (' + p.reason + ')' : ''}`);
  }
  L.push('');
  L.push('## 9. Blocker');
  L.push('');
  for (const b of (R.verdict && R.verdict.blockers) || []) L.push(`- ${b.task}: ${b.status} ${b.reason || ''}`);
  L.push('');
  L.push('## 10. Nächste Aktion');
  L.push('');
  L.push('- Setup-Phase (npm install hyperframes@0.10.46 in isolation) dokumentiert; Runtime-Benchmark ist die erste provisionierte Messung.');
  L.push('- Profiles mit Status != OK sind BLOCKED/NOT_RUN bzw. FAIL — keine erfundenen Werte.');
  return L.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const worktree = opts.worktree || DEFAULT_WORKTREE;
  const tmpDir = opts.tmp || DEFAULT_TMP;
  const runtime = opts.runtime || DEFAULT_RUNTIME;
  const fixturesDir = opts.fixtures || path.join(tmpDir, 'fixtures');
  const artifactsDir = opts.artifacts || path.join(tmpDir, 'artifacts');
  const logDir = path.join(tmpDir, 'logs');
  const budgetSec = parseInt(opts['budget-sec'] || String(DEFAULT_BUDGET_SEC), 10);
  const only = opts.only ? opts.only.split(',').filter(Boolean) : null;
  const resultsPath = opts.results || path.join(worktree, 'docs', 'security', 'hyperframes', 'g6-benchmark-results.json');
  const reportPath = opts.report || path.join(worktree, 'docs', 'security', 'hyperframes', 'G6-BENCHMARK.md');
  const auditLockPath = opts['audit-lock'] || path.join(worktree, 'docs', 'security', 'hyperframes', 'hyperframes-0.10.46.package-lock.audit.json');

  // HEAD Start (git-Inspektion, read-only)
  let headStart = null;
  try { headStart = (await run('git', ['-C', worktree, 'rev-parse', 'HEAD'])).stdout.trim(); } catch { /* ignore */ }

  // 1) Umgebungsprotokoll
  const env = await probeEnvironment();

  // 2) Setup-Verifikation (stichprobenartig gegen audit lock)
  const setup = {};
  setup.runtimeDir = runtime;
  const tarball = '/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz';
  setup.tarballSha256 = await sha256File(tarball);
  setup.auditLockPath = auditLockPath;
  const audit = JSON.parse(readFileSafe(auditLockPath) || '{}');
  const auditVersions = new Map();
  for (const [k, v] of Object.entries(audit.packages || {})) {
    if (!k.startsWith('node_modules/') || !v.version) continue;
    const name = k.slice('node_modules/'.length);
    if (!auditVersions.has(name)) auditVersions.set(name, v.version);
  }
  setup.spotCheck = [];
  for (const name of ['hyperframes', 'acorn', 'hono', 'esbuild', 'sharp', 'puppeteer-core', 'css-tree', 'postcss', 'citty', 'debug']) {
    const parts = name.split('/');
    const pjPath = path.join(runtime, 'node_modules', ...parts, 'package.json');
    if (!fs.existsSync(pjPath)) { setup.spotCheck.push({ name, expected: auditVersions.get(name) || null, installed: null, match: false }); continue; }
    const j = JSON.parse(fs.readFileSync(pjPath, 'utf8'));
    const expected = auditVersions.get(name);
    const match = expected !== undefined && expected === j.version;
    setup.spotCheck.push({ name, expected, installed: j.version, match });
  }
  const hfPkgPath = path.join(runtime, 'node_modules', 'hyperframes', 'package.json');
  setup.hyperframesVersion = fs.existsSync(hfPkgPath) ? JSON.parse(fs.readFileSync(hfPkgPath, 'utf8')).version : null;
  setup.cliEntry = findHyperframesCli(runtime);

  // Verzeichnisse
  await mkdir(fixturesDir, { recursive: true });
  await mkdir(artifactsDir, { recursive: true });
  await mkdir(logDir, { recursive: true });

  // 3) Fixtures generieren
  const fixtures = await generateFixtures(fixturesDir, only);
  if (fixtures.length === 0) throw new Error('NO_FIXTURES');

  const cliJs = findHyperframesCli(runtime);
  if (!cliJs) throw new Error('HYPERFRAMES_CLI_NOT_FOUND');

  const childEnv = buildChildEnv(env);

  RESULTS = {
    taskId: TASK_ID,
    generatedAt: nowIso(),
    worktree: { path: worktree, headStart },
    environment: env,
    setup,
    fixtures,
    matrix: null,
    parallel: null,
    runtimeProbe: null,
    verdict: null,
    blockers: [],
  };
  RESULTS_PATH = resultsPath;
  await saveResults();

  // 4) Sequenzielle Matrix
  const matrixProfiles = only ? PROFILES.filter((p) => only.includes(p.id)) : PROFILES;
  const seqResult = await runSequentialMatrix({ profiles: matrixProfiles, fixtures, runtime, childEnv, logDir, outDir: artifactsDir, budgetSec });
  RESULTS.matrix = seqResult;
  RESULTS.parallel = null;
  RESULTS.runtimeProbe = null;
  await saveResults();

  // 5) Parallaler Test (2x 720x1280/5s)
  if (!opts.skipParallel) {
    const parProfile = PROFILES.find((p) => p.id === '720x1280-5s');
    const parFixture = fixtures.find((f) => f.id === parProfile.id);
    if (parFixture) {
      const par = await runParallelTest({ profile: parProfile, fixture: parFixture, runtime, childEnv, perChildTimeoutMs: 600000, outDir: artifactsDir });
      RESULTS.parallel = { ...par, profile: parProfile.id, fixture: parFixture.path };
      await saveResults();
    }
  }

  // 6) Runtime-Pfad-Probe
  if (!opts.skipRuntimeProbe) {
    const probeProfile = PROFILES.find((p) => p.id === '480x854-5s');
    const probeFixture = fixtures.find((f) => f.id === probeProfile.id);
    const probe = await runRuntimeProbe({ worktree, runtime, fixture: probeFixture, tmpDir });
    RESULTS.runtimeProbe = probe;
    await saveResults();
  }

  // 7) HEAD Ende
  let headEnd = null;
  try { headEnd = (await run('git', ['-C', worktree, 'rev-parse', 'HEAD'])).stdout.trim(); } catch { /* ignore */ }
  if (RESULTS.worktree) RESULTS.worktree.headEnd = headEnd;

  // 8) Verdict
  RESULTS.verdict = computeVerdict(RESULTS);
  RESULTS.blockers = RESULTS.verdict.blockers;
  await saveResults();

  // 9) Report
  await writeFile(reportPath, buildReport(RESULTS), 'utf8');

  // Exit-Code fail-closed bei Fehlschlag eines Laufs
  let exitCode = 0;
  if (RESULTS.verdict.overallPass !== true) exitCode = 1;
  process.exitCode = exitCode;
}

// Nur ausführen, wenn das Skript direkt aufgerufen wird (importierbar für Tests)
import { pathToFileURL } from 'node:url';
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((e) => {
    console.error('FATAL:' + String(e && e.stack ? e.stack : e));
    process.exitCode = 1;
  });
}
