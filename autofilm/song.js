// THE SONG for an automatic film: a cinematic score written from the plan's moods, the sound of each
// location, a hit on every accent, and the narration on top (ducking the rest) → out/music.wav
//   node song.js     (AUTOFILM_VOICE=auto|sapi|espeak-ng|none|files overrides the plan's voice engine)
const fs = require('fs');
const path = require('path');
const { SR, Bus, reverb, Pink, OnePole } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const Voice = require('./engine/audio/voice');
const sc = require('./score');
const { T, BEAT, DURATION, m, clock, scenes, PLAN } = sc;
const U = require('./engine/util');

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const strings = bus(), piano = bus(), brass = bus(), perc = bus(), choir = bus(), pad = bus(), low = bus(), amb = bus(), crowd = bus(), fx = bus();
const verb = bus(), hall = bus();
const addSt = (b, x, t, g) => (x.L ? b.addStereo(x.L, x.R, t, g) : b.addMono(x, t, g));
const chordAt = (t) => sc.chordAt(t + 1e-3);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function noiseBed(b, t0, t1, { seed = 1, lp = 3000, hp = 200, gain = () => 1 } = {}) {
  const p = new Pink(seed), p2 = new Pink(seed + 1), f1 = new OnePole(), f2 = new OnePole(), h1 = new OnePole(), h2 = new OnePole();
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(N, Math.floor(t1 * SR));
  for (let i = i0; i < i1; i++) {
    const t = i / SR, g = gain(t) * Math.min(1, (t - t0) / 0.4, (t1 - t) / 0.4);
    const lpHz = typeof lp === 'function' ? lp(t) : lp;
    b.L[i] += h1.hp(f1.lp(p.next(), lpHz), hp) * g;
    b.R[i] += h2.hp(f2.lp(p2.next(), lpHz), hp) * g;
  }
}
function crowdBabble(t0, t1, rate, { seed = 1, gain = 0.04 } = {}) {
  const r = U.mulberry32(seed);
  let t = t0;
  while (t < t1) {
    t += -Math.log(1 - r()) / Math.max(0.5, rate(t));
    if (t >= t1) break;
    const alto = r() < 0.35;
    const v = I.voice(47 + Math.floor(r() * 13) + (alto ? 12 : 0), 0.35 + r(), { syl: ['o', 'e', 'a', 'u'][Math.floor(r() * 4)], type: alto ? 'alto' : 'tenor', seed: Math.floor(r() * 1e6), glide: (r() - 0.5) * 4, breath: 0.18, shout: 1.3 });
    crowd.addMono(v, t, gain * (0.6 + r() * 0.6), r() * 1.6 - 0.8);
  }
}
function roar(t, n, { seed = 3, gain = 0.045 } = {}) {
  const r = U.mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const alto = r() < 0.4;
    const v = I.voice(50 + Math.floor(r() * 10) + (alto ? 12 : 0), 1.6 * (0.7 + r() * 0.6), { syl: 'e', type: alto ? 'alto' : 'tenor', seed: Math.floor(r() * 1e6), glide: 5 * (0.6 + r() * 0.8), breath: 0.2, shout: 1.5 });
    crowd.addMono(v, t + r() * 0.12, gain * (0.6 + r() * 0.6), r() * 1.8 - 0.9);
  }
}
function chordStrings(c, t0, t1, { gain = 0.07, attack = 0.4, release = 1.0, bright = 0.9, oct = 0 } = {}) {
  for (const n of c.notes) addSt(strings, I.strings(n + oct, t1 - t0, { attack, release, bright, seed: n }), t0, gain);
  addSt(strings, I.strings(c.bass + 12, t1 - t0, { attack, release, bright: bright * 0.7, seed: 3 }), t0, gain * 1.1);
}
function stab(t, c, g = 0.25) {
  for (const n of c.notes) { const b = I.brassNote(n, 0.32, { stab: true, seed: n }); brass.addStereo(b.L, b.R, t, g); hall.addStereo(b.L, b.R, t, g * 0.4); }
}
const K = I.kick({ punch: 1.3, tail: 0.4 }), Ksoft = I.kick({ punch: 0.8, tail: 0.3, seed: 3 });
const CR = I.crash(18), SN = I.snare({ tone: 0.6, snap: 0.8, decay: 0.18 }), HAT = I.hat(false, 9);
const kicks = [];
function hit(t, k = 1, { timp = null } = {}) {
  perc.addMono(K, t, 0.9 * k); kicks.push(t);
  perc.addMono(CR, t, 0.4 * k, -0.2); hall.addMono(CR, t, 0.25 * k);
  fx.addMono(I.subBoom(1.8), t, 0.7 * k);
  const tm = I.timpani(timp ?? chordAt(t).bass + 12, { decay: 1.3 }); perc.addMono(tm, t, 0.55 * k); hall.addMono(tm, t, 0.2 * k);
}

