// THE SONG — an orchestral score + stadium + narration, all from score.js → out/music.wav
//   node song.js     (STEMS=1 writes out/stem-*.wav; LUFS=-14 masters for YouTube)
const fs = require('fs');
const path = require('path');
const { SR, Bus, reverb, pingpong, Pink, OnePole, SVF } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const sc = require('./score');
const { T, BEAT, DURATION, m, ev, clock } = sc;
const U = require('./engine/util');

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const strings = bus(), piano = bus(), brass = bus(), perc = bus(), choir = bus(), crowd = bus(), amb = bus(), fx = bus();
const verb = bus(), hall = bus();
const rnd = U.mulberry32(7);

// ---------------- helpers ----------------
const addSt = (b, x, t, g) => (x.L ? b.addStereo(x.L, x.R, t, g) : b.addMono(x, t, g));
function noiseBed(b, t0, t1, { seed = 1, lp = 3000, hp = 200, gain = (t) => 1, pan = 0 } = {}) {
  const p = new Pink(seed), p2 = new Pink(seed + 1), f1 = new OnePole(), f2 = new OnePole(), h1 = new OnePole(), h2 = new OnePole();
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(N, Math.floor(t1 * SR));
  for (let i = i0; i < i1; i++) {
    const t = i / SR, g = gain(t) * Math.min(1, (t - t0) / 0.3, (t1 - t) / 0.3);
    const lpHz = typeof lp === 'function' ? lp(t) : lp;
    b.L[i] += h1.hp(f1.lp(p.next(), lpHz), hp) * g * (1 - pan * 0.5);
    b.R[i] += h2.hp(f2.lp(p2.next(), lpHz), hp) * g * (1 + pan * 0.5);
  }
}
// a stadium crowd: formant shouts spawned at rate(t) per second, over a pink-noise bed
function crowdBabble(t0, t1, rate, { seed = 1, gain = 0.05, bright = 1 } = {}) {
  const r = U.mulberry32(seed);
  let t = t0;
  while (t < t1) {
    const rt = Math.max(0.5, rate(t));
    t += -Math.log(1 - r()) / rt;
    if (t >= t1) break;
    const dur = 0.35 + r() * 1.0, alto = r() < 0.35;
    const midi = 47 + Math.floor(r() * 13) + (alto ? 12 : 0);
    const syl = ['o', 'e', 'a', 'u', 'le'][Math.floor(r() * 5)];
    const v = I.voice(midi, dur, { syl, type: alto ? 'alto' : 'tenor', seed: Math.floor(r() * 1e6), glide: (r() - 0.5) * 4, breath: 0.18, shout: 1.3 });
    crowd.addMono(v, t, gain * (0.6 + r() * 0.6) * bright, r() * 1.6 - 0.8);
  }
}
// a roar: many long rising voices at once
function roar(t, n, { seed = 3, gain = 0.045, syl = 'e', glide = 5, len = 1.6 } = {}) {
  const r = U.mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const alto = r() < 0.4;
    const v = I.voice(50 + Math.floor(r() * 10) + (alto ? 12 : 0), len * (0.7 + r() * 0.6), { syl, type: alto ? 'alto' : 'tenor', seed: Math.floor(r() * 1e6), glide: glide * (0.6 + r() * 0.8), breath: 0.2, shout: 1.5 });
    crowd.addMono(v, t + r() * 0.12, gain * (0.6 + r() * 0.6), r() * 1.8 - 0.9);
  }
}
function chordStrings(c, t0, t1, { gain = 0.08, attack = 0.5, release = 1.0, bright = 0.8, oct = 0 } = {}) {
  for (const n of c.notes) addSt(strings, I.strings(n + oct, t1 - t0, { attack, release, bright, seed: n }), t0, gain);
  addSt(strings, I.strings(c.bass + 12, t1 - t0, { attack, release, bright: bright * 0.7, seed: 3 }), t0, gain * 1.1);
}
function stab(t, c, g = 0.25) {
  for (const n of c.notes) { const b = I.brassNote(n, 0.32, { stab: true, seed: n }); brass.addStereo(b.L, b.R, t, g); hall.addStereo(b.L, b.R, t, g * 0.4); }
  const lo = I.brassNote(c.bass + 12, 0.36, { stab: true, bright: 0.7, seed: 5 }); brass.addStereo(lo.L, lo.R, t, g * 0.9);
}
const chordAt = (t) => sc.chordAt(t + 1e-3);
const K = I.kick({ punch: 1.3, tail: 0.4 }), Ksoft = I.kick({ punch: 0.8, tail: 0.3, seed: 3 });
const CR = I.crash(18), CR2 = I.crash(23);
const SN = I.snare({ tone: 0.6, snap: 0.8, decay: 0.18 });
const kicks = [];
const hit = (t, { boom = 0.7, crash = 0.4, timp = 'D2', kick = 0.95 } = {}) => {
  perc.addMono(K, t, kick); kicks.push(t);
  if (crash) { perc.addMono(CR, t, crash, -0.2); hall.addMono(CR, t, crash * 0.3); }
  if (boom) fx.addMono(I.subBoom(1.8), t, boom);
  if (timp) { const x = I.timpani(m(timp), { decay: 1.4 }); perc.addMono(x, t, 0.6); hall.addMono(x, t, 0.25); }
};

