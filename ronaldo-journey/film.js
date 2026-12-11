// THE FILM — "From Madeira to Legend". Draws frame t; every visual is a pure function of t.
// 4 scenes x 10 s, 10 shots. No on-screen text: the story is told by picture, music and narration.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch, S = globalThis.SCORE, Studio = globalThis.Studio, Shots = globalThis.Shots, L = globalThis.L;
  const { T, BEAT, ev } = S;
  const { clamp, lerp, ease, pulse } = U;
  const W = G.W, H = G.H;
  const HS = (...a) => U.hash(...a);
  let scratchC = null;
  const scratch = () => { if (!scratchC) scratchC = G.makeCanvas(8, 8); const c = scratchC.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); return c; };

  // ---------- the hero at three ages (front view, Ch.person) ----------
  const SKIN = '#D49A72', HAIR = '#1C1512';
  const KID = { skin: SKIN, hair: HAIR, hairStyle: 'short', outfit: 'tee', shirt: '#EDE4CF', shorts: '#2D3B5C', build: 'slim', shoes: '#E9E3D6' };
  const MADRID = { skin: SKIN, hair: HAIR, hairStyle: 'quiff', outfit: 'jersey', shirt: '#F7F6F1', trim: '#C9A23A', collar: '#F7F6F1', shorts: '#F7F6F1', number: '7', build: 'broad', shoes: '#111111' };
  const LEGACY = { skin: SKIN, hair: HAIR, hairStyle: 'short', outfit: 'jersey', shirt: '#A3162B', trim: '#1E7A46', collar: '#1E7A46', shorts: '#1E5E3A', number: '7', build: 'broad', shoes: '#111111' };
  globalThis.CAST = { kid: KID, madrid: MADRID, legacy: LEGACY };
  // side-view kits (L.athlete)
  const KIT_MAN = { shirt: '#D11F2F', trim: '#FFFFFF', shorts: '#FFFFFF', socks: '#151515', boots: '#111' };
  const KIT_MAD = { shirt: '#F7F6F1', trim: '#C9A23A', shorts: '#F7F6F1', socks: '#F7F6F1', boots: '#111' };
  const KIT_OPP = { shirt: '#22305A', trim: '#8FB3E8', shorts: '#16203F', socks: '#22305A', boots: '#111' };
  const KIT_OPP2 = { shirt: '#3B3B44', trim: '#E2C04A', shorts: '#2A2A30', socks: '#3B3B44', boots: '#111' };
  const KIT_KID = { shirt: '#EDE4CF', trim: '#C9B79A', shorts: '#2D3B5C', socks: '#D49A72', boots: '#3B2A22' };

  // =====================================================================
  // SCENE 1 — THE DREAM (Madeira, sunset)
  // =====================================================================
  const SUNSET = [[0, '#170F38'], [0.32, '#4E2468'], [0.55, '#B8456E'], [0.7, '#EE8A4C'], [0.8, '#FFC979']];
  function sunsetSky(ctx, horizon, sunX, sunY, sunR) {
    L.fill(ctx, L.vgrad(ctx, -300, horizon + 40, SUNSET));
    L.glow(ctx, sunX, sunY, sunR * 7, '#FF9F5A', 0.55);
    L.glow(ctx, sunX, sunY, sunR * 2.6, '#FFE0A0', 0.8);
    ctx.fillStyle = '#FFF0C8'; ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    // thin cloud streaks lit from below
    for (let i = 0; i < 7; i++) {
      const y = horizon - 160 - i * 95 - HS(i, 3) * 40, x = HS(i, 4) * W - 200, w = 380 + HS(i, 5) * 520;
      ctx.fillStyle = `rgba(255,${150 + i * 10},${120 + i * 8},${0.22 - i * 0.02})`;
      ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, 9 + HS(i, 6) * 10, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 1a: wide — the island at sunset, the camera sinking towards a tiny pitch on the hillside
  function shotIsland(ctx, t, s) {
    const hz = 1080;
    sunsetSky(ctx, hz, 700, hz - 30, 105);
    // sea
    L.fill(ctx, L.vgrad(ctx, hz, H + 300, [[0, '#7A4778'], [0.3, '#40275E'], [1, '#160E2E']]), -400, hz, W + 800, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) {
      const y = hz + 8 + Math.pow(HS(i, 1), 1.6) * 640;
      const spread = 40 + (y - hz) * 0.55;
      const x = 700 + (HS(i, 2) - 0.5) * spread * 2 + Math.sin(t * 2 + i) * 6;
      const a = (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7)) * 0.55;
      ctx.fillStyle = `rgba(255,214,150,${a})`; ctx.fillRect(x, y, 14 + HS(i, 3) * 40, 3);
    }
    ctx.restore();
    // far ridge of the island
    G.poly(ctx, [[-60, hz + 10], [-60, 760], [90, 700], [230, 760], [340, 720], [470, 830], [600, 980], [720, hz + 10]], { fill: '#3A2152', lw: 0, seed: 11, amp: 0.4 });
    L.glow(ctx, 380, 760, 260, '#FF8E5A', 0.18);
    // terraced hillside (closer)
    G.poly(ctx, [[-60, 1700], [-60, 1060], [120, 1000], [330, 1070], [520, 1180], [700, 1290], [860, 1420], [1000, 1560], [1140, 1700], [1140, H + 60], [-60, H + 60]], { fill: '#2B1A3C', lw: 5, seed: 12, hatch: { color: 'rgba(255,150,120,0.08)', gap: 9 } });
    // houses: white walls lit pink by the sun, terracotta roofs, warm windows
    for (let i = 0; i < 22; i++) {
      const u = HS(i, 7);
      const x = -20 + u * 900, yBase = 1030 + u * 540 + HS(i, 8) * 140;
      if (yBase > 1700) continue;
      const w = 54 + HS(i, 9) * 40, h = 40 + HS(i, 10) * 30;
      const wall = ['#F2C8B4', '#EDB9A6', '#F6D7C2'][i % 3];
      ctx.fillStyle = L.mulHex(wall, 0.82); ctx.fillRect(x, yBase - h, w, h);
      ctx.fillStyle = '#A2412F';
      ctx.beginPath(); ctx.moveTo(x - 6, yBase - h); ctx.lineTo(x + w / 2, yBase - h - 22); ctx.lineTo(x + w + 6, yBase - h); ctx.fill();
      const lit = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.1);
      ctx.fillStyle = `rgba(255,205,120,${0.55 + 0.35 * lit})`;
      ctx.fillRect(x + w * 0.2, yBase - h * 0.62, 9, 11); ctx.fillRect(x + w * 0.62, yBase - h * 0.62, 9, 11);
    }
    // the tiny dirt pitch with a boy and a bouncing ball (the hook: there he is)
    const px = 690, py = 1500;
    ctx.fillStyle = '#8A5A3C'; ctx.beginPath(); ctx.ellipse(px, py, 150, 34, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,200,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px, py, 120, 24, -0.12, 0, Math.PI * 2); ctx.stroke();
    const bounce = Math.abs(Math.sin((t / BEAT) * Math.PI)) * 34;
    L.athlete(ctx, { x: px - 14, y: py + 6, s: 0.28, kid: true, pose: 'stand', kit: KIT_KID, skin: SKIN, hair: HAIR, hairStyle: 'kid', seed: 41, legs: [[0.06, 0.06], [lerp(0.06, 0.7, bounce / 34), 0.3]] });
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(px + 16, py - 6 - bounce, 6, 0, Math.PI * 2); ctx.fill();
    // gulls drifting across the sun
    for (let i = 0; i < 5; i++) {
      const gx = -120 + ((t * (60 + i * 14) + i * 260) % (W + 260)), gy = 520 + i * 70 + Math.sin(t * 0.8 + i) * 20;
      L.gull(ctx, gx, gy, 0.7 + HS(i, 2) * 0.6, t * 7 + i * 1.3);
    }
    L.light(ctx, 700, 1000, 1500, 'rgba(255,240,225,1)', 'rgba(150,90,140,1)');
  }

  // 1b: low angle — the boy juggles against the sun; every touch is a note
  const J = ev.juggle;
  const KIDX = 470, GROUND1 = 1440, KS = 1.7, BALL1 = 24;
  function juggleBall(t) {
    // returns [x, y] of the ball's centre
    const contact = (i) => (i % 2 ? [KIDX + 150, GROUND1 - 205] : [KIDX + 165, GROUND1 - 75]); // knee, then foot
    if (t < J[0]) { const u = clamp((t - (J[0] - BEAT)) / BEAT); const [cx, cy] = contact(0); return [cx + 30 * (1 - u), lerp(GROUND1 - 900, cy, ease.inQuad(u))]; }
    for (let i = 0; i < J.length - 1; i++) {
      if (t < J[i + 1]) {
        const u = (t - J[i]) / (J[i + 1] - J[i]);
        const [ax, ay] = contact(i), [bx, by] = contact(i + 1);
        return [lerp(ax, bx, u), lerp(ay, by, u) - 4 * 230 * u * (1 - u)];
      }
    }
    const a = t - J[J.length - 1]; const [cx, cy] = contact(J.length - 1);
    return [cx - 60 * a, cy - 2300 * a + 500 * a * a]; // the last touch sends it up, into the sun
  }
  function shotJuggle(ctx, t, s) {
    const hz = 1270;
    sunsetSky(ctx, hz, 560, 1180, 190);
    // rooftops and a palm, as dark shapes against the sun
    ctx.fillStyle = '#2A1636';
    ctx.beginPath(); ctx.moveTo(-200, hz + 200);
    const roofs = [[-200, 1180], [-40, 1180], [-40, 1130], [120, 1090], [280, 1130], [280, 1200], [430, 1200], [430, 1150], [520, 1120], [610, 1150], [760, 1150], [760, 1060], [880, 1020], [1000, 1060], [1000, 1170], [1300, 1170]];
    roofs.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(1300, hz + 200); ctx.fill();
    for (let i = 0; i < 9; i++) { ctx.fillStyle = `rgba(255,200,120,${0.6 + 0.3 * Math.sin(t * 2 + i)})`; ctx.fillRect(-20 + i * 130 + HS(i, 1) * 40, 1210 + HS(i, 2) * 30, 14, 18); }
    // palm tree
    ctx.strokeStyle = '#20102A'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(960, hz + 120); ctx.quadraticCurveTo(940, 980, 990, 800); ctx.stroke();
    for (let i = 0; i < 7; i++) { const a = -2.8 + i * 0.5 + Math.sin(t * 1.5 + i) * 0.05; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(990, 800); ctx.quadraticCurveTo(990 + Math.cos(a) * 120, 800 + Math.sin(a) * 120 - 40, 990 + Math.cos(a) * 230, 800 + Math.sin(a) * 230 + 40); ctx.stroke(); }
    // dirt pitch with a stone wall and a goal made of two bricks
    L.fill(ctx, L.vgrad(ctx, hz, H, [[0, '#B66E46'], [0.25, '#8A4E33'], [1, '#3E2218']]), -400, hz, W + 800, H);
    G.rrect(ctx, -60, hz - 40, W + 120, 60, 6, { fill: '#5B3446', lw: 4, seed: 21, hatch: { color: 'rgba(0,0,0,0.25)', gap: 8 } });
    G.rrect(ctx, 150, GROUND1 - 26, 46, 30, 5, { fill: '#7A4A3A', lw: 3.5, seed: 22 });
    G.rrect(ctx, 830, GROUND1 + 30, 50, 32, 5, { fill: '#7A4A3A', lw: 3.5, seed: 23 });
    // pebbles
    for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(40,20,20,0.35)'; ctx.beginPath(); ctx.ellipse(HS(i, 1) * W, hz + 60 + HS(i, 2) * 620, 6 + HS(i, 3) * 8, 3 + HS(i, 3) * 3, 0, 0, Math.PI * 2); ctx.fill(); }
    // long shadow towards the camera
    ctx.save(); ctx.fillStyle = 'rgba(30,10,30,0.35)'; ctx.beginPath(); ctx.moveTo(KIDX - 40, GROUND1); ctx.lineTo(KIDX + 40, GROUND1); ctx.lineTo(KIDX - 60, H + 100); ctx.lineTo(KIDX - 260, H + 100); ctx.fill(); ctx.restore();
    // the boy, backlit (darker, with a warm rim)
    let k = 0, near = true;
    for (let i = 0; i < J.length; i++) { const d = Math.abs(t - J[i]); if (d < 0.25) { k = 1 - d / 0.25; near = i % 2 === 0; } }
    const lift = ease.inOutQuad(k);
    const legs = [[0.05, 0.06], [-0.05, 0.06]];
    const after = t > J[J.length - 1];
    const which = near ? 0 : 1;
    // even touches: the instep (thigh forward a little, shin forward); odd: the knee (thigh up)
    const isKnee = (() => { let idx = 0; for (let i = 0; i < J.length; i++) if (Math.abs(t - J[i]) < 0.25) idx = i; return idx % 2 === 1; })();
    legs[which] = isKnee ? [lerp(0.05, 1.45, lift), lerp(0.06, 1.7, lift)] : [lerp(0.05, 0.85, lift), lerp(0.06, 0.35, lift)];
    if (after) { const a = clamp((t - J[J.length - 1]) / 0.3); legs[0] = [lerp(0.85, 0.05, a), lerp(0.35, 0.06, a)]; }
    const look = after ? -0.5 : 0;
    ctx.save(); ctx.filter = 'brightness(0.62) saturate(1.15)';
    const r = L.athlete(ctx, { x: KIDX, y: GROUND1, s: KS, kid: true, pose: 'stand', legs, arms: [[0.55, 0.5], [-0.5, 0.4]], kit: KIT_KID, skin: SKIN, hair: HAIR, hairStyle: 'kid', seed: 51, lean: -0.04 + look * 0.1 });
    ctx.restore();
    L.glow(ctx, KIDX + 10, GROUND1 - 160, 260, '#FFB070', 0.22);
    // the ball (with a soft trail)
    const [bx, by] = juggleBall(t);
    for (let i = 3; i >= 1; i--) { const [tx, ty] = juggleBall(t - i * 0.025); ctx.fillStyle = `rgba(255,240,220,${0.12 * (4 - i)})`; ctx.beginPath(); ctx.arc(tx, ty, BALL1, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.filter = 'brightness(0.85)'; Ch.ball(ctx, bx, by, BALL1, t * 6, { shadowY: null }); ctx.restore();
    // a tiny dust puff + spark on every touch
    for (const tj of J) { const a = t - tj; if (a >= 0 && a < 0.35) L.glow(ctx, ...(juggleBall(tj)), 90 * (1 - a / 0.35) + 20, '#FFE0A8', 0.6 * (1 - a / 0.35)); }
    L.light(ctx, 560, 1180, 1300, 'rgba(255,245,230,1)', 'rgba(120,70,120,1)');
  }

  // 1c: close-up — the boy looks up at the ball in the sky. Determination.
  function shotKidClose(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, -200, H, [[0, '#2A1650'], [0.45, '#B24C72'], [0.75, '#F49A56'], [1, '#FFD487']]));
    // bokeh
    for (let i = 0; i < 18; i++) {
      const x = HS(i, 1) * W, y = 300 + HS(i, 2) * 1300 + Math.sin(t * 0.6 + i) * 12, r = 40 + HS(i, 3) * 90;
      L.glow(ctx, x, y, r, i % 2 ? '#FFD9A0' : '#FF9C7A', 0.25);
    }
    const sp = s.u;
    const lookUp = clamp((t - ev.closeUp) / 0.8);
    Ch.person(ctx, {
      x: W / 2 + 10, y: 2600, s: 4.3, pose: 'stand', style: KID,
      eyes: 'normal', lookY: lerp(-0.2, -1, ease.outCubic(lookUp)), look: lerp(0.2, 0.35, sp), brows: t > ev.closeUp + 1.1 ? 'determined' : 'neutral',
      mouth: t > T(3, 3) ? 'smirk' : 'flat', blink: HS(Math.floor(t * 3)) > 0.93 ? 1 : 0, shadow: false, headRot: -0.04,
    });
    // the ball, tiny and high, crossing the warm sky
    const bt = t - ev.closeUp;
    const bx = 700 + bt * 40, by = 320 - bt * 60;
    if (by > 200) { L.glow(ctx, bx, by, 70, '#FFF3D0', 0.6); Ch.ball(ctx, bx, by, 16, t * 3); }
    // warm sun from the upper right, cool shadow side
    L.light(ctx, 900, 400, 1700, 'rgba(255,240,225,1)', 'rgba(120,70,130,1)');
    L.glow(ctx, 900, 380, 600, '#FFB46A', 0.25);
  }

  // =====================================================================
  // SCENE 2 — THE BREAKTHROUGH (Manchester, rainy night, red kit)
  // =====================================================================
  const RED_CROWD = ['#C8102E', '#C8102E', '#E8E8E8', '#1D1D26', '#A50E25', '#F2C94C'];
  const towerOn = (i, t) => {
    const ts = i < 3 ? ev.lights[i] : ev.stadiumOn;
    if (t < ts) return 0;
    const a = t - ts;
    return a < 0.12 ? (a < 0.04 ? 1 : a < 0.08 ? 0.35 : 1) : 1; // a quick electrical flicker
  };

  // 2a: aerial — a dark stadium in the rain; floodlights bang on, one per beat
  function shotAerialNight(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#070A18'], [1, '#121733']]));
    // city lights far below
    for (let i = 0; i < 160; i++) { const x = HS(i, 1) * W, y = HS(i, 2) * H; ctx.fillStyle = `rgba(255,${180 + HS(i, 3) * 60},120,${0.25 + 0.35 * HS(i, 4)})`; ctx.fillRect(x, y, 3, 3); }
    const cx = W / 2, cy = 960;
    ctx.drawImage(Studio.cache('bowlMan', (c) => L.bowl(c, { cx, cy, rx: 500, ry: 360, palette: RED_CROWD, night: true, shell: '#0C0D18', roofCol: '#1C1D2C', pitch: '#2A7A44', seed: 5 }), { variants: 1 }), 0, 0, G.W, G.H);
    const on = [0, 1, 2, 3].map((i) => towerOn(i, t));
    const count = on.reduce((a, b) => a + b, 0);
    // darkness lifts with each bank of lights
    ctx.fillStyle = `rgba(4,6,20,${0.78 - count * 0.18})`; ctx.fillRect(-400, -400, W + 800, H + 800);
    const pos = [[cx - 470, cy - 330], [cx + 470, cy - 330], [cx + 470, cy + 330], [cx - 470, cy + 330]];
    pos.forEach(([x, y], i) => {
      ctx.fillStyle = '#20233A'; ctx.fillRect(x - 34, y - 12, 68, 24);
      if (on[i] > 0) {
        L.glow(ctx, x, y, 520, '#DCE8FF', 0.55 * on[i]);
        L.glow(ctx, x, y, 120, '#FFFFFF', 0.9 * on[i]);
        // the light spills onto the pitch
        L.glow(ctx, lerp(x, cx, 0.6), lerp(y, cy, 0.6), 420, '#CFE0FF', 0.18 * on[i]);
      }
    });
    // flash of each switch-on
    for (const tl of ev.lights) { const a = t - tl; if (a >= 0 && a < 0.4) { ctx.fillStyle = `rgba(230,240,255,${0.5 * Math.exp(-a * 10)})`; ctx.fillRect(-400, -400, W + 800, H + 800); } }
    L.rain(ctx, t, { n: 220, seed: 9, color: 'rgba(190,210,255,0.28)', len: 70, speed: 2800, slant: 0.12 });
  }

  // 2b: tracking side shot — the dribble past three defenders, rain under the floodlights
  const HEROX = 380, GROUND2 = 1530, HS2 = 1.5;
  const beats2 = [ev.beat1, ev.beat2, ev.beat3];
  function stands(ctx, t, { scroll, palette, y0 = 330, y1 = 1040, energy = 0.5, flashes = 0.4, seed = 3, dark = 0 }) {
    ctx.save(); ctx.translate(-((scroll % 62) + 62), 0);
    L.crowd(ctx, { x0: -60, x1: W + 220, y0, y1, rows: 13, size0: 13, size1: 30, t, energy, seed, palette, dark, flashes: 0 });
    ctx.restore();
    L.flashes(ctx, { x0: 0, x1: W, y0, y1, t, rate: flashes, seed: seed + 5, size: 16 });
  }
  function adBoards(ctx, y, scroll, cols) {
    const w = 300;
    for (let i = -1; i < 6; i++) {
      const x = i * w - (scroll % w);
      const c = cols[(Math.floor(scroll / w) + i + 10) % cols.length];
      ctx.fillStyle = c; ctx.fillRect(x, y, w - 6, 62);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 20, y + 22, w - 46, 18);
    }
  }
  function pitch(ctx, y, scroll, { col = '#2E8248', stripe = 140 } = {}) {
    L.fill(ctx, L.vgrad(ctx, y, H, [[0, col], [1, L.mulHex(col, 0.55)]]), -400, y, W + 800, H);
    ctx.save(); ctx.beginPath(); ctx.rect(-400, y, W + 800, H); ctx.clip();
    for (let i = -2; i < 14; i++) {
      const x0 = i * stripe - (scroll % (stripe * 2));
      if (i % 2) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + stripe, y); ctx.lineTo(x0 + stripe * 2.2, H); ctx.lineTo(x0 + stripe * 1.2, H); ctx.fill();
    }
    ctx.restore();
  }
  function shotDribble(ctx, t, s) {
    const run = (t - ev.stadiumOn);
    const scroll = run * 900;
    L.fill(ctx, L.vgrad(ctx, 0, 400, [[0, '#060918'], [1, '#141A3A']]));
    L.floodlight(ctx, 200, 150, 0.9, 1, { cone: false });
    L.floodlight(ctx, 880, 120, 0.9, 1, { cone: false });
    stands(ctx, t, { scroll: scroll * 0.35, palette: RED_CROWD, energy: 0.55, flashes: 0.5, seed: 31 });
    adBoards(ctx, 1040, scroll * 0.9, ['#C8102E', '#1D1D26', '#F2F2F2', '#C8102E', '#2B2B38']);
    pitch(ctx, 1102, scroll);
    L.speedLines(ctx, t, { y0: 1150, y1: 1850, color: 'rgba(255,255,255,0.12)', speed: 2400, n: 18 });
    // defenders
    beats2.forEach((tb, i) => {
      const dx = HEROX + 150 + (tb - t) * 950;
      if (dx < -300 || dx > W + 300) return;
      const near = Math.abs(t - tb) < 0.35;
      const pose = t > tb - 0.3 ? 'slide' : 'run';
      L.athlete(ctx, { x: dx, y: GROUND2 + 20, s: HS2 * 0.98, facing: -1, pose, phase: t * 13 + i, kit: i === 1 ? KIT_OPP2 : KIT_OPP, skin: ['#8D5A3B', '#E6B48C', '#C98A62'][i], hair: '#20160F', hairStyle: 'short', seed: 60 + i * 10 });
      if (near && t > tb) { const a = t - tb; L.glow(ctx, dx - 40, GROUND2 - 10, 160, '#FFFFFF', 0.4 * Math.exp(-a * 6)); for (let k = 0; k < 8; k++) { ctx.fillStyle = 'rgba(180,230,190,0.7)'; ctx.fillRect(dx - 60 + HS(i, k) * 120, GROUND2 - 10 - a * 300 * HS(k, i), 6, 6); } }
    });
    // the hero: running, a step-over on every beaten defender
    let skill = 0; for (const tb of beats2) { const d = t - tb; if (d > -0.22 && d < 0.18) skill = Math.max(skill, 1 - Math.abs(d + 0.02) / 0.22); }
    const phase = run * 13;
    const r = L.athlete(ctx, { x: HEROX, y: GROUND2, s: HS2, pose: 'run', phase, kit: KIT_MAN, skin: SKIN, hair: HAIR, hairStyle: 'spiky', num: 7, seed: 71, lean: skill * 0.12 });
    // ball: tight at the feet; during a skill it is dragged across, with a light arc
    const near0 = beats2.find((tb) => Math.abs(t - tb) < 0.25);
    let bx = HEROX + 95 + Math.sin(phase) * 12, by = GROUND2 - 22;
    if (near0 !== undefined) { const u = clamp((t - near0 + 0.25) / 0.5); bx += Math.sin(u * Math.PI) * 70; by -= Math.sin(u * Math.PI) * 60; }
    Ch.ball(ctx, bx, by, 22, -run * 18, { shadowY: GROUND2 + 2 });
    for (const tb of beats2) { const a = t - tb; if (a >= 0 && a < 0.3) { ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - a / 0.3)})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(HEROX + 120, GROUND2 - 40, 110, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke(); ctx.restore(); } }
    L.rain(ctx, t, { n: 200, seed: 13, color: 'rgba(210,225,255,0.3)', len: 80, speed: 3000, slant: 0.25 });
    L.light(ctx, 540, 600, 1700, 'rgba(255,255,255,1)', 'rgba(70,80,130,1)');
  }

  // 2c: low angle at the goal — the strike, the net, the roar
  function shotStrike(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#050816'], [0.5, '#151C40'], [1, '#0B1024']]));
    L.floodlight(ctx, 150, 260, 1.2, 1, { aim: -0.5 });
    L.floodlight(ctx, 950, 200, 1.2, 1, { aim: 0.45 });
    const roar = t >= ev.net1 ? 1 : 0.45;
    L.crowd(ctx, { x0: -80, x1: W + 80, y0: 470, y1: 1080, rows: 12, size0: 15, size1: 34, t, energy: roar, seed: 44, palette: RED_CROWD, flashes: t >= ev.net1 ? 2.2 : 0.4, scarves: t >= ev.net1 ? 0.25 : 0 });
    adBoards(ctx, 1100, 0, ['#C8102E', '#1D1D26', '#F2F2F2', '#C8102E']);
    pitch(ctx, 1162, 0, { col: '#2C7E45', stripe: 160 });
    // goal on the right, seen from the side-front
    const gx = 640, gy = 1020, gw = 430, gh = 330;
    const bul = t >= ev.net1 ? Math.exp(-(t - ev.net1) * 3) * Math.cos((t - ev.net1) * 18) : 0;
    L.goal(ctx, gx, gy, gw, gh, { bulge: bul * 1.6, bx: 0.55, by: 0.45 });
    // hero: wind-up → strike → follow-through → arm up
    const k = clamp((t - ev.shotStart) / (ev.strike + 0.12 - ev.shotStart));
    const kk = t < ev.strike ? 0.5 * ease.inQuad(clamp((t - ev.shotStart) / (ev.strike - ev.shotStart))) : 0.5 + 0.5 * ease.outCubic(clamp((t - ev.strike) / 0.25));
    const hx = 260, hy = 1700;
    if (t >= ev.strike && t < ev.strike + 0.4) L.burst(ctx, hx + 170, hy - 30, t, ev.strike, { n: 16, r: 700, alpha: 0.45, colors: ['#FFFFFF', '#FFE7A3'] });
    let r;
    if (t < ev.net1 + 0.3) r = L.athlete(ctx, { x: hx, y: hy, s: 1.75, pose: 'kick', k: kk, kit: KIT_MAN, skin: SKIN, hair: HAIR, hairStyle: 'spiky', num: 7, seed: 71 });
    else { const a = t - ev.net1 - 0.3; r = L.athlete(ctx, { x: hx + a * 380, y: hy, s: 1.75, pose: 'run', phase: a * 12, kit: KIT_MAN, skin: SKIN, hair: HAIR, hairStyle: 'spiky', num: 7, seed: 71, arms: [[2.9, 0.1], [Math.sin(a * 12) * 0.9, 1.3]] }); }
    // ball
    const start = [hx + 170, hy - 30], end = [gx + gw * 0.55, gy + gh * 0.4];
    let bx = start[0], by = start[1];
    if (t >= ev.strike) {
      const u = clamp((t - ev.strike) / (ev.net1 - ev.strike));
      bx = lerp(start[0], end[0], u); by = lerp(start[1], end[1], u) - Math.sin(u * Math.PI) * 120;
      if (t >= ev.net1) { const a = t - ev.net1; bx = end[0] + 30 * Math.exp(-a * 4); by = end[1] + Math.min(a * 500, gh * 0.55); }
      if (u < 1) for (let i = 1; i <= 6; i++) { const uu = clamp(u - i * 0.04); ctx.fillStyle = `rgba(255,255,255,${0.25 - i * 0.035})`; ctx.beginPath(); ctx.arc(lerp(start[0], end[0], uu), lerp(start[1], end[1], uu) - Math.sin(uu * Math.PI) * 120, 26 - i, 0, Math.PI * 2); ctx.fill(); }
    } else bx = r.toe[0] + 20 + (1 - kk * 2) * 0;
    Ch.ball(ctx, bx, by, 26, t * 20, { shadowY: t < ev.strike ? hy : null });
    L.rain(ctx, t, { n: 170, seed: 17, color: 'rgba(210,225,255,0.28)', len: 70, speed: 2700, slant: 0.2 });
    // the net: white flash
    if (t >= ev.net1) { const a = t - ev.net1; ctx.fillStyle = `rgba(255,248,240,${0.85 * Math.exp(-a * 9)})`; ctx.fillRect(-400, -400, W + 800, H + 800); }
    if (t >= ev.net1) G.confetti(ctx, t, ev.net1, { n: 120, seed: 8, spawn: 1.2, x0: 0, x1: W });
    L.light(ctx, 600, 900, 1800, 'rgba(255,255,255,1)', 'rgba(60,70,120,1)');
  }

  // =====================================================================
  // SCENE 3 — THE LEGEND (Madrid, purple dusk, white kit)
  // =====================================================================
  const WHITE_CROWD = ['#F4F3EE', '#E9E4D8', '#F4F3EE', '#D8D6E6', '#6B4FA0', '#C9A23A', '#1C1C28'];
  const DUSK = [[0, '#160B33'], [0.35, '#3D1A5E'], [0.6, '#8E3C7A'], [0.82, '#E57D5E'], [1, '#FFC27A']];

  // 3a: the giant white bowl at dusk, thousands of flashes; the camera cranes down
  function shotMadridWide(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, -300, 900, DUSK));
    L.glow(ctx, 540, 700, 700, '#FFB070', 0.25);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.4 * HS(i, 3)})`; ctx.fillRect(HS(i, 1) * W, HS(i, 2) * 400, 2, 2); }
    const cx = W / 2, cy = 1230;
    ctx.drawImage(Studio.cache('bowlMad', (c) => L.bowl(c, { cx, cy, rx: 700, ry: 470, palette: WHITE_CROWD, shell: '#2A2240', roofCol: '#EDEBF2', pitch: '#3A9150', seed: 9, depth: 0.6 }), { variants: 1 }), 0, 0, G.W, G.H);
    // the roof's inner edge glows; floodlights ring
    ctx.save(); ctx.strokeStyle = 'rgba(255,250,230,0.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(cx, cy, 700 * 1.02, 470 * 1.02, 0, Math.PI * 1.03, Math.PI * 1.97); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + i * 0.065); L.glow(ctx, cx + Math.cos(a) * 715, cy + Math.sin(a) * 482, 70, '#FFF6DC', 0.7); }
    L.flashes(ctx, { x0: 0, x1: W, y0: cy - 480, y1: H, t, rate: 3.2, seed: 77, size: 10 });
    // a hit on the cut: everything flares once
    const a = t - ev.madrid; if (a >= 0 && a < 0.5) { ctx.fillStyle = `rgba(255,240,220,${0.7 * Math.exp(-a * 10)})`; ctx.fillRect(-400, -400, W + 800, H + 800); }
    L.light(ctx, 540, 700, 1800, 'rgba(255,248,240,1)', 'rgba(110,70,140,1)');
  }

  // 3b: the leap — slow motion, the crowd holds its breath, the header
  const GROUND3 = 1700, LX = 520;
  const leapLift = (t) => {
    if (t < ev.takeoff) return 0;
    const top = ev.header + 0.05;
    if (t < top) return 560 * ease.outCubic(clamp((t - ev.takeoff) / (top - ev.takeoff)));
    return Math.max(0, 560 - 900 * (t - top) * (t - top) * 2.2 - 80 * (t - top));
  };
  function shotLeap(ctx, t, s) {
    const hush = t >= ev.hush && t < ev.header;
    L.fill(ctx, L.vgrad(ctx, -300, H, DUSK));
    // floodlight glare and bokeh of the stands
    for (let i = 0; i < 26; i++) { const x = HS(i, 1) * W, y = 1150 + HS(i, 2) * 400, r = 26 + HS(i, 3) * 60; L.glow(ctx, x, y, r, i % 3 ? '#FFF1D6' : '#D9B8FF', 0.35); }
    L.glow(ctx, 900, 260, 420, '#FFFFFF', 0.4); L.glow(ctx, 900, 260, 90, '#FFFFFF', 0.9);
    // the stand's rim (silhouettes) at the bottom
    ctx.fillStyle = '#1D1233'; ctx.fillRect(-400, 1480, W + 800, H);
    L.crowd(ctx, { x0: -60, x1: W + 60, y0: 1440, y1: 1640, rows: 4, size0: 22, size1: 34, t: hush ? ev.hush : t, energy: hush ? 0 : 0.6, seed: 55, palette: ['#2A1C40', '#3A2655', '#241838'], skin: ['#3A2A40', '#2E2236'], flashes: 0 });
    if (!hush) L.flashes(ctx, { x0: 0, x1: W, y0: 1400, y1: 1700, t, rate: 2.5, seed: 61, size: 14 });
    // header impact burst behind the players
    const lift = leapLift(t);
    // defender: jumps earlier and lower
    const dl = t < ev.takeoff + 0.1 ? 0 : Math.max(0, 300 * Math.sin(clamp((t - ev.takeoff - 0.1) / 1.9) * Math.PI));
    L.athlete(ctx, { x: LX + 310, y: GROUND3, s: 1.75, facing: -1, pose: 'header', k: clamp(dl / 300), lift: dl, kit: KIT_OPP2, skin: '#C98A62', hair: '#20160F', hairStyle: 'short', seed: 90, shadow: false });
    let pose = 'header', k = clamp((t - ev.takeoff) / (ev.header - ev.takeoff)), snap = 0;
    if (t < ev.takeoff) pose = 'crouch';
    if (t >= ev.header - 0.12) snap = clamp((t - ev.header + 0.12) / 0.12) * Math.exp(-Math.max(0, t - ev.header) * 4);
    // the contact point: compute the head first (dry pose at the header moment is close to the live one)
    const heroO = { x: LX, y: GROUND3, s: 1.9, pose, k, snap, lift, kit: KIT_MAD, skin: SKIN, hair: HAIR, hairStyle: 'short', num: 7, seed: 81, shadow: false };
    if (t >= ev.header - 0.02 && t < ev.header + 1.2) {
      const dry = scratch(); dry.setTransform(ctx.getTransform());
      const hd = L.athlete(dry, heroO).head;
      L.burst(ctx, hd[0] + 20, hd[1], t, ev.header, { colors: ['#FFE7A3', '#FFFFFF', '#F2B84B'], n: 26, r: 1700, alpha: 0.38 });
    }
    const r = L.athlete(ctx, heroO);
    // the ball: floats in from the left in slow motion, meets the head, then rockets away
    const [hx, hy] = r.head;
    const bStart = ev.takeoff + 0.35;
    if (t >= bStart && t < ev.header) {
      const u = clamp((t - bStart) / (ev.header - bStart));
      const sx = -80, sy = hy - 300;
      const bx = lerp(sx, hx + 20, ease.inOutQuad(u)), by = lerp(sy, hy - 26, u) - Math.sin(u * Math.PI) * 120;
      Ch.ball(ctx, bx, by, 30, t * 3);
    } else if (t >= ev.header) {
      const a = t - ev.header;
      const bx = hx + 40 + a * 2600, by = hy - 26 + a * 900;
      for (let i = 1; i <= 5; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 - i * 0.05})`; ctx.beginPath(); ctx.arc(bx - i * 60, by - i * 21, 30, 0, Math.PI * 2); ctx.fill(); }
      Ch.ball(ctx, bx, by, 30, t * 30);
    }
    if (t >= ev.header) L.speedLines(ctx, t, { dir: 1, y0: 300, y1: 1400, color: 'rgba(255,255,255,0.22)', speed: 4200, n: 22 });
    // the held breath: the world drains of colour for an 8th
    if (hush) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(128,128,128,0.75)'; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore(); ctx.fillStyle = 'rgba(10,6,30,0.25)'; ctx.fillRect(-400, -400, W + 800, H + 800); }
    if (t >= ev.header) { const a = t - ev.header; ctx.fillStyle = `rgba(255,250,235,${0.9 * Math.exp(-a * 11)})`; ctx.fillRect(-400, -400, W + 800, H + 800); }
    L.light(ctx, 700, 500, 1800, 'rgba(255,250,245,1)', 'rgba(90,60,130,1)');
  }
  const leapCam = (s) => {
    const lift = leapLift(s.t);
    const sh = s.t >= ev.header ? 26 * Math.exp(-(s.t - ev.header) * 6) : 0;
    return { y: -lift * 0.55 + U.noise1(s.t * 30, 3) * sh, x: U.noise1(s.t * 30, 4) * sh, zoom: lerp(1.0, 1.1, s.u), rot: -0.02 + s.u * 0.03 };
  };

  // 3c: the celebration — run, leap, spin, land: arms wide. The stadium erupts.
  function shotCele(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, -300, H, [[0, '#120A2C'], [0.5, '#4A2068'], [1, '#2A1840']]));
    const landed = t >= ev.land;
    // towering stand behind
    L.crowd(ctx, { x0: -80, x1: W + 80, y0: 260, y1: 1230, rows: 16, size0: 12, size1: 34, t, energy: landed ? 1 : 0.7, seed: 66, palette: WHITE_CROWD, flashes: landed ? 1.3 : 0.5, scarves: landed ? 0.3 : 0.1 });
    adBoards(ctx, 1230, t * 40, ['#F4F3EE', '#6B4FA0', '#C9A23A', '#1C1C28']);
    pitch(ctx, 1292, 0, { col: '#348C4C', stripe: 170 });
    L.burst(ctx, W / 2, 900, t, ev.land, { colors: ['#FFE7A3', '#FFFFFF', '#F2B84B'], n: 24, r: 1500, alpha: 0.35 });
    // hero
    const t0 = ev.cele, jump0 = t0 + 0.32;
    let y = 1720, sx = 1, sy = 1, pose = 'stand', hands = {}, mouth = 'open', eyes = 'happy', brows = 'up', walk = 0, sc = 1.45;
    if (t < jump0) { pose = 'walk'; walk = ((t - t0) * 2.4) % 1; sc = lerp(1.25, 1.4, clamp((t - t0) / 0.32)); hands = { handL: [-170, -360], handR: [170, -360] }; }
    else if (t < ev.land) {
      const u = (t - jump0) / (ev.land - jump0);
      y -= Math.sin(u * Math.PI) * 330;
      sx = Math.cos(u * Math.PI * 2); if (Math.abs(sx) < 0.18) sx = 0.18 * Math.sign(sx || 1);
      sc = 1.45; hands = { handL: [-120, -470], handR: [120, -470] }; eyes = 'closed';
    } else {
      const a = t - ev.land;
      const sq = Math.exp(-a * 7) * Math.cos(a * 22);
      sy = 1 - 0.12 * sq; sx = 1 + 0.1 * sq;
      hands = { handL: [-330, -150], handR: [330, -150] }; eyes = 'closed'; mouth = 'open'; brows = 'determined';
    }
    Ch.person(ctx, { x: W / 2, y, s: sc, sx, sy, pose, walk, style: MADRID, eyes, brows, mouth, ...hands, shadow: !(t > jump0 && t < ev.land) });
    if (landed) {
      const a = t - ev.land;
      // dust ring on the landing
      ctx.save(); ctx.strokeStyle = `rgba(255,240,210,${0.6 * Math.exp(-a * 3)})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(W / 2, 1722, 120 + a * 500, 24 + a * 90, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      G.confetti(ctx, t, ev.land, { n: 220, seed: 12, spawn: 2.2, x0: 0, x1: W });
      ctx.fillStyle = `rgba(255,248,230,${0.8 * Math.exp(-a * 10)})`; ctx.fillRect(-400, -400, W + 800, H + 800);
    }
    L.light(ctx, 540, 700, 1700, 'rgba(255,250,240,1)', 'rgba(100,60,130,1)');
  }

  // =====================================================================
  // SCENE 4 — THE LEGACY (night; the walk; the 7)
  // =====================================================================
  const LEG_CROWD = ['#A3162B', '#1E7A46', '#F2F2EE', '#C9A23A', '#1C1C28', '#A3162B'];
  // 4a: he walks toward us through a corridor of fans and phone lights
  function shotWalk(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#04050F'], [0.45, '#0E1230'], [1, '#05060F']]));
    // light beams from the roof
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = 80 + i * 230, sw = Math.sin(t * 0.7 + i) * 0.12;
      ctx.save(); ctx.translate(x, -60); ctx.rotate(sw + (i - 2) * 0.12);
      const g = ctx.createLinearGradient(0, 0, 0, 1700); g.addColorStop(0, 'rgba(255,215,140,0.20)'); g.addColorStop(1, 'rgba(255,215,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.lineTo(260, 1700); ctx.lineTo(-260, 1700); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // pitch corridor
    const vp = [540, 860];
    G.poly(ctx, [[vp[0] - 120, vp[1]], [vp[0] + 120, vp[1]], [W + 300, H + 40], [-300, H + 40]], { fill: '#1F5A36', lw: 0, seed: 3, amp: 0 });
    L.glow(ctx, 540, 1500, 700, '#FFD58A', 0.22);
    // the stands on both sides, rows getting bigger toward us
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      if (side < 0) { ctx.moveTo(-300, 300); ctx.lineTo(vp[0] - 140, 700); ctx.lineTo(vp[0] - 140, vp[1]); ctx.lineTo(-300, 1500); }
      else { ctx.moveTo(W + 300, 300); ctx.lineTo(vp[0] + 140, 700); ctx.lineTo(vp[0] + 140, vp[1]); ctx.lineTo(W + 300, 1500); }
      ctx.closePath(); ctx.clip();
      L.crowd(ctx, { x0: side < 0 ? -100 : vp[0] + 100, x1: side < 0 ? vp[0] - 100 : W + 100, y0: 560, y1: 1380, rows: 14, size0: 9, size1: 40, t, energy: 0.75, seed: side < 0 ? 101 : 202, palette: LEG_CROWD, dark: 0.35, phones: 0.22, scarves: 0.2 });
      ctx.restore();
    }
    // the legend walks toward the camera
    const u = s.u;
    const sc = lerp(0.85, 1.55, ease.inOutQuad(u));
    const y = lerp(1080, 1720, ease.inOutQuad(u));
    const wave = t > T(13, 2);
    Ch.person(ctx, { x: W / 2, y, s: sc, pose: 'walk', walk: ((t - ev.legacy) * 0.95) % 1, style: LEGACY, eyes: 'normal', mouth: wave ? 'smile' : 'flat', brows: 'neutral', look: Math.sin(t * 0.8) * 0.6, lookY: -0.3, gesture: wave ? 'wave' : null });
    // spotlight on him
    L.glow(ctx, W / 2, y - 330 * sc, 520 * sc, '#FFE3A8', 0.25);
    L.flashes(ctx, { x0: 0, x1: W, y0: 500, y1: 1300, t, rate: 1.2, seed: 33, size: 12 });
    L.light(ctx, 540, 1100, 1500, 'rgba(255,250,240,1)', 'rgba(50,40,90,1)');
  }

  // 4b: the close-up — he looks up at them, eyes closed, then a quiet smile
  function shotLegendClose(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, -200, H, [[0, '#06081A'], [0.6, '#1A1638'], [1, '#2A1A2A']]));
    for (let i = 0; i < 34; i++) {
      const x = HS(i, 1) * W, y = 160 + HS(i, 2) * 1500 + Math.sin(t * 0.5 + i) * 10, r = 30 + HS(i, 3) * 110;
      L.glow(ctx, x, y, r, ['#FFE2A6', '#FFFFFF', '#FF9C7A', '#B7D2FF'][i % 4], 0.22);
    }
    const a = t - ev.closeUp2;
    const closed = a > 0.7 && a < 1.6;
    Ch.person(ctx, {
      x: W / 2, y: 2580, s: 4.3, pose: 'stand', style: { ...LEGACY, number: '' },
      eyes: closed ? 'closed' : 'normal', lookY: closed ? 0 : -0.7, look: -0.25,
      brows: 'up', mouth: a > 1.6 ? 'smile' : 'flat', shadow: false, headRot: 0.04,
    });
    L.light(ctx, 300, 500, 1600, 'rgba(255,245,230,1)', 'rgba(60,50,100,1)');
    L.glow(ctx, 200, 420, 520, '#FFC77A', 0.3);
  }

  // 4c: aerial — the whole stadium lit by phones; drones gather into a 7 above it
  const SEVEN = (() => {
    const pts = [];
    const top = [[330, 380], [750, 380]], diag = [[750, 380], [470, 980]];
    for (let i = 0; i <= 22; i++) pts.push([lerp(top[0][0], top[1][0], i / 22), lerp(top[0][1], top[1][1], i / 22)]);
    for (let i = 1; i <= 30; i++) pts.push([lerp(diag[0][0], diag[1][0], i / 30), lerp(diag[0][1], diag[1][1], i / 30)]);
    // thickness: a second line offset
    const n = pts.length;
    for (let i = 0; i < n; i++) pts.push([pts[i][0] + (i <= 22 ? 0 : 26), pts[i][1] + (i <= 22 ? 26 : 0)]);
    return pts;
  })();
  function shotReveal(ctx, t, s) {
    L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#03040C'], [0.55, '#0B0F2A'], [1, '#05060F']]));
    for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.5 * HS(i, 3)})`; ctx.fillRect(HS(i, 1) * W, HS(i, 2) * 1100, 2, 2); }
    const cx = W / 2, cy = 1420;
    ctx.drawImage(Studio.cache('bowlLeg', (c) => L.bowl(c, { cx, cy, rx: 600, ry: 330, palette: LEG_CROWD, night: true, shell: '#06070F', roofCol: '#141628', pitch: '#1F6A3A', seed: 21, depth: 0.58 }), { variants: 1 }), 0, 0, G.W, G.H);
    ctx.fillStyle = 'rgba(3,4,14,0.45)'; ctx.fillRect(-400, cy - 400, W + 800, H);
    // a sea of phone lights in the stands
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 700; i++) {
      const a = HS(i, 1) * Math.PI * 2, rr = lerp(0.45, 1, HS(i, 2));
      const x = cx + Math.cos(a) * 600 * rr, y = cy + Math.sin(a) * 330 * rr;
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
      ctx.fillStyle = `rgba(255,236,180,${0.35 + 0.5 * tw})`; ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.restore();
    L.glow(ctx, cx, cy, 700, '#FFCF7A', 0.12);
    // drones: scattered stars that fly into the 7, flaring on the hit
    const g0 = ev.reveal - 0.55;
    const k = ease.inOutCubic(clamp((t - g0) / 0.55));
    const flare = t >= ev.reveal ? 1 + 1.6 * Math.exp(-(t - ev.reveal) * 3) : 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    SEVEN.forEach(([x, y], i) => {
      const sx0 = HS(i, 11) * W, sy0 = 120 + HS(i, 12) * 1000;
      const px = lerp(sx0, x, k), py = lerp(sy0, y, k) + Math.sin(t * 2 + i) * 3 * (1 - k);
      const col = t >= ev.reveal ? '#FFD36A' : '#DDE6FF';
      L.glow(ctx, px, py, 22 * flare, col, 0.7);
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(px, py, 3.2 * Math.min(1.6, flare), 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    if (t >= ev.reveal) {
      const a = t - ev.reveal;
      ctx.fillStyle = `rgba(255,240,210,${0.75 * Math.exp(-a * 9)})`; ctx.fillRect(-400, -400, W + 800, H + 800);
      G.firework(ctx, { t: ev.reveal + 0.15, launch: 0.01, seed: 4, size: 1.2, color: '#FFD36A', color2: '#FFFFFF' }, t, 200, 520, 1);
      G.firework(ctx, { t: ev.reveal + 0.4, launch: 0.01, seed: 7, size: 1.1, color: '#E8505B', color2: '#FFD36A' }, t, 880, 460, 1);
      G.firework(ctx, { t: ev.reveal + 0.75, launch: 0.01, seed: 9, size: 1.0, color: '#3FB07A', color2: '#FFFFFF' }, t, 560, 250, 1);
    }
  }

  // =====================================================================
  const film = Shots.film([
    { at: 0, draw: shotIsland, cam: (s) => ({ y: lerp(-220, 60, ease.inOutQuad(s.u)), zoom: lerp(1.0, 1.12, s.u) }) },
    { at: T(1, 2), draw: shotJuggle, in: { type: 'fade', dur: 0.5 }, cam: (s) => ({ x: lerp(-40, 40, s.u), zoom: lerp(1.06, 1.0, ease.outQuad(s.u)) }) },
    { at: ev.closeUp, draw: shotKidClose, in: { type: 'fade', dur: 0.4 }, cam: Shots.combine(Shots.push(1.0, 1.12), Shots.handheld(4)) },
    { at: T(4), draw: shotAerialNight, in: { type: 'dip', color: '#000', dur: 0.5 }, cam: (s) => ({ zoom: lerp(1.0, 1.14, s.u), rot: lerp(-0.03, 0.02, s.u) }) },
    { at: ev.stadiumOn, draw: shotDribble, in: { type: 'flash', dur: 0.35 }, cam: Shots.combine(Shots.handheld(5), (s) => { let sh = 0; for (const tb of beats2) if (s.t >= tb) sh = Math.max(sh, 14 * Math.exp(-(s.t - tb) * 8)); return { x: U.noise1(s.t * 30, 1) * sh, y: U.noise1(s.t * 30, 2) * sh, zoom: 1.02 }; }) },
    { at: ev.shotStart, draw: shotStrike, cam: Shots.combine(Shots.shake(30, ev.net1, 4), (s) => ({ zoom: s.t < ev.net1 ? lerp(1.0, 1.08, s.u) : 1.08 })) },
    { at: ev.madrid, draw: shotMadridWide, in: { type: 'cut' }, cam: (s) => ({ y: lerp(-180, 40, ease.outCubic(s.u)), zoom: lerp(1.18, 1.0, ease.outCubic(s.u)) }) },
    { at: ev.leapCrouch, draw: shotLeap, in: { type: 'fade', dur: 0.3 }, cam: leapCam },
    { at: ev.cele, draw: shotCele, cam: Shots.combine(Shots.shake(34, ev.land, 3.5), (s) => ({ zoom: lerp(1.0, 1.1, s.u), y: lerp(40, -40, s.u) })) },
    { at: ev.legacy, draw: shotWalk, in: { type: 'dip', color: '#000', dur: 0.8 }, cam: (s) => ({ zoom: lerp(1.0, 1.06, s.u) }) },
    { at: ev.closeUp2, draw: shotLegendClose, in: { type: 'fade', dur: 0.5 }, cam: Shots.combine(Shots.push(1.0, 1.1), Shots.handheld(3)) },
    { at: ev.reveal - 0.9, draw: shotReveal, in: { type: 'fade', dur: 0.6 }, cam: (s) => ({ zoom: lerp(1.25, 1.0, ease.outCubic(s.u)), y: lerp(-120, 0, ease.outCubic(s.u)) }) },
  ]);

  Studio.film({
    draw(ctx, t) { film(ctx, t); },
    post: { paper: 0.18, vignette: 0.5, grain: 0.08 },
    fadeOut: 1.4,
  });
})();
