/* ----- 斗地主 (Dou Dizhu): 3 players, 54 cards, 17 each + 3 for the landlord ----- */
const DDZ = (() => {
  const val = (id) => { const c = card(id); return c.r === 2 ? 15 : c.r; };
  const counts = (vs) => { const m = new Map(); for (const v of vs) m.set(v, (m.get(v) || 0) + 1); return m; };
  const run = (ks) => ks.length > 0 && ks.every((k, i) => i === 0 || k === ks[i - 1] + 1) && ks[ks.length - 1] <= 14;

  /* combo type of a set of values, or null. t: 1 2 3 31 32 s ss p p1 p2 411 422 bomb rocket */
  function type(vs) {
    const n = vs.length; if (!n) return null;
    const m = counts(vs), g = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    if (n === 2 && m.has(16) && m.has(17)) return { t: 'rocket', v: 17, n: 1 };
    if (g.length === 1) { const c = g[0][1]; if (c === 1) return { t: '1', v: g[0][0], n: 1 }; if (c === 2) return { t: '2', v: g[0][0], n: 1 }; if (c === 3) return { t: '3', v: g[0][0], n: 1 }; if (c === 4) return { t: 'bomb', v: g[0][0], n: 1 }; }
    if (n === 4 && g[0][1] === 3) return { t: '31', v: g[0][0], n: 1 };
    if (n === 5 && g[0][1] === 3 && g[1][1] === 2) return { t: '32', v: g[0][0], n: 1 };
    if (n === 6 && g[0][1] === 4) return { t: '411', v: g[0][0], n: 1 };
    if (n === 8 && g[0][1] === 4 && g.length === 3 && g[1][1] === 2 && g[2][1] === 2) return { t: '422', v: g[0][0], n: 1 };
    const ks = [...m.keys()].sort((a, b) => a - b);
    if (n >= 5 && g.every((x) => x[1] === 1) && run(ks)) return { t: 's', v: ks[ks.length - 1], n };
    if (n >= 6 && g.every((x) => x[1] === 2) && ks.length >= 3 && run(ks)) return { t: 'ss', v: ks[ks.length - 1], n: ks.length };
    const tri = ks.filter((k) => m.get(k) >= 3 && k <= 14);
    for (let k = Math.floor(n / 3); k >= 2; k--) {
      for (let i = tri.length - k; i >= 0; i--) {
        const seq = tri.slice(i, i + k); if (!run(seq)) continue;
        const rest = n - 3 * k, top = seq[k - 1];
        if (rest === 0) return { t: 'p', v: top, n: k };
        if (rest === k) return { t: 'p1', v: top, n: k };
        if (rest === 2 * k) {
          const left = new Map(m); for (const s of seq) left.set(s, left.get(s) - 3);
          if ([...left.values()].every((c) => c % 2 === 0) && ![...left.entries()].some(([v, c]) => c === 4 && seq.includes(v))) return { t: 'p2', v: top, n: k };
        }
      }
    }
    return null;
  }
  function beats(a, b) {
    if (!b) return true;
    if (a.t === 'rocket') return true;
    if (b.t === 'rocket') return false;
    if (a.t === 'bomb' && b.t !== 'bomb') return true;
    if (a.t !== b.t || a.n !== b.n) return false;
    return a.v > b.v;
  }

  /* candidate plays from a hand (positions with known ids); each {cs, ty} */
  function cands(hand, X) {
    const byV = new Map();
    for (const c of hand) { const id = X.mine(c); if (id === null) continue; const v = val(id); if (!byV.has(v)) byV.set(v, []); byV.get(v).push(c); }
    const vs = [...byV.keys()].sort((a, b) => a - b), out = [];
    const add = (cs) => { const ty = type(cs.map((c) => val(X.mine(c)))); if (ty) out.push({ cs, ty }); };
    const smallest = (k, excl, cnt) => { const r = []; for (const v of vs) { if (excl.includes(v)) continue; const p = byV.get(v); if (cnt === 1 && p.length >= 1) r.push([p[0]]); else if (cnt === 2 && p.length >= 2 && p.length < 4) r.push(p.slice(0, 2)); if (r.length === k) break; } return r.length === k ? r.flat() : null; };
    for (const v of vs) {
      const p = byV.get(v);
      add([p[0]]);
      if (p.length >= 2) add(p.slice(0, 2));
      if (p.length >= 3) {
        add(p.slice(0, 3));
        const k1 = smallest(1, [v], 1); if (k1) add([...p.slice(0, 3), ...k1]);
        const k2 = smallest(1, [v], 2); if (k2) add([...p.slice(0, 3), ...k2]);
      }
      if (p.length === 4) { add(p.slice()); const k = smallest(2, [v], 1); if (k) add([...p, ...k]); }
    }
    if (byV.has(16) && byV.has(17)) add([byV.get(16)[0], byV.get(17)[0]]);
    const seqs = (minCnt, minLen, take) => {
      for (let i = 0; i < vs.length; i++) {
        let j = i; const sel = [];
        while (j < vs.length && vs[j] <= 14 && byV.get(vs[j]).length >= minCnt && (j === i || vs[j] === vs[j - 1] + 1)) {
          sel.push(vs[j]);
          if (sel.length >= minLen) take(sel.slice());
          j++;
        }
      }
    };
    seqs(1, 5, (sel) => add(sel.map((v) => byV.get(v)[0])));
    seqs(2, 3, (sel) => add(sel.flatMap((v) => byV.get(v).slice(0, 2))));
    seqs(3, 2, (sel) => {
      const body = sel.flatMap((v) => byV.get(v).slice(0, 3)); add(body);
      const k1 = smallest(sel.length, sel, 1); if (k1) add([...body, ...k1]);
      const k2 = smallest(sel.length, sel, 2); if (k2) add([...body, ...k2]);
    });
    return out;
  }
  const isBomb = (ty) => ty.t === 'bomb' || ty.t === 'rocket';

  const E = {
    title: '斗地主',
    init(ctx) {
      const own = []; for (let c = 0; c < 54; c++) own.push(c < 51 ? c % 3 : -1);
      const hands = [[], [], []]; for (let c = 0; c < 51; c++) hands[c % 3].push(c);
      return { N: 54, n: 3, mode: 'ddz', ph: 'deal', hands, kitty: [51, 52, 53], rv: hands.flatMap((h, s) => h.map((c) => [c, s])), turn: 0, first: 0, bids: [], best: 0, lord: -1, last: null, plays: [0, 0, 0], bombs: 0, hist: [], winner: -1, out: [] };
    },
    dealt(G, seed) { G.ph = 'bid'; G.turn = G.first = seedInt(seed, 0) % 3; },
    turn(G) { return G.ph === 'bid' || G.ph === 'play' ? [G.turn] : G.ph === 'kitty' ? [G.lord] : []; },
    shows(G, si, a) { return a.k === 'play' ? a.cs : []; },
    apply(G, si, a, X) {
      if (G.ph === 'bid') {
        if (a.k !== 'bid' || si !== G.turn || !Number.isInteger(a.v) || a.v < 0 || a.v > 3 || (a.v && a.v <= G.best)) throw new Error('badBid');
        G.bids.push([si, a.v]); G.hist.push({ si, bid: a.v });
        if (a.v) { G.best = a.v; G.lord = si; }
        if (a.v === 3 || G.bids.length === 3) {
          if (!G.best) { G.ph = 'over'; G.nobid = true; return; }
          G.ph = 'kitty'; G.turn = G.lord; for (const c of G.kitty) G.rv.push([c, -1]);
        } else G.turn = nextSeat(G.turn, 3);
        return;
      }
      if (G.ph === 'kitty') {
        if (a.k !== 'take' || si !== G.lord) throw new Error('badTake');
        needIds(G.kitty, X);
        G.hands[G.lord].push(...G.kitty); G.ph = 'play'; G.turn = G.lord; return;
      }
      if (G.ph !== 'play' || si !== G.turn) throw new Error('notYourTurn');
      const lead = !G.last || G.last.si === si;
      if (a.k === 'pass') {
        if (lead) throw new Error('mustLead');
        G.hist.push({ si, pass: true }); G.turn = nextSeat(si, 3); return;
      }
      if (a.k !== 'play' || !Array.isArray(a.cs) || !a.cs.length || !uniqIn(a.cs, G.hands[si])) throw new Error('badPlay');
      const ty = type(needIds(a.cs, X).map(val));
      if (!ty) throw new Error('badCombo');
      if (!lead && !beats(ty, G.last.ty)) throw new Error('tooSmall');
      G.hands[si] = removeAll(G.hands[si], a.cs);
      G.last = { si, cs: a.cs.slice(), ty }; G.plays[si]++; if (isBomb(ty)) G.bombs++;
      G.hist.push({ si, cs: a.cs.slice(), ty }); G.out.push(...a.cs);
      if (!G.hands[si].length) { G.ph = 'over'; G.winner = si; return; }
      G.turn = nextSeat(si, 3);
    },
    over(G) {
      if (G.ph !== 'over') return null;
      if (G.nobid) return { d: [0, 0, 0], sum: '🔁 无人叫地主 / no bid' };
      const lordWin = G.winner === G.lord;
      const spring = lordWin ? G.plays.every((p, i) => i === G.lord || p === 0) : G.plays[G.lord] === 1;
      const x = G.best * 2 ** G.bombs * (spring ? 2 : 1);
      const d = [0, 1, 2].map((i) => (i === G.lord ? (lordWin ? 2 * x : -2 * x) : lordWin ? -x : x));
      return { d, sum: `${lordWin ? '👑' : '🌾'} ${G.best}分 ×${2 ** G.bombs}${spring ? ' 🌸' : ''} = ${x}`, x, spring, lordWin };
    },
    auto(G, si, X) { return G.ph === 'kitty' && si === G.lord ? { k: 'take' } : null; },
    bot(G, si, X) {
      const hand = G.hands[si];
      if (G.ph === 'bid') {
        const vs = hand.map((c) => X.mine(c)).filter((x) => x !== null).map(val), m = counts(vs);
        let sc = (m.get(17) ? 4 : 0) + (m.get(16) ? 3 : 0) + 2 * (m.get(15) || 0) + (m.get(14) || 0) * 0.5;
        for (const c of m.values()) if (c === 4) sc += 4;
        const want = sc >= 10 ? 3 : sc >= 7 ? 2 : sc >= 5 ? 1 : 0;
        return { k: 'bid', v: want > G.best ? want : 0 };
      }
      if (G.ph === 'kitty') return { k: 'take' };
      const all = cands(hand, X), lead = !G.last || G.last.si === si;
      const left = (s) => G.hands[s].length;
      const danger = [0, 1, 2].some((s) => s !== si && (si === G.lord || s === G.lord) && left(s) <= 2);
      const cost = (c) => {
        let k = c.ty.v + (isBomb(c.ty) ? 40 : 0) - c.cs.length * 1.5;
        const byV = counts(hand.map((p) => val(X.mine(p))));
        for (const p of c.cs) { const v = val(X.mine(p)); if (byV.get(v) === 4 && c.ty.t !== 'bomb') k += 12; }
        return k;
      };
      if (lead) {
        const pool = all.filter((c) => !isBomb(c.ty) || c.cs.length === hand.length);
        const win = all.find((c) => c.cs.length === hand.length); if (win) return { k: 'play', cs: win.cs };
        pool.sort((a, b) => cost(a) - cost(b));
        if (danger) { const big = pool.filter((c) => c.cs.length > 1); if (big.length) return { k: 'play', cs: big[0].cs }; const hi = pool.slice().sort((a, b) => b.ty.v - a.ty.v); return { k: 'play', cs: hi[0].cs }; }
        return { k: 'play', cs: (pool[0] || all[0]).cs };
      }
      const mate = si !== G.lord && G.last.si !== G.lord;
      const ok = all.filter((c) => beats(c.ty, G.last.ty));
      if (!ok.length) return { k: 'pass' };
      const fin = ok.find((c) => c.cs.length === hand.length); if (fin) return { k: 'play', cs: fin.cs };
      if (mate && !(left(G.last.si) > 2 && G.last.ty.v < 11 && ok.some((c) => !isBomb(c.ty) && c.ty.v <= 12))) return { k: 'pass' };
      const soft = ok.filter((c) => !isBomb(c.ty)).sort((a, b) => cost(a) - cost(b));
      if (soft.length) return { k: 'play', cs: soft[0].cs };
      if (danger || hand.length <= 6 || left(G.last.si) <= 4) return { k: 'play', cs: ok.sort((a, b) => cost(a) - cost(b))[0].cs };
      return { k: 'pass' };
    },
    type, beats, cands, val,
  };
  return E;
})();