// ================= the location ambiences =================
const AMB = {
  city_night: (s) => { noiseBed(amb, s.t0, s.t1 + 0.3, { seed: 11, lp: 700, hp: 60, gain: () => 0.09 }); for (let i = 0; i < 3; i++) fx.addMono(I.noiseSweep(1.4, 300, 1400, { q: 0.8, pink: true, seed: 40 + i }), s.t0 + 1 + i * (s.t1 - s.t0) / 3.2, 0.12); },
  office: (s) => noiseBed(amb, s.t0, s.t1 + 0.3, { seed: 12, lp: 500, hp: 80, gain: () => 0.05 }),
  stadium: (s) => { noiseBed(crowd, s.t0, s.t1 + 0.3, { seed: 13, lp: 1400, hp: 150, gain: (t) => 0.1 + (s.accentT && t > s.accentT ? 0.12 * Math.exp(-(t - s.accentT) * 0.7) : 0) }); crowdBabble(s.t0, s.t1, () => 8 + 10 * s.energy, { seed: 14 + s.i }); },
  sunset: (s) => noiseBed(amb, s.t0, s.t1 + 0.4, { seed: 15, lp: (t) => 500 + 350 * Math.sin(t * 0.9), hp: 80, gain: (t) => 0.1 * (0.7 + 0.3 * Math.sin(t * 0.7)) }),
  showroom: (s) => { noiseBed(amb, s.t0, s.t1 + 0.3, { seed: 16, lp: 300, hp: 40, gain: () => 0.05 }); },
  yacht: (s) => noiseBed(amb, s.t0, s.t1 + 0.4, { seed: 17, lp: (t) => 600 + 300 * Math.sin(t * 0.8), hp: 90, gain: () => 0.1 }),
  stage: (s) => { noiseBed(crowd, s.t0, s.t1 + 0.3, { seed: 18, lp: 1300, hp: 150, gain: () => 0.1 + 0.05 * s.energy }); crowdBabble(s.t0, s.t1, () => 6 + 10 * s.energy, { seed: 19 + s.i, gain: 0.035 }); },
  chart: (s) => { for (let i = 0; i < 6; i++) { const x = I.musicBox(m('C6') + [0, 4, 7, 12, 7, 4][i]); piano.addMono(x, s.t0 + 0.8 + i * BEAT * 2, 0.06, i % 2 ? 0.4 : -0.4); verb.addMono(x, s.t0 + 0.8 + i * BEAT * 2, 0.08); } },
  mountain: (s) => noiseBed(amb, s.t0, s.t1 + 0.4, { seed: 20, lp: (t) => 900 + 600 * Math.sin(t * 0.5), hp: 300, gain: (t) => 0.06 * (0.6 + 0.4 * Math.sin(t * 0.6)) }),
  room: (s) => { noiseBed(amb, s.t0, s.t1 + 0.3, { seed: 21, lp: 400, hp: 60, gain: () => 0.04 }); if (s.action === 'typing') clock.eachStep(s.bar0, s.bar0 + s.bars, 8, (t, b, k) => { if ((k + b) % 3 !== 1) fx.addMono(I.woodTick(1.6 + (k % 3) * 0.2), t + 0.03, 0.05); }); },
};

