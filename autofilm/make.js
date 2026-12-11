#!/usr/bin/env node
// ZENIX auto-film: a film plan (JSON) in, a finished, checked MP4 out. Free and local:
// Chrome draws the frames, ffmpeg encodes, the voice is the computer's own TTS (or files you give).
//
//   node make.js --plan plans/example-millionaire.json [--out C:\ZenixStudio\output\project_18\renders]
//                [--name my-film] [--voice auto|sapi|espeak-ng|none|files] [--draft] [--workers 3]
//                [--only check|music|stills]
//
// Progress goes to stdout as lines starting with @@ (JSON), so an app can show a progress bar:
//   @@{"step":"music","pct":20,"msg":"..."}   …   @@{"done":true,"file":"...mp4","verified":true}
// Any failure prints @@{"error":"..."} and exits with code 1.
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'out');
const args = process.argv.slice(2);
const flag = (n, d = null) => { const i = args.indexOf(n); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; };
const has = (n) => args.includes(n);
const say = (o) => process.stdout.write('@@' + JSON.stringify(o) + '\n');
const fail = (msg) => { say({ error: msg }); cleanupLock(); process.exit(1); };

// ---------- one film at a time per engine folder ----------
const LOCK = path.join(ROOT, '.lock');
function cleanupLock() { try { if (fs.existsSync(LOCK) && fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.rmSync(LOCK); } catch (e) { /* ignore */ } }
if (fs.existsSync(LOCK)) {
  const pid = parseInt(fs.readFileSync(LOCK, 'utf8'), 10);
  let alive = false; try { process.kill(pid, 0); alive = true; } catch (e) { alive = false; }
  if (alive) fail(`another film is being made right now (process ${pid}); wait for it to finish`);
}
fs.writeFileSync(LOCK, String(process.pid));
process.on('exit', cleanupLock);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(130));

