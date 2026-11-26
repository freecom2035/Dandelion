/* ----- 中式八球 (Chinese 8-ball) on a 9 ft table: deterministic physics + simplified CBSA rules.
   Units are cm and seconds; ball i is number i (0 = cue). Every client re-simulates every shot from the
   action alone, so init/dealt/apply/sim use only + - * / Math.sqrt/abs/min/max/floor/round, literal
   constants, a fixed step and a fixed iteration order (no trig, no randomness, no key-order dependence).
   The 15-card deck only randomises the rack: every position is revealed to everyone before the break. ----- */
const POOL = (() => {
  const W = 254, H = 127, R = 2.8575, R2 = R * R, DB = 2 * R, DB2 = DB * DB;
  const KX = 63.5, FX = 190.5, FY = 63.5;
  const DT = 0.001, STEPS = 25000, FR = 16;
  const DEC = 25, DRAG = 0.25, EB = 0.95, EC = 0.75, CF = 0.96, STOP = 0.3;
  /* cushion noses; the gaps between them are the pockets, the segment ends act as rounded jaws */
  const SEG = [[8.5, 0, 120.5, 0], [133.5, 0, 245.5, 0], [8.5, 127, 120.5, 127], [133.5, 127, 245.5, 127], [0, 8.5, 0, 118.5], [254, 8.5, 254, 118.5]];
  /* pockets: 0 top-left, 1 top-middle, 2 top-right, 3 bottom-left, 4 bottom-middle, 5 bottom-right */
  const PK = [[0, 0], [127, 0], [254, 0], [0, 127], [127, 127], [254, 127]];
  const JAW = [[[8.5, 0], [0, 8.5]], [[120.5, 0], [133.5, 0]], [[245.5, 0], [254, 8.5]], [[0, 118.5], [8.5, 127]], [[120.5, 127], [133.5, 127]], [[245.5, 127], [254, 118.5]]];
  const pocketOf = (x, y) => {
    if (y < 0) return x < 63.5 ? 0 : x > 190.5 ? 2 : 1;
    if (y > H) return x < 63.5 ? 3 : x > 190.5 ? 5 : 4;
    if (x < 0) return y < 63.5 ? 0 : 3;
    return y < 63.5 ? 2 : 5;
  };
  const speed = (p) => { const f = (p - 1) / 99; return 30 + 670 * (0.4 * f + 0.6 * f * f); };
  const grpOf = (b) => (b < 8 ? 0 : b > 8 ? 1 : -1);
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const copyBalls = (bs) => bs.map((b) => (b ? [b[0], b[1]] : null));

  /* ----- physics ----- */
  /* sim(balls, a, rec?) -> {b: balls after the shot, ev}; rec(x, y, on, step) is called every FR steps */
  function sim(before, a, rec) {
    const x = new Float64Array(16), y = new Float64Array(16), vx = new Float64Array(16), vy = new Float64Array(16), on = new Uint8Array(16), railSeen = new Uint8Array(16);
    for (let i = 0; i < 16; i++) if (before[i]) { x[i] = before[i][0]; y[i] = before[i][1]; on[i] = 1; }
    if (a.cx !== undefined) { x[0] = a.cx / 10; y[0] = a.cy / 10; on[0] = 1; }
    const len = Math.sqrt(a.dx * a.dx + a.dy * a.dy), v0 = speed(a.p);
    const ux = a.dx / len, uy = a.dy / len;
    vx[0] = ux * v0; vy[0] = uy * v0;
    let fs = a.sp / 100, se = a.se / 100, B = 0, bx = 0, by = 0;
    const ev = { first: -1, pots: [], rail: false, rn: 0, t: 0 };
    const railHit = (i) => { if (ev.first >= 0) ev.rail = true; if (i > 0 && !railSeen[i]) { railSeen[i] = 1; ev.rn++; } };
    let step = 0;
    while (step < STEPS) {
      step++;
      for (let i = 0; i < 16; i++) if (on[i] && (vx[i] !== 0 || vy[i] !== 0)) { x[i] += vx[i] * DT; y[i] += vy[i] * DT; }
      /* ball–ball: rewind each overlapping approaching pair to the moment of contact, collide, replay the rest of the step */
      for (let i = 0; i < 15; i++) {
        if (!on[i]) continue;
        for (let j = i + 1; j < 16; j++) {
          if (!on[j] || (vx[i] === 0 && vy[i] === 0 && vx[j] === 0 && vy[j] === 0)) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i];
          if (dx >= DB || dx <= -DB || dy >= DB || dy <= -DB) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= DB2) continue;
          const rvx = vx[j] - vx[i], rvy = vy[j] - vy[i], pv = dx * rvx + dy * rvy;
          if (pv >= 0) {
            if (d2 < 1e-12) continue;
            const d = Math.sqrt(d2), push = (DB - d) / 2, nx = dx / d, ny = dy / d;
            x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
            continue;
          }
          const aa = rvx * rvx + rvy * rvy, bb = 2 * pv, cc = d2 - DB2;
          let tc = (-bb - Math.sqrt(bb * bb - 4 * aa * cc)) / (2 * aa);
          if (tc < -DT) tc = -DT;
          const xi = x[i] + vx[i] * tc, yi = y[i] + vy[i] * tc, xj = x[j] + vx[j] * tc, yj = y[j] + vy[j] * tc;
          let nx = xj - xi, ny = yj - yi;
          const nd = Math.sqrt(nx * nx + ny * ny); nx /= nd; ny /= nd;
          const vn = rvx * nx + rvy * ny;
          if (i === 0 && ev.first < 0) {
            ev.first = j;
            const sp = Math.sqrt(vx[0] * vx[0] + vy[0] * vy[0]);
            if (sp > 0) { B = fs * 0.8 * sp; bx = vx[0] / sp; by = vy[0] / sp; }
          }
          if (vn < 0) {
            const J = -(1 + EB) / 2 * vn;
            vx[i] -= J * nx; vy[i] -= J * ny; vx[j] += J * nx; vy[j] += J * ny;
          }
          x[i] = xi - vx[i] * tc; y[i] = yi - vy[i] * tc; x[j] = xj - vx[j] * tc; y[j] = yj - vy[j] * tc;
        }
      }
      /* cushions, then pockets */
      let moving = false;
      for (let i = 0; i < 16; i++) {
        if (!on[i] || (vx[i] === 0 && vy[i] === 0)) continue;
        if (x[i] < 12 || x[i] > 242 || y[i] < 12 || y[i] > 115) {
          for (let s = 0; s < 6; s++) {
            const g = SEG[s], ex = g[2] - g[0], ey = g[3] - g[1];
            let t = ((x[i] - g[0]) * ex + (y[i] - g[1]) * ey) / (ex * ex + ey * ey);
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const qx = g[0] + ex * t, qy = g[1] + ey * t, dx = x[i] - qx, dy = y[i] - qy, d2 = dx * dx + dy * dy;
            if (d2 >= R2 || d2 < 1e-12) continue;
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = vx[i] * nx + vy[i] * ny;
            x[i] = qx + nx * R; y[i] = qy + ny * R;
            if (vn >= 0) continue;
            const tx = -ny, ty = nx;
            let vt = (vx[i] * tx + vy[i] * ty) * CF;
            if (i === 0 && se !== 0) {
              const sp = Math.sqrt(vx[0] * vx[0] + vy[0] * vy[0]);
              vt += ((-vy[0] / sp) * tx + (vx[0] / sp) * ty) * se * 0.35 * -vn;
              se *= 0.5;
            }
            vx[i] = -EC * vn * nx + vt * tx; vy[i] = -EC * vn * ny + vt * ty;
            railHit(i);
          }
          if (x[i] < 0 || x[i] > W || y[i] < 0 || y[i] > H) { ev.pots.push([i, pocketOf(x[i], y[i])]); on[i] = 0; vx[i] = 0; vy[i] = 0; if (i === 0) B = 0; continue; }
        }
        moving = true;
      }
      /* rolling resistance + drag; follow/draw is handed to the cue ball after its first contact */
      if (on[0]) {
        if (ev.first < 0) fs *= 0.9996;
        else if (B !== 0) {
          const d = B > 0 ? (B < 0.35 ? B : 0.35) : (B > -0.35 ? B : -0.35);
          vx[0] += bx * d; vy[0] += by * d; B -= d;
          if (B < 1e-9 && B > -1e-9) B = 0;
          moving = true;
        }
        se *= 0.9996;
      }
      for (let i = 0; i < 16; i++) {
        if (!on[i] || (vx[i] === 0 && vy[i] === 0)) continue;
        const s = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]), ns = s - (DEC + DRAG * s) * DT;
        if (ns <= STOP) { vx[i] = 0; vy[i] = 0; } else { const f = ns / s; vx[i] *= f; vy[i] *= f; }
      }
      if (rec && step % FR === 0) rec(x, y, on, step);
      if (!moving) break;
    }
    ev.t = step;
    if (rec) rec(x, y, on, step);
    const b = []; for (let i = 0; i < 16; i++) b.push(on[i] ? [x[i], y[i]] : null);
    return { b, ev };
  }

  /* ----- rack ----- */
  /* deck position c holds card id 0..14 = ball id+1; the 8 goes in the centre, the first ball dealt takes a back
     corner and the first ball of the other group the other corner, the rest fill the triangle in deck order */
  function rackOf(G, X) {
    const seq = [];
    for (let c = 0; c < 15; c++) { const v = X.pub(c); if (v === null || v === undefined || !(v >= 0 && v < 15)) return null; seq.push(v + 1); }
    const rest = seq.filter((b) => b !== 8), slot = new Array(15).fill(0);
    slot[4] = 8; slot[10] = rest[0];
    const other = rest.find((b) => grpOf(b) !== grpOf(rest[0]));
    slot[14] = other;
    const left = rest.filter((b) => b !== rest[0] && b !== other);
    for (let s = 0, k = 0; s < 15; s++) if (!slot[s]) slot[s] = left[k++];
    const balls = new Array(16).fill(null), sp = DB + 0.02, rx = sp * 0.8660254037844386;
    balls[0] = [52, 63.5];
    for (let r = 0, s = 0; r < 5; r++) for (let k = 0; k <= r; k++, s++) balls[slot[s]] = [FX + r * rx, FY + (k - r / 2) * sp];
    return balls;
  }
  const ballsOf = (G, X) => G.balls || (G.ph === 'play' && X ? rackOf(G, X) : null);

  /* ----- rules ----- */
  const left = (balls, g) => { let n = 0; for (let b = 1; b < 16; b++) if (b !== 8 && balls[b] && grpOf(b) === g) n++; return n; };
  const onEight = (G, si, balls) => !G.brk && G.grp[si] >= 0 && left(balls, G.grp[si]) === 0;
  function targets(G, si, balls) {
    const out = [];
    const on8 = onEight(G, si, balls), g = G.grp[si];
    for (let b = 1; b < 16; b++) {
      if (!balls[b]) continue;
      if (G.brk || (on8 ? b === 8 : b !== 8 && (g < 0 || grpOf(b) === g))) out.push(b);
    }
    return out;
  }
  function validPlace(balls, px, py, kitchen) {
    if (!(px >= R && px <= W - R && py >= R && py <= H - R)) return false;
    if (kitchen && px > KX) return false;
    for (let b = 1; b < 16; b++) { const o = balls[b]; if (!o) continue; const dx = o[0] - px, dy = o[1] - py; if (dx * dx + dy * dy < DB2) return false; }
    return true;
  }
  /* what a finished shot means: foul code, game end, group assignment, whether the shooter continues */
  function judge(G, si, balls, a, ev) {
    const pots = ev.pots.map((p) => p[0]), objs = pots.filter((b) => b > 0), brk = G.brk, my = G.grp[si];
    const on8 = onEight(G, si, balls), tg = targets(G, si, balls);
    let foul = '';
    if (pots.includes(0)) foul = 'scratch';
    else if (ev.first < 0) foul = 'miss';
    else if (!brk && !tg.includes(ev.first)) foul = 'wrong';
    else if (brk && !objs.length && ev.rn < 4) foul = 'brk';
    else if (!brk && !objs.length && !ev.rail) foul = 'rail';
    let end = null;
    const e8 = ev.pots.find((p) => p[0] === 8);
    if (e8 && !brk) end = on8 && !foul && e8[1] === a.pk ? { s: si, why: 'pot8' } : { s: 1 - si, why: !on8 ? 'early8' : foul ? 'foul8' : 'pocket8' };
    let grp = -1;
    if (!foul && !end && my < 0 && !brk) { const f = objs.find((b) => b !== 8); if (f !== undefined) grp = grpOf(f); }
    const mine = my >= 0 ? my : grp;
    const cont = !foul && !end && (brk ? objs.length > 0 : mine >= 0 && objs.some((b) => b !== 8 && grpOf(b) === mine));
    return { foul, end, grp, cont };
  }
  function respot8(balls) {
    for (let k = 0; k < 400; k++) {
      const px = k < 200 ? FX + k * 0.25 : FX - (k - 200) * 0.25;
      if (validPlace(balls, px, FY, false) && (!balls[0] || (balls[0][0] - px) * (balls[0][0] - px) + (balls[0][1] - FY) * (balls[0][1] - FY) >= DB2)) { balls[8] = [px, FY]; return; }
    }
    balls[8] = [FX, FY];
  }

  const E = {
    title: '中式八球',
    init(ctx) {
      if (ctx.n !== 2) throw new Error('needTwo');
      const c = ctx.carry, brk0 = c && (c.brk === 0 || c.brk === 1) ? c.brk : -1;
      return { N: 15, n: 2, mode: 'cn8', rv: [], ph: 'deal', brk0, cur: 0, balls: null, grp: [-1, -1], bih: 1, brk: true, shots: 0, hist: [], win: null };
    },
    dealt(G, seed) {
      for (let c = 0; c < 15; c++) G.rv.push([c, -1]);
      if (G.brk0 < 0) G.brk0 = (parseInt(String(seed).slice(0, 8), 16) >>> 0) % 2;
      G.cur = G.brk0; G.ph = 'play';
    },
    turn(G) { return G.ph === 'play' ? [G.cur] : []; },
    shows() { return []; },
    apply(G, si, a, X) {
      if (G.ph !== 'play') throw new Error('notPlaying');
      if (si !== G.cur) throw new Error('notYourTurn');
      if (!a || a.k !== 'shot') throw new Error('badAction');
      if (!isInt(a.dx, -1000000, 1000000) || !isInt(a.dy, -1000000, 1000000) || (a.dx === 0 && a.dy === 0)) throw new Error('badAim');
      if (!isInt(a.p, 1, 100) || !isInt(a.sp, -100, 100) || !isInt(a.se, -100, 100)) throw new Error('badShot');
      const balls = G.balls ? G.balls : rackOf(G, X);
      if (!balls) throw new Error('unrevealed');
      const on8 = onEight(G, si, balls);
      if (on8 ? !isInt(a.pk, 0, 5) : a.pk !== undefined) throw new Error(on8 ? 'callPocket' : 'noCall');
      if (a.cx !== undefined || a.cy !== undefined) {
        if (!G.bih) throw new Error('noBallInHand');
        if (!isInt(a.cx, 0, 2540) || !isInt(a.cy, 0, 1270) || !validPlace(balls, a.cx / 10, a.cy / 10, G.bih === 1)) throw new Error('badPlace');
      } else if (!balls[0]) throw new Error('placeCue');
      const sh = { k: 'shot', dx: a.dx, dy: a.dy, p: a.p, sp: a.sp, se: a.se };
      if (a.cx !== undefined) { sh.cx = a.cx; sh.cy = a.cy; }
      if (on8) sh.pk = a.pk;
      const r = sim(balls, sh), ev = r.ev, j = judge(G, si, balls, sh, ev), nb = r.b;
      if (G.brk && nb[8] === null) respot8(nb);
      G.shots++;
      G.hist.push({ n: G.shots, s: si, b: copyBalls(balls), a: sh, t: ev.t, f: j.foul, g: j.grp, p: ev.pots.map((p) => p[0]), e: j.end ? j.end.why : '' });
      if (G.hist.length > 4) G.hist.shift();
      G.balls = nb; G.brk = false;
      if (j.grp >= 0) { G.grp[si] = j.grp; G.grp[1 - si] = 1 - j.grp; }
      if (j.end) { G.ph = 'over'; G.win = j.end; G.bih = 0; return; }
      if (j.foul) { G.cur = 1 - si; G.bih = 2; }
      else { G.cur = j.cont ? si : 1 - si; G.bih = 0; }
      if (G.shots >= 200) { G.ph = 'over'; G.win = { s: -1, why: 'cap' }; }
    },
    over(G) {
      if (G.ph !== 'over') return null;
      const W8 = G.win, carry = { brk: 1 - G.brk0 };
      if (!W8 || W8.s < 0) return { d: [0, 0], sum: '🎱 平局 · 200 杆', carry, win: W8 };
      const d = [0, 0]; d[W8.s] = 1; d[1 - W8.s] = -1;
      const why = { pot8: '打进黑八', early8: '对手提前打进黑八', foul8: '对手打黑八犯规', pocket8: '对手黑八进错袋' }[W8.why] || '';
      return { d, sum: `🎱 ${why}`, carry, win: W8 };
    },
    auto() { return null; },
    bot(G, si, X) { return bot(G, si, X); },
  };

  /* ----- bot: ghost-ball aiming, checked with the real simulation (bots may be random; actions replay exactly) ----- */
  const AIM = [[-0.8, -0.8], [127, -1.8], [254.8, -0.8], [-0.8, 127.8], [127, 128.8], [254.8, 127.8]];
  const unit = (x, y) => { const l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l, l]; };
  function segD2(px, py, ax, ay, bx, by) {
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
    let t = l2 ? ((px - ax) * ex + (py - ay) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - ax - ex * t, dy = py - ay - ey * t; return dx * dx + dy * dy;
  }
  const clear = (balls, ax, ay, bx, by, s1, s2, rad) => { for (let b = 0; b < 16; b++) { if (b === s1 || b === s2 || !balls[b]) continue; if (segD2(balls[b][0], balls[b][1], ax, ay, bx, by) < rad * rad) return false; } return true; };
  const back = (v, d) => { for (let s = 0; s < d; s++) v += DEC / v + DRAG; return v; };
  const powerFor = (v) => { for (let p = 1; p <= 100; p++) if (speed(p) >= v) return p; return 100; };
  const toInt = (ux, uy) => [Math.round(ux * 1000000), Math.round(uy * 1000000)];
  /* pocketing lines for target ball t: [k, u, d, ghost] */
  function lines(balls, t) {
    const T = balls[t], out = [];
    for (let k = 0; k < 6; k++) {
      const P = AIM[k], [ux, uy, d] = unit(P[0] - T[0], P[1] - T[1]);
      if (JAW[k].some((J) => segD2(J[0], J[1], T[0], T[1], P[0], P[1]) < (R + 0.35) * (R + 0.35))) continue;
      if (!clear(balls, T[0], T[1], P[0], P[1], t, 0, DB + 0.15)) continue;
      const gx = T[0] - ux * DB, gy = T[1] - uy * DB;
      if (gx < R || gx > W - R || gy < R || gy > H - R) continue;
      out.push({ k, ux, uy, d, gx, gy });
    }
    return out;
  }
  function shotFor(balls, cue, t, L, on8) {
    const [vx, vy, d1] = unit(L.gx - cue[0], L.gy - cue[1]), cos = vx * L.ux + vy * L.uy;
    if (cos < 0.18 || d1 < 0.5) return null;
    if (!clear(balls, cue[0], cue[1], L.gx, L.gy, 0, t, DB + 0.1)) return null;
    const vimp = back(55, L.d) / (cos * (1 + EB) / 2), p = Math.min(100, Math.round(powerFor(back(vimp, d1) * 1.08)));
    const [dx, dy] = toInt(vx, vy), a = { k: 'shot', dx, dy, p, sp: 0, se: 0 };
    if (on8) a.pk = L.k;
    return { a, score: cos * cos * 1.6 - d1 / 500 - L.d / 300 - (L.k === 1 || L.k === 4 ? 0.05 : 0) };
  }
  function bot(G, si, X) {
    const balls = ballsOf(G, X); if (!balls) return null;
    const t0 = Date.now(), rnd = () => Math.random();
    if (G.brk) {
      const cy = Math.round(635 + (rnd() - 0.5) * 200), [dx, dy] = toInt(...unit(FX - 52, FY + (rnd() - 0.5) * 0.6 - cy / 10));
      return { k: 'shot', dx, dy, p: 92 + Math.floor(rnd() * 9), sp: 0, se: 0, cx: 520, cy };
    }
    const tg = targets(G, si, balls), on8 = onEight(G, si, balls);
    const cands = [];
    for (const t of tg) for (const L of lines(balls, t)) {
      if (G.bih) {
        for (const D of [12, 20, 32]) for (const ang of [0, 0.3, -0.3]) {
          const c = Math.cos(ang), s = Math.sin(ang), rx = L.ux * c - L.uy * s, ry = L.ux * s + L.uy * c;
          const cx = Math.round((L.gx - rx * D) * 10), cy = Math.round((L.gy - ry * D) * 10);
          if (!validPlace(balls, cx / 10, cy / 10, G.bih === 1)) continue;
          const sh = shotFor(balls, [cx / 10, cy / 10], t, L, on8);
          if (sh) { sh.a.cx = cx; sh.a.cy = cy; sh.score += 0.3 - D / 200; cands.push(sh); }
        }
      } else if (balls[0]) { const sh = shotFor(balls, balls[0], t, L, on8); if (sh) cands.push(sh); }
    }
    cands.sort((p, q) => q.score - p.score);
    const test = (a) => { const r = sim(balls, a), j = judge(G, si, balls, a, r.ev); return { j, r, ok: j.end ? j.end.s === si : j.cont, safe: !j.foul && !(j.end && j.end.s !== si) }; };
    let pick = null, safe = null;
    for (const c of cands.slice(0, 14)) {
      if (Date.now() - t0 > 650) break;
      const vars = [c.a, { ...c.a, sp: -45 }, { ...c.a, p: Math.min(100, c.a.p + 12) }];
      for (const a of vars) {
        const r = test(a);
        if (r.ok) { pick = a; break; }
        if (!safe && r.safe) safe = a;
        if (Date.now() - t0 > 650) break;
      }
      if (pick) break;
    }
    if (!pick) {
      /* no makeable shot: a legal touch that sends something to a cushion */
      const cue = G.bih ? null : balls[0];
      for (const t of tg) {
        if (pick || Date.now() - t0 > 900) break;
        let c = cue, place = null;
        if (!c) for (const [ox, oy] of [[-14, 0], [14, 0], [0, -14], [0, 14], [-24, 6], [24, -6]]) { const px = Math.round((balls[t][0] + ox) * 10), py = Math.round((balls[t][1] + oy) * 10); if (validPlace(balls, px / 10, py / 10, G.bih === 1)) { c = [px / 10, py / 10]; place = [px, py]; break; } }
        if (!c || !clear(balls, c[0], c[1], balls[t][0], balls[t][1], 0, t, DB)) continue;
        const [ux, uy, d] = unit(balls[t][0] - c[0], balls[t][1] - c[1]);
        for (const off of [0, 0.6, -0.6, 1.3, -1.3]) for (const p of [28, 42]) {
          const [dx, dy] = toInt(...unit(ux * d - uy * off * R, uy * d + ux * off * R));
          const a = { k: 'shot', dx, dy, p, sp: 0, se: 0 };
          if (place) { a.cx = place[0]; a.cy = place[1]; }
          if (on8) a.pk = 0;
          if (test(a).safe) { pick = a; break; }
        }
      }
    }
    if (!pick) pick = safe || (cands[0] && cands[0].a);
    if (!pick) {
      const t = tg[0], c = balls[0] || [KX, FY], a = { k: 'shot', p: 40, sp: 0, se: 0 };
      [a.dx, a.dy] = toInt(...unit(balls[t][0] - c[0], balls[t][1] - c[1]));
      if (!balls[0] || G.bih) { for (let k = 0; k < 60; k++) { const px = Math.round((20 + k * 3.5) * 10), py = 635; if (validPlace(balls, px / 10, py / 10, G.bih === 1)) { a.cx = px; a.cy = py; [a.dx, a.dy] = toInt(...unit(balls[t][0] - px / 10, balls[t][1] - py / 10)); break; } } }
      if (on8) a.pk = 0;
      pick = a;
    }
    /* a little human imprecision */
    const e = (rnd() + rnd() - 1) * 0.003, [ux, uy] = unit(pick.dx, pick.dy);
    [pick.dx, pick.dy] = toInt(...unit(ux - uy * e, uy + ux * e));
    if (pick.dx === 0 && pick.dy === 0) pick.dx = 1;
    return pick;
  }

  return Object.assign(E, { W, H, R, KX, FX, FY, PK, JAW, SEG, FR, DT, sim, judge, speed, grpOf, targets, onEight, validPlace, ballsOf, rackOf, left });
})();