// ================= SCENE 1 — THE DREAM =================
// sea + wind under everything, swelling slowly
noiseBed(amb, 0, sc.S.dream[1] + 0.5, { seed: 11, lp: (t) => 500 + 350 * Math.sin(t * 0.9), hp: 80, gain: (t) => 0.10 * (0.7 + 0.3 * Math.sin(t * 0.7)) });
for (const c of sc.chords.filter((c) => c.t0 < sc.S.dream[1])) chordStrings(c, c.t0, c.t1 + 0.4, { gain: 0.05, attack: 1.2, release: 1.6, bright: 0.6 });
for (const n of sc.piano) { const x = I.epiano(n.midi, n.dur * 1.6, { index: 1.1, decay: 1.6 }); piano.addMono(x, n.t, 0.32, 0.1); verb.addMono(x, n.t, 0.22); }
// each touch of the ball: a soft leather thump and a high bell on the chord
ev.juggle.forEach((tj, i) => {
  fx.addMono(I.thud(150, 0.05), tj, 0.35);
  const c = chordAt(tj); const note = c.notes[i % c.notes.length] + 24;
  const mb = I.musicBox(note); piano.addMono(mb, tj, 0.14, (i % 2 ? 0.3 : -0.3)); verb.addMono(mb, tj, 0.2);
});
// the last touch sends the ball into the sky: an airy whoosh up
fx.addMono(I.noiseSweep(0.7, 600, 5000, { q: 1, pink: true }), ev.juggle[ev.juggle.length - 1], 0.25);
// close-up: a low timpani roll swelling to the scene change
for (let i = 0; i < 24; i++) { const t = T(3, 1) + i * (BEAT * 3 / 24); perc.addMono(I.timpani(m('D2'), { decay: 0.4, seed: i }), t, 0.06 + 0.25 * (i / 24) ** 2); }
fx.addMono(I.noiseSweep(T(4) - T(3, 1), 200, 6000, { q: 0.9, shape: (x) => x * x, pink: true }), T(3, 1), 0.28);

