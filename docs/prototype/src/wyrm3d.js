/* ---------- a small 3D dragon: a skinned tube, two jointed wings and a painter's-order rasteriser on a 2D canvas ---------- */
const Wyrm3D = (() => {
  'use strict';
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const keys = (k, u) => { for (let i = 1; i < k.length; i++) if (u <= k[i][0]) { const [a, p] = k[i - 1], [b, q] = k[i]; return p + (q - p) * smooth((u - a) / (b - a)); } return k[k.length - 1][1]; };
  const GIRTH = [[0, .09], [.03, .15], [.07, .27], [.115, .17], [.2, .2], [.3, .36], [.4, .5], [.5, .42], [.62, .22], [.8, .1], [1, .012]];
  const RINGS = 40, SIDES = 14;

  /* Pose in body space: x forward, y up, z to the dragon's right. */
  function pose(t, beat, glide, turn) {
    const faces = [], lines = [];                            // faces: points, kind; lines: bones
    const spine = u => { const tail = Math.max(0, u - .5) * 2, neck = 1 - smooth(u / .3);
      return [2.5 - u * 7, neck * .95 - .34 * Math.sin(u * 21) * neck * (1 - neck * .4) + Math.sin(t * 2.1 - u * 7) * .3 * tail - .18 * tail + Math.sin(beat + .6) * .1 * (1 - glide), Math.sin(t * 1.5 - u * 6) * .3 * tail - turn * (tail * tail * 1.5 - neck * .55)]; };
    const rings = [];
    for (let i = 0; i <= RINGS; i++) { const u = i / RINGS, c = spine(u), f = unit(sub(spine(Math.max(0, u - .01)), spine(Math.min(1, u + .01)))), r = unit(cross(f, [0, 1, 0])), up = cross(r, f), g = keys(GIRTH, u) * 1.18, flat = u < .1 ? .78 : 1;
      rings.push({ c, up, r, g, p: Array.from({ length: SIDES }, (_, k) => { const a = k / SIDES * Math.PI * 2; return add(add(c, r, Math.sin(a) * g), up, Math.cos(a) * g * flat); }) }); }
    for (let i = 0; i < RINGS; i++) for (let k = 0; k < SIDES; k++) { const q = (k + 1) % SIDES, a = rings[i], b = rings[i + 1]; faces.push({ p: [a.p[k], a.p[q], b.p[q], b.p[k]], out: a.c, kind: k > 4 && k < 10 ? 'belly' : 'hide' }); }
    for (let i = 3; i < RINGS - 1; i += 1) { const a = rings[i], b = rings[i + 1], h = .1 + a.g * .5; const top = add(a.c, a.up, a.g); faces.push({ p: [top, add(b.c, b.up, b.g), add(add(b.c, b.up, b.g + h), sub(b.c, a.c), .7)], kind: 'horn' }); }
    // head: brow horns, jaw, eyes
    const h = rings[2], hf = unit(sub(rings[1].c, rings[3].c));
    for (const s of [1, -1]) { const base = add(add(h.c, h.up, h.g * .6), h.r, s * h.g * .55); faces.push({ p: [add(base, hf, .1), add(base, hf, -.12), add(add(add(base, hf, -.62), h.up, .34), h.r, s * .14)], kind: 'horn' }); faces.push({ p: [add(h.c, h.r, s * h.g * .9), add(add(h.c, h.r, s * h.g * .9), hf, -.12), add(add(add(h.c, hf, -.4), h.r, s * .34), h.up, -.02)], kind: 'horn' }); }
    const snout = rings[0], open = .1 + .16 * Math.max(0, Math.sin(t * .7)); faces.push({ p: [add(add(h.c, h.up, -h.g * .5), h.r, .1), add(add(h.c, h.up, -h.g * .5), h.r, -.1), add(add(snout.c, h.up, -.08 - open), hf, -.04)], kind: 'hide' });
    const eyes = [1, -1].map(s => ({ p: add(add(add(h.c, hf, .1), h.up, h.g * .38), h.r, s * h.g * .82), c: h.c }));
    // tail blade
    const e = rings[RINGS], ef = unit(sub(rings[RINGS - 2].c, e.c)); faces.push({ p: [add(e.c, ef, .3), add(add(e.c, e.r, .3), ef, -.12), add(e.c, ef, -.6), add(add(e.c, e.r, -.3), ef, -.12)], kind: 'skin' });
    // wings: arm, forearm, four fingers with curved skin between them
    const lift = Math.sin(beat) * (1 - glide * .82) + glide * .22, lag = Math.sin(beat - .95) * (1 - glide * .8) + glide * .05;
    for (const s of [1, -1]) {
      const sh = add(add(rings[13].c, rings[13].up, .26), rings[13].r, s * .3), hip = add(rings[25].c, rings[25].r, s * .14);
      const dir = (sweep, a) => [-Math.sin(sweep), Math.sin(a) * Math.cos(sweep * .6), Math.cos(a) * s * Math.cos(sweep)];
      const a1 = lift * .82 + .12, a2 = lift * .3 + lag * .62, el = add(sh, unit(dir(.35, a1)), 1.35), wr = add(el, unit(dir(-.42, a2)), 1.5);
      const tips = [[.05, 2.7], [.55, 2.95], [1.02, 2.8], [1.42, 2.6]].map(([w, l], i) => { const a3 = lag * .85 - .1 - i * .05, m = add(wr, unit(dir(w * .8, a3)), l * .55); return { m, e: add(m, unit(dir(w * 1.12, a3 - .28)), l * .5) }; });
      const skin = (o, A, B) => { const ma = A.m, mb = B.m, sag = add(mix(mix(A.e, B.e, .5), o, .24), [0, .1 * lag, 0]); faces.push({ p: [o, ma, mb], kind: 'skin' }, { p: [ma, A.e, sag], kind: 'skin' }, { p: [mb, sag, B.e], kind: 'skin' }, { p: [ma, sag, mb], kind: 'skin' }); };
      for (let i = 0; i < 3; i++) skin(wr, tips[i], tips[i + 1]);
      const root = { m: mix(el, hip, .5), e: hip }; skin(mix(wr, el, .5), tips[3], root); faces.push({ p: [wr, tips[3].m, mix(wr, el, .5)], kind: 'skin' }, { p: [mix(wr, el, .5), root.m, el], kind: 'skin' }, { p: [sh, el, hip], kind: 'skin' });
      lines.push([sh, el, .17], [el, wr, .13], ...tips.flatMap(q => [[wr, q.m, .075], [q.m, q.e, .045]]), [wr, add(wr, [.42, .16, 0]), .06]);
      // tucked legs
      const kn = add(add(rings[23].c, rings[23].r, s * .3), [-.15, -.34, 0]), ft = add(kn, [-.62, .1, 0]); lines.push([add(rings[22].c, rings[22].r, s * .2), kn, .3], [kn, ft, .15]);
      const k2 = add(add(rings[14].c, rings[14].r, s * .28), [.05, -.52, 0]); lines.push([add(rings[14].c, rings[14].r, s * .2), k2, .2], [k2, add(k2, [-.4, -.02, 0]), .11]);
    }
    return { faces, lines, eyes, mouth: add(snout.c, h.up, -.06), fwd: hf };
  }

  const TONE = { hide: [[30, 13, 38], [190, 112, 122]], belly: [[34, 14, 28], [176, 104, 84]], horn: [[30, 16, 30], [214, 168, 140]], skin: [[44, 14, 42], [178, 62, 54]] };
  /* view: { pos, fwd, bank, F, cx, cy, light }. World: x right, y up, z away from the viewer. Returns screen points for the mouth. */
  function draw(g, t, view, beat, glide) {
    const f = unit(view.fwd), r0 = unit(cross(f, [0, 1, 0])), u0 = cross(r0, f), cb = Math.cos(view.bank), sb = Math.sin(view.bank);
    const up = add([u0[0] * cb, u0[1] * cb, u0[2] * cb], r0, sb), rt = add([r0[0] * cb, r0[1] * cb, r0[2] * cb], u0, -sb), k = view.scale || 1;
    const world = p => add(add(add(view.pos, f, p[0] * k), up, p[1] * k), rt, p[2] * k), scr = w => [view.cx + w[0] / w[2] * view.F, view.cy - w[1] / w[2] * view.F];
    const m = pose(t, beat, glide, view.turn || 0), L = unit(view.light), list = [];
    for (const q of m.faces) { const w = q.p.map(world); let nrm = unit(cross(sub(w[1], w[0]), sub(w[2], w[0]))); const mid = w.reduce((a, b) => add(a, b), [0, 0, 0]).map(x => x / w.length);
      if (q.out) { if (dot(nrm, sub(mid, world(q.out))) < 0) nrm = nrm.map(x => -x); if (dot(nrm, mid) > .05 * mid[2]) continue; }
      const to = dot(nrm, mid) > 0 ? nrm.map(x => -x) : nrm, d = dot(to, L), rim = 1 - Math.abs(dot(nrm, unit(mid)));
      let v = q.kind === 'skin' ? (d > 0 ? d * .6 : -d * .95) + .1 : Math.max(0, d) * .75 + rim ** 2.5 * .75; v = Math.min(1, v + .1);
      const [a, b] = TONE[q.kind], tone = v => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * v))})`;
      list.push({ z: mid[2], pts: w.map(scr), c: tone(v), c2: q.kind === 'skin' ? tone(v * .32) : 0 }); }
    for (const [a, b, wd] of m.lines) { const A = world(a), B = world(b); list.push({ z: (A[2] + B[2]) / 2 - .06, line: [scr(A), scr(B)], w: Math.max(.7, wd * k * view.F / A[2]), c: '#2b1526', hi: '#7d4a58' }); }
    list.sort((a, b) => b.z - a.z); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const q of list) if (q.pts) { let c = q.c; if (q.c2) { const [o, ...e] = q.pts, x = e.reduce((s, p) => s + p[0], 0) / e.length, y = e.reduce((s, p) => s + p[1], 0) / e.length; c = g.createLinearGradient(o[0], o[1], o[0] + (x - o[0]) * 1.3, o[1] + (y - o[1]) * 1.3); c.addColorStop(0, q.c2); c.addColorStop(1, q.c); } g.fillStyle = g.strokeStyle = c; g.lineWidth = .7; g.beginPath(); q.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.stroke(); }
      else for (const [c, w, o] of [[q.c, q.w, 0], [q.hi, q.w * .28, -q.w * .22]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q.line[0][0], q.line[0][1] + o); g.lineTo(q.line[1][0], q.line[1][1] + o); g.stroke(); }
    const at = scr(world(m.mouth)), ahead = scr(world(add(m.mouth, m.fwd, 1)));
    for (const q of m.eyes) { const w = world(q.p), p = scr(w), s = Math.max(.6, .055 * k * view.F / w[2]); if (dot(sub(w, world(q.c)), w) < 0) { g.fillStyle = '#ffce54'; g.beginPath(); g.arc(p[0], p[1], s, 0, 7); g.fill(); } }
    return { at, aim: [ahead[0] - at[0], ahead[1] - at[1]], unit: k * view.F / view.pos[2] };
  }
  return { draw };
})();