// ---------- the plan: read, check against the catalog, fill in defaults ----------
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));
const planFile = flag('--plan');
if (!planFile) fail('give a plan: --plan path/to/plan.json');
let plan;
try { plan = JSON.parse(fs.readFileSync(planFile, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { fail(`cannot read the plan ${planFile}: ${e.message}`); }
const warnings = [];
function pick(v, allowed, dflt, what) {
  const list = Array.isArray(allowed) ? allowed : Object.keys(allowed);
  if (v === undefined || v === null || v === '') return dflt;
  if (list.includes(v)) return v;
  warnings.push(`${what}: "${v}" is not in the catalog, using "${dflt}"`);
  return dflt;
}
function normalize(p) {
  const out = { title: String(p.title || 'Untitled'), topic: String(p.topic || ''), format: ['9:16', '16:9', '1:1', '4:5'].includes(p.format) ? p.format : '9:16', language: p.language || 'en' };
  const h = p.hero || {};
  const hex = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(v || '') ? v : d);
  out.hero = {
    skin: hex(h.skin, '#C98A62'), hair: hex(h.hair, '#1C1512'), shirt: hex(h.shirt, '#2C3550'), pants: hex(h.pants, '#2A2E3A'),
    hairStyle: pick(h.hairStyle, CAT.hero.hairStyle, 'short', 'hero.hairStyle'), outfit: pick(h.outfit, CAT.hero.outfit, 'shirt', 'hero.outfit'),
    facialHair: pick(h.facialHair, CAT.hero.facialHair, 'none', 'hero.facialHair'), glasses: pick(h.glasses, CAT.hero.glasses, 'none', 'hero.glasses'),
    build: pick(h.build, CAT.hero.build, 'regular', 'hero.build'),
  };
  out.voice = { engine: (p.voice && p.voice.engine) || 'auto', voice: (p.voice && p.voice.voice) || '', dir: (p.voice && p.voice.dir) || '' };
  if (p.carColor) out.carColor = hex(p.carColor, '#C3141E');
  const [smin, smax] = CAT.limits.scenes, [bmin, bmax] = CAT.limits.bars;
  let scenes = Array.isArray(p.scenes) ? p.scenes : [];
  if (scenes.length < smin) fail(`the plan needs at least ${smin} scenes (has ${scenes.length})`);
  if (scenes.length > smax) { warnings.push(`only the first ${smax} scenes are used`); scenes = scenes.slice(0, smax); }
  out.scenes = scenes.map((s, i) => {
    const sc = {
      location: pick(s.location, CAT.locations, 'city_night', `scene ${i + 1} location`),
      time: pick(s.time, CAT.times, 'night', `scene ${i + 1} time`),
      action: pick(s.action, CAT.actions, 'stand', `scene ${i + 1} action`),
      shot: pick(s.shot, CAT.shots, 'wide', `scene ${i + 1} shot`),
      camera: pick(s.camera, CAT.cameras, 'push_in', `scene ${i + 1} camera`),
      mood: pick(s.mood, CAT.moods, 'inspiring', `scene ${i + 1} mood`),
      transition: pick(s.transition, CAT.transitions, i ? 'fade' : 'cut', `scene ${i + 1} transition`),
      accent: pick(s.accent, CAT.accents, 'none', `scene ${i + 1} accent`),
      narration: String(s.narration || '').replace(/\s+/g, ' ').trim(),
      bars: Math.max(bmin, Math.min(bmax, parseInt(s.bars, 10) || 4)),
    };
    if (sc.action === 'celebrate' && sc.accent === 'none') sc.accent = 'confetti';
    if (sc.action === 'run' && sc.shot === 'close') sc.shot = 'medium';
    const words = sc.narration.split(' ').filter(Boolean).length;
    if (words > CAT.limits.narrationWords) warnings.push(`scene ${i + 1}: narration has ${words} words (aim for ≤ ${CAT.limits.narrationWords}); the scene will be made longer to fit it`);
    return sc;
  });
  return out;
}
plan = normalize(plan);
const voiceEngine = flag('--voice', process.env.AUTOFILM_VOICE || plan.voice.engine || 'auto');
plan.voice.engine = voiceEngine;
const name = (flag('--name') || plan.title).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 60) || 'auto-film';
const writePlan = () => fs.writeFileSync(path.join(ROOT, 'plan.data.js'), `// written by make.js — the film plan the score, film and song read\n(function () { const P = ${JSON.stringify(plan, null, 1)};\nif (typeof module !== 'undefined' && module.exports) module.exports = P; else globalThis.PLAN = P; })();\n`);
fs.mkdirSync(OUT, { recursive: true });
writePlan();
for (const w of warnings) say({ step: 'plan', warn: w });
say({ step: 'plan', pct: 2, msg: `plan ok: ${plan.scenes.length} scenes, voice ${voiceEngine}` });

// ---------- make every scene long enough for its narration ----------
const BAR = 60 / 96 * 4;
if (voiceEngine !== 'none') {
  try {
    let durs = [];
    if (voiceEngine === 'files') {
      const dir = path.resolve(ROOT, plan.voice.dir || 'assets/vo');
      durs = plan.scenes.map((s, i) => {
        const f = ['mp3', 'wav', 'm4a'].map((x) => path.join(dir, `s${i}.${x}`)).find((f) => fs.existsSync(f));
        if (!f) return 0;
        const r = spawnSync(process.env.FFPROBE_PATH || 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
        return parseFloat(r.stdout) || 0;
      });
    } else {
      const Voice = require('./engine/audio/voice');
      const idx = plan.scenes.map((s, i) => (s.narration ? i : -1)).filter((i) => i >= 0);
      const r = Voice.speak(idx.map((i) => ({ at: 0, text: plan.scenes[i].narration })), { out: OUT, engine: voiceEngine === 'auto' ? undefined : voiceEngine, voice: plan.voice.voice || undefined, save: false });
      durs = plan.scenes.map(() => 0);
      idx.forEach((i, k) => { durs[i] = r.lines[k].end - r.lines[k].t; });
      if (r.engine === 'none') say({ step: 'voice', warn: 'no text-to-speech engine on this computer: the narration will be silent' });
      else say({ step: 'voice', pct: 6, msg: `voice engine: ${r.engine}` });
    }
    plan.scenes.forEach((s, i) => {
      if (!s.narration || !durs[i]) return;
      const need = Math.ceil((durs[i] + (i ? 0.45 : 0.6) + 0.9) / BAR);
      if (need > s.bars) { s.bars = Math.min(CAT.limits.bars[1], need); say({ step: 'voice', msg: `scene ${i + 1} lengthened to ${s.bars} bars for its narration` }); }
      if (durs[i] + 1 > s.bars * BAR) say({ step: 'voice', warn: `scene ${i + 1}: the narration (${durs[i].toFixed(1)} s) is longer than the scene; shorten it` });
    });
    writePlan();
  } catch (e) { say({ step: 'voice', warn: `could not measure the narration: ${e.message}` }); }
}
fs.writeFileSync(path.join(OUT, 'plan.final.json'), JSON.stringify(plan, null, 2));
const total = plan.scenes.reduce((a, s) => a + s.bars, 0) * BAR;
say({ step: 'plan', pct: 8, msg: `film length ${total.toFixed(1)} s` });
if (has('--only') && flag('--only') === 'check') { say({ done: true, checkOnly: true, seconds: total }); process.exit(0); }

// ---------- run a step, passing its progress on ----------
function run(cmdArgs, step, pct0, pct1, env = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, cmdArgs, { cwd: ROOT, env: { ...process.env, ...env }, windowsHide: true });
    let log = '';
    const onData = (d) => {
      const s = d.toString(); log += s;
      const mt = /(\d+)\/(\d+) frames/.exec(s);
      if (mt) say({ step, pct: Math.round(pct0 + (pct1 - pct0) * (+mt[1] / +mt[2])), msg: `${mt[1]}/${mt[2]} frames` });
    };
    p.stdout.on('data', onData); p.stderr.on('data', onData);
    p.on('close', (code) => (code === 0 ? resolve(log) : reject(new Error(`${step} failed (exit ${code}):\n${log.slice(-1500)}`))));
  });
}