// ================= SCENE 2 — THE BREAKTHROUGH =================
// rain and a waiting crowd
noiseBed(amb, T(4), T(8), { seed: 21, lp: 7000, hp: 900, gain: () => 0.06 });
noiseBed(crowd, T(4), T(8) + 0.4, { seed: 23, lp: 1400, hp: 150, gain: (t) => 0.09 + 0.05 * clamp01((t - T(5)) / 5) + (t > ev.net1 ? 0.12 * Math.exp(-(t - ev.net1) * 0.8) : 0) });
crowdBabble(T(4) + 0.3, T(8), (t) => (t < T(5) ? 3 : t < ev.net1 ? 7 + 6 * (t - T(5)) / 5 : 30), { seed: 31, gain: 0.04 });
// floodlights: a heavy electrical clunk + a rising stab on each
const lightChords = [m('D3'), m('F3'), m('A3')];
ev.lights.forEach((tl, i) => {
  perc.addMono(I.thud(55 + i * 6, 0.18), tl, 0.9); perc.addMono(Ksoft, tl, 0.7);
  const b = I.brassNote(lightChords[i], 0.5, { stab: true, bright: 0.8, seed: i }); brass.addStereo(b.L, b.R, tl, 0.35); hall.addStereo(b.L, b.R, tl, 0.2);
  fx.addMono(I.tvClick(), tl - 0.01, 0.4);
});
// full power: the drive starts
hit(ev.stadiumOn, { boom: 0.6, crash: 0.45, timp: 'D2' });
// the drive: string ostinato in 8ths, timpani + toms, a pulse of kicks
clock.eachStep(5, 7, 8, (t, b, s) => {
  const c = chordAt(t); if (!c) return;
  const n = c.notes[[0, 1, 2, 1][s % 4]] + 12;
  addSt(strings, I.strings(n, BEAT * 0.42, { attack: 0.01, release: 0.08, bright: 1.2, seed: s }), t, 0.075);
  addSt(strings, I.strings(c.bass + 12, BEAT * 0.42, { attack: 0.01, release: 0.08, bright: 1.0, seed: 40 + s }), t, s % 2 ? 0.04 : 0.07);
  if (s % 2 === 0 && t > ev.stadiumOn + 0.01) { perc.addMono(Ksoft, t, 0.55); kicks.push(t); }
  if (s === 4) perc.addMono(SN, t, 0.25);
  if (s === 0) { const x = I.timpani(c.bass + 12, { decay: 0.8 }); perc.addMono(x, t, 0.45); }
});
for (const c of sc.chords.filter((c) => c.t0 >= T(5) && c.t0 < T(7))) chordStrings(c, c.t0, c.t1, { gain: 0.04, attack: 0.3, bright: 0.9 });
// each defender beaten: a brass stab, a whoosh, a tom
[ev.beat1, ev.beat2, ev.beat3].forEach((tb, i) => {
  stab(tb, chordAt(tb), 0.22 + i * 0.04);
  fx.addMono(I.noiseSweep(0.3, 4000, 800, { q: 1, pink: true }), tb - 0.12, 0.32);
  perc.addMono(I.tom(150 - i * 25, 0.3), tb, 0.5);
});
// the strike: a riser over the wind-up, stopped dead an 8th early, then THWACK
fx.addMono(I.noiseSweep(ev.strike - BEAT / 2 - T(6, 2), 300, 9000, { q: 0.9, shape: (x) => x * x, pink: true }), T(6, 2), 0.38);
for (let i = 0; i < 12; i++) perc.addMono(SN, T(6, 3) + i * (ev.strike - BEAT / 2 - T(6, 3)) / 12, 0.08 + i * 0.02);
fx.addMono(I.thwack(), ev.strike, 0.8); perc.addMono(K, ev.strike, 0.8); kicks.push(ev.strike);
// the net: the stadium explodes
hit(ev.net1, { boom: 0.8, crash: 0.5, timp: 'A1' });
stab(ev.net1, { notes: [m('A3'), m('C#4'), m('E4')], bass: m('A1') }, 0.35);
roar(ev.net1 + 0.02, 55, { seed: 41, gain: 0.05 });
for (const c of sc.chords.filter((c) => c.t0 >= T(7) && c.t0 < T(8))) chordStrings(c, ev.net1, T(8), { gain: 0.07, attack: 0.05, bright: 1.1 });

