// THE SCORE — the single source of truth for music AND picture.
// "From Madeira to Legend": a 40 s, 9:16 animated tribute. 4 scenes x 4 bars at 96 BPM (1 bar = 2.5 s, 1 scene = 10 s).
(function () {
  const node = typeof require !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const { m, makeClock, placeBar, makeChords } = MU;

  const FPS = 30;
  const FORMAT = U.pickFormat('9:16');
  const [W, H] = U.formatSize(FORMAT);
  const SAFE = U.safeArea(W, H);
  const WIDE = W / H > 1.2;
  const clock = makeClock({ bpm: 96, offset: 0 }); // 1 beat = 0.625 s, 1 bar = 2.5 s
  const { T, BEAT } = clock;
  const DURATION = T(16); // 40 s

  // ---------- the four scenes ----------
  const S = {
    dream: [0, T(4)], // Madeira, sunset
    breakthrough: [T(4), T(8)], // Manchester, rainy night, red kit
    legend: [T(8), T(12)], // Madrid, purple dusk, white kit
    legacy: [T(12), DURATION], // the walk, the crowd, the 7
  };

  // ---------- harmony (D minor, resolving to D major at the very end) ----------
  const { chords, chordAt } = makeChords(clock, {
    Dm: { notes: ['A3', 'D4', 'F4'], bass: 'D2' },
    Bb: { notes: ['Bb3', 'D4', 'F4'], bass: 'Bb1' },
    F: { notes: ['A3', 'C4', 'F4'], bass: 'F2' },
    C: { notes: ['G3', 'C4', 'E4'], bass: 'C2' },
    Gm: { notes: ['G3', 'Bb3', 'D4'], bass: 'G1' },
    A: { notes: ['A3', 'C#4', 'E4'], bass: 'A1' },
    Asus: { notes: ['A3', 'D4', 'E4'], bass: 'A1' },
    D: { notes: ['A3', 'D4', 'F#4'], bass: 'D2' },
  }, [
    [0, 0, 4, 'Dm'], [1, 0, 4, 'Bb'], [2, 0, 4, 'F'], [3, 0, 4, 'C'],
    [4, 0, 4, 'Dm'], [5, 0, 4, 'Bb'], [6, 0, 4, 'Gm'], [7, 0, 4, 'A'],
    [8, 0, 4, 'Dm'], [9, 0, 4, 'Asus'], [10, 0, 4, 'F'], [11, 0, 4, 'C'],
    [12, 0, 4, 'Bb'], [13, 0, 4, 'F'], [14, 0, 2, 'Gm'], [14, 2, 2, 'A'], [15, 0, 4, 'D'],
  ]);

  // ---------- the theme (8th-note grid: [note, start8th, dur8ths]) ----------
  const THEME = {
    a: [['A4', 0, 3], ['D5', 3, 1], ['E5', 4, 2], ['F5', 6, 2]],
    b: [['F5', 0, 3], ['E5', 3, 1], ['D5', 4, 2], ['Bb4', 6, 2]],
    c: [['C5', 0, 3], ['F5', 3, 1], ['A5', 4, 2], ['G5', 6, 2]],
    d: [['G5', 0, 4], ['E5', 4, 2], ['C5', 6, 2]],
    end: [['A5', 0, 8]],
  };
  // scene 1: the theme on a soft piano, two octaves of hope
  const piano = [...placeBar(clock, THEME.a, 0), ...placeBar(clock, THEME.b, 1), ...placeBar(clock, THEME.c, 2), ...placeBar(clock, THEME.d, 3)];
  // scene 3: the same theme as a brass anthem
  const brass = [...placeBar(clock, THEME.a, 8, -12), ...placeBar(clock, THEME.c, 10, -12), ...placeBar(clock, THEME.d, 11, -12)];
  // scene 4: horns, slow and wide
  const horns = [
    { t: T(12, 0), dur: BEAT * 3, midi: m('F4') }, { t: T(12, 3), dur: BEAT, midi: m('D4') },
    { t: T(13, 0), dur: BEAT * 2, midi: m('C4') }, { t: T(13, 2), dur: BEAT * 2, midi: m('F4') },
    { t: T(14, 0), dur: BEAT * 2, midi: m('G4') }, { t: T(14, 2), dur: BEAT * 2, midi: m('E4') },
    { t: T(15, 0), dur: BEAT * 4, midi: m('F#4') },
  ];

  // ---------- events (every hit is here; song.js and film.js both read them) ----------
  const ev = {
    // scene 1: the boy juggles on every beat of bar 1.5-2.x: each touch = a piano note
    juggle: [T(1, 2), T(1, 3), T(2, 0), T(2, 1), T(2, 2), T(2, 3)],
    closeUp: T(3),
    // scene 2
    lights: [T(4, 1), T(4, 2), T(4, 3)], // three floodlight banks switch on
    stadiumOn: T(5), // the fourth: full power, cut to the dribble
    beat1: T(5, 2), beat2: T(6, 0), beat3: T(6, 2), // three defenders beaten
    shotStart: T(7),
    strike: T(7, 1),
    net1: T(7, 2),
    // scene 3
    madrid: T(8),
    leapCrouch: T(9),
    takeoff: T(9, 1),
    hush: T(9, 3.5), // an 8th of silence at the top of the leap
    header: T(10),
    cele: T(10, 2), // cut to the celebration
    land: T(11), // the trademark landing, arms wide
    // scene 4
    legacy: T(12),
    closeUp2: T(14),
    reveal: T(15), // aerial: the crowd lights become a giant 7
  };
  ev.juggleAll = ev.juggle;

  // ---------- the narration (rendered by voice-eleven.js; film has NO on-screen text) ----------
  const vo = [
    { id: 'l1', at: 0.7, text: 'Madeira, Portugal. A boy, a ball... and a dream bigger than the island.' },
    { id: 'l2', at: T(4) + 0.4, text: 'At eighteen: Manchester. Speed. Skill. No fear. The world began to notice.' },
    { id: 'l3a', at: T(8) + 0.3, text: 'Madrid. Goals that broke records.' },
    { id: 'l3b', at: T(11) + 0.3, text: 'Leaps that defied gravity.' }, // after the landing, so no word sits on the header
    { id: 'l4', at: T(12) + 0.5, text: "Five Ballon d'Ors. Over nine hundred goals. A legend who never stopped believing." },
  ];

  const markers = {
    lights1: { t: ev.lights[0], sync: 'av' },
    stadiumOn: { t: ev.stadiumOn, sync: 'av' },
    strike: { t: ev.strike, sync: 'av' },
    net1: { t: ev.net1, sync: 'av' },
    madrid: { t: ev.madrid, sync: 'av' },
    header: { t: ev.header, sync: 'av' },
    cele: ev.cele,
    land: { t: ev.land, sync: 'av' },
    legacy: ev.legacy,
    closeUp2: ev.closeUp2,
    reveal: { t: ev.reveal, sync: 'av' },
  };

  const SCORE = { FPS, FORMAT, W, H, SAFE, WIDE, DURATION, clock, T, BEAT, S, m, chords, chordAt, THEME, piano, brass, horns, ev, vo, markers, captions: [], subtitles: [] };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
