// THE SCORE for an automatic film: built from the film plan (plan.data.js, written by make.js).
// One clock, the scene timings, the harmony, the melodies and every hit come from here, so the
// picture (film.js) and the sound (song.js) always agree.
(function () {
  const node = typeof require !== 'undefined' && typeof module !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const PLAN = node ? require('./plan.data.js') : globalThis.PLAN;
  const { m, makeClock, makeChords } = MU;

  const FPS = 30;
  const FORMAT = U.pickFormat(PLAN.format || '9:16');
  const [W, H] = U.formatSize(FORMAT);
  const SAFE = U.safeArea(W, H);
  const WIDE = W / H > 1.2;
  const BPM = PLAN.bpm || 96;
  const clock = makeClock({ bpm: BPM, offset: 0 });
  const { T, BEAT } = clock;

  // ---------- scenes on the bar grid ----------
  const scenes = [];
  let bar = 0;
  PLAN.scenes.forEach((sc, i) => {
    const bars = sc.bars || 4;
    scenes.push({ ...sc, i, bar0: bar, bars, t0: T(bar), t1: T(bar + bars) });
    bar += bars;
  });
  const BARS = bar;
  const DURATION = T(BARS);
  const S = {};
  scenes.forEach((s) => { S['s' + s.i] = [s.t0, s.t1]; });
  const sceneAt = (t) => scenes.find((s) => t >= s.t0 && t < s.t1) || scenes[scenes.length - 1];

  // ---------- energy per mood (0 calm … 1 triumphant) ----------
  const ENERGY = { calm: 0.15, mysterious: 0.3, inspiring: 0.5, tense: 0.6, epic: 0.85, triumphant: 1 };
  scenes.forEach((s) => { s.energy = ENERGY[s.mood] ?? 0.5; });

  // ---------- harmony: F major / D minor, a progression per mood, one chord per bar ----------
  const CH = {
    Dm: { notes: ['A3', 'D4', 'F4'], bass: 'D2' }, Bb: { notes: ['Bb3', 'D4', 'F4'], bass: 'Bb1' },
    F: { notes: ['A3', 'C4', 'F4'], bass: 'F2' }, C: { notes: ['G3', 'C4', 'E4'], bass: 'C2' },
    Gm: { notes: ['G3', 'Bb3', 'D4'], bass: 'G1' }, A: { notes: ['A3', 'C#4', 'E4'], bass: 'A1' },
    Am: { notes: ['A3', 'C4', 'E4'], bass: 'A1' }, Eb: { notes: ['G3', 'Bb3', 'Eb4'], bass: 'Eb2' },
    Csus: { notes: ['G3', 'C4', 'F4'], bass: 'C2' }, D: { notes: ['A3', 'D4', 'F#4'], bass: 'D2' },
  };
  const PROG = {
    calm: ['F', 'Am', 'Bb', 'C'],
    mysterious: ['Dm', 'Bb', 'Gm', 'A'],
    tense: ['Dm', 'Eb', 'Dm', 'A'],
    inspiring: ['Bb', 'F', 'C', 'Dm'],
    epic: ['Dm', 'Bb', 'F', 'C'],
    triumphant: ['F', 'C', 'Dm', 'Bb'],
  };
  const majorEnd = ['calm', 'inspiring', 'triumphant', 'epic'].includes(scenes[scenes.length - 1].mood);
  const chordList = [];
  scenes.forEach((s) => {
    const p = PROG[s.mood] || PROG.epic;
    for (let b = 0; b < s.bars; b++) {
      const gb = s.bar0 + b;
      let name = p[b % p.length];
      if (gb === BARS - 1) name = majorEnd ? 'F' : 'Dm'; // the last bar lands home
      else if (gb === BARS - 2 && BARS > 3) name = 'Csus';
      chordList.push([gb, 0, 4, name]);
    }
  });
  const { chords, chordAt } = makeChords(clock, CH, chordList);

  // ---------- melody: chord tones on a rhythm that gets busier with energy (8th-note grid) ----------
  const RHYTHM = [
    [[0, 6], [6, 2]], // calm
    [[0, 3], [3, 1], [4, 4]],
    [[0, 3], [3, 1], [4, 2], [6, 2]],
    [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2]], // busy
  ];
  const melody = [];
  scenes.forEach((s) => {
    const rh = RHYTHM[Math.min(3, Math.floor(s.energy * 4))];
    for (let b = 0; b < s.bars; b++) {
      const gb = s.bar0 + b;
      const c = chordAt(T(gb) + 1e-3);
      const tones = c.notes.map((n) => n + 12);
      rh.forEach(([st, len], k) => {
        // a contour that rises through the bar and turns at its end, never the same bar twice
        const idx = (k + b + s.i) % tones.length;
        let midi = tones[idx] + (k === rh.length - 1 && b % 2 ? 2 : 0);
        if (gb === BARS - 1) midi = tones[tones.length - 1];
        melody.push({ t: T(gb) + st * BEAT / 2, dur: len * BEAT / 2, midi, scene: s.i });
      });
    }
  });

  // ---------- events: the cut into every scene and one accent per scene ----------
  const PICTURE_CUTS = ['cut', 'flash', 'whip', 'zoom'];
  const PICTURE_ACCENTS = ['flash', 'burst', 'fireworks', 'growth'];
  scenes.forEach((s) => {
    s.cut = s.t0;
    s.accentT = s.accent && s.accent !== 'none' ? T(s.bar0 + Math.max(1, Math.floor(s.bars / 2))) : null;
  });

  // ---------- narration: one line per scene, just after the cut ----------
  const vo = scenes.filter((s) => s.narration && s.narration.trim()).map((s) => ({
    id: 's' + s.i, at: s.t0 + (s.i === 0 ? 0.6 : 0.45), text: s.narration.trim(), scene: s.i,
  }));

  const markers = {};
  scenes.forEach((s) => {
    if (s.i > 0) markers['cut' + s.i] = PICTURE_CUTS.includes(s.transition) ? { t: s.t0, sync: 'av' } : s.t0;
    if (s.accentT !== null) markers['accent' + s.i] = PICTURE_ACCENTS.includes(s.accent) ? { t: s.accentT, sync: 'av' } : s.accentT;
  });

  const SCORE = { FPS, FORMAT, W, H, SAFE, WIDE, DURATION, BPM, clock, T, BEAT, S, m, chords, chordAt, melody, scenes, sceneAt, vo, markers, PLAN, captions: [], subtitles: [] };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
