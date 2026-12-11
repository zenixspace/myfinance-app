// Shared drawing kit for this film: a side-view athlete, crowds, stadiums, rain, light.
// Everything is a pure function of its arguments (and t): no state, no Math.random.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch;
  const { clamp, lerp, ease } = U;
  const L = {};
  const H = (...a) => U.hash(...a);
  const INK = '#1E1620';

  // ---------- colour helpers ----------
  L.rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  L.vgrad = (ctx, y0, y1, stops) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    return g;
  };
  L.fill = (ctx, style, x = -400, y = -400, w = G.W + 800, h = G.H + 800) => { ctx.fillStyle = style; ctx.fillRect(x, y, w, h); };
  L.glow = (ctx, x, y, r, color, a = 1, mode = 'lighter') => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, L.rgba(color, a)); g.addColorStop(1, L.rgba(color, 0));
    ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  };
  // a cinematic grade: multiply a radial light, then letterbox-free vignette
  L.light = (ctx, x, y, r, inner, outer, mode = 'multiply') => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = g; ctx.fillRect(-400, -400, G.W + 800, G.H + 800); ctx.restore();
  };

  // ---------- the side-view athlete (faces right; origin at the feet; ~350 px tall at s = 1) ----------
  // o: { x, y, s, facing, pose: 'run'|'kick'|'header'|'crouch'|'stand'|'slide'|'lunge', phase, k (0..1 for kick/header),
  //      kit: { shirt, trim, shorts, socks, boots }, skin, hair, hairStyle: 'spiky'|'short'|'kid', num, kid, lean, seed, alpha, rim }
  L.athlete = (ctx, o) => {
    const { x, y, s = 1, facing = 1, pose = 'run', phase = 0, k = 0, seed = 1, alpha = 1, kid = false } = o;
    const kit = Object.assign({ shirt: '#D11F2F', trim: '#FFFFFF', shorts: '#FFFFFF', socks: '#1C1C1C', boots: '#111' }, o.kit || {});
    const skin = o.skin || '#D49A72', hair = o.hair || '#1E1714';
    const hs = o.hairStyle || 'short';
    const legL1 = kid ? 62 : 82, legL2 = kid ? 60 : 80, torso = kid ? 92 : 122, armL1 = kid ? 50 : 62, armL2 = kid ? 46 : 58;
    const headR = kid ? 34 : 30;
    let legs, arms, lean = o.lean || 0, hipDrop = 0, headTilt = 0;
    if (pose === 'run') {
      const a = Math.sin(phase);
      legs = [[a * 0.85, Math.max(0, -Math.cos(phase)) * 1.5 + 0.2], [-a * 0.85, Math.max(0, Math.cos(phase)) * 1.5 + 0.2]];
      arms = [[-a * 0.9, 1.3], [a * 0.9, 1.3]];
      lean += 0.22; hipDrop = Math.abs(Math.cos(phase)) * 8;
    } else if (pose === 'kick') {
      const sw = lerp(-1.2, 1.55, ease.outCubic(k));
      legs = [[0.12, 0.15], [sw, k < 0.5 ? 1.6 * (1 - k * 2) : 0.05]];
      arms = [[1.3, 0.4], [-1.1, 0.5]];
      lean = lerp(0.05, -0.28, ease.outCubic(k));
    } else if (pose === 'header') {
      // k: 0 takeoff → 1 contact. Knees tuck back, one arm drives up, the neck snaps forward at contact
      legs = [[lerp(0.2, -0.15, k), lerp(0.4, 1.9, k)], [lerp(-0.1, 0.25, k), lerp(0.3, 1.5, k)]];
      arms = [[lerp(0.5, 2.5, ease.outCubic(k)), 0.4], [lerp(-0.4, -1.1, k), 0.6]];
      lean = lerp(0.05, -0.18, k) + (o.snap || 0) * 0.45;
      headTilt = (o.snap || 0) * 0.35;
    } else if (pose === 'crouch') {
      legs = [[1.0, 1.9], [0.7, 1.7]]; arms = [[-0.9, 0.6], [-1.2, 0.5]]; lean = 0.55; hipDrop = 62;
    } else if (pose === 'slide') {
      legs = [[1.5, 0.1], [1.2, 0.9]]; arms = [[-1.9, 0.3], [1.0, 0.4]]; lean = -0.9; hipDrop = 120;
    } else if (pose === 'lunge') {
      legs = [[1.0, 0.2], [-0.6, 0.6]]; arms = [[1.4, 0.3], [-0.8, 0.6]]; lean = 0.15; hipDrop = 30;
    } else {
      legs = [[0.08, 0.06], [-0.08, 0.06]]; arms = [[0.12, 0.25], [-0.12, 0.25]];
    }
    if (o.legs) legs = o.legs;
    if (o.arms) arms = o.arms;
    const hipY = -(legL1 + legL2) + hipDrop;
    const base = ctx.getTransform();
    let headPos = null;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    // ground shadow
    if (o.shadow !== false) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(0, 3, 70 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (o.lift) ctx.translate(0, -o.lift);
    ctx.scale(s * facing, s);
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    const P = (base, a, len) => [base[0] + Math.sin(a) * len, base[1] + Math.cos(a) * len];
    const sd = seed;
    const legDraw = (i, far) => {
      const [th, kn] = legs[i];
      const Hp = [i ? 8 : -8, 0];
      const Kp = P(Hp, th, legL1), Fp = P(Kp, th - kn, legL2);
      const dark = far ? 0.78 : 1;
      G.limb(ctx, [Hp, Kp], { color: Ch.shade(skin, dark), lw: kid ? 24 : 30, outline: 3.5, seed: sd + i });
      const sockTop = [lerp(Kp[0], Fp[0], 0.18), lerp(Kp[1], Fp[1], 0.18)];
      G.limb(ctx, [Kp, sockTop], { color: Ch.shade(skin, dark), lw: kid ? 20 : 25, outline: 3.5, seed: sd + i + 2 });
      G.limb(ctx, [sockTop, Fp], { color: Ch.shade(kit.socks, dark), lw: kid ? 20 : 25, outline: 3.5, seed: sd + i + 4 });
      // boot along the shin's perpendicular (toe forward)
      const a = th - kn;
      const toe = [Fp[0] + Math.cos(a) * 26, Fp[1] - Math.sin(a) * 26];
      const heel = [Fp[0] - Math.cos(a) * 8, Fp[1] + Math.sin(a) * 8];
      G.limb(ctx, [heel, toe], { color: Ch.shade(kit.boots, dark), lw: 15, outline: 3, seed: sd + i + 6 });
      return { Kp, Fp, toe };
    };
    const armDraw = (i, far) => {
      const [a, el] = arms[i];
      const Sh = [4, -torso + 14];
      const E = P(Sh, a, armL1), Hh = P(E, a + el, armL2);
      const dark = far ? 0.75 : 1;
      const sleeve = P(Sh, a, armL1 * 0.45);
      G.limb(ctx, [Sh, E, Hh], { color: Ch.shade(skin, dark), lw: kid ? 17 : 21, outline: 3.5, seed: sd + 10 + i });
      G.limb(ctx, [Sh, sleeve], { color: Ch.shade(kit.shirt, dark), lw: kid ? 26 : 32, outline: 3.5, seed: sd + 12 + i });
      G.ellipse(ctx, Hh[0], Hh[1], 11, 11, { fill: Ch.shade(skin, dark), lw: 3, seed: sd + 14 + i, amp: 0.4 });
      return Hh;
    };
    // far side first
    const toWorld = (p) => { const q = base.inverse().multiply(ctx.getTransform()).transformPoint({ x: p[0], y: p[1] }); return [q.x, q.y]; };
    const farLeg = legDraw(1, true);
    armDraw(1, true);
    // shorts + torso
    G.rrect(ctx, -30, -14, 62, 50, 12, { fill: kit.shorts, lw: 3.5, seed: sd + 20, amp: 0.8, hatch: { color: 'rgba(0,0,0,0.1)', gap: 7 } });
    const nearLeg = legDraw(0, false);
    const toe = toWorld(nearLeg.toe), farToe = toWorld(farLeg.toe);
    G.shape(ctx, [[-30, 4], [-34, -torso * 0.55], [-28, -torso + 6], [-12, -torso - 6], [18, -torso - 6], [34, -torso + 8], [32, -torso * 0.5], [28, 4]], { fill: kit.shirt, lw: 4, seed: sd + 22, amp: 0.8, hatch: { color: 'rgba(0,0,0,0.13)', gap: 7, angle: 0.9 } });
    // side trim stripe + number on the back
    G.line(ctx, [[-31, 0], [-33, -torso * 0.6], [-27, -torso + 8]], { color: kit.trim, lw: 5, seed: sd + 23 });
    if (o.num) {
      ctx.save(); ctx.translate(-14, -torso * 0.55); ctx.scale(0.62, 1);
      G.decor(() => G.text(ctx, String(o.num), 0, 18, { size: 54, fam: 'Bungee', weight: 400, color: kit.trim, align: 'center', boil: 0.2 }));
      ctx.restore();
    }
    // head
    ctx.save();
    ctx.translate(6, -torso - 10);
    ctx.rotate(headTilt);
    G.limb(ctx, [[0, 0], [2, -18]], { color: Ch.shade(skin, 0.9), lw: 20, outline: 3, seed: sd + 30 });
    const hy = -18 - headR;
    // hair at the back
    if (hs === 'spiky') G.poly(ctx, [[-headR - 2, hy + 4], [-headR + 2, hy - headR * 0.7], [-14, hy - headR - 18], [-4, hy - headR - 4], [6, hy - headR - 22], [12, hy - headR - 4], [24, hy - headR - 16], [headR + 2, hy - headR * 0.5], [headR - 4, hy - 6], [-headR + 6, hy - 2]], { fill: hair, lw: 3, seed: sd + 31, amp: 0.6 });
    G.ellipse(ctx, 2, hy, headR, headR * 1.08, { fill: skin, lw: 3.5, seed: sd + 32, amp: 0.5 });
    // nose + jaw (profile, facing +x)
    G.poly(ctx, [[headR - 2, hy - 6], [headR + 9, hy + 6], [headR - 1, hy + 9]], { fill: skin, lw: 3, seed: sd + 33, amp: 0.3 });
    // ear
    G.ellipse(ctx, -6, hy + 2, 7, 10, { fill: Ch.shade(skin, 0.88), lw: 2.5, seed: sd + 34, amp: 0.3 });
    // hair on top
    if (hs === 'short') G.poly(ctx, [[-headR - 1, hy + 6], [-headR + 2, hy - headR * 0.75], [-8, hy - headR - 9], [14, hy - headR - 9], [headR + 3, hy - headR * 0.5], [headR - 2, hy - 12], [4, hy - 18], [-14, hy - 8], [-18, hy + 6]], { fill: hair, lw: 3, seed: sd + 35, amp: 0.6 });
    else if (hs === 'kid') G.poly(ctx, [[-headR - 3, hy + 10], [-headR, hy - headR * 0.8], [-6, hy - headR - 10], [16, hy - headR - 8], [headR + 4, hy - headR * 0.4], [headR - 2, hy - 10], [8, hy - 16], [-6, hy - 6], [-16, hy + 10]], { fill: hair, lw: 3, seed: sd + 35, amp: 0.8 });
    else if (hs === 'spiky') G.poly(ctx, [[-headR + 4, hy - 4], [-headR + 6, hy - headR * 0.8], [0, hy - headR - 8], [20, hy - headR - 10], [headR + 6, hy - headR * 0.7], [headR, hy - 14], [10, hy - 16], [-8, hy - 6]], { fill: hair, lw: 3, seed: sd + 35, amp: 0.6 });
    // eye + brow (determined)
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(headR - 10, hy - 4, 3.2, 4, 0, 0, Math.PI * 2); ctx.fill();
    G.line(ctx, [[headR - 20, hy - 14], [headR - 3, hy - 10]], { color: hair, lw: 4.5, seed: sd + 36 });
    G.line(ctx, [[headR - 6, hy + 18], [headR + 2, hy + 17]], { color: Ch.shade(skin, 0.6), lw: 3, seed: sd + 37 });
    headPos = base.inverse().multiply(ctx.getTransform()).transformPoint({ x: headR * 0.6, y: hy - headR * 0.6 });
    ctx.restore();
    // near arm on top
    armDraw(0, false);
    // optional rim light along the back edge (sunset / floodlights)
    ctx.restore();
    return { toe, farToe, head: headPos ? [headPos.x, headPos.y] : [x, y - 350 * s] };
  };

  // ---------- crowds ----------
  // rows of fans between y0 (back, small) and y1 (front, big). energy 0..1 makes them jump and raise arms.
  // palette: shirt colours; flashes: camera flashes per second per 100 fans; phones: steady phone lights
  L.crowd = (ctx, { x0 = -100, x1 = G.W + 100, y0, y1, rows = 8, size0 = 10, size1 = 26, t = 0, energy = 0.3, seed = 1, palette = ['#C8102E', '#FFFFFF', '#1D1D2C'], skin = ['#E6B48C', '#C98A62', '#8D5A3B', '#F3D2B3', '#A86E4B'], dark = 0.0, flashes = 0, phones = 0, scarves = 0 }) => {
    for (let r = 0; r < rows; r++) {
      const u = rows > 1 ? r / (rows - 1) : 1;
      const sz = lerp(size0, size1, u);
      const yy = lerp(y0, y1, u);
      const gap = sz * 1.55;
      const n = Math.ceil((x1 - x0) / gap) + 1;
      const shade = lerp(0.55, 1, u) * (1 - dark);
      for (let i = 0; i < n; i++) {
        const h1 = H(seed, r, i), h2 = H(seed + 7, r, i), h3 = H(seed + 13, r, i);
        const px = x0 + i * gap + (r % 2) * gap * 0.5 + (h1 - 0.5) * gap * 0.4;
        const jump = energy * Math.max(0, Math.sin(t * (7 + h2 * 4) + h1 * 20)) * sz * 0.9;
        const py = yy - jump;
        const col = palette[Math.floor(h2 * palette.length)];
        ctx.fillStyle = mulHex(col, shade);
        ctx.beginPath(); ctx.ellipse(px, py + sz * 0.95, sz * 0.75, sz * 0.85, 0, Math.PI, 0); ctx.lineTo(px + sz * 0.75, py + sz * 1.9); ctx.lineTo(px - sz * 0.75, py + sz * 1.9); ctx.fill();
        // arms up when energy is high
        if (energy > 0.25 && h3 < energy) {
          ctx.strokeStyle = mulHex(skin[Math.floor(h3 * 97) % skin.length], shade);
          ctx.lineWidth = sz * 0.28; ctx.lineCap = 'round';
          const wave = Math.sin(t * 9 + h1 * 30) * sz * 0.35;
          ctx.beginPath(); ctx.moveTo(px - sz * 0.55, py + sz * 0.7); ctx.lineTo(px - sz * 0.9 + wave, py - sz * 0.9);
          ctx.moveTo(px + sz * 0.55, py + sz * 0.7); ctx.lineTo(px + sz * 0.9 + wave, py - sz * 0.9); ctx.stroke();
        }
        ctx.fillStyle = mulHex(skin[Math.floor(h1 * 131) % skin.length], shade);
        ctx.beginPath(); ctx.arc(px, py, sz * 0.5, 0, Math.PI * 2); ctx.fill();
        if (scarves && h3 > 1 - scarves) {
          ctx.fillStyle = mulHex(palette[Math.floor(h1 * 53) % palette.length], shade * 1.1);
          const sw = Math.sin(t * 6 + h2 * 9) * sz * 0.6;
          ctx.fillRect(px - sz * 1.4 + sw, py - sz * 1.6, sz * 2.8, sz * 0.45);
        }
        if (phones && h1 > 1 - phones) {
          const tw = 0.6 + 0.4 * Math.sin(t * 2 + h3 * 40);
          L.glow(ctx, px + sz * 0.6, py - sz * 0.9, sz * 1.6, '#FFF3C8', 0.55 * tw);
          ctx.fillStyle = `rgba(255,250,225,${0.9 * tw})`; ctx.fillRect(px + sz * 0.45, py - sz * 1.2, sz * 0.3, sz * 0.5);
        }
      }
    }
    if (flashes > 0) L.flashes(ctx, { x0, x1, y0, y1, t, rate: flashes, seed: seed + 99, size: size1 });
  };
  // camera flashes: a deterministic sparkle field, each flash lives ~1/12 s
  L.flashes = (ctx, { x0, x1, y0, y1, t, rate = 1, seed = 1, size = 20 }) => {
    const slot = Math.floor(t * 12);
    const n = Math.round(rate * ((x1 - x0) * (y1 - y0)) / 40000);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      if (H(seed, slot, i) > 0.5) continue;
      const fx = lerp(x0, x1, H(seed, slot, i, 1)), fy = lerp(y0, y1, H(seed, slot, i, 2));
      const r = size * (0.5 + H(seed, slot, i, 3));
      L.glow(ctx, fx, fy, r * 1.8, '#FFFFFF', 0.9);
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(fx, fy, r * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
  function mulHex(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  L.mulHex = mulHex;

  // ---------- an aerial stadium bowl (three-quarter top view), drawn as rings of speckled fans ----------
  // o: { cx, cy, rx, ry, standCol, roofCol, palette, pitch, lights (0..1 per tower array), seed, sevenAt (0..1 reveal) }
  L.bowl = (ctx, o) => {
    const { cx, cy, rx, ry, seed = 3 } = o;
    const depth = o.depth || 0.55; // how wide the stands ring is
    // outer shell / roof
    ctx.fillStyle = o.shell || '#1A1A24';
    ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.12, rx * 1.08, ry * 1.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.roofCol || '#2B2B3A';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2); ctx.fill();
    // stands (rings of fans)
    const rings = 26;
    for (let r = 0; r < rings; r++) {
      const u = r / (rings - 1);
      const k = lerp(1, 1 - depth, u);
      const n = Math.round(lerp(260, 140, u));
      const bright = o.night ? lerp(0.45, 0.85, u) : lerp(0.7, 1.05, u);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + H(seed, r) * 0.3;
        const px = cx + Math.cos(a) * rx * k, py = cy + Math.sin(a) * ry * k;
        let col = o.palette[Math.floor(H(seed, r, i) * o.palette.length)];
        if (o.seven && o.seven(px, py)) col = o.sevenCol;
        ctx.fillStyle = mulHex(col, bright);
        ctx.fillRect(px - 3.2, py - 2.6, 6.4, 5.2);
      }
    }
    // pitch
    const prx = rx * (1 - depth) * 0.86, pry = ry * (1 - depth) * 0.82;
    ctx.fillStyle = o.pitch || '#2F8A4A';
    ctx.beginPath(); ctx.ellipse(cx, cy, prx * 1.08, pry * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - prx * 0.82, cy - pry * 0.78, prx * 1.64, pry * 1.56); ctx.clip();
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'; ctx.fillRect(cx - prx * 0.82 + (i * prx * 1.64) / 10, cy - pry, (prx * 1.64) / 10, pry * 2); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    ctx.strokeRect(cx - prx * 0.82, cy - pry * 0.78, prx * 1.64, pry * 1.56);
    ctx.beginPath(); ctx.moveTo(cx, cy - pry * 0.78); ctx.lineTo(cx, cy + pry * 0.78); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, prx * 0.16, pry * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
    for (const sd of [-1, 1]) ctx.strokeRect(cx + sd * prx * 0.82 - (sd > 0 ? prx * 0.26 : 0), cy - pry * 0.36, prx * 0.26, pry * 0.72);
    return { prx, pry };
  };

  // ---------- rain: streaks that fall with t ----------
  L.rain = (ctx, t, { n = 160, seed = 5, color = 'rgba(200,215,255,0.35)', len = 60, speed = 2600, slant = 0.18, x0 = -200, x1 = G.W + 200, y0 = -200, y1 = G.H + 200, lw = 2 } = {}) => {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    const span = y1 - y0;
    for (let i = 0; i < n; i++) {
      const sp = speed * (0.7 + H(seed, i) * 0.6);
      const yy = y0 + ((H(seed, i, 1) * span + t * sp) % span);
      const xx = lerp(x0, x1, H(seed, i, 2)) + (yy - y0) * slant;
      const l = len * (0.6 + H(seed, i, 3) * 0.8);
      ctx.moveTo(xx, yy); ctx.lineTo(xx - l * slant, yy - l);
    }
    ctx.stroke(); ctx.restore();
  };

  // ---------- floodlight tower (a bank of lamps on a mast), with an optional light cone ----------
  L.floodlight = (ctx, x, y, s, on, { cone = true, aim = 0.4, color = '#E9F1FF', seed = 1 } = {}) => {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#0E1020';
    ctx.fillRect(-6 * s, 0, 12 * s, 900 * s);
    ctx.fillStyle = '#222538'; ctx.fillRect(-60 * s, -40 * s, 120 * s, 60 * s);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      const lx = (-48 + c * 24) * s, ly = (-30 + r * 18) * s;
      ctx.fillStyle = on > 0.05 ? `rgba(255,255,245,${0.35 + 0.65 * on})` : '#3A3D52';
      ctx.fillRect(lx - 8 * s, ly - 6 * s, 16 * s, 12 * s);
    }
    if (on > 0.02) {
      L.glow(ctx, 0, -10 * s, 260 * s, color, 0.9 * on);
      if (cone) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.rotate(aim);
        const g = ctx.createLinearGradient(0, 0, 0, 1800 * s);
        g.addColorStop(0, L.rgba(color, 0.22 * on)); g.addColorStop(1, L.rgba(color, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-50 * s, 0); ctx.lineTo(50 * s, 0); ctx.lineTo(520 * s, 1800 * s); ctx.lineTo(-520 * s, 1800 * s); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  };

  // ---------- impact sunburst (drawn BEHIND the characters) ----------
  L.burst = (ctx, x, y, t, t0, { colors = ['#FFE7A3', '#FFFFFF'], n = 22, r = 1500, alpha = 0.55 } = {}) => {
    const a = t - t0; if (a < 0 || a > 1.2) return;
    const k = Math.exp(-a * 3);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a * 0.6); ctx.globalAlpha = alpha * k; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI / n) * 0.7;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); ctx.fill();
    }
    ctx.restore();
  };

  // ---------- speed lines (tracking shots) ----------
  L.speedLines = (ctx, t, { n = 26, seed = 4, color = 'rgba(255,255,255,0.25)', dir = -1, speed = 3000, y0 = 0, y1 = G.H } = {}) => {
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const yy = lerp(y0, y1, H(seed, i));
      const l = 120 + H(seed, i, 1) * 260;
      const span = G.W + 800;
      const xx = ((H(seed, i, 2) * span + t * speed * (0.6 + H(seed, i, 3))) % span) - 400;
      const X = dir < 0 ? G.W - xx : xx;
      ctx.lineWidth = 2 + H(seed, i, 4) * 4;
      ctx.beginPath(); ctx.moveTo(X, yy); ctx.lineTo(X - dir * l, yy); ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- a goal net seen from the side/front ----------
  L.goal = (ctx, x, y, w, h, { bulge = 0, bx = 0.5, by = 0.5, seed = 2 } = {}) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    const cols = 16, rows = 10;
    const pt = (i, j) => {
      const u = i / cols, v = j / rows;
      const d = Math.exp(-((u - bx) ** 2 + (v - by) ** 2) * 9) * bulge;
      return [x + u * w + d * 40, y + v * h + d * 10];
    };
    for (let i = 0; i <= cols; i++) { ctx.beginPath(); for (let j = 0; j <= rows; j++) { const [px, py] = pt(i, j); j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    for (let j = 0; j <= rows; j++) { ctx.beginPath(); for (let i = 0; i <= cols; i++) { const [px, py] = pt(i, j); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    ctx.restore();
    // posts
    G.rrect(ctx, x - 10, y - 12, w + 20, 18, 6, { fill: '#F7F7F2', lw: 3.5, seed: seed + 1, amp: 0.5 });
    G.rrect(ctx, x - 10, y - 12, 18, h + 12, 6, { fill: '#F7F7F2', lw: 3.5, seed: seed + 2, amp: 0.5 });
    G.rrect(ctx, x + w - 8, y - 12, 18, h + 12, 6, { fill: '#F7F7F2', lw: 3.5, seed: seed + 3, amp: 0.5 });
  };

  // ---------- gulls ----------
  L.gull = (ctx, x, y, s, flap) => {
    const w = Math.sin(flap) * 0.6;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = '#2A1830'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-26, -10 * w); ctx.quadraticCurveTo(-12, -14 - 8 * w, 0, 0); ctx.quadraticCurveTo(12, -14 - 8 * w, 26, -10 * w); ctx.stroke();
    ctx.restore();
  };

  globalThis.L = L;
})();