// ================= SCENE 3 — THE LEGEND =================
noiseBed(crowd, T(8), T(12) + 0.3, { seed: 51, lp: 1500, hp: 150, gain: (t) => (t >= ev.hush && t < ev.header ? 0 : 0.12 + (t > ev.land ? 0.14 * Math.exp(-(t - ev.land) * 0.5) : 0)) });
crowdBabble(T(8), ev.hush, () => 10, { seed: 52, gain: 0.035 });
crowdBabble(ev.header + 0.05, T(12), (t) => (t < ev.land ? 22 : 16), { seed: 53, gain: 0.04 });
// the cut to Madrid: crash, timpani, and the theme on brass
hit(ev.madrid, { boom: 0.5, crash: 0.5, timp: 'D2' });
for (const n of sc.brass) {
  const a = I.brassNote(n.midi + 12, n.dur * 0.95, { bright: 1.0, seed: n.midi }), b = I.brassNote(n.midi, n.dur * 0.95, { bright: 0.8, seed: 99 });
  brass.addStereo(a.L, a.R, n.t, 0.28); brass.addStereo(b.L, b.R, n.t, 0.2); hall.addStereo(a.L, a.R, n.t, 0.14);
}
for (const c of sc.chords.filter((c) => c.t0 >= T(8) && c.t0 < T(12))) {
  if (c.t0 >= T(9) && c.t0 < T(10)) continue; // the leap has its own sound
  chordStrings(c, c.t0, c.t1, { gain: 0.08, attack: 0.15, bright: 1.1 });
  chordStrings(c, c.t0, c.t1, { gain: 0.04, attack: 0.2, bright: 1.2, oct: 12 });
  for (const n of c.notes) { const v = I.voice(n, c.t1 - c.t0, { syl: 'o', type: 'tenor', seed: n, vib: 0.12 }); choir.addMono(v, c.t0, 0.04, (n % 3 - 1) * 0.5); }
}
// drums in bars 8, 10, 11 (not the leap)
for (const [b0, b1] of [[8, 9], [10, 12]]) clock.eachStep(b0, b1, 8, (t, b, s) => {
  if (t < ev.header + 0.01 && b === 10) return;
  if (s % 4 === 0) { perc.addMono(K, t, 0.75); kicks.push(t); }
  if (s % 4 === 2) perc.addMono(SN, t, 0.32);
  if (s % 2 === 0) { const c = chordAt(t); perc.addMono(I.timpani(c.bass + 12, { decay: 0.5 }), t, 0.22); }
});
// the leap: drums stop, a tremolo of strings climbs, a slow riser… then an 8th of silence
for (let i = 0; i < 40; i++) {
  const t = ev.leapCrouch + i * ((ev.hush - ev.leapCrouch) / 40);
  const midi = m('A3') + Math.floor(i / 8) * 2;
  addSt(strings, I.strings(midi, 0.06, { attack: 0.005, release: 0.05, bright: 1.3, seed: i }), t, 0.04 + 0.06 * (i / 40));
  addSt(strings, I.strings(midi + 7, 0.06, { attack: 0.005, release: 0.05, bright: 1.3, seed: i + 50 }), t, 0.03 + 0.05 * (i / 40));
}
addSt(strings, I.strings(m('A1') + 12, ev.hush - ev.leapCrouch, { attack: 0.4, release: 0.05, bright: 0.6 }), ev.leapCrouch, 0.12);
fx.addMono(I.noiseSweep(ev.hush - ev.takeoff, 150, 7000, { q: 0.8, shape: (x) => x * x * x, pink: true }), ev.takeoff, 0.45);
fx.addMono(I.heartbeat(), ev.takeoff + 0.2, 0.45);
fx.addMono(I.heartbeat(), ev.takeoff + 0.2 + BEAT * 2, 0.45);
// the header
hit(ev.header, { boom: 0.9, crash: 0.55, timp: 'F2' });
stab(ev.header, chordAt(ev.header), 0.4);
fx.addMono(I.thwack(), ev.header, 0.6);
roar(ev.header + 0.03, 60, { seed: 61, gain: 0.05 });
// the celebration: a whoosh up into the spin, then the landing… and the whole stadium sings "siuuu"
fx.addMono(I.noiseSweep(ev.land - ev.cele - 0.05, 400, 6000, { q: 1, shape: (x) => x, pink: true }), ev.cele, 0.3);
hit(ev.land, { boom: 1.0, crash: 0.6, timp: 'C2' });
stab(ev.land, chordAt(ev.land), 0.4);
roar(ev.land + 0.02, 80, { seed: 71, gain: 0.05, syl: 'u', glide: 7, len: 2.2 });