// ================= the score, scene by scene =================
for (const s of scenes) {
  const e = s.energy, b0 = s.bar0, b1 = s.bar0 + s.bars;
  const cs = sc.chords.filter((c) => c.t0 >= s.t0 - 1e-6 && c.t0 < s.t1 - 1e-6);
  (AMB[s.location] || (() => {}))(s);

  // harmony: long strings always; a soft pad for the calm ones; choir from epic up
  for (const c of cs) {
    chordStrings(c, c.t0, c.t1 + 0.35, { gain: 0.045 + 0.04 * e, attack: e < 0.4 ? 0.9 : 0.25, bright: 0.6 + 0.6 * e });
    if (e < 0.55) for (const n of c.notes) addSt(pad, I.padNote(n, c.t1 - c.t0 + 0.5, { cutoff: 1200 + 1500 * e, attack: 0.6, release: 1.2, seed: n }), c.t0, 0.05);
    if (e >= 0.8) for (const n of c.notes) choir.addMono(I.voice(n, c.t1 - c.t0, { syl: 'o', type: 'tenor', seed: n, vib: 0.12 }), c.t0, 0.035, (n % 3 - 1) * 0.5);
    addSt(low, I.strings(c.bass, c.t1 - c.t0, { attack: 0.3, release: 0.6, bright: 0.5, seed: 77 }), c.t0, 0.07 + 0.04 * e);
  }
  // the melody: piano when quiet, horns/brass when big
  for (const n of sc.melody.filter((n) => n.scene === s.i)) {
    if (e < 0.55) { const x = I.epiano(n.midi, n.dur * 1.5, { index: 1.1, decay: 1.6 }); piano.addMono(x, n.t, 0.26, 0.1); verb.addMono(x, n.t, 0.2); }
    else { const a = I.brassNote(n.midi, n.dur * 0.95, { bright: 0.7 + 0.3 * e, seed: n.midi }); brass.addStereo(a.L, a.R, n.t, 0.16 + 0.1 * e); hall.addStereo(a.L, a.R, n.t, 0.12); }
  }
  // rhythm grows with the mood
  if (s.mood === 'tense' || s.mood === 'mysterious') {
    clock.eachStep(b0, b1, 8, (t, b, k) => { const c = chordAt(t); if (!c) return; addSt(strings, I.strings(c.bass + 24, BEAT * 0.4, { attack: 0.01, release: 0.08, bright: 1.1, seed: k }), t, k % 2 ? 0.03 : 0.05); });
    clock.eachStep(b0, b1, 2, (t) => fx.addMono(I.heartbeat(), t, s.mood === 'tense' ? 0.32 : 0.18));
  }
  if (e >= 0.45) clock.eachStep(b0, b1, 8, (t, b, k) => {
    const c = chordAt(t); if (!c) return;
    if (e >= 0.5) addSt(strings, I.strings(c.notes[[0, 1, 2, 1][k % 4]] + 12, BEAT * 0.42, { attack: 0.01, release: 0.08, bright: 1.2, seed: k }), t, 0.05 + 0.03 * e);
    if (k % 4 === 0) { perc.addMono(e > 0.8 ? K : Ksoft, t, 0.45 + 0.35 * e); kicks.push(t); }
    if (e >= 0.8 && k % 4 === 2) perc.addMono(SN, t, 0.22 + 0.1 * e);
    if (e >= 0.6) perc.addMono(HAT, t, k % 2 ? 0.06 : 0.1);
    if (e >= 0.8 && k === 0) perc.addMono(I.timpani(c.bass + 12, { decay: 0.7 }), t, 0.3);
  });

  // the cut into the scene: a hit (a soft one for gentle transitions)
  if (s.i > 0) {
    const big = ['cut', 'flash', 'whip', 'zoom'].includes(s.transition);
    if (big) hit(s.t0, 0.55 + 0.45 * e);
    else { perc.addMono(I.timpani(chordAt(s.t0).bass + 12, { decay: 1.6 }), s.t0, 0.35); hall.addMono(CR, s.t0, 0.15); }
    if (s.transition === 'whip' || s.transition === 'zoom') fx.addMono(I.noiseSweep(0.45, 500, 7000, { q: 1, pink: true }), s.t0 - 0.35, 0.3);
    // a riser into a scene that is bigger than the last one
    const prev = scenes[s.i - 1];
    if (e > prev.energy + 0.15) fx.addMono(I.noiseSweep(T(1), 200, 7000, { q: 0.9, shape: (x) => x * x, pink: true }), s.t0 - T(1), 0.28);
  }

  // the accent
  if (s.accentT !== null) {
    const t = s.accentT;
    if (['flash', 'burst', 'growth'].includes(s.accent)) { hit(t, 0.7 + 0.3 * e); stab(t, chordAt(t), 0.3); }
    if (s.accent === 'growth') for (let i = 0; i < 5; i++) { const x = I.bell(require('./engine/music').mtof(84 + i * 4), 0.5); fx.addMono(x, t + i * 0.06, 0.1); }
    if (s.accent === 'fireworks') { hit(t, 0.9); for (let i = 0; i < 6; i++) fx.addMono(I.fireworkBurst(50 + i, 1), t + i * 0.32, 0.28, i % 2 ? 0.5 : -0.5); for (let i = 0; i < 6; i++) fx.addMono(I.launchWhistle(0.6, 60 + i), t + i * 0.32 - 0.6, 0.08); }
    if (s.accent === 'confetti' || (s.action === 'celebrate' && s.accent !== 'fireworks')) { hit(t, 0.6); for (let i = 0; i < 8; i++) fx.addMono(I.pop(1600 + i * 180, 40 + i), t + i * 0.05, 0.12); }
    if (s.accent === 'crowd' || ['stadium', 'stage'].includes(s.location)) roar(t + 0.02, 50, { seed: 30 + s.i });
  }
}
// the last chord rings out
const last = sc.chords[sc.chords.length - 1];
chordStrings(last, last.t0, DURATION, { gain: 0.08, attack: 0.05, release: 1.5, oct: 12 });
hit(last.t0, 0.6);

