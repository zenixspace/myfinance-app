// THE FILM for an automatic plan: every scene of the plan becomes a shot. Location (scenes.js) +
// the hero acting + a camera move + the scene's accent, joined by the plan's transitions.
// No on-screen text: the story is told by picture, music and narration.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch, S = globalThis.SCORE, Studio = globalThis.Studio, Shots = globalThis.Shots, L = globalThis.L, LOC = globalThis.LOC;
  const { clamp, lerp, ease } = U;
  const W = G.W, H = G.H;
  const HS = (...a) => U.hash(...a);
  const P = S.PLAN;

  // ---------- the hero (one look for the whole film) ----------
  const hero = P.hero || {};
  const STYLE = {
    skin: hero.skin || '#C98A62', hair: hero.hair || '#1C1512', hairStyle: hero.hairStyle || 'short',
    outfit: hero.outfit || 'shirt', shirt: hero.shirt || '#2C3550', facialHair: hero.facialHair || 'none',
    glasses: hero.glasses || 'none', build: hero.build || 'regular', bottoms: 'pants', shoes: '#1A1A1E', number: '', name: '',
  };
  if (STYLE.outfit === 'suit') { STYLE.robe = STYLE.shirt; STYLE.shirt = '#F2F0EA'; STYLE.pants = hero.shirt || '#2C3550'; }
  else { STYLE.pants = hero.pants || '#2A2E3A'; STYLE.shorts = STYLE.pants; }
  const KIT = { shirt: hero.outfit === 'suit' ? '#2C3550' : STYLE.shirt, trim: '#FFFFFF', shorts: STYLE.pants || '#2A2E3A', socks: '#1C1C1C', boots: '#111' };
  globalThis.CAST = { hero: STYLE };

  const GESTURE = { point: 'point', cheer: 'cheer', celebrate: 'cheer', think: 'think', phone: 'phone', wave: 'wave', thumbs_up: 'thumbsUp', clap: 'clap', typing: 'typing' };
  const MOUTH = { calm: 'smile', inspiring: 'smile', mysterious: 'smirk', tense: 'flat', epic: 'smirk', triumphant: 'grin' };
  const BROWS = { calm: 'neutral', inspiring: 'neutral', mysterious: 'determined', tense: 'determined', epic: 'determined', triumphant: 'up' };

  // framing: where the hero stands and how big, per shot size
  function frame(sc, loc) {
    const x = loc.heroX ?? W / 2;
    if (sc.shot === 'close') return { x, y: H * 0.42 + 404 * 4.2, s: 4.2 };
    if (sc.shot === 'medium') return { x, y: H * 0.4 + 404 * 2.6, s: 2.6 };
    return { x, y: loc.ground, s: 1.25 };
  }

  function drawHero(ctx, t, sc, loc, o) {
    const a = sc.action;
    if (!a || a === 'none') return null;
    let { x, y, s } = frame(sc, loc);
    const dt = t - sc.t0;
    if (a === 'run') {
      // side view, running on the spot while the world streams past (speed lines)
      const rs = sc.shot === 'wide' ? 1.7 : sc.shot === 'medium' ? 3.2 : 4.4;
      const ry = sc.shot === 'wide' ? loc.ground : H * 0.3 + 350 * rs;
      L.speedLines(ctx, t, { n: 22, color: 'rgba(255,255,255,0.22)', dir: -1, y0: H * 0.2, y1: H * 0.95 });
      L.athlete(ctx, { x: x - 40, y: ry, s: rs, pose: 'run', phase: t * 11, kit: KIT, skin: STYLE.skin, hair: STYLE.hair, hairStyle: STYLE.hairStyle === 'long' ? 'short' : 'spiky', seed: 7 });
      return { head: [x, ry - 330 * rs] };
    }
    if (a === 'walk') { s *= 1 + 0.07 * o.u; y += (sc.shot === 'wide' ? 40 : 0) * o.u; }
    const after = o.accentT !== null && t >= o.accentT;
    let gesture = GESTURE[a] || null;
    if (a === 'celebrate' && !after && o.accentT !== null) gesture = 'akimbo';
    const blink = HS(Math.floor(t * 3), sc.i) > 0.93 ? 1 : 0;
    const o2 = {
      x, y, s, pose: a === 'walk' ? 'walk' : 'stand', walk: (dt * 1.7) % 1, style: STYLE, gesture,
      eyes: a === 'celebrate' && after ? 'happy' : 'normal',
      look: Math.sin(t * 0.4 + sc.i) * 0.15, lookY: a === 'look_up' ? -0.9 : a === 'typing' || a === 'phone' ? 0.7 : 0,
      brows: BROWS[sc.mood] || 'neutral',
      mouth: (a === 'celebrate' || a === 'cheer') && (after || o.accentT === null) ? 'open' : MOUTH[sc.mood] || 'smile',
      blink, shadow: sc.shot === 'wide', headRot: a === 'look_up' ? -0.05 : 0,
      sy: 1 + Math.sin(t * 2.2) * 0.006,
    };
    Ch.person(ctx, o2);
    if (a === 'typing' && sc.shot !== 'close') LOC.desk(ctx, x, y, s, t);
    if ((a === 'typing' || a === 'phone') ) L.glow(ctx, x, y - 410 * s, 160 * s, '#9FD4FF', 0.22);
    return { head: [x, y - 404 * s] };
  }

  // ---------- camera per plan ----------
  function camFor(sc) {
    const e = ease.inOutQuad;
    const base = {
      static: () => ({ zoom: 1.03 }),
      push_in: (s) => ({ zoom: lerp(1.0, 1.13, e(s.u)) }),
      pull_out: (s) => ({ zoom: lerp(1.16, 1.0, ease.outCubic(s.u)) }),
      pan_left: (s) => ({ x: lerp(110, -110, e(s.u)), zoom: 1.12 }),
      pan_right: (s) => ({ x: lerp(-110, 110, e(s.u)), zoom: 1.12 }),
      rise: (s) => ({ y: lerp(230, -40, ease.outCubic(s.u)), zoom: lerp(1.14, 1.06, s.u) }),
      handheld: () => ({ zoom: 1.06 }),
      orbit: (s) => ({ x: Math.sin(s.u * Math.PI - Math.PI / 2) * 120, rot: lerp(-0.025, 0.025, e(s.u)), zoom: 1.12 }),
    }[sc.camera] || (() => ({ zoom: 1.04 }));
    const shakeAt = ['flash', 'burst', 'fireworks', 'growth'].includes(sc.accent) && sc.accentT !== null ? Shots.shake(16, sc.accentT, 4.5) : () => ({});
    return Shots.combine(base, Shots.handheld(sc.camera === 'handheld' ? 9 : 3), shakeAt);
  }

  // ---------- the accent of a scene ----------
  const FW = (t0, n) => Array.from({ length: n }, (_, i) => ({ t: t0 + i * 0.32, launch: 0.6, size: 1.1 + HS(i, 3) * 0.5, color: ['#FFD25A', '#FF6A8A', '#7AD7FF', '#B79CFF'][i % 4], color2: '#FFFFFF', seed: 11 + i, x: W * (0.2 + 0.6 * HS(i, 7)), y: 330 + HS(i, 8) * 420 }));
  function accentBehind(ctx, t, sc, heroAt) {
    if (sc.accentT === null) return;
    if (sc.accent === 'fireworks') for (const f of FW(sc.accentT, 6)) G.firework(ctx, f, t, f.x, f.y, 1.3);
    if (sc.accent === 'burst' || sc.accent === 'growth') { const [hx, hy] = heroAt ? heroAt.head : [W / 2, H * 0.4]; L.burst(ctx, hx, hy, t, sc.accentT, { alpha: 0.4 }); }
  }
  function accentFront(ctx, t, sc) {
    if (sc.accentT === null) return;
    const a = t - sc.accentT;
    if (a < 0) return;
    if (sc.accent === 'confetti' || (sc.action === 'celebrate' && sc.accent !== 'fireworks')) G.confetti(ctx, t, sc.accentT, { n: 170, seed: 5 + sc.i, fall: 320 });
    if (sc.accent === 'fireworks') G.confetti(ctx, t, sc.accentT + 0.2, { n: 80, seed: 9 + sc.i, fall: 240 });
    // the picture-side hit: a white flash that decays (what the sync check sees)
    const flashK = { flash: 0.85, burst: 0.55, fireworks: 0.5, growth: 0.45 }[sc.accent];
    if (flashK && a < 0.6) { ctx.save(); ctx.fillStyle = '#FFF8E8'; ctx.globalAlpha = flashK * Math.exp(-a * 9); ctx.fillRect(-W, -H, W * 3, H * 3); ctx.restore(); }
  }

  // ---------- one shot per scene ----------
  function makeShot(sc) {
    const loc = LOC[sc.location] || LOC.city_night;
    return (ctx, t, s) => {
      const o = { time: sc.time || 'night', energy: sc.energy, accentT: sc.accentT, accent: sc.accent, u: s.u, carColor: P.carColor };
      let heroAt = null;
      Shots.layers(ctx, s.cam, [
        { depth: 0.35, draw: (c) => loc.far(c, t, o) },
        { depth: 0.7, draw: (c) => { loc.mid(c, t, o); accentBehind(c, t, sc, frameHead(sc, loc)); } },
        { depth: 0.95, draw: (c) => { heroAt = drawHero(c, t, sc, loc, o); } },
        { depth: 1.05, draw: (c) => loc.front(c, t, o) },
      ]);
      // light of the time of day, from the location's key light
      const [kx, ky] = loc.key || [W / 2, 400];
      const [inner, outer] = LOC.GRADE[o.time] || LOC.GRADE.night;
      L.light(ctx, kx, ky, 1900, inner, outer);
      accentFront(ctx, t, sc);
    };
  }
  const frameHead = (sc, loc) => { if (!sc.action || sc.action === 'none') return null; const f = frame(sc, loc); return { head: [f.x, f.y - 404 * f.s] }; };

  const TR = { cut: { type: 'cut' }, fade: { type: 'fade', dur: 0.6 }, dip: { type: 'dip', color: '#000', dur: 0.7 }, flash: { type: 'flash', dur: 0.35 }, whip: { type: 'whip', dur: 0.4 }, zoom: { type: 'zoom', dur: 0.4 } };
  const film = Shots.film(S.scenes.map((sc) => ({ at: sc.t0, draw: makeShot(sc), cam: camFor(sc), ...(sc.i > 0 ? { in: TR[sc.transition] || TR.fade } : {}) })));

  Studio.film({
    draw(ctx, t) { film(ctx, t); },
    post: { paper: 0.12, vignette: 0.45, grain: 0.07 },
    fadeOut: 1.4,
  });
})();
