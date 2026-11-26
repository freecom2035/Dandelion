/* ----- Ten-pin bowling: deterministic top-down physics + standard scoring, 1–6 players.
   Lane coordinates in cm: x across (0 = centre, ±52.5 = lane edges, gutters beyond), z along the lane
   (0 = foul line, 1829 = head pin, 1915.8 = pit edge). There is no hidden information: G.N = 0 (no deck), G.rv = [].
   Every client re-simulates every roll, so init/dealt/apply/sim use only + - * / Math.sqrt/abs/min/max/
   round/floor and comparisons, with a fixed 1 ms step and a fixed iteration order (bit-identical results).
   Roll action: {k:'roll', x: start offset in mm, dx, dy: direction (integers), v: 1..100 speed, h: -100..100 hook}
   (h < 0 bends the ball to the left, h > 0 to the right, once it leaves the oil). ----- */
const BOWL = (() => {
  const LW = 52.5, GW = 23.5, HEAD = 1829, ROW = 26.4, SP = 30.48, PIT = 1915.8, OIL = 1200, ARROWS = 457;
  const BR = 10.8, PR = 6, BM = 7, PM = 1.5, XMAX = 420, DT = 0.001;
  const RACK = [];
  for (let r = 0, id = 1; r < 4; r++) for (let j = 0; j <= r; j++, id++) RACK.push([id, Math.round((j - r / 2) * SP * 10), Math.round((HEAD + r * ROW) * 10)]);
  const rack = () => RACK.map((p) => p.slice());
  const speedOf = (v) => 500 + ((v - 1) * 450) / 99;

  /* elastic-ish collision of two discs; returns the closing speed (0 if no impact) */
  function hit(A, ma, B, mb, rr, e) {
    const dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr || d2 === 0) return 0;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ia = 1 / ma, ib = 1 / mb;
    const w = (rr - d) / (ia + ib);
    A.x -= nx * w * ia; A.z -= nz * w * ia; B.x += nx * w * ib; B.z += nz * w * ib;
    const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    if (vn >= 0) return 0;
    const j = (-(1 + e) * vn) / (ia + ib);
    A.vx -= j * ia * nx; A.vz -= j * ia * nz; B.vx += j * ib * nx; B.vz += j * ib * nz;
    return -vn;
  }

  /* one roll. pins: [[id, xmm, zmm], ...] standing before the ball. rec(ball, pins, ms) is called every 16 ms
     (and once at the end) for animation. Returns {stand, down, g, ms}. */
  function sim(pins, a, rec) {
    const L = Math.sqrt(a.dx * a.dx + a.dy * a.dy), sp0 = speedOf(a.v);
    const b = { x: a.x / 10, z: 0, vx: (a.dx / L) * sp0, vz: (a.dy / L) * sp0, g: 0, out: false, hv: 0 };
    const hk = a.h * 1.6, cap = Math.abs(a.h) * 1.4;
    const P = pins.map((p) => ({ id: p[0], x: p[1] / 10, z: p[2] / 10, x0: p[1] / 10, z0: p[2] / 10, vx: 0, vz: 0, s: 0 }));
    const n = P.length, WALL = LW + GW;
    let ms = 0, near = false;
    for (; ms < 9000; ms++) {
      if (!b.out) {
        if (!b.g && b.z > OIL && b.z < PIT && Math.abs(b.hv) < cap) { const d = hk * DT; b.vx += d; b.hv += d; }
        const s = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
        if (s > 0) { const k = Math.max(0, s - 12 * DT) / s; b.vx *= k; b.vz *= k; }
        b.x += b.vx * DT; b.z += b.vz * DT;
        if (!b.g && b.z < HEAD - 40 && Math.abs(b.x) > LW) { b.g = b.x < 0 ? -1 : 1; b.x = b.g * (LW + GW / 2); b.vx = 0; }
        if (!b.g && Math.abs(b.x) > WALL - BR) { b.x = b.x < 0 ? BR - WALL : WALL - BR; b.vx = -b.vx * 0.4; }
        if (b.z > PIT + 30 || b.z < -60 || s < 1) b.out = true;
        if (b.z > HEAD - 60) near = true;
      }
      for (let i = 0; i < n; i++) {
        const p = P[i];
        if (p.s === 2 || (p.vx === 0 && p.vz === 0)) continue;
        const s = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
        const k = Math.max(0, s - (p.s === 1 ? 300 + 1.5 * s : 2500) * DT) / s;
        p.vx *= k; p.vz *= k; p.x += p.vx * DT; p.z += p.vz * DT;
        if (p.s === 0) { const dx = p.x - p.x0, dz = p.z - p.z0; if (dx * dx + dz * dz > 16) p.s = 1; }
        if (p.s === 1) {
          if (Math.abs(p.x) > WALL - PR) { p.x = p.x < 0 ? PR - WALL : WALL - PR; p.vx = -p.vx * 0.5; }
          if (p.z > PIT || s * k < 4) { p.s = 2; p.vx = 0; p.vz = 0; }
        }
      }
      if (!b.out && !b.g && near) {
        for (let i = 0; i < n; i++) {
          const p = P[i]; if (p.s === 2) continue;
          if (hit(b, BM, p, PM, BR + PR, 0.7) > 50 && p.s === 0) p.s = 1;
        }
      }
      if (near) {
        for (let i = 0; i < n; i++) {
          const p = P[i]; if (p.s === 2) continue;
          for (let j = i + 1; j < n; j++) {
            const q = P[j]; if (q.s === 2) continue;
            if (p.vx === 0 && p.vz === 0 && q.vx === 0 && q.vz === 0) continue;
            if (hit(p, PM, q, PM, 2 * PR, 0.75) > 50) { if (p.s === 0) p.s = 1; if (q.s === 0) q.s = 1; }
          }
        }
      }
      if (rec && ms % 16 === 0) rec(b, P, ms);
      if (b.out && P.every((p) => p.s === 2 || (p.s === 0 && p.vx === 0 && p.vz === 0))) break;
    }
    if (rec) rec(b, P, ms);
    const stand = [], down = [];
    for (const p of P) { if (p.s === 0) stand.push([p.id, Math.round(p.x * 10), Math.round(p.z * 10)]); else down.push(p.id); }
    return { stand, down, g: b.g, ms };
  }

  /* ----- scoring ----- */
  const done = (f, fr) => (f < 9 ? fr[0] === 10 || fr.length === 2 : fr.length === 3 || (fr.length === 2 && fr[0] + fr[1] < 10));
  /* frames: [[pins per ball], ...] -> running totals per frame (null while a bonus is still pending) */
  function score(frames) {
    const rolls = frames.flat(), out = [];
    let ri = 0, tot = 0, ok = true;
    for (let f = 0; f < 10 && f < frames.length; f++) {
      const fr = frames[f];
      if (f === 9) { if (ok && done(9, fr)) { tot += fr[0] + (fr[1] || 0) + (fr[2] || 0); out.push(tot); } else { ok = false; out.push(null); } break; }
      let v = null;
      if (fr[0] === 10) { if (rolls.length > ri + 2) v = 10 + rolls[ri + 1] + rolls[ri + 2]; ri += 1; }
      else if (fr.length === 2) { if (fr[0] + fr[1] < 10) v = fr[0] + fr[1]; else if (rolls.length > ri + 2) v = 10 + rolls[ri + 2]; ri += 2; }
      else ri += fr.length;
      if (v === null) ok = false;
      if (ok) { tot += v; out.push(tot); } else out.push(null);
    }
    return out;
  }
  const total = (frames) => { const s = score(frames); let t = 0; for (const x of s) if (x !== null) t = x; return t; };
  /* marks for the scoreboard: 'X', '/', '-', digits */
  function marks(f, fr) {
    const m = [], dig = (v) => (v === 0 ? '-' : String(v));
    for (let i = 0; i < fr.length; i++) {
      const v = fr[i];
      /* a fresh rack: first ball, or (10th frame) right after a strike / spare */
      const fresh = i === 0 || (f === 9 && (i === 1 ? fr[0] === 10 : fr[0] === 10 ? fr[1] === 10 : fr[0] + fr[1] === 10));
      m.push(fresh ? (v === 10 ? 'X' : dig(v)) : fr[i - 1] + v === 10 ? '/' : dig(v));
    }
    return m;
  }
  /* split: head pin down and the standing pins fall apart into separate groups */
  function isSplit(ids) {
    if (ids.length < 2 || ids.includes(1)) return false;
    const pos = (id) => RACK[id - 1], seen = new Set([ids[0]]), st = [ids[0]];
    const adj = (a, b) => { const p = pos(a), q = pos(b), dx = p[1] - q[1], dz = p[2] - q[2]; return dx * dx + dz * dz < 350 * 350 || (dx === 0 && Math.abs(dz) < 600); };
    while (st.length) { const a = st.pop(); for (const b of ids) if (!seen.has(b) && adj(a, b)) { seen.add(b); st.push(b); } }
    return seen.size < ids.length;
  }

  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  function check(a) {
    if (!a || a.k !== 'roll') throw new Error('badAction');
    if (!isInt(a.x, -XMAX, XMAX) || !isInt(a.dy, 1, 10000) || !isInt(a.dx, -10000, 10000) || Math.abs(a.dx) * 16 > a.dy) throw new Error('badAim');
    if (!isInt(a.v, 1, 100) || !isInt(a.h, -100, 100)) throw new Error('badRoll');
    return { x: a.x, dx: a.dx, dy: a.dy, v: a.v, h: a.h };
  }

  const E = {
    title: 'Ten-pin',
    init(ctx) {
      const n = Math.max(1, Math.min(6, ctx.n | 0));
      return { N: 0, rv: [], n, mode: 'ten', ph: 'deal', p: 0, fr: Array.from({ length: n }, () => []), pins: rack(), nr: 0, last: null };
    },
    dealt(G) { G.ph = 'play'; },
    turn(G) { return G.ph === 'play' ? [G.p] : []; },
    shows() { return []; },
    apply(G, si, a) {
      if (G.ph !== 'play') throw new Error('notPlaying');
      if (si !== G.p) throw new Error('notYourTurn');
      const r0 = check(a), before = G.pins, r = sim(before, r0);
      const k = before.length - r.stand.length, frs = G.fr[si];
      if (!frs.length || done(frs.length - 1, frs[frs.length - 1])) frs.push([]);
      const f = frs.length - 1, fr = frs[f];
      fr.push(k);
      G.nr++;
      G.last = { nr: G.nr, p: si, f, b: fr.length - 1, before, a: r0, k, down: r.down, left: r.stand.map((p) => p[0]), g: r.g };
      if (done(f, fr)) {
        G.pins = rack();
        G.p = (si + 1) % G.n;
        if (G.p === 0 && f === 9) G.ph = 'over';
      } else if (f === 9 && (fr.length === 1 ? k === 10 : fr[0] === 10 ? fr[1] === 10 : fr[0] + fr[1] === 10)) G.pins = rack();
      else G.pins = r.stand;
    },
    over(G) {
      if (G.ph !== 'over') return null;
      const tot = G.fr.map(total);
      const d = tot.map((x) => tot.reduce((s, y) => s + (x > y ? 1 : x < y ? -1 : 0), 0));
      return { d, sum: '🎳 ' + tot.join(' / '), tot };
    },
    auto() { return null; },
    bot(G, si) { return botRoll(G, si); },
  };

  /* ----- bots: plan a line (pocket on a full rack, best simulated line for spares), then miss it a little ----- */
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  const DY = 10000, DXM = DY / 16;
  const aimAt = (x0, tx, tz) => clampI(((tx - x0 / 10) / tz) * DY, -DXM, DXM);
  /* lateral position of the ball (no pins) as it reaches the head pin */
  function xAtHead(a) { let xh = 0; sim([], a, (b) => { if (b.z <= HEAD - 17) xh = b.x; }); return xh; }
  function solveHook(x0, v, h, want) {
    let lo = -DXM, hi = DXM;
    for (let i = 0; i < 12; i++) { const m = Math.round((lo + hi) / 2); if (xAtHead({ k: 'roll', x: x0, dx: m, dy: DY, v, h }) < want) lo = m; else hi = m; }
    return Math.round((lo + hi) / 2);
  }
  function noisy(p, skill) {
    const ang = p.dx / DY + gauss() * 0.0016 * skill;
    return { k: 'roll', x: clampI(p.x + gauss() * 15 * skill, -XMAX, XMAX), dx: clampI(ang * DY, -DXM, DXM), dy: DY, v: clampI(p.v + gauss() * 3 * skill, 1, 100), h: clampI(p.h + gauss() * 5 * skill, -100, 100) };
  }
  function botRoll(G, si) {
    const pins = G.pins, skill = BOT.skill + 0.1 * (si % 4);
    if (pins.length === 10) {
      const v = clampI(72 + Math.random() * 18, 1, 100), h = clampI(-60 - Math.random() * 40, -100, 100), x0 = clampI(180 + Math.random() * 120, -XMAX, XMAX);
      return noisy({ x: x0, dx: solveHook(x0, v, h, 9.6), v, h }, skill);
    }
    const tries = pins.map((p) => [p[1] / 10, p[2] / 10]);
    if (pins.length > 1) { let sx = 0, sz = 0; for (const p of pins) { sx += p[1]; sz += p[2]; } tries.push([sx / pins.length / 10, sz / pins.length / 10]); }
    let best = null;
    for (const [tx, tz] of tries) {
      const x0 = clampI(-tx * 6, -XMAX, XMAX), cand = { k: 'roll', x: x0, dx: aimAt(x0, tx, tz - 6), dy: DY, v: 88, h: 0 };
      let got = 0;
      for (const e of [0, 12, -12]) got += pins.length - sim(pins, { ...cand, dx: clampI(cand.dx + e, -DXM, DXM) }).stand.length;
      if (!best || got > best.got) best = { got, cand };
    }
    return noisy(best.cand, skill);
  }
  const BOT = { skill: 1.25 };

  return { ...E, sim, score, total, marks, done, rack, isSplit, check, speedOf, xAtHead, solveHook, BOT, RACK, C: { LW, GW, HEAD, ROW, SP, PIT, OIL, ARROWS, BR, PR, XMAX } };
})();
