// THE SCENE LIBRARY: ten locations, each drawn in code as three depth layers (far / mid / front)
// so the camera can move with parallax. A location is a pure function of (t, options).
//   LOC[name] = { ground, heroX, far(ctx, t, o), mid(ctx, t, o), front(ctx, t, o), key: [x, y] }
//   o = { time: 'day'|'sunset'|'night'|'dawn', energy 0..1, accentT, accent, u (0..1 through the shot), desk }
(function () {
  const U = globalThis.U, G = globalThis.G, L = globalThis.L, Studio = globalThis.Studio;
  const { clamp, lerp, ease } = U;
  const W = G.W, H = G.H;
  const HS = (...a) => U.hash(...a);
  const LOC = {};

  // ---------------------------------------------------------------- skies
  const SKY = {
    day: [[0, '#2F6FC4'], [0.55, '#7DB8EE'], [1, '#DCEFFB']],
    sunset: [[0, '#170F38'], [0.32, '#4E2468'], [0.55, '#B8456E'], [0.72, '#EE8A4C'], [0.85, '#FFC979']],
    night: [[0, '#04061A'], [0.55, '#101838'], [1, '#26244E']],
    dawn: [[0, '#1B2756'], [0.42, '#5E4F93'], [0.72, '#EE9A78'], [1, '#FFD9A6']],
  };
  // light that falls on the hero and the set, per time of day (multiply grade)
  const GRADE = {
    day: ['rgba(255,252,246,1)', 'rgba(185,192,214,1)'],
    sunset: ['rgba(255,238,222,1)', 'rgba(128,78,138,1)'],
    night: ['rgba(236,240,255,1)', 'rgba(98,108,160,1)'],
    dawn: ['rgba(255,240,230,1)', 'rgba(118,98,150,1)'],
  };
  const skyGlow = { day: '#FFF6D8', sunset: '#FF9F5A', night: '#BFD0FF', dawn: '#FFB98A' };
  function sky(ctx, time, horizon, t, { sunX = W * 0.68, sunY = null, stars = true, clouds = true, seed = 1 } = {}) {
    L.fill(ctx, L.vgrad(ctx, -300, horizon + 60, SKY[time] || SKY.night));
    const sy = sunY ?? (time === 'day' ? 360 : time === 'night' ? 300 : horizon - 140);
    if (time === 'night') {
      if (stars) for (let i = 0; i < 140; i++) {
        const x = HS(seed, i, 1) * W, y = HS(seed, i, 2) * horizon * 0.85, tw = 0.5 + 0.5 * Math.sin(t * (1 + HS(seed, i, 3) * 3) + i);
        ctx.fillStyle = `rgba(235,240,255,${(0.25 + 0.55 * HS(seed, i, 4)) * tw})`; ctx.fillRect(x, y, 2.2, 2.2);
      }
      L.glow(ctx, sunX, sy, 300, '#9FB4FF', 0.35);
      ctx.fillStyle = '#F4F1E2'; ctx.beginPath(); ctx.arc(sunX, sy, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(200,200,190,0.35)'; for (const [dx, dy, r] of [[-14, -8, 9], [10, 12, 7], [14, -14, 5]]) { ctx.beginPath(); ctx.arc(sunX + dx, sy + dy, r, 0, Math.PI * 2); ctx.fill(); }
    } else {
      const r = time === 'day' ? 60 : 80;
      L.glow(ctx, sunX, sy, r * 8, skyGlow[time], time === 'day' ? 0.35 : 0.55);
      L.glow(ctx, sunX, sy, r * 2.6, '#FFE6B0', 0.8);
      ctx.fillStyle = time === 'day' ? '#FFFBEA' : '#FFF0C8'; ctx.beginPath(); ctx.arc(sunX, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    if (clouds) for (let i = 0; i < 6; i++) {
      const y = horizon - 180 - i * 120 - HS(seed, i, 5) * 50, w = 300 + HS(seed, i, 6) * 460;
      const x = ((HS(seed, i, 7) * (W + w) + t * (8 + i * 3)) % (W + w)) - w / 2;
      const col = time === 'day' ? `rgba(255,255,255,${0.55 - i * 0.06})` : time === 'night' ? `rgba(120,130,190,${0.14 - i * 0.015})` : `rgba(255,${160 + i * 12},${130 + i * 8},${0.3 - i * 0.035})`;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x, y, w / 2, 14 + HS(seed, i, 8) * 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + w * 0.15, y - 14, w / 3.4, 16 + HS(seed, i, 9) * 12, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  LOC.sky = sky;
  LOC.GRADE = GRADE;

  // a city skyline (cached per time of day): `rows` rows of towers, windows lit at night
  function skyline(ctx, time, base, { seed = 3, rows = 3, scale = 1, x0 = -60, x1 = W + 60 } = {}) {
    const night = time === 'night', dusk = time === 'sunset' || time === 'dawn';
    for (let r = 0; r < rows; r++) {
      const far = rows - 1 - r; // 0 = nearest
      const shade = night ? ['#141A33', '#1C2344', '#262E55'][far] || '#2A3260' : dusk ? ['#3A2448', '#583260', '#7A4672'][far] || '#8A5480' : ['#5C6F8E', '#7D90AE', '#A2B4CC'][far] || '#B7C6D8';
      let x = x0 + HS(seed, r) * 40;
      let i = 0;
      while (x < x1) {
        const bw = (70 + HS(seed, r, i, 1) * 110) * scale, bh = (220 + HS(seed, r, i, 2) * (420 + (rows - far) * 140)) * scale * (1 - far * 0.18);
        const top = base - bh - far * 40 * scale;
        ctx.fillStyle = shade;
        ctx.fillRect(x, top, bw, base - top);
        if (HS(seed, r, i, 3) > 0.7) { ctx.fillRect(x + bw * 0.4, top - 60 * scale, 6 * scale, 60 * scale); } // antenna
        if (HS(seed, r, i, 4) > 0.75) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + bw / 2, top - bw * 0.35); ctx.lineTo(x + bw, top); ctx.fill(); }
        // windows
        const cols = Math.max(2, Math.floor(bw / (18 * scale))), wrows = Math.floor(bh / (26 * scale));
        for (let a = 0; a < wrows; a++) for (let b = 0; b < cols; b++) {
          const h = HS(seed, r, i, a, b);
          const lit = night ? h > 0.55 : dusk ? h > 0.8 : false;
          if (!lit && !(time === 'day' && h > 0.5)) continue;
          ctx.fillStyle = lit ? `rgba(255,${200 + h * 40},${120 + h * 60},${0.55 + 0.4 * h * (1 - far * 0.3)})` : `rgba(210,230,255,${0.18 * (1 - far * 0.3)})`;
          ctx.fillRect(x + (5 + b * 18) * scale, top + (14 + a * 26) * scale, 8 * scale, 12 * scale);
        }
        x += bw + (6 + HS(seed, r, i, 5) * 22) * scale;
        i++;
      }
      // haze between rows
      ctx.fillStyle = night ? 'rgba(40,50,100,0.18)' : dusk ? 'rgba(255,150,130,0.12)' : 'rgba(220,235,250,0.18)';
      ctx.fillRect(x0, base - 900 * scale, x1 - x0, 900 * scale);
    }
  }

  // ---------------------------------------------------------------- shared props
  // a desk with a laptop seen from behind, in the hero's own units (origin at the hero's feet)
  LOC.desk = (ctx, x, y, s, t) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // screen light spilling up onto the hero
    L.glow(ctx, 0, -330, 260, '#9FD4FF', 0.35);
    G.rrect(ctx, -300, -178, 600, 36, 8, { fill: '#5B3B2A', lw: 4, seed: 801, hatch: { color: 'rgba(0,0,0,0.18)', gap: 9 } });
    ctx.fillStyle = '#3E281C'; ctx.fillRect(-300, -142, 600, 200);
    G.rrect(ctx, -270, -142, 40, 200, 4, { fill: '#2E1E15', lw: 3, seed: 802 });
    G.rrect(ctx, 230, -142, 40, 200, 4, { fill: '#2E1E15', lw: 3, seed: 803 });
    // laptop lid (back)
    G.rrect(ctx, -110, -272, 220, 98, 10, { fill: '#C9CDD6', lw: 4, seed: 804, hatch: { color: 'rgba(0,0,0,0.08)', gap: 8 } });
    L.glow(ctx, 0, -224, 26, '#FFFFFF', 0.5);
    // a mug, steaming
    G.rrect(ctx, 170, -226, 46, 50, 8, { fill: '#E9E1D2', lw: 3.5, seed: 805 });
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 4;
    for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let j = 0; j < 10; j++) { const yy = -236 - j * 9, xx = 186 + k * 14 + Math.sin(t * 3 + j * 0.8 + k) * 6; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
    ctx.restore();
  };

  // ---------------------------------------------------------------- 1. city_night
  LOC.city_night = {
    ground: 1780, key: [W * 0.3, 700],
    far(ctx, t, o) {
      const hz = 1460;
      sky(ctx, o.time, hz, t, { sunX: W * 0.75, seed: 4 });
      ctx.drawImage(Studio.cache('skyline-' + o.time, (c) => skyline(c, o.time, hz + 40, { seed: 7, rows: 3 }), { variants: 1 }), 0, 0, W, H);
    },
    mid(ctx, t, o) {
      const night = o.time === 'night';
      // street
      L.fill(ctx, L.vgrad(ctx, 1500, H, [[0, night ? '#1A1C2C' : '#4E4A55'], [1, night ? '#0C0D16' : '#2E2C34']]), -400, 1500, W + 800, H);
      ctx.fillStyle = night ? 'rgba(255,220,150,0.5)' : 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 8; i++) { const x = ((i * 220 - t * 160) % (W + 220) + W + 220) % (W + 220) - 110; ctx.fillRect(x, 1620, 110, 10); }
      // light trails of passing cars
      for (let k = 0; k < 6; k++) {
        const dir = k % 2 ? 1 : -1, sp = 900 + HS(k, 1) * 700, y = 1560 + k * 16;
        const x = dir > 0 ? ((t * sp + HS(k, 2) * 3000) % (W + 1400)) - 700 : W + 700 - ((t * sp + HS(k, 2) * 3000) % (W + 1400));
        const col = dir > 0 ? '#FF4A3A' : '#FFF4D8';
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(x - dir * 520, 0, x, 0); g.addColorStop(0, L.rgba(col, 0)); g.addColorStop(1, L.rgba(col, night ? 0.85 : 0.35));
        ctx.fillStyle = g; ctx.fillRect(Math.min(x, x - dir * 520), y, 520, 6); ctx.restore();
      }
      // street lamps
      for (const lx of [110, W - 110]) {
        ctx.fillStyle = '#0D0E18'; ctx.fillRect(lx - 7, 980, 14, 560);
        ctx.fillRect(lx - (lx < W / 2 ? 0 : 90), 975, 90, 10);
        const hx = lx < W / 2 ? lx + 80 : lx - 80;
        ctx.fillStyle = night ? '#FFE9B8' : '#8A8A98'; ctx.fillRect(hx - 24, 985, 48, 14);
        if (night) { L.glow(ctx, hx, 1000, 320, '#FFD58A', 0.45); L.glow(ctx, hx, 1530, 260, '#FFC870', 0.18); }
      }
      // sidewalk
      L.fill(ctx, night ? '#22202A' : '#6B6670', -400, 1660, W + 800, 40);
      L.fill(ctx, L.vgrad(ctx, 1700, H, [[0, night ? '#2A2733' : '#7C7680'], [1, night ? '#15131C' : '#4A4650']]), -400, 1700, W + 800, H);
      // puddle reflection of the skyline glow
      if (night) L.glow(ctx, W * 0.5, 1820, 420, '#6A7BFF', 0.12);
    },
    front(ctx, t, o) {
      if (o.time !== 'night') return;
      for (let i = 0; i < 9; i++) { const x = HS(i, 31) * W, y = 1500 + HS(i, 32) * 420, r = 50 + HS(i, 33) * 80; L.glow(ctx, x + Math.sin(t * 0.4 + i) * 10, y, r, i % 3 ? '#FFC983' : '#FF6A6A', 0.16); }
    },
  };

  // ---------------------------------------------------------------- 2. office
  LOC.office = {
    ground: 1820, key: [W * 0.5, 600],
    far(ctx, t, o) {
      const night = o.time === 'night';
      L.fill(ctx, L.vgrad(ctx, 0, H, [[0, night ? '#1B2030' : '#D9D4CB'], [1, night ? '#11141E' : '#B9B2A6']]));
      // the window wall: the city outside
      ctx.save(); ctx.beginPath(); ctx.rect(70, 220, W - 140, 1080); ctx.clip();
      sky(ctx, o.time, 1200, t, { sunX: W * 0.72, seed: 9, sunY: o.time === 'day' ? 420 : null });
      ctx.drawImage(Studio.cache('skyline-office-' + o.time, (c) => skyline(c, o.time, 1320, { seed: 21, rows: 3, scale: 0.75 }), { variants: 1 }), 0, 0, W, H);
      // reflections on the glass
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (const x of [180, 560, 800]) { ctx.beginPath(); ctx.moveTo(x, 220); ctx.lineTo(x + 120, 220); ctx.lineTo(x - 140, 1300); ctx.lineTo(x - 260, 1300); ctx.fill(); }
      ctx.restore();
      // mullions
      ctx.fillStyle = night ? '#0C0E16' : '#3A3C44';
      ctx.fillRect(60, 210, W - 120, 18); ctx.fillRect(60, 1292, W - 120, 22);
      for (const x of [60, W / 2 - 9, W - 78]) ctx.fillRect(x, 210, 18, 1100);
    },
    mid(ctx, t, o) {
      const night = o.time === 'night';
      // floor
      L.fill(ctx, L.vgrad(ctx, 1310, H, [[0, night ? '#2A2422' : '#8C6E56'], [1, night ? '#15110F' : '#5A4434']]), -400, 1310, W + 800, H);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
      for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 60, 1310); ctx.lineTo(W / 2 + i * 260, H); ctx.stroke(); }
      // a tall plant and a shelf
      G.rrect(ctx, 840, 1180, 130, 150, 14, { fill: '#B5532F', lw: 4, seed: 61 });
      for (let i = 0; i < 9; i++) { const a = -1.6 + (i - 4) * 0.28 + Math.sin(t * 0.8 + i) * 0.03; G.ellipse(ctx, 905 + Math.cos(a) * 120, 1150 + Math.sin(a) * 170, 30, 70, { fill: i % 2 ? '#2F7A4A' : '#3D9158', lw: 3, seed: 62 + i }); }
      G.rrect(ctx, 80, 900, 230, 420, 8, { fill: night ? '#2A2F40' : '#6E5A4A', lw: 4, seed: 63 });
      for (let r = 0; r < 4; r++) { ctx.fillStyle = night ? '#1A1E2A' : '#4E3E32'; ctx.fillRect(90, 990 + r * 100, 210, 10); for (let b = 0; b < 6; b++) { ctx.fillStyle = ['#C0503A', '#3A6EA5', '#E2B13C', '#5B8C5A', '#8A5AA0', '#DDD3C0'][(r + b) % 6]; ctx.fillRect(100 + b * 32, 990 + r * 100 - 70 + HS(r, b) * 14, 24, 70 - HS(r, b) * 14); } }
      if (night) L.glow(ctx, W / 2, 1000, 700, '#6FA8FF', 0.12);
    },
    front() {},
  };

  // ---------------------------------------------------------------- 3. stadium
  const KITS = ['#C8102E', '#FFFFFF', '#1D1D2C', '#E8B923', '#2456A8'];
  LOC.stadium = {
    ground: 1800, key: [W * 0.5, 400],
    far(ctx, t, o) {
      const day = o.time === 'day';
      sky(ctx, o.time, 700, t, { stars: !day, clouds: day, sunX: W * 0.2, seed: 12 });
      // stand structure
      L.fill(ctx, day ? '#55607A' : '#10121E', -400, 560, W + 800, 760);
      ctx.fillStyle = day ? '#3F475C' : '#0A0B14'; ctx.fillRect(-400, 540, W + 800, 40);
      const e = clamp(o.energy + (o.accentT !== null && t >= o.accentT ? 0.5 * Math.exp(-(t - o.accentT) * 0.6) : 0));
      L.crowd(ctx, { y0: 620, y1: 1180, rows: 9, size0: 9, size1: 22, t, energy: e, seed: 5, palette: KITS, dark: day ? 0 : 0.25, flashes: day ? 0 : 0.4 + e, phones: day ? 0 : 0.06, scarves: 0.15 });
      for (const [x, aim] of [[70, 0.45], [W - 70, -0.45]]) L.floodlight(ctx, x, 380, 0.9, 1, { aim });
    },
    mid(ctx, t, o) {
      // advertising band (plain light panels) and the pitch
      L.fill(ctx, L.vgrad(ctx, 1230, 1290, [[0, '#1B2A55'], [1, '#0F1A3A']]), -400, 1230, W + 800, 60);
      for (let i = 0; i < 6; i++) { const x = ((i * 260 - t * 40) % 1560 + 1560) % 1560 - 240; ctx.fillStyle = ['#F2C94C', '#3BB2E6', '#E8505B'][i % 3]; ctx.globalAlpha = 0.55; ctx.fillRect(x, 1244, 200, 32); ctx.globalAlpha = 1; }
      L.fill(ctx, L.vgrad(ctx, 1290, H, [[0, '#2E8A4C'], [1, '#1D6636']]), -400, 1290, W + 800, H);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; const y0 = 1290 + i * 110 * (1 + i * 0.25); ctx.fillRect(-400, y0, W + 800, 55 * (1 + i * 0.3)); }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-400, 1470); ctx.lineTo(W + 400, 1470); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(W / 2, 1470, 330, 90, 0, 0, Math.PI * 2); ctx.stroke();
      L.glow(ctx, W / 2, 1500, 700, '#DDEBFF', 0.1);
    },
    front() {},
  };

  // ---------------------------------------------------------------- 4. sunset (the sea)
  LOC.sunset = {
    ground: 1800, key: [W * 0.66, 1050],
    far(ctx, t, o) {
      const hz = 1180, time = o.time;
      sky(ctx, time, hz, t, { sunX: W * 0.66, sunY: time === 'day' ? 420 : time === 'night' ? 360 : 1080, seed: 2 });
      // island silhouette
      ctx.fillStyle = time === 'day' ? '#4E7A6A' : time === 'night' ? '#0D1022' : '#3A1E3E';
      ctx.beginPath(); ctx.moveTo(-60, hz); ctx.bezierCurveTo(60, 980, 200, 940, 300, 1010); ctx.bezierCurveTo(360, 1050, 420, 1090, 520, hz); ctx.fill();
      // sea
      const sea = { day: [[0, '#3C86C8'], [1, '#1D4E86']], sunset: [[0, '#E2875A'], [0.25, '#8C3E6A'], [1, '#2A1840']], night: [[0, '#1C2550'], [1, '#080B1C']], dawn: [[0, '#E9A486'], [0.3, '#6A5390'], [1, '#22204A']] }[time];
      L.fill(ctx, L.vgrad(ctx, hz, 1650, sea), -400, hz, W + 800, 500);
      // glitter under the sun
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 70; i++) {
        const y = hz + 10 + HS(i, 1) ** 1.6 * 440, spread = 40 + (y - hz) * 0.5, x = W * 0.66 + (HS(i, 2) - 0.5) * spread * 2;
        const a = Math.max(0, Math.sin(t * (2 + HS(i, 3) * 3) + i)) * (time === 'night' ? 0.3 : 0.7);
        ctx.fillStyle = `rgba(255,236,190,${a})`; ctx.fillRect(x, y, 16 + HS(i, 4) * 30, 3);
      }
      ctx.restore();
      // gulls
      for (let i = 0; i < 3; i++) if (time !== 'night') L.gull(ctx, ((t * (40 + i * 12) + i * 300) % (W + 200)) - 100, 600 + i * 90 + Math.sin(t + i) * 20, 0.8 - i * 0.15, Math.sin(t * 6 + i));
    },
    mid(ctx, t, o) {
      // waves washing onto the sand
      const time = o.time;
      L.fill(ctx, L.vgrad(ctx, 1600, H, [[0, time === 'night' ? '#3A3450' : '#E3B27E'], [1, time === 'night' ? '#1E1A2C' : '#B07A52']]), -400, 1600, W + 800, H);
      const wash = 1600 + Math.sin(t * 0.9) * 22;
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.moveTo(-400, wash); for (let x = -400; x <= W + 400; x += 40) ctx.lineTo(x, wash + Math.sin(x * 0.02 + t * 2) * 8); ctx.lineTo(W + 400, wash - 30); ctx.lineTo(-400, wash - 30); ctx.fill();
    },
    front(ctx, t) {
      for (let i = 0; i < 7; i++) { const x = HS(i, 41) * W, y = 1840 + HS(i, 42) * 80; ctx.strokeStyle = '#6F5A3A'; ctx.lineWidth = 5; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 8, y); ctx.quadraticCurveTo(x + k * 14, y - 40, x + k * 22 + Math.sin(t * 2 + i) * 6, y - 70); ctx.stroke(); } }
    },
  };

  // ---------------------------------------------------------------- 5. showroom
  function car(ctx, x, y, s, { color = '#C3141E', seed = 1 } = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 4, 470, 34, 0, 0, Math.PI * 2); ctx.fill();
    // body
    G.shape(ctx, [[-450, -40], [-440, -110], [-330, -140], [-180, -150], [-90, -238], [120, -242], [250, -160], [420, -130], [458, -80], [452, -36], [-450, -36]], { fill: color, lw: 5, seed: seed + 1, hatch: { color: 'rgba(0,0,0,0.12)', gap: 10 } });
    // windows
    G.shape(ctx, [[-70, -224], [110, -228], [220, -158], [-150, -152]], { fill: '#1A2433', lw: 4, seed: seed + 2 });
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(-40, -220); ctx.lineTo(20, -222); ctx.lineTo(-60, -156); ctx.lineTo(-120, -154); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(40, -226, 14, 72);
    // highlight + side intake
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-420, -112); ctx.lineTo(-180, -146); ctx.lineTo(240, -152); ctx.lineTo(420, -126); ctx.stroke();
    G.shape(ctx, [[120, -110], [230, -110], [200, -70], [140, -70]], { fill: '#111', lw: 3, seed: seed + 3 });
    // lights
    ctx.fillStyle = '#FFF3D0'; ctx.fillRect(400, -118, 50, 14); ctx.fillStyle = '#FF3030'; ctx.fillRect(-448, -104, 30, 14);
    // wheels
    for (const wx of [-290, 290]) {
      G.ellipse(ctx, wx, -40, 78, 78, { fill: '#121214', lw: 5, seed: seed + wx });
      G.ellipse(ctx, wx, -40, 48, 48, { fill: '#9A9DA6', lw: 4, seed: seed + wx + 1 });
      ctx.strokeStyle = '#4A4D56'; ctx.lineWidth = 7; for (let k = 0; k < 5; k++) { const a = k * 1.2566; ctx.beginPath(); ctx.moveTo(wx, -40); ctx.lineTo(wx + Math.cos(a) * 44, -40 + Math.sin(a) * 44); ctx.stroke(); }
    }
    ctx.restore();
  }
  LOC.car = car;
  LOC.showroom = {
    ground: 1830, key: [W * 0.5, 200],
    far(ctx, t, o) {
      L.fill(ctx, L.vgrad(ctx, 0, 1400, [[0, '#07080D'], [1, '#191B26']]));
      // wall light strips
      for (let i = 0; i < 7; i++) { const x = 40 + i * 170; ctx.fillStyle = 'rgba(210,225,255,0.10)'; ctx.fillRect(x, 300, 10, 980); L.glow(ctx, x + 5, 800, 160, '#B8CCFF', 0.08); }
      // ceiling spots with beams
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [x, k] of [[W * 0.22, 0], [W * 0.5, 1], [W * 0.78, 2]]) {
        const sway = Math.sin(t * 0.6 + k * 2) * 0.05;
        ctx.save(); ctx.translate(x, 80); ctx.rotate(sway);
        const g = ctx.createLinearGradient(0, 0, 0, 1500); g.addColorStop(0, 'rgba(255,248,230,0.32)'); g.addColorStop(1, 'rgba(255,248,230,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.lineTo(300, 1500); ctx.lineTo(-300, 1500); ctx.fill(); ctx.restore();
        L.glow(ctx, x, 80, 90, '#FFF4DA', 0.9);
      }
      ctx.restore();
    },
    mid(ctx, t, o) {
      // glossy floor + the car with its reflection
      L.fill(ctx, L.vgrad(ctx, 1380, H, [[0, '#23252F'], [1, '#0B0C10']]), -400, 1380, W + 800, H);
      const cx = W * 0.5, cy = 1470, cs = 1.05;
      ctx.save(); ctx.globalAlpha = 0.22; ctx.translate(0, cy * 2 + 10); ctx.scale(1, -1); car(ctx, cx, cy, cs, { color: o.carColor || '#C3141E', seed: 70 }); ctx.restore();
      L.fill(ctx, L.vgrad(ctx, 1480, 1900, [[0, 'rgba(11,12,16,0)'], [1, 'rgba(11,12,16,0.95)']]), -400, 1480, W + 800, 440);
      car(ctx, cx, cy, cs, { color: o.carColor || '#C3141E', seed: 70 });
      L.glow(ctx, cx, 1300, 600, '#FFE9C4', 0.1);
    },
    front() {},
  };

  // ---------------------------------------------------------------- 6. yacht
  LOC.yacht = {
    ground: 1840, key: [W * 0.7, 900],
    far(ctx, t, o) {
      const hz = 1120, time = o.time;
      sky(ctx, time, hz, t, { sunX: W * 0.7, sunY: time === 'day' ? 380 : time === 'night' ? 330 : 1030, seed: 6 });
      // distant coast with a few lights
      ctx.fillStyle = time === 'day' ? '#6C8A9A' : time === 'night' ? '#0E1124' : '#4A2A50';
      ctx.beginPath(); ctx.moveTo(-60, hz); for (let x = -60; x <= W + 60; x += 60) ctx.lineTo(x, hz - 30 - Math.abs(Math.sin(x * 0.007)) * 50 - HS(Math.round(x), 4) * 12); ctx.lineTo(W + 60, hz); ctx.fill();
      const sea = { day: [[0, '#2E7CC0'], [1, '#164B82']], sunset: [[0, '#E08C5E'], [0.3, '#8A3E6C'], [1, '#2A1840']], night: [[0, '#18214A'], [1, '#070A18']], dawn: [[0, '#E6A386'], [0.35, '#6A5490'], [1, '#221F48']] }[time];
      L.fill(ctx, L.vgrad(ctx, hz, 1500, sea), -400, hz, W + 800, 500);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 60; i++) { const y = hz + 8 + HS(i, 11) ** 1.5 * 360, x = W * 0.7 + (HS(i, 12) - 0.5) * (60 + (y - hz) * 1.1); const a = Math.max(0, Math.sin(t * (2 + HS(i, 13) * 3) + i)) * 0.6; ctx.fillStyle = `rgba(255,236,196,${a})`; ctx.fillRect(x, y, 14 + HS(i, 14) * 26, 3); }
      ctx.restore();
    },
    mid(ctx, t, o) {
      // the deck gently rolls
      const roll = Math.sin(t * 0.9) * 0.012;
      ctx.save(); ctx.translate(W / 2, 1500); ctx.rotate(roll); ctx.translate(-W / 2, -1500);
      // railing
      ctx.strokeStyle = '#F2F2EE'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-200, 1300); ctx.lineTo(W + 200, 1300); ctx.stroke();
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-200, 1380); ctx.lineTo(W + 200, 1380); ctx.stroke();
      for (let x = -160; x < W + 200; x += 120) { ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, 1300); ctx.lineTo(x, 1470); ctx.stroke(); }
      // hull edge + teak deck
      L.fill(ctx, '#F4F3EE', -400, 1460, W + 800, 40);
      L.fill(ctx, L.vgrad(ctx, 1500, H, [[0, '#B98552'], [1, '#7A5232']]), -400, 1500, W + 800, H);
      ctx.strokeStyle = 'rgba(40,24,12,0.45)'; ctx.lineWidth = 3;
      for (let i = -10; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 70, 1500); ctx.lineTo(W / 2 + i * 300, H + 200); ctx.stroke(); }
      ctx.restore();
    },
    front(ctx, t) {
      // a champagne bucket on the right edge
      G.rrect(ctx, W - 190, 1700, 120, 120, 14, { fill: '#C9CCD3', lw: 4, seed: 91 });
      G.rrect(ctx, W - 160, 1560, 30, 150, 8, { fill: '#2D5A3A', lw: 3.5, seed: 92 });
      G.rrect(ctx, W - 118, 1590, 30, 120, 8, { fill: '#2D5A3A', lw: 3.5, seed: 93 });
      G.rrect(ctx, W - 160, 1548, 30, 22, 4, { fill: '#E2C04A', lw: 3, seed: 94 });
    },
  };

  // ---------------------------------------------------------------- 7. stage (concert)
  LOC.stage = {
    ground: 1440, key: [W * 0.5, 200],
    far(ctx, t, o) {
      L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#05040C'], [1, '#120A22']]));
      // LED wall: slow colour waves
      const e = o.energy;
      for (let r = 0; r < 14; r++) for (let c = 0; c < 10; c++) {
        const x = 90 + c * 90, y = 260 + r * 62, v = 0.5 + 0.5 * Math.sin(t * 1.6 + c * 0.5 - r * 0.35);
        const hue = (t * 30 + c * 12 + r * 6) % 360;
        ctx.fillStyle = `hsla(${hue},85%,${30 + 30 * v}%,${0.35 + 0.4 * e})`; ctx.fillRect(x, y, 84, 56);
      }
      L.glow(ctx, W / 2, 700, 700, '#8A5BFF', 0.25 + 0.2 * e);
      // truss
      ctx.strokeStyle = '#2A2A36'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-100, 200); ctx.lineTo(W + 100, 200); ctx.stroke();
      for (let x = -80; x < W + 100; x += 40) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 186); ctx.lineTo(x + 40, 214); ctx.stroke(); }
      // moving beams
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 6; k++) {
        const x = 90 + k * 180, a = Math.sin(t * (0.8 + k * 0.13) + k) * 0.5;
        const col = ['#FF4FA3', '#4FC3FF', '#FFE14F'][k % 3];
        ctx.save(); ctx.translate(x, 210); ctx.rotate(a);
        const g = ctx.createLinearGradient(0, 0, 0, 1400); g.addColorStop(0, L.rgba(col, 0.32 + 0.2 * e)); g.addColorStop(1, L.rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(160, 1400); ctx.lineTo(-160, 1400); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    },
    mid(ctx, t) {
      // the stage deck and its glowing edge
      L.fill(ctx, L.vgrad(ctx, 1300, 1500, [[0, '#1A1626'], [1, '#0B0912']]), -400, 1300, W + 800, 200);
      ctx.fillStyle = '#FFD27A'; ctx.globalAlpha = 0.75; ctx.fillRect(-400, 1490, W + 800, 8); ctx.globalAlpha = 1;
      L.fill(ctx, '#07060C', -400, 1498, W + 800, H);
      // smoke
      for (let i = 0; i < 6; i++) L.glow(ctx, ((i * 260 + t * 30) % (W + 400)) - 200, 1380 + Math.sin(t * 0.5 + i) * 20, 260, '#B9A8FF', 0.08);
    },
    front(ctx, t, o) {
      const e = clamp(o.energy + (o.accentT !== null && t >= o.accentT ? 0.5 * Math.exp(-(t - o.accentT) * 0.5) : 0));
      L.crowd(ctx, { y0: 1560, y1: 1830, rows: 4, size0: 26, size1: 48, t, energy: 0.3 + e * 0.7, seed: 17, palette: ['#14121C', '#1C1826', '#241E30'], skin: ['#2A2232', '#30283A', '#221C2A'], phones: 0.12 + 0.1 * e, flashes: 0 });
    },
  };

  // ---------------------------------------------------------------- 8. chart (growth)
  LOC.chart = {
    ground: 1840, heroX: W * 0.28, key: [W * 0.8, 400],
    far(ctx, t, o) {
      L.fill(ctx, L.vgrad(ctx, 0, H, [[0, '#0A0F2A'], [0.6, '#1A1446'], [1, '#2A0F3A']]));
      // perspective grid floor + faint vertical grid
      ctx.strokeStyle = 'rgba(120,160,255,0.16)'; ctx.lineWidth = 2;
      for (let x = 0; x <= W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1400); ctx.stroke(); }
      for (let y = 0; y <= 1400; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 40, 1400); ctx.lineTo(W / 2 + i * 260, H); ctx.stroke(); }
      for (let k = 0; k < 8; k++) { const y = 1400 + (k * k) * 9; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      L.glow(ctx, W * 0.75, 500, 700, '#5A7BFF', 0.18);
    },
    mid(ctx, t, o) {
      // bars rise through the shot; at the accent they jump to the top
      const n = 7, x0 = W * 0.42, x1 = W - 60, base = 1360, top = 380;
      const grow = ease.outCubic(clamp(o.u * 1.15));
      const jump = o.accentT !== null && t >= o.accentT ? ease.outBack(clamp((t - o.accentT) / 0.5)) : 0;
      const bw = (x1 - x0) / n * 0.62;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const target = 0.12 + 0.12 * i + (i === n - 1 ? 0.12 : 0) + HS(i, 51) * 0.05;
        const hgt = (base - top) * Math.min(1, target * (0.25 + 0.6 * grow) + jump * target * 0.35);
        const x = x0 + (i + 0.5) * (x1 - x0) / n;
        const g = ctx.createLinearGradient(0, base - hgt, 0, base);
        g.addColorStop(0, i === n - 1 ? '#7CFFB2' : '#5FB4FF'); g.addColorStop(1, i === n - 1 ? '#1E8A5A' : '#2A3D9A');
        ctx.fillStyle = g; ctx.fillRect(x - bw / 2, base - hgt, bw, hgt);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - bw / 2, base - hgt, bw, 6);
        pts.push([x, base - hgt - 40]);
      }
      // the growth line with a glowing head
      ctx.save(); ctx.strokeStyle = '#FFE38A'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.shadowColor = '#FFD25A'; ctx.shadowBlur = 24;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
      const [hx, hy] = pts[pts.length - 1];
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.9); ctx.fillStyle = '#FFE38A'; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-14, -24); ctx.lineTo(-14, 24); ctx.fill(); ctx.restore();
      L.glow(ctx, hx, hy, 120 + 120 * jump, '#FFE38A', 0.6);
      // rising sparkles / coins
      for (let i = 0; i < 26; i++) {
        const sp = 60 + HS(i, 61) * 120, y = base - ((t * sp + HS(i, 62) * 1200) % 1200), x = x0 + HS(i, 63) * (x1 - x0);
        const r = 8 + HS(i, 64) * 10;
        ctx.fillStyle = i % 3 ? 'rgba(255,215,90,0.75)' : 'rgba(140,255,190,0.6)';
        ctx.beginPath(); ctx.ellipse(x, y, r * Math.abs(Math.cos(t * 3 + i)) + 2, r, 0, 0, Math.PI * 2); ctx.fill();
      }
      L.fill(ctx, L.vgrad(ctx, 1360, H, [[0, 'rgba(20,10,40,0.0)'], [1, 'rgba(10,6,24,0.9)']]), -400, 1360, W + 800, H);
    },
    front() {},
  };

  // ---------------------------------------------------------------- 9. mountain
  function ranges(ctx, time) {
    const cols = { day: ['#8EA6C8', '#6A84AE', '#4A6290'], sunset: ['#B0628A', '#7A3E70', '#4A2650'], night: ['#28305A', '#1A2046', '#10142E'], dawn: ['#A88AB8', '#76649C', '#4C4078'] }[time];
    [[900, 0.8, 1], [1080, 1, 2], [1260, 1.25, 3]].forEach(([base, amp, k], i) => {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.moveTo(-100, H);
      for (let x = -100; x <= W + 100; x += 30) {
        const y = base - amp * (180 * Math.abs(Math.sin(x * 0.004 + k * 1.7)) + 90 * Math.abs(Math.sin(x * 0.011 + k)) + HS(k, Math.round(x / 30)) * 20);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 100, H); ctx.fill();
      // snow caps on the far range
      if (i === 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let x = 0; x < W; x += 30) { const y = base - amp * (180 * Math.abs(Math.sin(x * 0.004 + 1.7)) + 90 * Math.abs(Math.sin(x * 0.011 + 1))); if (y < base - 200) ctx.fillRect(x, y, 30, 18); } }
    });
  }
  LOC.mountain = {
    ground: 1700, key: [W * 0.7, 880],
    far(ctx, t, o) {
      sky(ctx, o.time, 1100, t, { sunX: W * 0.7, sunY: o.time === 'day' ? 380 : o.time === 'night' ? 340 : 880, seed: 8 });
      ctx.drawImage(Studio.cache('ranges-' + o.time, (c) => ranges(c, o.time), { variants: 1 }), 0, 0, W, H);
      // a sea of clouds drifting below the summit
      for (let i = 0; i < 12; i++) { const x = ((i * 180 + t * 18) % (W + 400)) - 200, y = 1330 + HS(i, 71) * 120; L.glow(ctx, x, y, 240, o.time === 'night' ? '#7A86C0' : '#FFF1E6', 0.35); }
    },
    mid(ctx, t, o) {
      // the summit rock
      const rock = { day: '#5D5A62', sunset: '#4A2E44', night: '#1A1A2C', dawn: '#4C3E58' }[o.time];
      G.shape(ctx, [[-200, H + 100], [-200, 1760], [120, 1660], [340, 1600], [520, 1580], [720, 1610], [920, 1680], [W + 200, 1760], [W + 200, H + 100]], { fill: rock, lw: 5, seed: 81, hatch: { color: 'rgba(0,0,0,0.2)', gap: 12 } });
      // a small flag on the top
      ctx.strokeStyle = '#2A2420'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(820, 1650); ctx.lineTo(820, 1380); ctx.stroke();
      ctx.fillStyle = '#E84A3A'; ctx.beginPath(); ctx.moveTo(820, 1385); for (let k = 0; k <= 10; k++) ctx.lineTo(820 + k * 14, 1400 + Math.sin(t * 6 - k * 0.6) * 8 * (k / 10)); ctx.lineTo(960, 1460); for (let k = 10; k >= 0; k--) ctx.lineTo(820 + k * 14, 1470 + Math.sin(t * 6 - k * 0.6) * 8 * (k / 10)); ctx.fill();
    },
    front(ctx, t) {
      // wind-blown snow
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 60; i++) { const x = ((HS(i, 91) * W + t * (120 + HS(i, 92) * 200)) % (W + 40)) - 20, y = ((HS(i, 93) * H + t * 60) % H); ctx.fillRect(x, y, 3, 3); }
    },
  };

  // ---------------------------------------------------------------- 10. room (humble beginnings)
  LOC.room = {
    ground: 1820, key: [W * 0.75, 620],
    far(ctx, t, o) {
      const night = o.time === 'night' || o.time === 'dawn';
      L.fill(ctx, L.vgrad(ctx, 0, H, [[0, night ? '#1A2140' : '#B8B2A2'], [1, night ? '#10142A' : '#8E8676']]));
      // the window with the moon (or the sun) and a few city lights
      ctx.save(); ctx.beginPath(); ctx.rect(560, 360, 420, 560); ctx.clip();
      sky(ctx, o.time, 920, t, { sunX: 850, sunY: 520, clouds: false, seed: 14 });
      ctx.drawImage(Studio.cache('skyline-room-' + o.time, (c) => skyline(c, o.time, 960, { seed: 33, rows: 2, scale: 0.5, x0: 540, x1: 1000 }), { variants: 1 }), 0, 0, W, H);
      ctx.restore();
      G.rrect(ctx, 548, 348, 444, 584, 6, { stroke: '#2C2230', lw: 16, seed: 141 });
      ctx.fillStyle = '#2C2230'; ctx.fillRect(762, 360, 14, 560); ctx.fillRect(560, 630, 420, 12);
      // curtains
      for (const [x, sd] of [[520, -1], [990, 1]]) { G.shape(ctx, [[x, 320], [x + sd * 80, 320], [x + sd * 70 + Math.sin(t * 0.7) * 6, 980], [x - sd * 10, 990]], { fill: '#6B3A4E', lw: 4, seed: 142 + sd, hatch: { color: 'rgba(0,0,0,0.2)', gap: 9 } }); }
      // posters on the wall (shapes only, no words)
      G.rrect(ctx, 90, 420, 230, 320, 6, { fill: '#E2B13C', lw: 4, seed: 143 }); G.star(ctx, 205, 560, 70, { fill: '#C0503A', seed: 144 });
      G.rrect(ctx, 120, 790, 170, 200, 6, { fill: '#3A6EA5', lw: 4, seed: 145 }); ctx.strokeStyle = '#F4F0E4'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(140, 950); ctx.lineTo(190, 880); ctx.lineTo(230, 910); ctx.lineTo(270, 820); ctx.stroke();
    },
    mid(ctx, t, o) {
      const night = o.time === 'night' || o.time === 'dawn';
      L.fill(ctx, L.vgrad(ctx, 1320, H, [[0, night ? '#2A2030' : '#7A6450'], [1, night ? '#140F18' : '#4E3E32']]), -400, 1320, W + 800, H);
      // bed corner on the left
      G.rrect(ctx, -80, 1220, 300, 300, 16, { fill: '#3E4A72', lw: 4, seed: 146, hatch: { color: 'rgba(255,255,255,0.08)', gap: 10 } });
      G.rrect(ctx, -60, 1170, 220, 90, 30, { fill: '#E9E1D2', lw: 4, seed: 147 });
      // a desk lamp: a warm pool of light
      ctx.strokeStyle = '#1E1A22'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(880, 1350); ctx.lineTo(840, 1150); ctx.lineTo(760, 1100); ctx.stroke();
      G.shape(ctx, [[720, 1080], [800, 1060], [790, 1130], [730, 1140]], { fill: '#E2B13C', lw: 4, seed: 148 });
      if (night) { L.glow(ctx, 760, 1180, 520, '#FFC46A', 0.35); }
    },
    front() {},
  };

  LOC.names = ['city_night', 'office', 'stadium', 'sunset', 'showroom', 'yacht', 'stage', 'chart', 'mountain', 'room'];
  globalThis.LOC = LOC;
})();
