/* ---------- effects: painted scene, glass, dragons and particles on canvas. Knows nothing about rules. ---------- */
const makeFX = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = t => 1 - (1 - t) ** 3;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const seeded = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ----- noise: everything soft or rough on the page comes from here ----- */
  function noise(size, cells, seed) {                       // tiling fractal value noise, 0..1
    const r = seeded(seed), out = new Float32Array(size * size); let amp = 1, sum = 0;
    for (let g = cells; g <= size / 2 && amp > .05; g *= 2, amp /= 2) {
      const lat = Float32Array.from({ length: g * g }, r), f = g / size; sum += amp;
      for (let y = 0; y < size; y++) { const v = y * f, y0 = v | 0, ty = v - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % g) * g, b = ((y0 + 1) % g) * g;
        for (let x = 0; x < size; x++) { const u = x * f, x0 = u | 0, tx = u - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % g;
          out[y * size + x] += amp * ((lat[a + x0] * (1 - sx) + lat[a + x1] * sx) * (1 - sy) + (lat[b + x0] * (1 - sx) + lat[b + x1] * sx) * sy); } }
    }
    for (let i = 0; i < out.length; i++) out[i] /= sum;
    return out;
  }
  const PUFF = 96;
  const puffs = [1, 2, 3, 4].map(seed => {                  // a ragged ball of vapour, as alpha
    const n = noise(PUFF, 4, seed * 77), c = make(PUFF, PUFF), g = c.getContext('2d'), d = g.createImageData(PUFF, PUFF);
    for (let i = 0; i < n.length; i++) { const x = (i % PUFF) / PUFF * 2 - 1, y = ((i / PUFF) | 0) / PUFF * 2 - 1, r = Math.hypot(x, y);
      const a = clamp((1 - r) * 1.5) * clamp((n[i] - .26 - r * .16) * 2.6); d.data[i * 4 + 3] = a * 255; }
    g.putImageData(d, 0, 0); return c;
  });
  const tint = color => puffs.map(p => { const c = make(PUFF, PUFF), g = c.getContext('2d'); g.drawImage(p, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, PUFF, PUFF); return c; });
  const FIRE = ['#fff3b8', '#ffcf4a', '#ff9620', '#f25512', '#b8260e', '#54160f'].map(tint);
  const SMOKE = { dark: tint('#24152d'), ash: tint('#6b5c78'), pale: tint('#d9d2e6'), fog: tint('#c6cbdc'), fogLit: tint('#eef0fa') };
  const glow = (() => { const c = make(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,190,1)'); r.addColorStop(.2, 'rgba(255,180,70,.75)'); r.addColorStop(.5, 'rgba(255,100,20,.22)'); r.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })();
  const grain = (size, cells, seed, lo, hi, k = 1) => { const n = noise(size, cells, seed), c = make(size, size), g = c.getContext('2d'), d = g.createImageData(size, size);
    for (let i = 0; i < n.length; i++) { const v = clamp((n[i] - .5) * k + .5); for (let j = 0; j < 3; j++) d.data[i * 4 + j] = lo[j] + (hi[j] - lo[j]) * v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c; };
  const rough = grain(256, 8, 5, [0, 0, 0], [255, 255, 255], 2.2), silk = grain(256, 3, 9, [0, 0, 0], [255, 255, 255], 2.4);
  const parchment = grain(256, 4, 21, [226, 202, 150], [246, 231, 194], 1.5).toDataURL('image/jpeg', .8);
  document.documentElement.style.setProperty('--parchment', `url(${parchment})`);

  const Wyrm = new Path2D(document.getElementById('wyvern').getAttribute('d'));

  /* ----- the carved frame: one still picture, and the pieces that move on it (made ahead of time from a height map) ----- */
  const PART = {}, waiting = [];
  const lamp = (() => { const c = make(64, 64), g = c.getContext('2d'); g.globalAlpha = .55; g.drawImage(glow, 0, 0); g.globalAlpha = 1; g.fillStyle = '#ffd98c'; g.beginPath(); g.moveTo(27, 43); g.lineTo(27, 28); g.quadraticCurveTo(28, 22, 32, 19); g.quadraticCurveTo(36, 22, 37, 28); g.lineTo(37, 43); g.fill(); return c; })();
  const withShade = (img, blur, dx, dy, a, box) => { const c = make(img.width, img.height), g = c.getContext('2d'); g.shadowColor = `rgba(20,6,10,${a})`; g.shadowBlur = blur; g.shadowOffsetX = dx; g.shadowOffsetY = dy;
    if (box) for (let i = 0; i < img.width / box; i++) { g.save(); g.beginPath(); g.rect(i * box, 0, box, box); g.clip(); g.drawImage(img, i * box, 0, box, box, i * box, 0, box, box); g.restore(); } else g.drawImage(img, 0, 0); return c; };
  for (const [k, src] of Object.entries(CARVING.img)) if (k !== 'frame' && k !== 'stone') { const i = new Image(); i.onload = () => { PART[k] = k === 'wraith' ? i : k === 'leaves' ? withShade(i, 5, 2, 4, .75, 64) : withShade(i, 7, 3, 5, .7); for (const f of waiting) f(); }; i.src = src; }
  /* Castle windows stay lit; one in six fades out for a while every few minutes. */
  const lit = (i, t) => i % 6 !== 2 ? 1 : clamp((Math.sin(t * (.034 + i % 5 * .006) + i * 7.31) + .93) * 22);

  /* Press a shape into a surface lit from the top left: the near wall falls dark, the far wall catches light. */
  function engrave(px, draw, { depth = 1, floor = .5, chip = .5, soft = .012 } = {}) {
    const m = make(px, px), g = m.getContext('2d'); g.scale(px / 100, px / 100); g.fillStyle = g.strokeStyle = '#fff'; draw(g);
    const e = make(px, px), h = e.getContext('2d'); h.filter = `blur(${px * soft}px)`; h.drawImage(m, 0, 0); const src = h.getImageData(0, 0, px, px), A = new Float32Array(px * px), out = h.createImageData(px, px), n = noise(128, 16, 41);
    for (let i = 0; i < A.length; i++) A[i] = src.data[i * 4 + 3] / 255;
    for (let i = 0; i < A.length; i++) A[i] = clamp(A[i] + (A[i] > .02 && A[i] < .98 ? (n[(i % px * 128 / px | 0) + 128 * ((i / px | 0) * 128 / px | 0)] - .5) * chip : 0));
    for (let y = 1; y < px - 1; y++) for (let x = 1; x < px - 1; x++) { const i = y * px + x, d = ((A[i + 1] - A[i - 1]) * -.55 + (A[i + px] - A[i - px]) * -.75) * px / 60 * depth, dark = clamp(A[i] * floor + Math.max(0, -d) * .8), light = clamp(d * .75), a = dark + light * (1 - dark), j = i * 4, k = a ? light / (light + dark * (1 - light) + 1e-6) : 0;
      out.data[j] = 20 + 235 * k; out.data[j + 1] = 8 + 242 * k; out.data[j + 2] = 26 + 206 * k; out.data[j + 3] = clamp(Math.max(dark, light)) * 255; }
    h.filter = 'none'; h.clearRect(0, 0, px, px); h.putImageData(out, 0, 0); return e; }
  const groove = (g, x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx * 1.7, my + ny * 1.7, x1, y1); g.quadraticCurveTo(mx - nx * 1.7, my - ny * 1.7, x0, y0); g.fill(); };
  const css = (k, v) => document.documentElement.style.setProperty(k, `url(${v})`);
  css('--cross', engrave(144, g => { groove(g, 25, 27, 75, 74, 6.4); groove(g, 74, 25, 27, 76, 6.4); }, { depth: 1.15, floor: .74 }).toDataURL());
  css('--dot', engrave(144, g => { g.beginPath(); g.ellipse(50, 50, 9.5, 9, 0, 0, TAU); g.fill(); }, { depth: 1, floor: .5, soft: .016 }).toDataURL());
  css('--stone', CARVING.img.stone);

  /* A portal: rings of light streaks that turn at different speeds round a shaft that falls away into the dark. */
  const swirl = (() => {
    const Q = 320, layer = (seed, r0, r1, colors, ribbons, threads, hot) => { const r = seeded(seed), c = make(Q, Q), g = c.getContext('2d'); g.translate(Q / 2, Q / 2); g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
      const streak = (R, a0, sw, fall, flat, tilt, w, al, color) => { const N = 44, at = t => { const q = R * (1 - fall * t), a = a0 + sw * t, x = Math.cos(a - tilt) * q, y = Math.sin(a - tilt) * q * flat; return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)]; }; g.strokeStyle = color; for (let k = 0; k < N; k++) { const t = k / N, e = Math.sin((t + .01) * Math.PI); g.globalAlpha = al * e ** 1.6; g.lineWidth = w * (.25 + e * .9); g.beginPath(); g.moveTo(...at(t)); g.lineTo(...at(t + 1.25 / N)); g.stroke(); } };
      const pick = () => colors[(r() * colors.length) | 0], band = () => (r0 + (r1 - r0) * r()) * Q / 2;
      g.filter = 'blur(5px)'; for (let i = 0; i < ribbons; i++) streak(band(), r() * TAU, 1.3 + r() * 2.2, .1 + r() * .4, .84 + r() * .16, r() * 3, 9 + r() * 15, .5, pick());
      g.filter = 'none'; for (let i = 0; i < threads; i++) streak(band(), r() * TAU, 1 + r() * 2.8, .05 + r() * .5, .8 + r() * .2, r() * 3, .7 + r() ** 3 * 3.4, .35 + r() * .5, pick());
      if (hot) { g.filter = 'blur(4px)'; streak(hot * Q / 2, .7, 2.5, .05, .96, 0, 17, .75, '#ff9bf0'); streak(hot * Q / 2, .9, 2, .05, .96, 0, 9, .95, '#ffffff'); g.filter = 'none'; for (let i = 0; i < 5; i++) streak(hot * Q / 2 * (.95 + i * .026), .6 + i * .1, 2.2, .06, .96, 0, 1.6, .9, '#ffffff'); }
      return c; };
    const heart = make(Q, Q), g = heart.getContext('2d'), d = g.createRadialGradient(Q / 2, Q / 2, 0, Q / 2, Q / 2, Q / 2); for (const [o, c] of [[0, 'rgba(1,0,6,1)'], [.16, 'rgba(3,1,16,1)'], [.36, 'rgba(12,5,48,1)'], [.62, 'rgba(38,14,112,.98)'], [.82, 'rgba(48,16,120,.86)'], [.92, 'rgba(40,12,100,.4)'], [1, 'rgba(30,8,80,0)']]) d.addColorStop(o, c); g.fillStyle = d; g.fillRect(0, 0, Q, Q);
    const lip = make(Q, Q), l = lip.getContext('2d'); l.translate(Q / 2, Q / 2); l.filter = 'blur(9px)'; l.fillStyle = 'rgba(2,0,14,.92)'; l.beginPath(); l.arc(0, 0, Q * .27, 0, TAU); l.arc(Q * .035, Q * .055, Q * .2, 0, TAU, true); l.fill();
    const pit = make(Q, Q), h = pit.getContext('2d'), e = h.createRadialGradient(Q / 2, Q / 2, 0, Q / 2, Q / 2, Q / 2); for (const [o, a] of [[0, 1], [.4, .96], [.7, .5], [1, 0]]) e.addColorStop(o, `rgba(1,0,8,${a})`); h.fillStyle = e; h.fillRect(0, 0, Q, Q);
    return { heart, lip, pit, rings: [[layer(3, .7, .93, ['#7a3cff', '#a93cff', '#3a55ff', '#d25cff', '#2f9dff'], 9, 26), .4, 1], [layer(8, .5, .76, ['#ff5fe6', '#b04dff', '#38b8ff', '#5a6bff', '#ff8fdf'], 7, 20, .62), .85, 1], [layer(15, .26, .52, ['#2fc6ff', '#3f6bff', '#7b4cff', '#8ff4ff'], 4, 13), 1.5, 1]] };
  })();

  function create(prefix = '') {
  const $ = id => document.getElementById(prefix + id);

  /* ----- layout ----- */
  const M = 28;                                              // the effects canvas reaches this far past the window
  const scene = $('scene'), pane = $('glass'), under = $('under'), over = $('over'), carve = $('carve');
  const sg = scene.getContext('2d'), pg = pane.getContext('2d'), ug = under.getContext('2d'), og = over.getContext('2d'), cg = carve.getContext('2d');
  let dpr = 1, W = 0, H = 0, archH = 0, S = { x: 0, y: 0, w: 0 }, n = 8, cell = 40, B = null, on = true, seen = true;
  $('frame').src = CARVING.img.frame;
  let sprite = null, front = null, rim = null, alarm = 0, fly = 3, ghost = -1, haunt = 0;
  const centre = c => [S.x + (c % n + .5) * cell, S.y + (((c / n) | 0) + .5) * cell];

  function size() {
    const win = $('window').getBoundingClientRect(), st = $('stage').getBoundingClientRect(); if (!win.width) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); W = win.width; H = win.height; archH = $('arch').getBoundingClientRect().height;
    S = { x: st.left - win.left + M, y: st.top - win.top + M, w: st.width }; cell = S.w / n;
    const fit = (c, w, h) => { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); };
    fit(scene, W, archH); fit(carve, W, archH); fit(pane, S.w, S.w); fit(under, S.w, S.w); fit(over, W + M * 2, H + M * 2);
    paintScene(); paintGlass(); rollBank(); sprite = forge(cell * 1.02); wake();
  }

  /* ----- the frame. Units: the window is 600 wide, the arch starts 76 above the old zero line ----- */
  const X = v => v * W / 600, Y = v => (v + 76) * W / 600;
  const skyPath = () => { const p = new Path2D(), m = (x, y) => p.moveTo(X(x), Y(y - 76)), l = (x, y) => p.lineTo(X(x), Y(y - 76)); m(56, 249); l(56, 199); p.bezierCurveTo(X(89), Y(49), X(188), Y(14), X(300), Y(14)); p.bezierCurveTo(X(412), Y(14), X(511), Y(49), X(544), Y(123)); l(544, 249); p.closePath(); return p; };
  const tile = (g, img, w, h, s, alpha, op, sy = s) => { g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = op; const p = g.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(s, sy)); g.fillStyle = p; g.fillRect(0, 0, w, h); g.restore(); };
  const MOVES = {                                            // turn in radians, stretch across
    wingT: t => { const f = Math.max(0, Math.sin(t * .42)) ** 6; return [Math.sin(t * .9) * .025 - f * .13 * (1 + Math.sin(t * 5.2)) * .5 - alarm * .12 * Math.sin(t * 11), 1 - f * .05]; },
    wingL: t => [Math.sin(t * .8 + 1) * .03 + alarm * .07 * Math.sin(t * 12), 1 + .05 * Math.sin(t * .8)], wingR: t => [-Math.sin(t * .74 + 3) * .03 - alarm * .07 * Math.sin(t * 12 + 1), 1 + .05 * Math.sin(t * .74 + 2)],
    headL: t => [Math.sin(t * .55) * .07 + Math.sin(t * .23 + 1) * .05 - alarm * .12, 1], headR: t => [-Math.sin(t * .5 + 2) * .07 - Math.sin(t * .21) * .05 + alarm * .12, 1], headT: t => [Math.sin(t * .47 + 4) * .06 + Math.sin(t * .19) * .06 + alarm * .1, 1] };
  const STRANDS = [[128, 134, 7], [172, 109, 5], [496, 143, 7]];
  function drawLife(g, dt) {                                 // lit windows, the carvings that move, and the ivy
    if (!PART.leaves) return; const t = time + 20, k = W / 600; alarm *= Math.exp(-dt * .9);
    g.save(); g.translate(M, M); g.scale(k, k);
    CARVING.lit.forEach(([x, y, w, h], i) => { const a = lit(i + 50, t); if (a > .02) { g.globalAlpha = a; const z = w * 6.6; g.drawImage(lamp, x - z / 2, y - h * 2.55, z, h * 5.1); } }); g.globalAlpha = 1;
    for (const n of ['wingT', 'wingL', 'wingR', 'headT', 'headL', 'headR']) { const p = CARVING.parts[n], [x0, y0, x1, y1] = p.box, [px, py] = p.pivot, [a, q] = MOVES[n](t); if (!PART[n]) continue;
      g.save(); g.translate(px, py); g.rotate(a); g.scale(q, 1); g.translate(-px, -py); g.drawImage(PART[n], x0, y0, x1 - x0, y1 - y0);
      if (p.eye) { const [x, y, r] = p.eye, shut = Math.sin(t * .9 + px) > .985 && alarm < .2, l = clamp(.55 + .45 * Math.sin(t * .6 + px) + alarm); if (!shut) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35 + l * .5; g.drawImage(glow, x - r * 4, y - r * 4, r * 8, r * 8); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = alarm > .3 ? '#ff7a2a' : '#ffc94d'; g.beginPath(); g.ellipse(x, y, r, r * .78, 0, 0, TAU); g.fill(); g.fillStyle = '#1a0805'; g.beginPath(); g.ellipse(x, y, r * .24, r * .74, 0, 0, TAU); g.fill(); } }
      g.restore(); }
    const L = PART.leaves, wind = .06 + .05 * Math.sin(t * .31), leaf = (x, y, a, z, v) => { const q = z / 10, c = Math.cos(a) * q * k * dpr, s = Math.sin(a) * q * k * dpr; g.setTransform(c, s, -s, c, (M + x * k) * dpr, (M + y * k) * dpr); g.drawImage(L, v * 64, 0, 64, 64, -4.5, -8, 16, 16); };
    g.save(); for (const [j, [x, y, len]] of STRANDS.entries()) { let px = x, py = y, a = Math.PI / 2; const leaves = []; g.strokeStyle = '#4a3a1c'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(px, py); for (let i = 0; i < len; i++) { a += Math.sin(t * 1.1 + j * 2 - i * .5) * wind * .55; px += Math.cos(a) * 5.4; py += Math.sin(a) * 5.4; g.lineTo(px, py); leaves.push([px, py, a + (i % 2 ? .9 : -.9), 7.6 - i * .45, (i + j) % 7 === 3 ? 3 : (i + j) % 3]); } g.stroke(); for (const q of leaves) leaf(...q); g.setTransform(dpr * k, 0, 0, dpr * k, M * dpr, M * dpr); }
    for (const [x, y, a, z, v] of CARVING.leaves) leaf(x, y, a + Math.sin(t * 1.5 + x * .035 + y * .021) * wind + Math.sin(t * 3.1 + x) * .02, z, v);
    g.restore(); g.restore(); g.globalAlpha = 1;
    if (!on) return; const [mx, my] = CARVING.parts.headT.mouth;
    if (Math.sin(t * .37) > .8 && Math.random() < dt * 9) smoke(M + mx * k, M + my * k, -W * .025, -W * .004, W * .02, 1.7, .5, SMOKE.pale);
    if (Math.random() < dt * .16) { const q = CARVING.leaves[(Math.random() * CARVING.leaves.length) | 0]; add({ k: 'leaf', x: M + q[0] * k, y: M + q[1] * k, vx: rnd(-8, 8), vy: 6, life: rnd(3, 5), s0: q[3] * k * 1.3, drag: 1.2, lift: 26, i: q[4] }); }
  }
  function roar() { if (!on) return; alarm = 1; const [mx, my] = CARVING.parts.headT.mouth, k = W / 600; later(.15, 1.1, (q, dt) => { alarm = 1; for (let i = 0; i < 300 * dt; i++) { const a = 2.62 + rnd(-.2, .2), v = W * rnd(.2, .36); fire(M + mx * k, M + my * k, Math.cos(a) * v, Math.sin(a) * v, W * rnd(.018, .04), .55); } if (Math.random() < 30 * dt) spark(M + mx * k, M + my * k, 2.62 + rnd(-.4, .4), W * rnd(.3, .6), .5); }); }

  /* ----- the night over the keep ----- */
  const torches = [];
  function paintScene() {
    const g = sg; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); 
    g.save(); g.clip(skyPath());
    const sk = g.createLinearGradient(0, Y(4), 0, archH); sk.addColorStop(0, '#0d0a2e'); sk.addColorStop(.45, '#3a1d63'); sk.addColorStop(.78, '#a03c78'); sk.addColorStop(1, '#f08a5c'); g.fillStyle = sk; g.fillRect(0, 0, W, archH);
    const r = seeded(4); for (let i = 0; i < 90; i++) { g.globalAlpha = r() * .8; g.fillStyle = '#fff'; const s = r() < .12 ? 1.5 : .8; g.beginPath(); g.arc(r() * W, r() * archH * .62, s * .7, 0, TAU); g.fill(); } g.globalAlpha = 1;
    // moon: textured disc whose rim melts into its own halo
    const mx = X(452), my = Y(76), mr = X(25), halo = (R, a) => { const h = g.createRadialGradient(mx, my, 0, mx, my, R); h.addColorStop(0, `rgba(255,226,186,${a})`); h.addColorStop(.35, `rgba(255,200,170,${a * .42})`); h.addColorStop(1, 'rgba(255,170,170,0)'); g.fillStyle = h; g.fillRect(0, 0, W, archH); };
    halo(mr * 6, .42); halo(mr * 2.3, .5);
    const q = Math.ceil(mr * 2.6 * dpr), mc = make(q, q), m = mc.getContext('2d'); m.fillStyle = '#fff3dc'; m.fillRect(0, 0, q, q); for (const [x, y, z, a] of [[.42, .4, .3, .34], [.58, .34, .2, .26], [.36, .6, .22, .24], [.6, .62, .26, .2], [.52, .5, .14, .2]]) { const e = m.createRadialGradient(x * q, y * q, 0, x * q, y * q, z * q * .62); e.addColorStop(0, `rgba(176,128,140,${a * 1.5})`); e.addColorStop(.6, `rgba(176,128,140,${a})`); e.addColorStop(1, 'rgba(176,128,140,0)'); m.fillStyle = e; m.fillRect(0, 0, q, q); }
    const sh = m.createRadialGradient(q * .62, q * .4, 0, q * .5, q * .5, q * .42); sh.addColorStop(.3, 'rgba(255,240,215,0)'); sh.addColorStop(1, 'rgba(170,96,130,.75)'); m.globalCompositeOperation = 'source-over'; m.fillStyle = sh; m.fillRect(0, 0, q, q);
    m.globalCompositeOperation = 'destination-in'; const ed = m.createRadialGradient(q / 2, q / 2, 0, q / 2, q / 2, q / 2); ed.addColorStop(0, '#000'); ed.addColorStop(.62, '#000'); ed.addColorStop(.76, 'rgba(0,0,0,.72)'); ed.addColorStop(.88, 'rgba(0,0,0,.2)'); ed.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = ed; m.fillRect(0, 0, q, q); g.drawImage(mc, mx - q / dpr / 2, my - q / dpr / 2, q / dpr, q / dpr);
    const cloud = (g2, cx, cy, w, hh, a, img) => { g2.globalAlpha = a; g2.drawImage(img, cx - w / 2, cy - hh / 2, w, hh); g2.globalAlpha = 1; };
    for (let i = 0; i < 24; i++) cloud(g, r() * W, Y(40 + r() * 80), X(120 + r() * 150), X(14 + r() * 24), .14 + r() * .2, (i % 3 ? SMOKE.pale : SMOKE.dark)[i % 4]);
    cloud(g, mx - X(18), my + X(13), X(150), X(13), .34, SMOKE.ash[1]); cloud(g, mx + X(26), my - X(5), X(110), X(8), .2, SMOKE.ash[2]);

    /* Castles, in 600-unit space. Each layer is cut as one silhouette, then lit from the moon's side. */
    torches.length = 0;
    const fitUnits = q => { q.scale(W * dpr / 600, W * dpr / 600); q.translate(30, 76); q.scale(.9, 1); };
    const layer = (dark, haze, rim, lit, build, live) => {
      const c = make(W * dpr, archH * dpr), h = c.getContext('2d'), wins = []; fitUnits(h); h.fillStyle = h.strokeStyle = dark; h.lineJoin = 'round';
      const win = (x, y, s = 1) => { if (lit && r() < lit) wins.push([x, y, s]); };
      const poly = p => { h.beginPath(); p.forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); h.closePath(); h.fill(); };
      const T = {
        cone(x, y, w, t) { h.beginPath(); h.moveTo(x - w * .68, y + .8); h.lineTo(x - w * .6, y - 1); h.quadraticCurveTo(x - w * .16, y - t * .5, x - .3, y - t); h.lineTo(x + .3, y - t); h.quadraticCurveTo(x + w * .16, y - t * .5, x + w * .6, y - 1); h.lineTo(x + w * .68, y + .8); h.closePath(); h.fill(); h.lineWidth = .55; h.beginPath(); h.moveTo(x, y - t); h.lineTo(x, y - t - 4); h.stroke(); },
        teeth(x0, x1, y, s = 2.4) { const n = Math.max(2, Math.round((x1 - x0) / (s * 1.8))), d = (x1 - x0) / (n * 2 - 1); for (let i = 0; i < n; i++) h.fillRect(x0 + i * d * 2, y - s, d, s + .5); },
        tower(x, w, y, o = {}) { const b = o.base || 170; poly([[x - w * .5, y], [x + w * .5, y], [x + w * .56, b], [x - w * .56, b]]); poly([[x - w * .64, y - 1.5], [x + w * .64, y - 1.5], [x + w * .64, y + w * .14], [x + w * .48, y + w * .5], [x - w * .48, y + w * .5], [x - w * .64, y + w * .14]]);
          if (o.base) poly([[x - w * .56, b - .2], [x + w * .56, b - .2], [x, b + w * 1.3]]);
          if (o.roof) { T.cone(x, y - 1.5, w, o.roof); if (o.roof > 24) { T.cone(x - w * .34, y - o.roof * .16, w * .2, w * .7); T.cone(x + w * .34, y - o.roof * .16, w * .2, w * .7); } } else T.teeth(x - w * .64, x + w * .64, y - 1.3, Math.max(1.8, w * .2));
          if (o.flag) { h.lineWidth = .6; h.beginPath(); h.moveTo(x, y); h.lineTo(x, y - (o.roof || 0) - 9); h.stroke(); poly([[x, y - (o.roof || 0) - 9], [x + 7, y - (o.roof || 0) - 7.4], [x, y - (o.roof || 0) - 5]]); }
          h.lineWidth = .5; for (let k = y + w * 1.2; k < b - 3; k += w * 1.5) h.strokeRect(x - w * .55, k, w * 1.1, .2);
          const cols = w > 13 ? [-.24, .24] : [0]; for (let k = y + w * .72, j = 0; k < b - 5; k += Math.max(7, w * .72), j++) for (const q of cols) win(x + q * w, k, w > 13 ? 1.1 : .85);
          for (const [side, at, s] of o.turrets || []) T.tower(x + side * w * .62, w * s, y + at, { base: y + at + w * s * 2.6, roof: w * s * 2.4 }); },
        hall(x0, x1, y, rise, step = 8) { poly([[x0, y], [x0 + rise * .45, y - rise], [x1 - rise * .45, y - rise], [x1, y], [x1, 170], [x0, 170]]); h.lineWidth = .5; for (let x = x0 + rise * .5; x < x1 - rise * .45; x += 2.4) { h.beginPath(); h.moveTo(x, y - rise); h.lineTo(x, y - rise - 1.6); h.stroke(); }
          for (let x = x0; x <= x1 + .1; x += step) { poly([[x - 1.1, y - 3], [x, y - 8], [x + 1.1, y - 3], [x + 1.6, 170], [x - 1.6, 170]]); if (x + step <= x1 + .1) { win(x + step / 2, y + 6, 1.5); win(x + step / 2, y + 18, 1.1); } } for (let x = x0 + rise * .9; x < x1 - rise * .7; x += step * 1.4) poly([[x - 2, y - rise * .28], [x, y - rise * .82], [x + 2, y - rise * .28]]); },
        gable(x, w, y, t) { poly([[x - w / 2, 170], [x - w / 2, y], [x, y - t], [x + w / 2, y], [x + w / 2, 170]]); h.lineWidth = .6; h.beginPath(); h.moveTo(x, y - t); h.lineTo(x, y - t - 4); h.stroke(); win(x, y - t * .3, 2.2); win(x - w * .2, y + 9, 1.3); win(x + w * .2, y + 9, 1.3); },
        wall(x0, x1, y) { h.fillRect(x0, y, x1 - x0, 170 - y); T.teeth(x0, x1, y); },
        bridge(x0, x1, y, n, foot = 170) { const d = (x1 - x0) / n, p = 1.7; h.beginPath(); h.moveTo(x0, y); h.lineTo(x1, y); h.lineTo(x1, foot); for (let i = n; i > 0; i--) { const a = x0 + i * d - p, b = x0 + (i - 1) * d + p, rad = (a - b) / 2; h.lineTo(a, foot); h.lineTo(a, y + 5 + rad); h.arc((a + b) / 2, y + 5 + rad, rad, 0, Math.PI, true); h.lineTo(b, foot); } h.lineTo(x0, foot); h.closePath(); h.fill(); T.teeth(x0, x1, y, 1.3); },
        crag(x0, x1, y, amp, seed) { const z = seeded(seed), p = [[x0, 170]]; let q = 0; for (let x = x0; x <= x1; x += 5) { const e = Math.sin((x - x0) / (x1 - x0) * Math.PI) ** .6; q = q * .55 + (z() - .5) * amp; p.push([x, 170 - (170 - y) * e + q * e]); } p.push([x1, 170]); poly(p); },
        torch(x, y) { torches.push([X(30 + x * .9), Y(y)]); } };
      build(T);
      const out = make(c.width, c.height), o = out.getContext('2d'); const shift = make(c.width, c.height), t = shift.getContext('2d'); t.drawImage(c, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = rim; t.fillRect(0, 0, c.width, c.height);
      o.drawImage(shift, dpr * .7, -dpr * .55); h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-atop'; const v = h.createLinearGradient(0, c.height * .3, 0, c.height); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, haze); h.fillStyle = v; h.fillRect(0, 0, c.width, c.height); o.drawImage(c, 0, 0);
      fitUnits(o); out.lamps = wins; if (!live) for (const [x, y, s] of wins) { o.globalCompositeOperation = 'lighter'; o.globalAlpha = .5; o.drawImage(glow, x - s * 5, y - s * 5, s * 10, s * 10); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.fillStyle = '#ffd68a'; o.beginPath(); o.moveTo(x - s * .62, y + s * 1.7); o.lineTo(x - s * .62, y - s * .3); o.quadraticCurveTo(x - s * .5, y - s * 1.2, x, y - s * 1.7); o.quadraticCurveTo(x + s * .5, y - s * 1.2, x + s * .62, y - s * .3); o.lineTo(x + s * .62, y + s * 1.7); o.fill(); }
      return out; };
    const put = (g2, c) => g2.drawImage(c, 0, 0, W, archH);
    put(g, layer('#7d3f80', 'rgba(190,96,140,.85)', 'rgba(255,190,180,.5)', 0, T => { T.crag(150, 460, 146, 10, 3); T.crag(-20, 200, 140, 12, 8); T.crag(400, 640, 138, 12, 5); T.tower(214, 7, 122, { roof: 17 }); T.tower(226, 10, 128); T.hall(228, 262, 138, 7); T.tower(268, 6, 118, { roof: 20 }); T.bridge(268, 356, 144, 7); T.tower(362, 8, 124, { roof: 19, turrets: [[1, 6, .5]] }); T.gable(378, 14, 134, 10); T.tower(392, 6, 130, { roof: 14 }); }));
    for (let i = 0; i < 12; i++) cloud(g, r() * W, Y(140 + r() * 22), X(170), X(26), .28, SMOKE.pale[i % 4]);
    put(g, layer('#43204f', 'rgba(130,62,112,.7)', 'rgba(255,170,160,.55)', .45, T => { T.crag(-20, 250, 142, 14, 21); T.crag(396, 640, 144, 14, 9);
      T.tower(70, 10, 92, { roof: 30, turrets: [[1, 16, .5]] }); T.hall(76, 118, 120, 11, 7); T.tower(160, 9, 104, { roof: 28, turrets: [[-1, 12, .5]] }); T.wall(162, 206, 134); T.tower(182, 12, 118, { flag: 1 }); T.tower(206, 7, 122, { roof: 18 });
      T.tower(420, 8, 116, { roof: 22, turrets: [[1, 10, .5]] }); T.wall(420, 452, 134); T.gable(438, 15, 128, 13); T.tower(536, 11, 96, { roof: 30, turrets: [[-1, 14, .5]] }); T.hall(498, 534, 122, 10, 7); T.tower(552, 14, 118); }));
    for (let i = 0; i < 9; i++) cloud(g, r() * W, Y(154 + r() * 14), X(190), X(24), .22, SMOKE.pale[i % 4]);
    front = layer('#170a22', 'rgba(74,32,74,.55)', 'rgba(255,176,140,.5)', .62, T => { T.crag(-30, 190, 148, 13, 14); T.crag(420, 640, 146, 13, 17); T.crag(150, 460, 163, 6, 2);
      T.tower(48, 11, 126, { roof: 24 }); T.wall(48, 84, 146); T.tower(104, 23, 112, { turrets: [[-1, 10, .4], [1, 15, .36]] }); T.tower(97, 7, 98, { roof: 25, base: 114 }); T.torch(110, 107); T.gable(130, 17, 138, 14); T.tower(145, 9, 120, { roof: 30, flag: 1 }); T.bridge(149, 196, 150, 5); T.tower(198, 7, 142, { roof: 15 });
      T.tower(456, 8, 134, { roof: 20 }); T.bridge(458, 480, 150, 3); T.tower(486, 10, 112, { roof: 32, turrets: [[-1, 12, .5]] }); T.tower(510, 25, 114, { turrets: [[1, 13, .36]] }); T.torch(507, 109); T.tower(518, 6, 100, { roof: 20, base: 116 }); T.hall(522, 556, 136, 11, 7); T.tower(560, 11, 122, { roof: 26 }); }, true);
    g.restore();
    rim = make(W * dpr, archH * dpr); const e = rim.getContext('2d'); e.scale(dpr, dpr); e.filter = `blur(${X(3) * dpr}px)`; e.strokeStyle = 'rgba(12,3,20,.45)'; e.lineWidth = X(8); e.stroke(skyPath());
  }

  /* ----- the dragon over the keep, in three dimensions ----- */
  let wing = 0, glide = 0;
  function flight(t) { const a = t * TAU / 27; return [9.4 * Math.sin(a), 2.15 - 1.95 * Math.cos(a) + .4 * Math.sin(a * 2 + .7), 15.5 - 6.4 * Math.cos(a)]; }
  function drawSky(g, dt) {
    g.save(); g.clip(skyPath()); const t = time + fly, p = flight(t), q = flight(t + .12), o = flight(t - .12), f = q.map((v, i) => v - o[i]), climb = f[1] / Math.hypot(...f);
    const wantGlide = climb < -.06 || Math.sin(t * .37) > .72 ? 1 : 0; glide += (wantGlide - glide) * (1 - Math.exp(-dt * 1.6)); wing += dt * (4.6 + climb * 5) * (1 - glide * .55);
    const view = { pos: p, fwd: f, bank: -.42, turn: .32, F: W * .31, cx: W / 2, cy: Y(92), light: [.55, .5, .62], scale: .82 }, near = p[2] < 12.6;
    const wyrm = () => { const m = Wyrm3D.draw(near ? og : g, t, view, wing, glide), k = (t % 27) / 27; if (k > .045 && k < .085 && near) { const l = Math.hypot(...m.aim) || 1; for (let i = 0; i < 170 * dt; i++) fire(M + m.at[0], M + m.at[1], m.aim[0] / l * m.unit * rnd(5, 8) , m.aim[1] / l * m.unit * rnd(5, 8) + rnd(-6, 6), m.unit * rnd(.5, .95), .5); } };
    if (!near) wyrm(); g.drawImage(front, 0, 0, W, archH); front.lamps.forEach(([x, y, s], i) => { const a = lit(i, time + 9), z = X(s * 8.4); if (a > .02) { g.globalAlpha = a; g.drawImage(lamp, X(30 + x * .9) - z / 2, Y(y) - z / 2, z, z); } }); g.globalAlpha = 1; if (near) { og.save(); og.translate(M, M); og.clip(skyPath()); wyrm(); og.restore(); }   // the close pass flies in front of the title
    for (let i = 0; i < 9; i++) { const x = ((i * 137 + time * (5 + i % 3 * 3)) % (W + 240)) - 120; g.globalAlpha = .26; g.drawImage(SMOKE.pale[i % 4], x - 90, Y(124 + i % 3 * 12), 210, X(50)); }
    g.globalAlpha = 1; g.drawImage(rim, 0, 0, W, archH); g.restore();
  }

  /* ----- the glass ----- */
  const rnd2 = (r, a, b) => a + r() * (b - a);
  function paintGlass() {
    if (!B) return; const g = pg, s = cell; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = seeded(B.seed + 9), R = B.region;
    for (let c = 0; c < n * n; c++) { const X = c % n * s, Y = ((c / n) | 0) * s; g.fillStyle = B.colors[R[c]]; g.fillRect(X, Y, s + 1, s + 1); const v = r(), dark = v < .56; g.fillStyle = dark ? '#1d0730' : '#fff'; g.globalAlpha = dark ? .03 + r() ** 1.5 * .27 : r() * .17; g.fillRect(X, Y, s + 1, s + 1);
      const e = g.createRadialGradient(X + s * rnd2(r, .3, .7), Y + s * rnd2(r, .3, .7), s * .15, X + s / 2, Y + s / 2, s * .78); e.addColorStop(0, 'rgba(255,255,255,.12)'); e.addColorStop(.55, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(25,5,40,.2)'); g.globalAlpha = 1; g.fillStyle = e; g.fillRect(X, Y, s + 1, s + 1); }
    tile(g, silk, S.w, S.w, 1.3, .24, 'soft-light'); tile(g, rough, S.w, S.w, .2, .16, 'soft-light');
    const l = g.createRadialGradient(S.w * .3, S.w * .16, 0, S.w * .3, S.w * .16, S.w * 1.15); l.addColorStop(0, 'rgba(255,250,225,.4)'); l.addColorStop(.45, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(40,5,60,.34)'); g.fillStyle = l; g.fillRect(0, 0, S.w, S.w);
    for (let c = 0; c < n * n; c++) { const X = c % n * s, Y = ((c / n) | 0) * s; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + 3, Y + s - 4); g.lineTo(X + 3, Y + 3); g.lineTo(X + s - 4, Y + 3); g.stroke(); }
    const thin = new Path2D(), lead = new Path2D(), gold = new Path2D(), sp = new Set(B.special);
    for (let c = 0; c < n * n; c++) { const X = c % n * s, Y = ((c / n) | 0) * s;
      for (const [d, a, b, e, f] of [[1, X + s, Y, X + s, Y + s], [n, X, Y + s, X + s, Y + s]]) { if (d === 1 ? c % n === n - 1 : c + n >= n * n) continue; const p = R[c] === R[c + d] ? [thin] : sp.has(R[c]) || sp.has(R[c + d]) ? [lead, gold] : [lead]; for (const q of p) { q.moveTo(a, b); q.lineTo(e, f); } } }
    const line = (p, w, c, dx = 0) => { g.save(); g.translate(dx, dx); g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; g.stroke(p); g.restore(); }, w = Math.max(3.4, s * .1);
    line(thin, 1, 'rgba(18,8,25,.4)'); line(lead, w + 3, 'rgba(18,8,25,.28)', 1); line(lead, w, '#150a1e'); line(gold, w * .5, '#c98a2c'); line(lead, 1, 'rgba(255,240,255,.28)', -w * .22); line(gold, w * .2, '#ffe39a', -w * .08);
    g.lineWidth = w; g.strokeStyle = '#150a1e'; g.strokeRect(w / 2 - 1, w / 2 - 1, S.w - w + 2, S.w - w + 2);
    for (const [x1, y1, a] of [[0, 1, .5], [1, 0, .42], [0, -1, .16], [-1, 0, .2]]) { const z = S.w * .03, e = g.createLinearGradient(x1 < 0 ? S.w : 0, y1 < 0 ? S.w : 0, x1 < 0 ? S.w - z : x1 * z, y1 < 0 ? S.w - z : y1 * z); e.addColorStop(0, `rgba(12,3,20,${a})`); e.addColorStop(1, 'rgba(12,3,20,0)'); g.fillStyle = e; g.fillRect(0, 0, S.w, S.w); }   // the wood casts a shade on the glass
  }

  /* ----- the dragon: a dark casting with a lit edge and a furnace inside ----- */
  function forge(size) {
    const px = Math.round(size * dpr), pad = Math.round(px * .2), D = px + pad * 2, k = px / 512;
    const stamp = (style, dx = 0, dy = 0, grow = 0) => { const c = make(D, D), g = c.getContext('2d'); g.translate(pad + dx, pad + dy); g.scale(k, k); g.fillStyle = style(g); g.fill(Wyrm); if (grow) { g.strokeStyle = g.fillStyle; g.lineWidth = grow; g.lineJoin = 'round'; g.stroke(Wyrm); } return c; };
    const body = hot => { const c = make(D, D), g = c.getContext('2d');
      const aura = stamp(() => hot ? '#ffb040' : '#ffeccb', 0, 0, 30); for (const [b, a] of [[.085, .75], [.05, .7], [.022, .8]]) { g.filter = `blur(${Math.max(1, px * b)}px)`; g.globalAlpha = a; g.drawImage(aura, 0, 0); } g.filter = 'none'; g.globalAlpha = 1;
      g.drawImage(stamp(() => hot ? '#ffdf90' : '#f3d9b0', -px * .012, -px * .02, 5), 0, 0);
      g.drawImage(stamp(q => { const l = q.createLinearGradient(60, 0, 420, 512); l.addColorStop(0, '#43233f'); l.addColorStop(.4, '#1d0d22'); l.addColorStop(1, '#0c0510'); return l; }, px * .004, px * .008), 0, 0);
      // scales: noise pressed into the dark metal
      const t = make(D, D), h = t.getContext('2d'); h.drawImage(stamp(() => '#000'), 0, 0); h.globalCompositeOperation = 'source-in'; const p = h.createPattern(rough, 'repeat'); p.setTransform(new DOMMatrix().scale(k * 1.6)); h.fillStyle = p; h.fillRect(0, 0, D, D); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .5; g.drawImage(t, 0, 0);
      g.setTransform(k, 0, 0, k, pad, pad); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
      const f = g.createRadialGradient(262, 246, 0, 262, 246, hot ? 215 : 115); f.addColorStop(0, hot ? 'rgba(255,205,90,1)' : 'rgba(255,120,40,.8)'); f.addColorStop(.45, hot ? 'rgba(255,95,15,.85)' : 'rgba(200,40,20,.35)'); f.addColorStop(1, 'rgba(120,10,10,0)'); g.fillStyle = f; g.fillRect(-60, -60, 640, 640);
      g.globalCompositeOperation = 'source-over'; g.fillStyle = hot ? '#fffbe0' : '#ffd24a'; g.beginPath(); g.ellipse(268, 143, 15, 11, .25, 0, TAU); g.fill(); g.fillStyle = '#180810'; g.beginPath(); g.ellipse(270, 143, 3.5, 10, .1, 0, TAU); g.fill();
      return c; };
    const sh = make(D, D), q = sh.getContext('2d'); q.filter = `blur(${px * .055}px)`; q.globalAlpha = .75; q.drawImage(stamp(() => '#12041c'), 0, 0); q.filter = 'none';
    const pool = make(D, D / 2), w = pool.getContext('2d'), e = w.createRadialGradient(D / 2, D / 2, 0, D / 2, D / 2, D / 2); e.addColorStop(0, 'rgba(18,4,28,.62)'); e.addColorStop(.45, 'rgba(18,4,28,.3)'); e.addColorStop(1, 'rgba(18,4,28,0)'); w.scale(1, .5); w.fillStyle = e; w.fillRect(0, 0, D, D);
    return { cool: body(false), hot: body(true), shade: sh, pool, size: size * D / px };
  }
  const dragons = new Map();
  function drawDragon(g, img, x, y, size, flip, beat, amp, alpha = 1) {   // beat: wing phase; columns bend more the further out they are
    g.save(); g.globalAlpha *= alpha; if (amp >= .02) x = Math.round(x * dpr) / dpr; g.translate(x, y); if (flip) g.scale(-1, 1);
    if (amp < .02) g.drawImage(img, -size / 2, -size / 2, size, size);
    else { const N = 44, sw = img.width / N, d = size / N, lift = Math.sin(beat) * amp, fold = (1 - Math.cos(beat)) * .5 * amp;
      const at = u => { const w = clamp((Math.abs(u) - .24) / .76); return u * (1 - fold * .3 * w); };
      for (let i = 0; i < N; i++) { const u = (i + .5) / N * 2 - 1, w = clamp((Math.abs(u) - .24) / .76), a = at(i / N * 2 - 1), b = at((i + 1) / N * 2 - 1);
        const l = Math.round(a * size / 2 * dpr) / dpr, q = Math.round(b * size / 2 * dpr) / dpr;                 // whole pixels, so columns neither overlap nor gap
        if (q > l) g.drawImage(img, i * sw, 0, sw, img.height, l, -size / 2 - lift * w ** 1.25 * size * .3, q - l, size); } }
    g.restore();
  }

  /* ----- particles ----- */
  let P = [], jobs = [], dim = 0, dimTo = 0, flash = 0, fogK = 0, fogTo = 0, hintCells = [], time = 0;
  const MAX = Math.min(innerWidth, 1000) < 600 ? 520 : 950;
  const add = p => { if (P.length < MAX) P.push({ t: 0, rot: rnd(0, TAU), vr: rnd(-1.6, 1.6), i: (Math.random() * 4) | 0, w: rnd(0, 9), vx: 0, vy: 0, drag: 1.5, lift: 0, ...p }); };
  const fire = (x, y, vx, vy, s, life = .6) => add({ k: 'fire', x, y, vx, vy, life: life * rnd(.7, 1.2), s0: s * .45, s1: s * rnd(1, 1.6), lift: -cell * 1.1, drag: 2 });
  const smoke = (x, y, vx, vy, s, life = 1.4, a = .5, img = SMOKE.ash) => add({ k: 'smoke', img, x, y, vx, vy, life: life * rnd(.7, 1.3), s0: s * .5, s1: s * rnd(1.4, 2.2), a, lift: -cell * .25, drag: 1.6 });
  const spark = (x, y, a, v, life = .6) => add({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * rnd(.5, 1.3), s0: rnd(.8, 2), drag: 1.6, lift: cell * 5 });
  const ember = (x, y, vx, vy, life = 1.8, s = 1) => add({ k: 'ember', x, y, vx, vy, life: life * rnd(.6, 1.3), s0: rnd(2.2, 5) * s, drag: .7, lift: -cell * .5 });
  const later = (delay, dur, step, end) => jobs.push({ t: -delay, dur, step, end });
  const turn = (d, dx) => { if (Math.abs(dx) > 1) d.flip = dx < 0; };
  const mouth = d => { const [x, y] = centre(d.c), s = cell * .5; return [x + (d.flip ? -1 : 1) * s * .24, y - s * .33]; };
  function breathe(d, dx, dy, reach, dur = .75, delay = 0) {
    const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; 
    later(delay, dur, (k, dt) => { if (!d.live) return; turn(d, dx); d.heat = 1; d.beatTo = 1; const [x, y] = mouth(d), v = reach * 2.5;
      for (let i = 0; i < 380 * dt; i++) { const s = rnd(-.2, .2), c = Math.cos(s), q = Math.sin(s), z = v * rnd(.75, 1.1); fire(x, y, (ux * c - uy * q) * z, (ux * q + uy * c) * z, cell * rnd(.2, .42), .55); }
      if (Math.random() < 14 * dt) smoke(x + dx * .6, y + dy * .6, ux * v * .2, uy * v * .2 - 12, cell * .6, 1.2, .34, SMOKE.dark);
      if (Math.random() < 40 * dt) spark(x, y, Math.atan2(uy, ux) + rnd(-.4, .4), v * rnd(.7, 1.5), .5); });
  }
  function land(d) { const [x, y] = centre(d.c); later(.26, .01, null, () => { if (!d.live) return; for (let i = 0; i < 15; i++) { const a = rnd(0, TAU), v = cell * rnd(1, 2.6); smoke(x, y + cell * .34, Math.cos(a) * v, Math.sin(a) * v * .32, cell * .34, .9, .5, i % 2 ? SMOKE.pale : SMOKE.ash); } for (let i = 0; i < 14; i++) spark(x, y + cell * .35, -Math.PI / 2 + rnd(-1.3, 1.3), cell * rnd(1.5, 4.2), .5); for (let i = 0; i < 6; i++) ember(x + rnd(-.3, .3) * cell, y + .3 * cell, rnd(-12, 12), -cell * rnd(.4, 1.1)); }); }
  function vanish(c) { const [x, y] = centre(c); for (let i = 0; i < 16; i++) smoke(x + rnd(-.22, .22) * cell, y + rnd(-.25, .25) * cell, rnd(-1, 1) * cell * .6, -cell * rnd(.1, .9), cell * .45, 1, .6, i % 2 ? SMOKE.dark : SMOKE.ash); for (let i = 0; i < 16; i++) ember(x + rnd(-.3, .3) * cell, y + rnd(-.3, .3) * cell, rnd(-1, 1) * cell, -cell * rnd(.2, 1.4), 1.1); }

  /* What the game tells us after every move. */
  function sync({ list, clash, hint, ghost: at = -1 }) {
    hintCells = hint; if (at !== ghost) haunt = 0; ghost = at; const now = new Set(list);
    for (const [c, d] of dragons) if (!now.has(c)) { d.live = false; dragons.delete(c); if (on) vanish(c); }
    for (const c of list) if (!dragons.has(c)) { const d = { c, live: true, age: B && !B.quiet && on ? 0 : 9, flip: (c * 7 + ((c / n) | 0)) % 2 === 1, beat: 0, amp: 0, beatTo: 0, heat: 0, hot: 0, clash: false, w: rnd(0, 9) }; dragons.set(c, d); if (d.age === 0) land(d); }
    for (const [c, d] of dragons) d.clash = clash.has(c);
    if (B) B.quiet = false; wake();
  }
  function duel(pairs) {                                     // two dragons that guard each other trade fire
    if (!on) return; alarm = 1;
    for (const [a, b] of pairs.slice(0, 4)) { const p = dragons.get(a), q = dragons.get(b); if (!p || !q) continue; const [ax, ay] = centre(a), [bx, by] = centre(b), dx = bx - ax, dy = by - ay, r = Math.max(cell * .55, Math.hypot(dx, dy) * .52);
      breathe(p, dx, dy, r, .8, .32); breathe(q, -dx, -dy, r, .8, .32);
      later(.55, .55, (k, dt) => { for (let i = 0; i < 90 * dt; i++) spark((ax + bx) / 2, (ay + by) / 2, rnd(0, TAU), cell * rnd(2, 6), .5); }); }
  }
  function victory(from) {
    fogTo = 0; if (!on) return; const [fx, fy] = centre(from); dimTo = .66; let end = 0; roar();
    for (const d of dragons.values()) { const [x, y] = centre(d.c), t = .35 + Math.hypot(x - fx, y - fy) / S.w * 1.3; end = Math.max(end, t); const up = [(d.flip ? -1 : 1) * cell * .55, -cell]; breathe(d, up[0], up[1], cell * 1.25, .95, t);
      later(t, .95, (k, dt) => { d.hop = Math.sin(k * Math.PI) * .22; if (Math.random() < 26 * dt) ember(x + rnd(-.5, .5) * cell, y, rnd(-20, 20), -cell * rnd(.8, 2.4), 2.4); }, () => { d.hop = 0; }); }
    later(end + .75, .02, null, () => { dimTo = 0; flash = 1; for (let i = 0; i < 90; i++) ember(S.x + rnd(0, S.w), S.y + rnd(.2, 1) * S.w, rnd(-20, 20), -cell * rnd(.6, 2.6), 3, 1.1); for (let i = 0; i < 60; i++) { const a = rnd(0, TAU); spark(S.x + S.w / 2, S.y + S.w / 2, a, S.w * rnd(.4, 1.3), .9); } });
  }
  const scratch = c => { if (!on) return; const [x, y] = centre(c); for (let i = 0; i < 4; i++) smoke(x + rnd(-.2, .2) * cell, y + rnd(-.2, .2) * cell, rnd(-1, 1) * cell * .5, rnd(-.5, .3) * cell, cell * .2, .7, .4, SMOKE.pale); for (let i = 0; i < 5; i++) spark(x + rnd(-.15, .15) * cell, y + rnd(-.15, .15) * cell, rnd(0, TAU), cell * rnd(.8, 2.2), .3); };

  /* ----- drawing ----- */
  function stepParticles(dt) {
    for (const j of jobs) { const was = j.t; j.t += dt; if (j.t >= 0 && was < j.dur && j.step) j.step(clamp(j.t / j.dur), Math.min(dt, .04)); if (j.t >= j.dur && !j.over) { j.over = true; if (j.end) j.end(); } }
    jobs = jobs.filter(j => !j.over);
    for (const p of P) { p.t += dt; const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy = p.vy * q + p.lift * dt; if (p.k !== 'spark') p.vx += Math.sin(p.y * .035 + time * 2.4 + p.w) * cell * .55 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    P = P.filter(p => p.t < p.life);
  }
  function drawParticles(g) {
    const blit = (img, p, s, a) => { g.globalAlpha = a; const c = Math.cos(p.rot) * dpr, q = Math.sin(p.rot) * dpr; g.setTransform(c, q, -q, c, p.x * dpr, p.y * dpr); g.drawImage(img, -s / 2, -s / 2, s, s); };
    for (const p of P) if (p.k === 'smoke') { const k = p.t / p.life; blit(p.img[p.i], p, p.s0 + (p.s1 - p.s0) * ease(k), p.a * Math.min(1, k * 7) * (1 - k)); }
    for (const p of P) if (p.k === 'fire') { const k = p.t / p.life; blit(FIRE[Math.min(5, (k * 6.2) | 0)][p.i], p, (p.s0 + (p.s1 - p.s0) * ease(k)) * 1.15, Math.min(1, k * 12) * (1 - k * k) * .95); }
    if (PART.leaves) for (const p of P) if (p.k === 'leaf') { const k = p.t / p.life, c = Math.cos(p.rot) * dpr, q = Math.sin(p.rot) * dpr, s = p.s0, f = .5 + .5 * Math.abs(Math.sin(p.t * 3 + p.w)); g.globalAlpha = Math.min(1, (1 - k) * 4); g.setTransform(c * f, q * f, -q, c, p.x * dpr, p.y * dpr); g.drawImage(PART.leaves, p.i * 64, 0, 64, 64, -s * .7, -s * .7, s * 1.4, s * 1.4); }
    g.globalCompositeOperation = 'lighter';
    for (const p of P) if (p.k === 'fire' && p.t < p.life * .4) { const k = p.t / p.life; blit(glow, p, p.s0 * 1.9, .13 * (1 - k * 2.5)); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const p of P) if (p.k === 'ember') { const k = p.t / p.life, s = p.s0 * 2.6; g.globalAlpha = Math.min(1, k * 8) * (1 - k) * (.72 + .28 * Math.sin(p.t * 22 + p.w)); g.drawImage(glow, p.x - s / 2, p.y - s / 2, s, s); }
    g.lineCap = 'round'; for (const p of P) if (p.k === 'spark') { const k = p.t / p.life; g.globalAlpha = 1 - k; g.lineWidth = p.s0; g.strokeStyle = k < .3 ? '#fff4c4' : k < .65 ? '#ffb43c' : '#ff5a1a'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .032, p.y - p.vy * .032); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    // embers and sparks also need a dark side to read on bright glass
    g.fillStyle = '#e8480c'; for (const p of P) if (p.k === 'ember') { g.globalAlpha = (1 - p.t / p.life) * .8; g.beginPath(); g.arc(p.x, p.y, p.s0 * .3, 0, TAU); g.fill(); } g.globalAlpha = 1;
  }
  function drawUnder() {
    const g = ug, s = cell; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S.w, S.w); if (!B) return;
    if (fogK > .004) { g.globalAlpha = fogK; g.drawImage(bank, 0, 0, S.w, S.w);
      const T = on ? time : 3;
      for (const pass of [0, 1, 2]) for (const c of B.fog) { const a = c * 2.4 + pass * 2.1, z = s * (1.75 + .25 * Math.sin(T * .3 + a)) * (1 + (1 - fogK) * .8), x = (c % n + .5) * s + Math.sin(T * .27 + a) * s * .2, y = (((c / n) | 0) + .5) * s + Math.cos(T * .21 + a * 1.7) * s * .17 - (1 - fogK) * s; g.save(); g.globalAlpha = fogK * (pass === 2 ? .7 : .85); g.translate(x, y); g.rotate(Math.sin(T * .09 + a) * 1.4 + a); g.drawImage((pass === 2 ? SMOKE.fogLit : SMOKE.fog)[(c + pass) % 4], -z / 2, -z / 2, z, z); g.restore(); }
      g.strokeStyle = 'rgba(40,36,60,.34)'; g.lineWidth = 1; g.setLineDash([3, 4]); g.globalAlpha = fogK; for (const c of B.fog) g.strokeRect(c % n * s + .5, ((c / n) | 0) * s + .5, s, s); g.setLineDash([]); g.globalAlpha = 1; }
    for (const [i, q] of B.gaze.entries()) { const [dy, dx] = q.step, x = (q.c % n + .5) * s, y = (((q.c / n) | 0) + .5) * s, L = q.len * s + s * .5, ln = Math.hypot(dx, dy), ux = dx / ln, uy = dy / ln, far = L * ln, a = .8 + (on ? .1 * Math.sin(time * 9 + i * 2) * Math.sin(time * 5.3 + i) + .06 * Math.sin(time * 1.3 + i) : 0);
      g.save(); g.beginPath(); g.rect(0, 0, S.w, S.w); g.clip();
      for (let j = 0; j < 7; j++) { const h = 1 - j / 7, w0 = .03 + .11 * h, w1 = .06 + .43 * h, e = g.createLinearGradient(x, y, x + ux * far, y + uy * far); for (const [o, v] of [[0, .3], [.3, .17], [.8, .09], [1, .03]]) e.addColorStop(o, `rgba(255,${214 + j * 4},${104 + j * 14},${a * v})`); g.fillStyle = e; g.beginPath(); g.moveTo(x - uy * s * w0, y + ux * s * w0); g.lineTo(x + ux * far - uy * s * w1, y + uy * far + ux * s * w1); g.lineTo(x + ux * far + uy * s * w1, y + uy * far - ux * s * w1); g.lineTo(x + uy * s * w0, y - ux * s * w0); g.fill(); } g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; const z = s * (1.5 + .12 * (on ? Math.sin(time * 11 + i) : 0)); g.globalAlpha = .55 * a; g.drawImage(glow, x - z / 2, y - z / 2, z, z); g.globalAlpha = .8; g.fillStyle = '#fff6d0';
      for (let k = 0; k < q.len * 4; k++) { const t = ((k * .618 + (on ? time * .035 : 0) * (1 + k % 3)) % 1), o = Math.sin(k * 12.9 + (on ? time * .5 : 0)) * (.1 + t * .3) * s, r = s * .012 * (1 + k % 3); g.globalAlpha = .75 * (.5 + .5 * Math.sin((on ? time * 2 : 0) + k * 2.1)); g.beginPath(); g.arc(x + ux * far * t - uy * o, y + uy * far * t + ux * o, r, 0, TAU); g.fill(); } g.restore(); }
    for (const [j, c] of B.gates.entries()) { const x = (c % n + .5) * s, y = (((c / n) | 0) + .5) * s, z = s * 1.04, T = on ? time + j * 5 : 4; g.save(); g.translate(x, y); g.drawImage(swirl.heart, -z / 2, -z / 2, z, z); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const u = (i / 6 + T * .055) % 1, deep = (1 - u) ** 1.7, q = z * (.1 + .62 * deep), [img, , k] = swirl.rings[1 + i % 2]; g.save(); g.translate(s * .055 * (1 - deep) * Math.cos(T * .35), s * .055 * (1 - deep) * Math.sin(T * .35)); g.rotate(T * .5 + u * 5 + i * 1.9); g.globalAlpha = Math.min(1, u * 5) * deep ** .55 * .8; g.drawImage(img, -q / 2 * (k + .3), -q / 2 * (k + .3), q * (k + .3), q * (k + .3)); g.restore(); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const px = s * .05 * Math.cos(T * .35), py = s * .05 * Math.sin(T * .35), pz = z * .34; g.drawImage(swirl.pit, px - pz / 2, py - pz / 2, pz, pz); g.drawImage(swirl.lip, -z / 2, -z / 2, z, z); g.globalCompositeOperation = 'lighter';
      for (const [i, [img, v, k]] of swirl.rings.slice(0, 2).entries()) { const q = z * k * (1 + .025 * Math.sin(T * 1.3 + i * 2)); g.save(); g.rotate(T * v + i * 2); g.scale(1, .955); g.drawImage(img, -q / 2, -q / 2, q, q); g.restore(); }
      for (let i = 0; i < 9; i++) { const u = (i * .381 + T * .07 * (1 + i % 3 * .4)) % 1, a = i * 2.4 + T * (.7 + i % 4 * .2) + u * 3, r = s * (.47 - u * .36), q = s * .11 * Math.sin(u * Math.PI) * (.6 + .4 * Math.sin(T * 5 + i)); g.globalAlpha = .9; g.fillStyle = i % 2 ? '#ffd6ff' : '#c9f4ff'; const px = Math.cos(a) * r, py = Math.sin(a) * r; g.beginPath(); for (let k = 0; k < 8; k++) { const w = k % 2 ? q * .09 : q * .5; g.lineTo(px + Math.cos(k * Math.PI / 4) * w, py + Math.sin(k * Math.PI / 4) * w); } g.fill(); }
      g.restore(); }
  }
  let bank = null;                                           // the solid heart of the fog: soft edges, but walls on its border stay hidden
  function rollBank() { bank = make(S.w * dpr, S.w * dpr); const g = bank.getContext('2d'), s = cell * dpr, e = .15; g.filter = `blur(${s * .06}px)`; g.fillStyle = '#8b90a8'; g.beginPath(); for (const c of B ? B.fog : []) g.rect((c % n - e) * s, (((c / n) | 0) - e) * s, s * (1 + e * 2), s * (1 + e * 2)); g.fill(); }
  function drawOver(dt) {
    const g = og; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W + M * 2, H + M * 2);
    drawLife(g, dt);
    if (on) {
      for (const [x, y] of torches) if (Math.random() < dt * 20) { fire(M + x + rnd(-2, 2), M + y, rnd(-3, 3), -X(10), X(20), .6); if (Math.random() < .16) ember(M + x, M + y, rnd(-6, 6), -X(25), 1.6, .5); } }
    if (dim > .004) { g.fillStyle = `rgba(14,4,24,${dim})`; g.fillRect(S.x, S.y, S.w, S.w); }
    haunt += ((ghost < 0 ? 0 : 1) - haunt) * (on ? 1 - Math.exp(-dt * 1.4) : 1);
    if (ghost >= 0 && PART.wraith && haunt > .01) { const [gx, gy] = centre(ghost), T = on ? time : 2, z = cell * 1.36 * (.86 + .14 * haunt), x = clamp(gx, S.x + z * .46, S.x + S.w - z * .46), y = clamp(gy, S.y + z * .47, S.y + S.w - z * .47), img = PART.wraith, N = 34, bob = Math.sin(T * 1.1) * cell * .035; g.save(); g.globalAlpha = haunt * (.96 + .04 * Math.sin(T * 1.9)); g.translate(x + Math.sin(T * .7) * cell * .03, y - z / 2 + bob);
      for (let i = 0; i < N; i++) { const u = i / N, w = Math.sin(T * 2.1 - u * 6.5) * cell * .085 * u * u + Math.sin(T * 5 - u * 15) * cell * .012 * u, a = Math.round(u * z * dpr) / dpr, b = Math.round((i + 1) / N * z * dpr) / dpr; g.drawImage(img, 0, u * img.height, img.width, img.height / N, -z / 2 + w, a, z, b - a); }
      g.globalCompositeOperation = 'lighter'; for (const m of [-1, 1]) { const q = z * (.13 + .04 * Math.sin(T * 2.3) + .02 * Math.sin(T * 13)); g.globalAlpha = haunt * .6; g.drawImage(glow, z * (-.03 + m * .044) - q / 2, z * .26 - q / 2, q, q); } g.restore();
      if (on && Math.random() < dt * 5) smoke(x + rnd(-.25, .25) * cell, y + cell * .4, rnd(-6, 6), -cell * .12, cell * .32, 1.8, .3, SMOKE.dark); }
    if (sprite) for (const d of dragons.values()) {
      const [x, y] = centre(d.c), fall = clamp(d.age / .3), k = ease(fall), idle = on ? Math.sin(time * 1.7 + d.w) : 0;
      const z = sprite.size * (1.75 - .75 * k) * (1 + idle * .012), yy = y - (1 - k) * cell * .9 - (d.hop || 0) * cell;
      const up = (1 - k) + (d.hop || 0) * 2, wide = cell * (.86 + up * .3); g.globalAlpha = clamp(1 - up * .6) * k; g.drawImage(sprite.pool, x - wide / 2, y + cell * .33, wide, wide * .26); g.globalAlpha = 1;
      drawDragon(g, sprite.shade, x + cell * (.045 + up * .1), y + cell * (.075 + up * .2), z, d.flip, d.beat, d.amp, k * .8);
      drawDragon(g, sprite.cool, x, yy, z, d.flip, d.beat, d.amp, k); if (d.hot > .02) drawDragon(g, sprite.hot, x, yy, z, d.flip, d.beat, d.amp, d.hot * k);
    }
    drawParticles(g);
    if (flash > .01) { g.globalCompositeOperation = 'lighter'; const f = g.createRadialGradient(S.x + S.w / 2, S.y + S.w / 2, 0, S.x + S.w / 2, S.y + S.w / 2, S.w * .8); f.addColorStop(0, `rgba(255,225,150,${flash * .75})`); f.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = f; g.fillRect(S.x, S.y, S.w, S.w); g.globalCompositeOperation = 'source-over'; }
  }
  function frame(dt) {
    time += dt; const to = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt));
    dim = to(dim, dimTo, dimTo ? 5 : 3); flash = to(flash, 0, 2.6); fogK = on ? to(fogK, fogTo, fogTo ? 4 : 1.1) : fogTo;
    for (const d of dragons.values()) { d.age += dt; const want = d.age < .55 ? 1 : d.beatTo; d.amp = to(d.amp, want, want ? 14 : 5); d.beat += dt * (d.age < .55 ? 19 : 13); d.hot = to(d.hot, d.heat, d.heat ? 12 : 2.4); d.beatTo = 0; d.heat = 0;
      if (!on) continue; const [mx, my] = mouth(d);
      if (d.clash && d.age > .6) { const [x, y] = centre(d.c); if (Math.random() < 13 * dt) fire(x + rnd(-.38, .38) * cell, y + cell * .42, rnd(-5, 5), -cell * .4, cell * .3, .7); if (Math.random() < 3 * dt) smoke(x + rnd(-.3, .3) * cell, y, 0, -cell * .5, cell * .5, 1.6, .3, SMOKE.dark); }
      else if (Math.sin(time * .8 + d.w * 3) > .82 && Math.random() < 9 * dt) smoke(mx, my, (d.flip ? -1 : 1) * cell * .22, -cell * .14, cell * .16, 1.5, .42, SMOKE.pale); }
    if (on) { for (const c of hintCells) if (Math.random() < 15 * dt) { const [x, y] = centre(c), a = rnd(0, TAU); ember(x + Math.cos(a) * cell * .42, y + Math.sin(a) * cell * .42, -Math.sin(a) * cell * .5, Math.cos(a) * cell * .5 - cell * .2, 1, .9); }
      if (Math.random() < dt * .9) ember(S.x + rnd(0, S.w), S.y + S.w, rnd(-8, 8), -cell * rnd(.5, 1.2), 3.4, .7); }
    stepParticles(dt); drawUnder(); drawOver(dt);
    cg.setTransform(dpr, 0, 0, dpr, 0, 0); cg.clearRect(0, 0, W, archH); if (front) drawSky(cg, dt);
  }
  let raf = 0, lastT = 0, acc = 0;
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now; acc += dt;
    const busy = jobs.length || flash > .02 || Math.abs(dim - dimTo) > .01 || P.length > 60 || [...dragons.values()].some(d => d.age < .8 || d.amp > .03);
    if (busy || acc > 1 / 32) { frame(Math.min(acc, .05)); acc = 0; }                    // calm scenes run at about 30 frames a second
    if (on && seen) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  new ResizeObserver(size).observe($('window'));
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) wake(); }).observe($('window'));

  /* A new board rolls in behind smoke. */
  function board(b, solved, quiet) {
    B = { ...b, quiet: true }; n = b.n; dragons.clear(); P = []; jobs = []; hintCells = []; dim = dimTo = flash = 0; fogTo = b.fog.length && !solved ? 1 : 0; fogK = fogTo; size();
    if (on && !quiet) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) smoke(S.x + (x + rnd(.2, .8)) * S.w / 7, S.y + (y + rnd(.2, .8)) * S.w / 7, rnd(-1, 1) * cell * 1.4, rnd(-1.2, .4) * cell, S.w * .3, 1.25, 1, (x + y) % 3 ? SMOKE.ash : SMOKE.dark);
  }
  function enable(v) { on = v; if (!v) { P = []; jobs = []; dim = dimTo = flash = 0; for (const d of dragons.values()) { d.age = 9; d.amp = d.hot = d.hop = 0; } } wake(); }
  waiting.push(() => wake());
  return { board, sync, duel, victory, roar, flyBy: () => { fly = 27 * Math.ceil(time / 27 + 1) - 3.4 - time; wake(); }, fogLift: v => { fogTo = v ? 0 : 1; wake(); }, scratch, enable, fogBack: () => { jobs = []; for (const d of dragons.values()) d.hop = 0; fogTo = B && B.fog.length ? 1 : 0; dimTo = 0; }, count: () => P.length };
}
  return create;
})();
