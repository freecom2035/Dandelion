/* ----- 掼蛋 (Guandan): 4 players in fixed pairs (0,2)/(1,3), 108 cards, 27 each.
   The level rank sits above A; the ♥ level card is wild (逢人配). Bombs: 4 < 5 < straight flush < 6 < … < 10
   < four jokers. Tribute/return from the second hand (抗贡 with both big jokers). ----- */
const GD = (() => {
  const team = (s) => s % 2, mate = (s) => (s + 2) % 4;
  const gv = (id, lv) => { const c = card(id); return c.s === 4 ? c.r : c.r === lv ? 15 : c.r; };
  const wild = (id, lv) => { const c = card(id); return c.s === 1 && c.r === lv; };
  const LV = (r) => rankTxt(r);
  /* sequence ranks starting at st (1 = A low) */
  const seq = (st, len) => Array.from({ length: len }, (_, i) => (st + i === 1 ? 14 : st + i));

  /* every legal reading of a card set: {t, v, n}; t: 1 2 3 32 s ss pp b sf jj */
  function types(ids, lv) {
    const n = ids.length, out = []; if (!n) return out;
    const nat = ids.filter((i) => !wild(i, lv)), w = n - nat.length, cs = nat.map(card);
    const jk = cs.filter((c) => c.s === 4);
    if (n === 1) return [{ t: '1', v: gv(ids[0], lv), n: 1 }];
    if (n === 4 && jk.length === 4 && w === 0) return [{ t: 'jj', v: 0, n: 4 }];
    /* same rank */
    const gvs = new Set(nat.map((i) => gv(i, lv)));
    if (gvs.size <= 1) {
      const v = gvs.size ? [...gvs][0] : 15;
      if (jk.length) { if (w === 0 && n === 2 && new Set(jk.map((c) => c.r)).size === 1) out.push({ t: '2', v, n: 2 }); }
      else if (n === 2) out.push({ t: '2', v, n: 2 });
      else if (n === 3) out.push({ t: '3', v, n: 3 });
      else if (n >= 4 && n <= 10) out.push({ t: 'b', v, n });
    }
    if (jk.length && n > 2) return out;
    const nr = cs.filter((c) => c.s !== 4).map((c) => c.r);
    const cnt = new Map(); for (const r of nr) cnt.set(r, (cnt.get(r) || 0) + 1);
    if (n === 5 && !jk.length) {
      /* triple + pair */
      const ranks = [...cnt.keys()];
      if (ranks.length <= 2) {
        const cand = new Set([...ranks, lv]);
        for (const x of cand) for (const y of cand) {
          if (x === y) continue;
          const cx = cnt.get(x) || 0, cy = cnt.get(y) || 0;
          if (cx > 3 || cy > 2 || cx + cy !== nr.length) continue;
          if (3 - cx + 2 - cy === w) out.push({ t: '32', v: x === lv ? 15 : x, n: 5 });
        }
      }
      /* straights, straight flushes */
      for (let st = 1; st <= 10; st++) {
        const need = seq(st, 5);
        if (![...cnt.entries()].every(([r, c]) => c === 1 && need.includes(r))) continue;
        if (5 - nr.length !== w) continue;
        out.push({ t: 's', v: st + 4, n: 5 });
        if (new Set(cs.map((c) => c.s)).size <= 1) out.push({ t: 'sf', v: st + 4, n: 5 });
      }
    }
    if (n === 6 && !jk.length) {
      for (let st = 1; st <= 12; st++) { const need = seq(st, 3); if ([...cnt.entries()].every(([r, c]) => c <= 2 && need.includes(r)) && 6 - nr.length === w) out.push({ t: 'ss', v: st + 2, n: 6 }); }
      for (let st = 1; st <= 13; st++) { const need = seq(st, 2); if ([...cnt.entries()].every(([r, c]) => c <= 3 && need.includes(r)) && 6 - nr.length === w) out.push({ t: 'pp', v: st + 1, n: 6 }); }
    }
    const seen = new Set();
    return out.filter((x) => { const k = x.t + x.v + ':' + x.n; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const power = (x) => (x.t === 'jj' ? 100 : x.t === 'sf' ? 5.5 : x.t === 'b' ? (x.n === 4 ? 4 : x.n === 5 ? 5 : 6 + x.n) : 0);
  function beats(a, b) {
    if (!b) return true;
    const pa = power(a), pb = power(b);
    if (pa || pb) return pa !== pb ? pa > pb : a.v > b.v;
    return a.t === b.t && a.n === b.n && a.v > b.v;
  }
  const same = (a, b) => a && b && a.t === b.t && a.v === b.v && a.n === b.n;

  function active(G) { return [0, 1, 2, 3].filter((s) => !G.order.includes(s)); }
  function nextActive(G, s) { for (let i = 1; i <= 4; i++) { const x = (s + i) % 4; if (!G.order.includes(x)) return x; } return -1; }

  const E = {
    title: '掼蛋',
    init(ctx) {
      const c0 = ctx.carry && Array.isArray(ctx.carry.lv) ? ctx.carry : null;
      const lv2 = c0 ? c0.lv.slice() : [2, 2], cur = c0 ? c0.cur : 0;
      const hands = [[], [], [], []]; for (let c = 0; c < 108; c++) hands[c % 4].push(c);
      const G = { N: 108, n: 4, mode: 'gd', ph: 'deal', hands, rv: hands.flatMap((h, s) => h.map((c) => [c, s])), lvs: lv2, cur, lv: lv2[cur], turn: 0, last: null, passes: 0, order: [], hist: [], prev: c0 ? c0.order : null, trib: null, out: [] };
      if (c0 && Array.isArray(c0.order) && c0.order.length === 4) {
        const o = c0.order, dbl = team(o[0]) === team(o[1]);
        G.trib = { givers: dbl ? [o[2], o[3]] : [o[3]], recv: dbl ? [o[0], o[1]] : [o[0]], acts: {}, must: [], gave: {}, back: {}, resisted: false };
      }
      return G;
    },
    dealt(G, seed) {
      if (G.trib) { G.ph = 'trib'; return; }
      G.ph = 'play'; G.turn = seedInt(seed, 0) % 4;
    },
    turn(G) {
      if (G.ph === 'play') return [G.turn];
      if (G.ph === 'trib') return G.trib.givers.filter((g) => !G.trib.acts[g]);
      if (G.ph === 'ret') return G.trib.recv.filter((r) => G.trib.gave[r] !== undefined && G.trib.back[r] === undefined);
      return [];
    },
    shows(G, si, a) { return ['play', 'trib', 'resist', 'ret'].includes(a.k) ? a.cs : []; },
    apply(G, si, a, X) {
      const T = G.trib;
      if (G.ph === 'trib') {
        if (!T.givers.includes(si) || T.acts[si]) throw new Error('notGiver');
        if (!Array.isArray(a.cs) || !uniqIn(a.cs, G.hands[si])) throw new Error('badCards');
        const ids = needIds(a.cs, X);
        if (a.k === 'resist') {
          if (T.must.includes(si) || !ids.length || !ids.every((i) => card(i).r === 17)) throw new Error('badResist');
          T.acts[si] = { k: 'resist', n: ids.length, cs: a.cs.slice() };
        } else if (a.k === 'trib') {
          if (a.cs.length !== 1 || wild(ids[0], G.lv)) throw new Error('badTribute');
          if (X.strict) { const top = Math.max(...G.hands[si].filter((c) => !wild(X.pub(c), G.lv)).map((c) => gv(X.pub(c), G.lv))); if (gv(ids[0], G.lv) !== top) throw new Error('notHighest'); }
          T.acts[si] = { k: 'trib', c: a.cs[0], v: gv(ids[0], G.lv) };
        } else throw new Error('badAction');
        G.hist.push({ si, k: a.k, cs: a.cs.slice() });
        if (T.givers.every((g) => T.acts[g])) {
          const bj = T.givers.reduce((s, g) => s + (T.acts[g].k === 'resist' ? T.acts[g].n : 0), 0);
          if (bj >= 2) { T.resisted = true; G.ph = 'play'; G.turn = T.recv[0]; return; }
          const again = T.givers.filter((g) => T.acts[g].k === 'resist');
          if (again.length) { for (const g of again) delete T.acts[g]; T.must.push(...again); return; }
          let pairs;
          if (T.givers.length === 1) pairs = [[T.givers[0], T.recv[0]]];
          else { const [g1, g2] = T.givers; pairs = T.acts[g2].v > T.acts[g1].v ? [[g2, T.recv[0]], [g1, T.recv[1]]] : [[g1, T.recv[0]], [g2, T.recv[1]]]; }
          for (const [g, r] of pairs) { const c = T.acts[g].c; G.hands[g] = removeAll(G.hands[g], [c]); G.hands[r].push(c); T.gave[r] = g; }
          T.lead = pairs[0][0];
          G.ph = 'ret';
        }
        return;
      }
      if (G.ph === 'ret') {
        if (a.k !== 'ret' || T.gave[si] === undefined || T.back[si] !== undefined) throw new Error('notReturner');
        if (!Array.isArray(a.cs) || a.cs.length !== 1 || !uniqIn(a.cs, G.hands[si])) throw new Error('badCards');
        const id = needIds(a.cs, X)[0], c = card(id);
        if (c.s === 4 || c.r > 10 || wild(id, G.lv)) throw new Error('tooBig');
        const g = T.gave[si]; G.hands[si] = removeAll(G.hands[si], a.cs); G.hands[g].push(a.cs[0]); T.back[si] = a.cs[0];
        G.hist.push({ si, k: 'ret', cs: a.cs.slice() });
        if (T.recv.every((r) => T.back[r] !== undefined)) { G.ph = 'play'; G.turn = T.lead; }
        return;
      }
      if (G.ph !== 'play' || si !== G.turn) throw new Error('notYourTurn');
      const lead = !G.last;
      if (a.k === 'pass') {
        if (lead) throw new Error('mustLead');
        G.hist.push({ si, pass: true }); G.passes++;
        const L = G.last.si, others = active(G).filter((s) => s !== L).length;
        if (G.passes >= others) {
          G.last = null; G.passes = 0;
          G.turn = !G.order.includes(L) ? L : !G.order.includes(mate(L)) ? mate(L) : nextActive(G, L);
        } else G.turn = nextActive(G, si);
        return;
      }
      if (a.k !== 'play' || !Array.isArray(a.cs) || !a.cs.length || !uniqIn(a.cs, G.hands[si])) throw new Error('badPlay');
      const ids = needIds(a.cs, X), ts = types(ids, G.lv);
      const ty = a.as && ts.find((x) => same(x, a.as));
      if (!ty) throw new Error('badCombo');
      if (!lead && !beats(ty, G.last.ty)) throw new Error('tooSmall');
      G.hands[si] = removeAll(G.hands[si], a.cs); G.out.push(...a.cs);
      G.last = { si, cs: a.cs.slice(), ty }; G.passes = 0; G.hist.push({ si, cs: a.cs.slice(), ty });
      if (!G.hands[si].length) {
        G.order.push(si);
        if (G.order.includes(mate(si))) { for (const s of [0, 1, 2, 3]) if (!G.order.includes(s)) G.order.push(s); G.ph = 'over'; return; }
      }
      G.turn = nextActive(G, si);
      if (G.turn === si) { G.last = null; }
    },
    over(G) {
      if (G.ph !== 'over') return null;
      const o = G.order, T = team(o[0]), p = o.indexOf(mate(o[0])), k = p === 1 ? 3 : p === 2 ? 2 : 1;
      const lvs = G.lvs.slice(); let champ = false;
      if (G.cur === T && lvs[T] === 14 && p !== 3) { champ = true; lvs[0] = lvs[1] = 2; }
      else lvs[T] = Math.min(14, lvs[T] + k);
      const d = [0, 1, 2, 3].map((s) => (team(s) === T ? k : -k));
      return { d, sum: `${T ? '🔵' : '🔴'} +${k} · ${champ ? '🏆 过A' : `打${LV(lvs[0])} / ${LV(lvs[1])}`}`, carry: { lv: lvs, cur: champ ? 0 : T, order: o }, k, champ };
    },
    auto(G, si, X) { return null; },
    bot(G, si, X) {
      const hand = G.hands[si], ids = hand.map((c) => [c, X.mine(c)]).filter((x) => x[1] !== null), lv = G.lv;
      if (G.ph === 'trib') {
        const bj = ids.filter(([, i]) => card(i).r === 17);
        if (!G.trib.must.includes(si) && bj.length === 2) return { k: 'resist', cs: bj.map((x) => x[0]) };
        const pool = ids.filter(([, i]) => !wild(i, lv)).sort((a, b) => gv(b[1], lv) - gv(a[1], lv));
        return { k: 'trib', cs: [pool[0][0]] };
      }
      if (G.ph === 'ret') {
        const cnt = new Map(); for (const [, i] of ids) cnt.set(card(i).r, (cnt.get(card(i).r) || 0) + 1);
        const pool = ids.filter(([, i]) => { const c = card(i); return c.s !== 4 && c.r <= 10 && !wild(i, lv); }).sort((a, b) => (cnt.get(card(a[1]).r) - cnt.get(card(b[1]).r)) || card(a[1]).r - card(b[1]).r);
        return { k: 'ret', cs: [pool[0][0]] };
      }
      const all = cands(ids, lv), lead = !G.last;
      const cost = (c) => c.ty.v + power(c.ty) * 20 - c.cs.length * 1.2 + c.w * 9;
      if (lead) {
        const fin = all.find((c) => c.cs.length === hand.length); if (fin) return { k: 'play', cs: fin.cs, as: fin.ty };
        const soft = all.filter((c) => !power(c.ty)).sort((a, b) => cost(a) - cost(b));
        const pick = soft[0] || all.sort((a, b) => cost(a) - cost(b))[0];
        return { k: 'play', cs: pick.cs, as: pick.ty };
      }
      const ok = all.filter((c) => beats(c.ty, G.last.ty));
      if (!ok.length) return { k: 'pass' };
      const fin = ok.find((c) => c.cs.length === hand.length); if (fin) return { k: 'play', cs: fin.cs, as: fin.ty };
      if (team(G.last.si) === team(si)) return { k: 'pass' };
      const soft = ok.filter((c) => !power(c.ty)).sort((a, b) => cost(a) - cost(b));
      if (soft.length && soft[0].ty.v <= 15) return { k: 'play', cs: soft[0].cs, as: soft[0].ty };
      const oppLeft = G.hands[G.last.si].length;
      if (oppLeft <= 6 || hand.length <= 8) { const b = ok.sort((a, b2) => cost(a) - cost(b2))[0]; return { k: 'play', cs: b.cs, as: b.ty }; }
      return { k: 'pass' };
    },
    types, beats, gv, wild, power,
  };

  /* candidate plays for hints and bots: [{cs, ty, w (wilds used)}] */
  function cands(ids, lv) {
    const wilds = ids.filter(([, i]) => wild(i, lv)).map((x) => x[0]);
    const nat = ids.filter(([, i]) => !wild(i, lv));
    const byV = new Map(); for (const [c, i] of nat) { const v = gv(i, lv); if (!byV.has(v)) byV.set(v, []); byV.get(v).push([c, i]); }
    const byR = new Map(); for (const [c, i] of nat) { const r = card(i).r; if (r > 14) continue; if (!byR.has(r)) byR.set(r, []); byR.get(r).push([c, i]); }
    const vs = [...byV.keys()].sort((a, b) => a - b), out = [], seen = new Set();
    const add = (cs, pref) => {
      const key = cs.slice().sort((a, b) => a - b).join(); if (seen.has(key)) return; seen.add(key);
      const ts = types(cs.map((c) => ids.find((x) => x[0] === c)[1]), lv); if (!ts.length) return;
      const ty = (pref && ts.find((t) => t.t === pref)) || ts.sort((a, b) => power(b) - power(a) || b.v - a.v)[0];
      out.push({ cs, ty, w: cs.filter((c) => wilds.includes(c)).length });
    };
    for (const v of vs) {
      const p = byV.get(v).map((x) => x[0]);
      add([p[0]], '1');
      if (p.length >= 2) add(p.slice(0, 2), '2'); else if (wilds.length && v < 16) add([p[0], wilds[0]], '2');
      if (v >= 16) continue;
      if (p.length >= 3) add(p.slice(0, 3), '3'); else if (p.length === 2 && wilds.length) add([...p, wilds[0]], '3');
      if (p.length >= 4) add(p.slice(), 'b');
      if (p.length >= 4 && wilds.length) add([...p, ...wilds], 'b');
      if (p.length === 3 && wilds.length) add([...p, wilds[0]], 'b');
    }
    if (wilds.length) add([wilds[0]], '1');
    if (wilds.length === 2) add(wilds.slice(), '2');
    const jk = nat.filter(([, i]) => card(i).s === 4).map((x) => x[0]); if (jk.length === 4) add(jk, 'jj');
    for (const v of vs) { if (v >= 16) continue; const p = byV.get(v); if (p.length !== 3) continue; for (const u of vs) { if (u === v || u >= 16) continue; const q = byV.get(u); if (q.length === 2) { add([...p.map((x) => x[0]), ...q.map((x) => x[0])], '32'); break; } } }
    const runs = (len, per, t, maxSt) => {
      for (let st = 1; st <= maxSt; st++) {
        const need = seq(st, len); let miss = 0; const cs = [];
        for (const r of need) { const p = byR.get(r) || []; const take = p.slice(0, per).map((x) => x[0]); miss += per - take.length; cs.push(...take); }
        if (miss <= wilds.length && miss <= 1) add([...cs, ...wilds.slice(0, miss)], t);
      }
    };
    runs(5, 1, 's', 10); runs(3, 2, 'ss', 12); runs(2, 3, 'pp', 13);
    for (let s = 0; s < 4; s++) for (let st = 1; st <= 10; st++) {
      const need = seq(st, 5); let miss = 0; const cs = [];
      for (const r of need) { const p = (byR.get(r) || []).find(([, i]) => card(i).s === s); if (p) cs.push(p[0]); else miss++; }
      if (miss <= wilds.length) add([...cs, ...wilds.slice(0, miss)], 'sf');
    }
    return out;
  }
  E.cands = cands;
  return E;
})();