(async () => {
  try {
    say({ step: 'music', pct: 10, msg: 'writing the music and the narration' });
    const songLog = await run(['song.js'], 'music', 10, 20, { AUTOFILM_VOICE: voiceEngine });
    say({ step: 'music', pct: 20, msg: songLog.trim().split('\n').pop() });
    if (flag('--only') === 'music') { say({ done: true, file: path.join(OUT, 'music.wav') }); return; }
    if (flag('--only') === 'stills') {
      await run(['engine/render.js', 'sheet', '0', String(total), '12'], 'stills', 20, 100);
      say({ done: true, file: path.join(OUT, 'sheet.png') }); return;
    }
    const workers = flag('--workers');
    await run(['engine/render.js', 'video', ...(workers ? [workers] : []), ...(has('--draft') ? ['--draft'] : [])], 'video', 20, 90);
    say({ step: 'mux', pct: 91, msg: 'adding the sound' });
    await run(['engine/render.js', 'mux', name, ...(has('--draft') ? ['--draft'] : [])], 'mux', 91, 94);
    say({ step: 'verify', pct: 95, msg: 'checking sound/picture sync' });
    let verified = true, verifyLog = '';
    try { verifyLog = await run(['engine/render.js', 'verify', name, '--allow-unclear', ...(has('--draft') ? ['--draft'] : [])], 'verify', 95, 98); }
    catch (e) { verified = false; verifyLog = e.message; }
    fs.writeFileSync(path.join(OUT, 'verify.txt'), verifyLog);
    const built = fs.readdirSync(OUT).filter((f) => f.startsWith(name) && f.endsWith('.mp4')).map((f) => path.join(OUT, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    if (!built) throw new Error('no finished mp4 was found in out/');
    let final = built;
    const dest = flag('--out');
    if (dest) {
      fs.mkdirSync(dest, { recursive: true });
      final = path.join(dest, path.basename(built).replace(/\.mp4$/, '-autofilm.mp4'));
      fs.copyFileSync(built, final);
      fs.writeFileSync(final.replace(/\.mp4$/, '.plan.json'), JSON.stringify(plan, null, 2));
      fs.writeFileSync(final.replace(/\.mp4$/, '.about.txt'),
        `${plan.title}\nType: code-drawn 2D animation (ZENIX auto-film). Every frame is drawn by a program; music is synthesized.\nNOT AI-generated video. Narration: ${voiceEngine}.\nSync check: ${verified ? 'passed' : 'see verify.txt'}\nMade: ${new Date().toISOString()}\n`);
    }
    say({ step: 'done', pct: 100, msg: 'finished' });
    say({ done: true, file: final, verified, seconds: total, kind: 'code-drawn animation (not AI video)' });
  } catch (e) { fail(e.message); }
})();