// ================= the narration =================
const vo = bus();
let voInfo = { engine: 'none', lines: 0 };
const engine = process.env.AUTOFILM_VOICE || (PLAN.voice && PLAN.voice.engine) || 'auto';
if (engine === 'files') {
  const dir = path.resolve(__dirname, (PLAN.voice && PLAN.voice.dir) || 'assets/vo');
  for (const l of sc.vo) {
    const f = ['mp3', 'wav', 'm4a'].map((x) => path.join(dir, `${l.id}.${x}`)).find((f) => fs.existsSync(f));
    if (!f) { console.warn(`voice: no file for ${l.id} in ${dir}`); continue; }
    const b = MIX.loadAudio(f, { at: l.at, length: DURATION });
    for (let i = 0; i < N; i++) { vo.L[i] += b.L[i]; vo.R[i] += b.R[i]; }
    voInfo.lines++;
  }
  voInfo.engine = 'files';
} else if (engine !== 'none' && sc.vo.length) {
  const r = Voice.speak(sc.vo.map((l) => ({ at: l.at, text: l.text })), { out: path.join(__dirname, 'out'), engine: engine === 'auto' ? undefined : engine, voice: (PLAN.voice && PLAN.voice.voice) || undefined, length: DURATION });
  for (let i = 0; i < N; i++) { vo.L[i] += r.bus.L[i] || 0; vo.R[i] += r.bus.R[i] || 0; }
  voInfo = { engine: r.engine, lines: r.engine === 'none' ? 0 : sc.vo.length };
}
if (voInfo.lines) MIX.duck([strings, piano, brass, choir, pad, low, crowd, amb, perc, fx], vo, { depth: 0.66, release: 0.35 });

// ================= mix =================
MIX.sidechain([strings, choir, pad], kicks, { depth: 0.2, release: 0.2 });
const stems = { strings, piano, brass, perc, choir, pad, low, crowd, amb, fx, voice: vo, verb: reverb(verb, { room: 0.86, damp: 0.35 }), hall: reverb(hall, { room: 0.9, damp: 0.4, predelay: 0.02 }) };
const GAIN = { strings: 5.0, piano: 1.0, brass: 1.4, perc: 0.55, choir: 4.0, pad: 2.0, low: 2.5, crowd: 1.6, amb: 3.0, fx: 0.6, voice: voInfo.engine === 'files' ? 2.0 : 2.4, verb: 1.0, hall: 0.9 };
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 25);
MIX.fadeOut(mix, DURATION - 1.4, DURATION);
const M = MIX.master(mix, 0.8, undefined, { lufs: -14 });
MIX.writeWav(path.join(out, 'music.wav'), mix);
fs.writeFileSync(path.join(out, 'voice-info.json'), JSON.stringify(voInfo));
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s, voice: ${voInfo.engine}, ${voInfo.lines}/${sc.vo.length} lines${M.lufs !== undefined ? `, ${M.lufs.toFixed(1)} LUFS` : ''})`);
