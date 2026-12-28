/* ---------- engine: logic-only solver, grader and generator. No DOM. ---------- */
const Engine = (() => {
  'use strict';
  const OPEN = 0, OUT = 1, DRAGON = 2;
  const DIRS = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];   // N, NE, E, SE, S, SW, W, NW
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];

  const CHARMS = {
    fire:    { kind: 'reach', name: 'Dragonfire' },
    leap:    { kind: 'reach', name: 'Griffin leap' },
    loop:    { kind: 'reach', name: 'Endless corridor' },
    owls:    { kind: 'clue',  name: 'Enchanted lanterns', max: 6 },
    runes:   { kind: 'clue',  name: 'Runestones', max: 6 },
    portals: { kind: 'clue',  name: 'Twin portals', max: 4 },
    ghost:   { kind: 'room',  name: 'Haunted chamber' },
    mist:    { kind: 'veil',  name: 'Creeping fog' },
  };
  // Tier = how hard the reasoning is. A level needs a tier in floor..ceil.
  const TECH = {
    rune:   { tier: 1, name: 'Read the runestone' },
    owl:    { tier: 1, name: 'Follow the light' },
    twin:   { tier: 1, name: 'Portal twin' },
    sealed: { tier: 1, name: 'Sealed portal' },
    last:   { tier: 1, name: 'Last free square' },
    cross:  { tier: 2, name: 'Crossroads' },
    hall:   { tier: 2, name: 'Great hall' },
    line:   { tier: 2, name: 'Claimed line' },
    shadow: { tier: 3, name: 'Fatal square' },
    pair:   { tier: 4, name: 'Two for two' },
    triple: { tier: 4, name: 'Three for three' },
    quad:   { tier: 4, name: 'Four for four' },
    runeSet:{ tier: 4, name: 'Runestone patterns' },
    chain1: { tier: 5, name: 'Short prophecy' },
    chain2: { tier: 6, name: 'Long prophecy' },
  };
  const LEVELS = {
    novice:     { label: 'Novice',     n: 7, floor: 1, ceil: 2 },
    apprentice: { label: 'Apprentice', n: 8, floor: 3, ceil: 3 },
    adept:      { label: 'Adept',      n: 8, floor: 4, ceil: 4 },
    sorcerer:   { label: 'Sorcerer',   n: 9, floor: 5, ceil: 5 },
    archmage:   { label: 'Archmage',   n: 9, floor: 6, ceil: 6, many: 3 },
  };

  const meets = (L, g) => g.solved && (g.tier >= L.floor || (L.many && g.counts.chain1 >= L.many));
  /* Rules that thin out the boards too much need one more row to have enough of them. */
  const sizeOf = (level, charms) => Math.max(LEVELS[level].n, !charms.includes('leap') ? 0 : charms.length > 1 && level === 'adept' ? 9 : 8);
  const clashing = charms => (charms.includes('fire') && charms.includes('leap'))     // no board up to 9 x 9 allows both
    || (charms.includes('ghost') && charms.includes('mist'));                        // an empty chamber and hidden walls: too vague

  /* ----- geometry ----- */
  const wrap = (x, n) => (x % n + n) % n;
  /* Squares a dragon guards beyond its own row, column and chamber. */
  function reachOf(c, n, charms) {
    const r = (c / n) | 0, k = c % n, out = new Set();
    const add = (a, b) => { if (a >= 0 && b >= 0 && a < n && b < n) out.add(a * n + b); };
    for (const [dr, dk] of DIRS) {
      if (charms.includes('loop')) add(wrap(r + dr, n), wrap(k + dk, n)); else add(r + dr, k + dk);
      if (charms.includes('fire') && dr && dk) for (let i = 2; i < n; i++) add(r + dr * i, k + dk * i);
    }
    if (charms.includes('leap')) for (const [dr, dk] of KNIGHT) add(r + dr, k + dk);
    out.delete(c);
    return [...out];
  }
  const reachCache = {};
  function reach(n, charms) {
    const key = n + charms.filter(x => CHARMS[x].kind === 'reach').sort().join();
    return reachCache[key] ||= Array.from({ length: n * n }, (_, c) => reachOf(c, n, charms));
  }
  const around = (c, n) => reachOf(c, n, []);          // the 8 squares round a runestone (never wraps)
  function ray(c, dir, n) {
    const out = [], [dr, dk] = DIRS[dir];
    for (let r = ((c / n) | 0) + dr, k = c % n + dk; r >= 0 && k >= 0 && r < n && k < n; r += dr, k += dk) out.push(r * n + k);
    return out;
  }

  /* ----- compile a puzzle into groups and guard lists -----
     A group must hold at least one dragon; a unit (row, column, chamber) holds at most one.
     A square in the fog has no known chamber: it could belong to any chamber that borders the fog. So those
     chambers' groups include the fog, while their units and guards only know the squares in plain sight. */
  function compile(p) {
    const { n, charms } = p, fog = new Set(p.mist || []), region = p.region.map((x, c) => fog.has(c) ? -1 : x), size = n * n, base = reach(n, charms), rooms = Math.max(...p.region) + 1;
    const mk = (kind, id, cells, extra) => ({ kind, id, cells, set: new Set(cells), ...extra });
    const rows = [], cols = [], regs = Array.from({ length: rooms }, () => []);
    for (let i = 0; i < n; i++) {
      rows.push(mk('row', i, Array.from({ length: n }, (_, k) => i * n + k)));
      cols.push(mk('col', i, Array.from({ length: n }, (_, k) => k * n + i)));
    }
    for (let c = 0; c < size; c++) if (region[c] >= 0) regs[region[c]].push(c);
    const regions = regs.map((cells, i) => mk('room', i, cells));
    const borders = new Set([...fog].flatMap(c => nextTo(c, n)).map(c => region[c]).filter(x => x >= 0));
    const homes = regions.map(g => borders.has(g.id) ? mk('room', g.id, [...g.cells, ...fog], { foggy: true }) : g);
    const guards = Array.from({ length: size }, (_, c) => {
      const s = new Set(base[c]), r = (c / n) | 0, k = c % n;
      for (const x of rows[r].cells) s.add(x);
      for (const x of cols[k].cells) s.add(x);
      if (region[c] >= 0) for (const x of regs[region[c]]) s.add(x);
      s.delete(c);
      return s;
    });
    const runes = (p.runes || []).map((q, i) => mk('rune', i, around(q.c, n), { at: q.c, k: q.k }));
    const owls = (p.owls || []).map((q, i) => mk('owl', i, ray(q.c, q.dir, n), { at: q.c, dir: q.dir }));
    const twin = new Int16Array(size).fill(-1);
    for (const [a, b] of p.portals || []) { twin[a] = b; twin[b] = a; }
    const units = [...regions, ...rows, ...cols];
    return { n, size, rows, cols, regions, homes, fog, units, guards, runes, owls, twin, ghost: charms.includes('ghost'),
             musts: [...homes, ...rows, ...cols, ...runes.filter(q => q.k > 0), ...owls], blocked: [...runes, ...owls].map(q => q.at) };
  }

  /* ----- state ----- */
  function start(P, dragons = [], marks = []) {
    const s = new Uint8Array(P.size);
    for (const c of P.blocked) s[c] = OUT;
    for (const c of marks) s[c] = OUT;
    for (const c of dragons) put(P, s, c);
    return s;
  }
  function put(P, s, c) { s[c] = DRAGON; for (const x of P.guards[c]) if (s[x] === OPEN) s[x] = OUT; }
  const count = (s, cells, v) => { let k = 0; for (const c of cells) if (s[c] === v) k++; return k; };
  const open = (s, cells) => cells.filter(c => s[c] === OPEN);
  const dead = (s, g) => { for (const c of g.cells) if (s[c] !== OUT) return false; return true; };
  /* The haunted chamber, once it shows: the one with no square left. -1 while hidden. */
  function haunted(P, s) { if (P.ghost) for (const g of P.regions) if (dead(s, g)) return g.id; return -1; }
  const isMust = (P, g, h) => !(P.ghost && g.kind === 'room') || (h >= 0 && g.id !== h);
  function apply(P, s, st) {
    if (st.place) for (const c of st.place) put(P, s, c);
    if (st.out) for (const c of st.out) s[c] = OUT;
  }

  /* ----- techniques: each returns the first step it finds, or null ----- */
  function readClues(P, s) {
    for (const q of P.runes) {
      const o = open(s, q.cells);
      if (o.length && count(s, q.cells, DRAGON) === q.k) return { tech: 'rune', group: q, cells: [q.at], out: o };
    }
    for (const q of P.owls) {
      if (q.dir % 2) continue;
      const line = q.dir % 4 ? P.rows[(q.at / P.n) | 0] : P.cols[q.at % P.n];
      const o = open(s, line.cells).filter(c => !q.set.has(c));
      if (o.length) return { tech: 'owl', group: q, line, cells: [q.at], out: o };
    }
    for (let c = 0; c < P.size; c++) {
      const t = P.twin[c]; if (t < 0 || s[t] !== OPEN) continue;
      if (s[c] === DRAGON) return { tech: 'twin', cells: [c], place: [t] };
      if (s[c] === OUT) return { tech: 'sealed', cells: [c], out: [t] };
    }
    return null;
  }
  function last(P, s) {
    const h = haunted(P, s);
    for (const g of P.musts) {
      if (!isMust(P, g, h) || count(s, g.cells, DRAGON)) continue;
      const o = open(s, g.cells);
      if (o.length === 1) return { tech: 'last', group: g, cells: g.cells, place: o };
    }
    return null;
  }
  /* A chamber that owns a whole row and a whole column (every free square of both) has its dragon where they cross:
     the row's dragon and the column's dragon are both in that chamber, and it has only one. */
  function cross(P, s) {
    for (const g of P.regions) {
      const o = open(s, g.cells); if (o.length < 2) continue;
      const owns = l => { const f = open(s, l.cells); return f.length > 0 && !count(s, l.cells, DRAGON) && f.every(c => g.set.has(c)); };
      const row = P.rows.find(owns), col = row && P.cols.find(owns);
      if (!col) continue;
      const c = row.id * P.n + col.id;
      if (s[c] === OPEN) return { tech: 'cross', group: g, lines: [row, col], cells: [...open(s, row.cells), ...open(s, col.cells)], place: [c] };
    }
    return null;
  }
  /* Every free square of a group lies in one row, column or chamber, so the rest of that unit is out. */
  function line(P, s) {
    const h = haunted(P, s);
    for (const g of P.musts) {
      if (!isMust(P, g, h) || count(s, g.cells, DRAGON)) continue;
      const o = open(s, g.cells);
      if (!o.length) continue;
      for (const u of P.units) {
        if (u === g || (u.kind === 'room' && g.kind === 'room' && u.id === g.id) || !o.every(c => u.set.has(c))) continue;
        const out = open(s, u.cells).filter(c => !g.set.has(c));
        if (out.length) return { tech: u.kind === 'room' && (g.kind === 'row' || g.kind === 'col') ? 'hall' : 'line', group: g, unit: u, cells: o, out };
      }
    }
    return null;
  }
  /* What goes wrong in this position, or null. */
  function broken(P, s) {
    let empty = -1;
    if (P.ghost) for (const g of P.regions) if (dead(s, g)) { if (empty >= 0) return { why: 'ghosts', groups: [P.regions[empty], g] }; empty = g.id; }
    for (const g of P.musts) if (!(P.ghost && g.kind === 'room') && dead(s, g)) return { why: 'empty', groups: [g] };
    for (const q of P.runes) {
      const d = count(s, q.cells, DRAGON);
      if (d > q.k) return { why: 'over', groups: [q] };
      if (d + count(s, q.cells, OPEN) < q.k) return { why: 'under', groups: [q] };
    }
    return null;
  }
  /* Put a dragon on x and follow portals only. Returns {bad} or {s, placed}. */
  function trial(P, s0, x) {
    const s = s0.slice(), placed = [];
    const todo = [x];
    while (todo.length) {
      const c = todo.pop();
      if (s[c] === DRAGON) continue;
      if (s[c] === OUT) return { bad: { why: 'portal', groups: [], cell: c }, placed };
      put(P, s, c); placed.push(c);
      if (P.twin[c] >= 0) todo.push(P.twin[c]);
    }
    for (let c = 0; c < P.size; c++) {
      const t = P.twin[c];
      if (t >= 0 && s[c] === OUT) { if (s[t] === DRAGON) return { bad: { why: 'portal', groups: [], cell: c }, placed }; s[t] = OUT; }
    }
    return { s, placed, bad: broken(P, s) };
  }
  function shadow(P, s) {
    let st = null;
    for (let c = 0; c < P.size; c++) {
      if (s[c] !== OPEN) continue;
      const t = trial(P, s, c);
      if (!t.bad) continue;
      if (!st) {
        st = { tech: 'shadow', out: [c], cells: t.bad.groups.flatMap(g => open(s, g.cells)), bad: t.bad, twin: t.placed[1] };
        if (st.twin !== undefined || t.bad.groups.length !== 1) return st;
      } else if (t.placed.length === 1 && t.bad.why === st.bad.why && t.bad.groups.length === 1 && t.bad.groups[0] === st.bad.groups[0]) st.out.push(c);   // same reason, same hint
    }
    return st;
  }
  function* combos(k, n, from = 0, pick = []) {
    if (pick.length === k) { yield pick; return; }
    for (let i = from; i < n; i++) yield* combos(k, n, i + 1, [...pick, i]);
  }
  /* k chambers squeezed into k lines own those lines; k lines covered by k chambers own those chambers.
     While the haunted chamber is hidden, one chamber may be empty, so it takes k+1 chambers. */
  function sets(k, tech) {
    return (P, s) => {
      const h = haunted(P, s), spare = P.ghost && h < 0 ? 1 : 0;
      const live = P.homes.filter(g => g.id !== h && !count(s, P.regions[g.id].cells, DRAGON) && !(g.foggy && count(s, [...P.fog], DRAGON)));
      const roomOf = new Int16Array(P.size).fill(-1); for (const g of P.regions) for (const c of g.cells) roomOf[c] = g.id;
      for (const lines of [P.rows, P.cols]) {
        const free = lines.filter(l => !count(s, l.cells, DRAGON));
        const lineOf = lines === P.rows ? c => (c / P.n) | 0 : c => c % P.n;
        if (free.length <= k) continue;
        for (const pick of combos(k, free.length)) {
          const L = pick.map(i => free[i]), ids = new Set(L.map(l => l.id));
          const inside = live.filter(g => g.cells.every(c => s[c] !== OPEN || ids.has(lineOf(c))));
          if (inside.length === k + spare) {
            const own = new Set(inside.map(g => g.id));
            const out = L.flatMap(l => open(s, l.cells)).filter(c => roomOf[c] >= 0 && !own.has(roomOf[c]));
            if (out.length) return { tech, rooms: inside, lines: L, by: 'rooms', cells: inside.flatMap(g => open(s, g.cells)), out, spare };
          }
          const touch = new Set(L.flatMap(l => open(s, l.cells)).map(c => roomOf[c]));
          if (touch.size === k && !touch.has(-1)) {
            const R = [...touch].map(i => P.regions[i]);
            const out = R.flatMap(g => open(s, g.cells)).filter(c => !ids.has(lineOf(c)));
            if (out.length) return { tech, rooms: R, lines: L, by: 'lines', cells: L.flatMap(l => open(s, l.cells)), out };
          }
        }
      }
      return null;
    };
  }
  /* List every way the missing dragons fit round a runestone; squares in none of them are out, in all of them are dragons. */
  function runeSet(P, s) {
    for (const q of P.runes) {
      const need = q.k - count(s, q.cells, DRAGON), o = open(s, q.cells);
      if (need < 2 || o.length < need) continue;
      const ways = [...combos(need, o.length)].map(w => w.map(i => o[i])).filter(w => w.every((a, i) => w.every((b, j) => i >= j || !P.guards[a].has(b))));
      if (!ways.length) continue;
      const all = o.filter(c => ways.every(w => w.includes(c))), none = o.filter(c => !ways.some(w => w.includes(c)));
      if (all.length) return { tech: 'runeSet', group: q, cells: o, place: [all[0]], ways: ways.length };
      if (none.length) return { tech: 'runeSet', group: q, cells: o.filter(c => !none.includes(c)), out: none, ways: ways.length };
    }
    return null;
  }
  /* Suppose a dragon stands on x. Follow at most `depth` forced dragons; if the castle breaks, x is out.
     The shortest chain is the one returned. */
  function follow(P, s, depth) {
    const h = haunted(P, s), seen = new Set();
    for (const g of P.musts) {
      if (!isMust(P, g, h) || count(s, g.cells, DRAGON)) continue;
      const o = open(s, g.cells);
      if (o.length !== 1 || seen.has(o[0])) continue;
      seen.add(o[0]);
      const t = trial(P, s, o[0]), link = { cell: o[0], group: g };
      if (t.bad) return { links: [link], bad: t.bad };
      if (depth > 1) { const f = follow(P, t.s, depth - 1); if (f) return { links: [link, ...f.links], bad: f.bad }; }
    }
    return null;
  }
  function chain(tech, from, to) {
    return (P, s) => {
      for (let d = from; d <= to; d++) for (let c = 0; c < P.size; c++) {
        if (s[c] !== OPEN) continue;
        const t = trial(P, s, c); if (t.bad) continue;
        const f = follow(P, t.s, d);
        if (f) return { tech, out: [c], links: f.links, bad: f.bad, twin: t.placed[1], cells: f.links.map(l => l.cell) };
      }
      return null;
    };
  }
  const LADDER = [
    [1, readClues], [1, last], [2, cross], [2, line], [3, shadow],
    [4, sets(2, 'pair')], [4, runeSet], [4, sets(3, 'triple')], [4, sets(4, 'quad')],
    [5, chain('chain1', 1, 1)], [6, chain('chain2', 2, 3)],
  ];
  function nextStep(P, s, maxTier = 6) {
    for (const [tier, fn] of LADDER) {
      if (tier > maxTier) break;
      const st = fn(P, s);
      if (st) { st.tier = tier; st.name = TECH[st.tech].name; return st; }
    }
    return null;
  }
  /* Always the cheapest step, never a guess. A finished solve proves the solution is unique. */
  function solve(p, maxTier = 6, keep = false) {
    const P = compile(p), s = start(P), steps = [], counts = {};
    let left = p.n, tier = 0;
    while (left) {
      const st = nextStep(P, s, maxTier);
      if (!st) break;
      apply(P, s, st);
      if (st.place) left -= st.place.length;
      tier = Math.max(tier, st.tier);
      counts[st.tech] = (counts[st.tech] || 0) + 1;
      if (keep) steps.push(st);
    }
    return { solved: !left, tier, counts, steps, dragons: [...s.keys()].filter(c => s[c] === DRAGON) };
  }

  /* ----- brute force: only shapes and double-checks puzzles, never grades them ----- */
  function solutions(p, limit = 2, rnd = null) {
    const P = compile(p), { n } = P, found = [], pick = [], free = new Uint8Array(P.size).fill(1);
    for (const c of P.blocked) free[c] = 0;
    const ok = () => P.runes.every(q => pick.filter(c => q.set.has(c)).length === q.k)
      && P.owls.every(q => pick.some(c => q.set.has(c)))
      && pick.every(c => P.twin[c] < 0 || pick.includes(P.twin[c]))
      && (!P.fog.size || P.homes.every(g => pick.some(c => g.set.has(c))));
    (function rec(r) {
      if (r === n) { if (ok()) found.push(pick.slice()); return; }
      const ks = [...Array(n).keys()]; if (rnd) shuffle(ks, rnd);
      for (const k of ks) {
        const c = r * n + k;
        if (!free[c] || pick.some(d => P.guards[d].has(c))) continue;
        pick.push(c); rec(r + 1); pick.pop();
        if (found.length >= limit) return;
      }
    })(0);
    return found;
  }

  /* ----- generator ----- */
  function rng(seed) {                                    // mulberry32: one seed, one puzzle
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const nextTo = (c, n) => { const r = (c / n) | 0, k = c % n, o = []; if (r) o.push(c - n); if (r < n - 1) o.push(c + n); if (k) o.push(c - 1); if (k < n - 1) o.push(c + 1); return o; };
  function randomDragons(n, charms, rnd) {
    const G = reach(n, charms), pick = [];
    return (function rec(r) {
      if (r === n) return true;
      for (const k of shuffle([...Array(n).keys()], rnd)) {
        const c = r * n + k;
        if (pick.some(d => d % n === k || G[d].includes(c))) continue;
        pick.push(c); if (rec(r + 1)) return true; pick.pop();
      }
      return false;
    })(0) ? pick : null;
  }
  /* Premade chambers. A stamped shape keeps its exact outline: it never grows and its walls never move. */
  const SHAPES = {
    crown:   ['X.X.X', 'XXXXX'],
    tower:   ['X.X', 'XXX', 'XXX', 'XXX'],
    sword:   ['.X.', '.X.', '.X.', 'XXX', '.X.'],
    serpent: ['XXX', 'X..', 'XXX', '..X', 'XXX'],
    goblet:  ['XXX', 'XXX', '.X.', 'XXX'],
    moon:    ['.XX', 'XX.', 'X..', 'XX.', '.XX'],
    hat:     ['..X..', '.XXX.', 'XXXXX'],
    wings:   ['X...X', 'XX.XX', 'XXXXX', '..X..'],
    bolt:    ['..X', '.XX', 'XX.', 'X..'],
    egg:     ['.X.', 'XXX', 'XXX', '.X.'],
    key:     ['XX...', 'XXXXX', 'XX.X.'],
    flame:   ['.X..', '.XX.', 'XXXX', '.XX.'],
  };
  /* Find a spot where the shape covers exactly one dragon. */
  function stamp(n, dragons, seeds, taken, rnd) {
    const names = shuffle(Object.keys(SHAPES), rnd).slice(0, 4);
    for (const name of names) {
      const art = SHAPES[name], w = art[0].length, h = art.length, flip = rnd() < .5 && name !== 'key';
      for (let i = 0; i < 12; i++) {
        const r0 = (rnd() * (n - h + 1)) | 0, k0 = (rnd() * (n - w + 1)) | 0, cells = [];
        art.forEach((line, r) => { for (let k = 0; k < w; k++) if (line[flip ? w - 1 - k : k] === 'X') cells.push((r0 + r) * n + k0 + k); });
        if (cells.some(c => taken.has(c))) continue;
        const inside = seeds.filter(c => cells.includes(c));
        if (inside.length === 1 && dragons.includes(inside[0])) return { name, room: seeds.indexOf(inside[0]), cells };
      }
    }
    return null;
  }
  /* Grow one chamber from every dragon (and one from the ghost's square) until the castle is full. */
  function growRooms(n, seeds, rnd, keep, shapes) {
    // Sizes run from a single square to a huge area, because every chamber grows with its own greed.
    const region = new Array(n * n).fill(-1), greed = seeds.map(() => .05 + rnd() ** 3);
    seeds.forEach((c, i) => { region[c] = i; });
    const fixed = new Set(shapes.map(s => s.room));
    for (const s of shapes) for (const c of s.cells) { region[c] = s.room; keep.add(c); }
    // Set pieces: one chamber may own a whole row, a whole column or both; a cupboard is a single square.
    const claim = (i, cells) => { if (cells.some(c => region[c] >= 0 && region[c] !== i)) return; for (const c of cells) { region[c] = i; keep.add(c); } };
    const row = c => Array.from({ length: n }, (_, k) => ((c / n) | 0) * n + k), col = c => Array.from({ length: n }, (_, k) => k * n + c % n);
    const pick = shuffle([...Array(n).keys()].filter(i => !fixed.has(i)), rnd), roll = rnd();
    if (roll < .5) claim(pick[0], row(seeds[pick[0]]));
    if (roll > .25 && roll < .75) claim(pick[0], col(seeds[pick[0]]));
    if (rnd() < .4) greed[pick[1]] = 0;
    for (let left = region.filter(x => x < 0).length; left;) {
      const edge = [];
      for (let c = 0; c < n * n; c++) if (region[c] < 0) for (const x of nextTo(c, n)) if (region[x] >= 0 && !fixed.has(region[x])) edge.push([c, region[x]]);
      if (!edge.length) return null;                     // a shape walled something off
      let sum = 0; for (const e of edge) sum += greed[e[1]] + 1e-6;
      let t = rnd() * sum, e = edge[0];
      for (const q of edge) { t -= greed[q[1]] + 1e-6; if (t <= 0) { e = q; break; } }
      region[e[0]] = e[1]; left--;
    }
    return region;
  }
  /* A bank of fog: one connected patch over at least one dragon and at least three chambers. It hides no whole
     chamber, no set piece and no clue. */
  function rollFog(p, keep, rnd) {
    const { n } = p, own = new Set(p.solution), size = 5 + ((rnd() * (n - 3)) | 0);
    for (let i = 0; i < 12; i++) {
      const fog = new Set([(rnd() * n * n) | 0]);
      if (keep.has([...fog][0])) continue;
      for (let j = 0; j < 60 && fog.size < size; j++) { const o = nextTo([...fog][(rnd() * fog.size) | 0], n), c = o[(rnd() * o.length) | 0]; if (!keep.has(c)) fog.add(c); }
      const left = new Set(p.region.filter((x, c) => !fog.has(c))), hit = new Set([...fog].map(c => p.region[c]));
      if (fog.size === size && hit.size > 2 && [...fog].some(c => own.has(c)) && left.size === Math.max(...p.region) + 1) return [...fog];
    }
    return null;
  }
  function connectedWithout(region, c, n) {
    const id = region[c], cells = []; region.forEach((x, i) => { if (x === id && i !== c) cells.push(i); });
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), todo = [cells[0]];
    while (todo.length) for (const x of nextTo(todo.pop(), n)) if (x !== c && region[x] === id && !seen.has(x)) { seen.add(x); todo.push(x); }
    return seen.size === cells.length;
  }
  /* Hand one square of a rival solution to the chamber next door, so that solution stops working. */
  function breakRival(p, rival, rnd, keep) {
    const own = new Set(p.solution);
    for (const c of shuffle(rival.filter(x => !own.has(x)), rnd)) {
      if (keep.has(c) || !connectedWithout(p.region, c, p.n)) continue;
      const was = p.region[c];
      for (const x of shuffle(nextTo(c, p.n), rnd)) {
        const to = p.region[x];
        if (to === was || p.shapes.some(s => s.room === to) || !rival.some(d => d !== c && p.region[d] === to)) continue;
        p.region[c] = to; return true;
      }
    }
    return false;
  }
  function truthfulClue(p, kind, rnd) {
    const { n } = p, own = new Set(p.solution), size = n * n;
    const used = new Set([...(p.mist || []), ...p.runes.map(q => q.c), ...p.owls.map(q => q.c), ...p.portals.flat()]);
    const any = () => { for (let i = 0; i < 40; i++) { const c = (rnd() * size) | 0; if (!used.has(c) && !own.has(c)) return c; } return -1; };
    if (kind === 'portals') {
      const pool = p.solution.filter(c => !used.has(c));
      if (rnd() < .5 && pool.length > 1) return shuffle(pool, rnd).slice(0, 2);
      const a = any(), b = any();
      if (a < 0 || b < 0 || a === b || a % n === b % n || ((a / n) | 0) === ((b / n) | 0) || p.region[a] === p.region[b] || reach(n, p.charms)[a].includes(b)) return null;
      return [a, b];
    }
    const c = any(); if (c < 0) return null;
    if (kind === 'runes') { const k = around(c, n).filter(x => own.has(x)).length; return k === 0 && rnd() < .6 ? null : { c, k }; }
    const dirs = [...Array(8).keys()].filter(d => ray(c, d, n).some(x => own.has(x)));
    return dirs.length ? { c, dir: dirs[(rnd() * dirs.length) | 0] } : null;
  }
  /* Nudge chamber walls one square at a time, keeping changes that leave the puzzle solvable by the allowed
     techniques and at least as hard. This is how the upper levels get their hard steps. */
  const WEIGHT = [0, 0, 1, 4, 12, 60, 400];
  function harden(p, L, rnd, keep) {
    const own = new Set(p.solution);
    const score = () => { const g = solve(p, L.ceil); if (!g.solved) return -1; let t = 0; for (const k in g.counts) t += WEIGHT[TECH[k].tier] * g.counts[k]; return meets(L, g) ? 1e6 : t; };
    let best = score();
    for (let i = 0; i < (L.floor > 5 ? 320 : 160) && best < 1e6; i++) {
      const c = (rnd() * p.region.length) | 0, was = p.region[c];
      if (own.has(c) || keep.has(c)) continue;
      const to = shuffle(nextTo(c, p.n).map(x => p.region[x]).filter(x => x !== was && !p.shapes.some(s => s.room === x)), rnd)[0];
      if (to === undefined || !connectedWithout(p.region, c, p.n)) continue;
      p.region[c] = to;
      const now = score();
      if (now >= best) best = now; else p.region[c] = was;
    }
  }
  /* A clue gives a dragon away when, on the empty board, it alone lets the simplest steps place one. */
  function givesAway(p, kind, q) {
    const top = p.level === 'novice' ? 1 : 2, bare = { ...p, runes: [], owls: [], portals: [] };
    const placed = x => solve(x, top).dragons;
    const without = placed(bare);
    return placed({ ...bare, [kind]: [q] }).some(c => !without.includes(c));
  }
  /* Drop every clue the capped solver can do without, so the ones left all tell you something. */
  function prune(p, kinds, L, rnd) {
    for (const kind of shuffle(kinds.slice(), rnd)) for (const q of shuffle(p[kind].slice(), rnd)) {
      const all = p[kind]; p[kind] = all.filter(x => x !== q);
      if (!p[kind].length || !solve(p, L.ceil).solved) p[kind] = all;
    }
  }
  /* One try: place the dragons, build chambers round them, repair until one solution is left, then let the
     capped solver judge it. Null when it's too easy, too hard, or a charm turned out not to matter. */
  function attempt(levelKey, charms, rnd) {
    const L = LEVELS[levelKey], n = sizeOf(levelKey, charms), dragons = randomDragons(n, charms, rnd);
    if (!dragons) return null;
    const seeds = dragons.slice();
    if (charms.includes('ghost')) {
      const own = new Set(dragons), rest = []; for (let c = 0; c < n * n; c++) if (!own.has(c)) rest.push(c);
      seeds.push(rest[(rnd() * rest.length) | 0]);
    }
    const shapes = [], taken = new Set(), want = rnd() < .5 ? (rnd() < .3 ? 2 : 1) : 0;
    for (let i = 0; i < want; i++) { const s = stamp(n, dragons, seeds, taken, rnd); if (s) { shapes.push(s); s.cells.forEach(c => taken.add(c)); } }
    const keep = new Set(), region = growRooms(n, seeds, rnd, keep, shapes);
    if (!region) return null;
    const p = { n, level: levelKey, charms, solution: dragons, region, shapes: shapes.map(({ name, room }) => ({ name, room })), runes: [], owls: [], portals: [] };
    if (charms.includes('mist') && !(p.mist = rollFog(p, keep, rnd))) return null;
    const fog = new Set(p.mist || []), kinds = charms.filter(x => CHARMS[x].kind === 'clue'), same = q => q.every((c, i) => c === dragons[i]);
    const rival = () => solutions(p, 2, rnd).find(q => !same(q));
    const repairs = kinds.length ? (rnd() * n * 1.5) | 0 : 70;
    let r = rival();
    for (let i = 0; r && i < repairs; i++) { if (!breakRival(p, r, rnd, keep)) break; r = rival(); }
    if (kinds.length) {
      if (!r) return null;                               // already unique: the clues would be decoration
      let done = false;
      for (let i = 0; i < 40 && !done; i++) {
        const kind = kinds[i % kinds.length]; if (p[kind].length >= CHARMS[kind].max) continue;
        const q = truthfulClue(p, kind, rnd); if (!q || givesAway(p, kind, q)) continue;
        p[kind].push(q);
        if (r) { const still = rival(); if (still && kind !== 'portals' && rnd() < .5 && solutions(p, 60).length > 50) p[kind].pop(); r = still; }
        done = !r && solve(p, L.ceil).solved;
      }
      if (!done) return null;
      prune(p, kinds, L, rnd);
      if (kinds.some(k => p[k].some(q => givesAway(p, k, q)))) return null;
    } else if (r) return null;
    if (L.floor > 3) { harden(p, L, rnd, keep); prune(p, kinds, L, rnd); }   // moved walls can make a clue pointless
    const got = solve(p, L.ceil);
    if (!meets(L, got)) return null;
    if (kinds.some(k => solutions({ ...p, [k]: [] }, 2).length < 2 || p[k].some(q => givesAway(p, k, q)))) return null;
    for (const ch of charms) if (CHARMS[ch].kind === 'reach' && solutions({ ...p, charms: charms.filter(x => x !== ch) }, 2).length < 2) return null;
    // Variety: several kinds of reasoning, and above Novice no board that mostly falls to the simplest steps.
    if (L.floor > 1 && (Object.keys(got.counts).length < (L.floor > 3 ? 5 : 4) || solve(p, 2).dragons.length > n / 2)) return null;
    const P = compile(p), s0 = start(P);
    if (p.mist && new Set(p.region.filter((x, c) => !fog.has(c))).size <= Math.max(...p.region)) return null;
    if (P.owls.some(q => open(s0, q.cells).length < 2)) return null;      // clues can block each other's view
    // Shuffle chamber numbers so the ghost isn't always the last one.
    const ids = shuffle([...Array(seeds.length).keys()], rnd); p.region = p.region.map(x => ids[x]); for (const s of p.shapes) s.room = ids[s.room];
    return { ...p, tier: got.tier, counts: got.counts };
  }

  /* ----- the player picks a level; the seed picks the twists ----- */
  const DRAW = { novice: [.25, 0], apprentice: [.1, .25], adept: [0, .5], sorcerer: [0, .6], archmage: [0, .75] };   // chance of none, chance of two
  function drawTwists(level, rnd) {
    const [none, two] = DRAW[level], roll = rnd(), want = roll < none ? 0 : roll > 1 - two ? 2 : 1;
    for (;;) { const t = shuffle(Object.keys(CHARMS), rnd).slice(0, want); if (!clashing(t)) return t; }
  }
  /* Returns a function that makes one try per call. After PATIENCE failures it draws other twists: those
     didn't get along. Counting tries, not time, keeps one seed on one puzzle on every device. */
  const PATIENCE = { novice: 150, apprentice: 120, adept: 60, sorcerer: 40, archmage: 30 };
  function caster(level, seed, fixed = null) {
    const rnd = rng(seed); let twists = fixed || drawTwists(level, rnd), tries = 0;
    return () => {
      if (!fixed && tries && tries % PATIENCE[level] === 0) twists = drawTwists(level, rnd);
      tries++;
      return attempt(level, twists, rnd);
    };
  }
  const firstTwists = (level, seed) => drawTwists(level, rng(seed));

  return { caster, firstTwists, OPEN, OUT, DRAGON, DIRS, CHARMS, TECH, LEVELS, compile, start, nextStep, apply, solve, solutions, attempt, rng, sizeOf, clashing, haunted, reachOf, ray };
})();
if (typeof module !== 'undefined') module.exports = Engine;