// ================= SCENE 4 — THE LEGACY =================
noiseBed(crowd, T(12) - 0.2, DURATION, { seed: 81, lp: 900, hp: 150, gain: (t) => 0.09 + (t > ev.reveal ? 0.08 * Math.exp(-(t - ev.reveal) * 0.6) : 0) });
crowdBabble(T(12), DURATION - 0.5, () => 5, { seed: 82, gain: 0.025, bright: 0.8 });
for (const c of sc.chords.filter((c) => c.t0 >= T(12))) {
  const t1 = c.t0 >= ev.reveal ? DURATION : c.t1 + 0.3;
  chordStrings(c, c.t0, t1, { gain: c.t0 >= ev.reveal ? 0.09 : 0.06, attack: c.t0 >= ev.reveal ? 0.03 : 0.6, release: 1.5, bright: 0.9 });
  for (const n of c.notes) { const v = I.voice(n + 12, t1 - c.t0, { syl: 'o', type: 'alto', seed: n + 3, vib: 0.1 }); choir.addMono(v, c.t0, c.t0 >= ev.reveal ? 0.05 : 0.03, (n % 3 - 1) * 0.6); }
}
for (const n of sc.horns) { const a = I.brassNote(n.midi, n.dur * 0.97, { bright: 0.55, seed: n.midi }); brass.addStereo(a.L, a.R, n.t, 0.3); hall.addStereo(a.L, a.R, n.t, 0.25); }
// the piano theme returns, quietly, on the close-up
for (const n of require('./engine/music').placeBar(clock, sc.THEME.a, 14, 12)) { const x = I.epiano(n.midi, n.dur * 1.6, { index: 1.0, decay: 1.8 }); piano.addMono(x, n.t, 0.22); verb.addMono(x, n.t, 0.3); }
// the reveal: drones snap into the 7
hit(ev.reveal, { boom: 1.0, crash: 0.6, timp: 'D2' });
stab(ev.reveal, { notes: [m('A3'), m('D4'), m('F#4')], bass: m('D2') }, 0.4);
for (const n of [m('D4'), m('F#4'), m('A4'), m('D5')]) { const a = I.brassNote(n, DURATION - ev.reveal - 0.3, { bright: 0.9, seed: n }); brass.addStereo(a.L, a.R, ev.reveal + 0.05, 0.2); hall.addStereo(a.L, a.R, ev.reveal, 0.15); }
for (const d of [0.15, 0.4, 0.75]) { const x = I.fireworkBurst(Math.round(d * 100), 1); fx.addMono(x, ev.reveal + d, 0.3, d < 0.3 ? -0.5 : d < 0.6 ? 0.5 : 0); }
roar(ev.reveal + 0.02, 40, { seed: 91, gain: 0.035, syl: 'e', glide: 4, len: 2.0 });

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

// ================= the narration (ElevenLabs, rendered by voice-eleven.js) =================
const voice = bus();
const voDir = path.join(__dirname, 'assets', 'vo');
let voCount = 0;
for (const l of sc.vo) {
  const f = path.join(voDir, `${l.id}.mp3`);
  if (!fs.existsSync(f)) continue;
  const b = MIX.loadAudio(f, { at: l.at, length: DURATION });
  for (let i = 0; i < N; i++) { voice.L[i] += b.L[i]; voice.R[i] += b.R[i]; }
  voCount++;
}
if (voCount) MIX.duck([strings, piano, brass, choir, crowd, amb, perc, fx], voice, { depth: 0.68, release: 0.35 });

// ================= mix =================
MIX.sidechain([strings, choir], kicks.filter((t) => t >= T(8)), { depth: 0.25, release: 0.2 });
const stems = {
  strings, piano, brass, perc, choir, crowd, amb, fx, voice,
  verb: reverb(verb, { room: 0.86, damp: 0.35 }),
  hall: reverb(hall, { room: 0.9, damp: 0.4, predelay: 0.02 }),
};
const GAIN = { strings: 6.0, piano: 1.0, brass: 1.5, perc: 0.55, choir: 4.5, crowd: 1.6, amb: 3.0, fx: 0.55, voice: 2.0, verb: 1.0, hall: 0.9 };
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 25);
MIX.gate(mix, ev.hush, ev.header); // the held breath at the top of the leap
MIX.fadeOut(mix, DURATION - 1.4, DURATION);
const M = MIX.master(mix, parseFloat(process.env.DRIVE || '0.8'), undefined, { lufs: process.env.LUFS ? parseFloat(process.env.LUFS) : -14 });
MIX.writeWav(path.join(out, 'music.wav'), mix);
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s, narration lines: ${voCount}/${sc.vo.length}${M.lufs !== undefined ? `, ${M.lufs.toFixed(1)} LUFS` : ''})`);
