/* ----- 推倒胡 (Tui Dao Hu): 136 tiles, 4 players, chow/pung/kong, self-draw and discard wins.
   Tile position c holds tile id i; type t = i >> 2 (0–8 万, 9–17 条, 18–26 筒, 27–30 东南西北, 31–33 中发白).
   The wall is the deck order after the shuffle; each draw reveals the next position to the drawer only. ----- */
const MJ = (() => {
  const tt = (i) => i >> 2;
  const suit = (t) => (t < 27 ? (t / 9) | 0 : 3);
  const honor = (t) => t >= 27;
  const counts = (ts) => { const c = new Array(34).fill(0); for (const t of ts) c[t]++; return c; };

  /* can the counts be split into `sets` melds (sequences/triplets) and one pair? returns {ok, allTrip} */
  function decomp(c, sets) {
    let ok = false, allTrip = false;
    const rec = (i, left, pair, trip) => {
      while (i < 34 && !c[i]) i++;
      if (i === 34) { if (left === 0 && pair) { ok = true; if (trip) allTrip = true; } return; }
      if (!pair && c[i] >= 2) { c[i] -= 2; rec(i, left, true, trip); c[i] += 2; }
      if (left > 0 && c[i] >= 3) { c[i] -= 3; rec(i, left - 1, pair, trip); c[i] += 3; }
      if (left > 0 && i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, left - 1, pair, false); c[i]++; c[i + 1]++; c[i + 2]++; }
    };
    rec(0, sets, false, true);
    return { ok, allTrip };
  }
  function winInfo(ts, melds) {
    const c = counts(ts), sets = 4 - melds.length;
    if (ts.length !== sets * 3 + 2) return null;
    const d = decomp(c.slice(), sets);
    const seven = melds.length === 0 && ts.length === 14 && c.every((x) => x % 2 === 0);
    if (!d.ok && !seven) return null;
    return { std: d.ok, allTrip: d.allTrip && melds.every((m) => m.k !== 'chi'), seven };
  }
  function fans(G, si, ts, how) {
    const melds = G.melds[si], w = winInfo(ts, melds); if (!w) return null;
    const all = [...ts, ...melds.flatMap((m) => m.ts)], ss = new Set(all.map(suit)), list = [];
    const add = (k, f) => list.push([k, f]);
    if (w.allTrip && w.std) add('pph', 2);
    else if (w.seven) add('qd', 2);
    else add('ph', 1);
    if (ss.size === 1 && ss.has(3)) add('zys', 8);
    else if (ss.size === 1) add('qys', 4);
    else if (ss.size === 2 && ss.has(3)) add('hys', 2);
    if (melds.every((m) => m.k === 'angang')) add('mq', 1);
    if (how.zimo) add('zm', 1);
    if (how.gsh) add('gsh', 1);
    if (how.hd) add('hd', 1);
    if (how.qg) add('qg', 1);
    if (how.tian) add('tian', 8);
    if (how.di) add('di', 8);
    const kongs = melds.filter((m) => m.k === 'gang' || m.k === 'angang' || m.k === 'jiagang').length;
    if (kongs) add('gang', kongs);
    return { list, f: list.reduce((s, x) => s + x[1], 0) };
  }
  const next = (s) => (s + 1) % 4;
  const idsOf = (cs, X) => { const ids = cs.map((c) => X.pub(c)); if (ids.some((x) => x === null)) throw new Error('unrevealed'); return ids; };
  const ownAll = (cs, pool) => { const s = new Set(cs); return s.size === cs.length && cs.every((c) => pool.includes(c)); };
  /* what seat si could claim on tile type t discarded by `from` (needs si's concealed tile types) */
  function options(G, si, ts, t, from, robOnly) {
    const o = [];
    const c = counts(ts);
    if (winInfo([...ts, t], G.melds[si])) o.push('hu');
    if (robOnly) return o;
    if (c[t] >= 3 && G.w <= G.e) o.push('gang');
    if (c[t] >= 2) o.push('peng');
    if (si === next(from) && t < 27) { const n = t % 9; if ((n >= 2 && c[t - 2] && c[t - 1]) || (n >= 1 && n <= 7 && c[t - 1] && c[t + 1]) || (n <= 6 && c[t + 1] && c[t + 2])) o.push('chi'); }
    return o;
  }
  const PRI = { hu: 3, gang: 2, peng: 2, chi: 1 };

  function draw(G, si, fromEnd) {
    if (G.w > G.e) { G.ph = 'over'; G.drawGame = true; return; }
    const c = fromEnd ? G.e-- : G.w++;
    G.hands[si].push(c); G.rv.push([c, si]); G.drawn = c; G.turn = si; G.ph = 'act'; G.gsh = !!fromEnd;
    G.last4 = G.w > G.e;
  }

  const E = {
    title: '推倒胡',
    init(ctx) {
      const dealer = ctx.carry && Number.isInteger(ctx.carry.dealer) ? ctx.carry.dealer : -1;
      return { N: 136, n: 4, mode: 'tdh', ph: 'deal', dealer, hands: [[], [], [], []], melds: [[], [], [], []], disc: [[], [], [], []], rv: [], w: 53, e: 135, turn: 0, drawn: -1, claim: null, discards: 0, anyMeld: false, hist: [], win: null, gsh: false };
    },
    dealt(G, seed) {
      if (G.dealer < 0) G.dealer = (parseInt(String(seed).slice(0, 8), 16) >>> 0) % 4;
      for (let c = 0; c < 52; c++) { const s = (G.dealer + c) % 4; G.hands[s].push(c); G.rv.push([c, s]); }
      G.hands[G.dealer].push(52); G.rv.push([52, G.dealer]);
      G.turn = G.dealer; G.drawn = 52; G.ph = 'act';
    },
    turn(G) {
      if (G.ph === 'act' || G.ph === 'meld' || G.ph === 'hu') return [G.turn];
      if (G.ph === 'claim') return [1, 2, 3].map((k) => (G.claim.from + k) % 4).filter((s) => G.claim.r[s] === undefined);
      return [];
    },
    shows(G, si, a) { return ['dis', 'zimo', 'hu', 'chi', 'peng', 'gang', 'angang', 'jiagang'].includes(a.k) ? a.cs : []; },
    apply(G, si, a, X) {
      if (G.ph === 'act') {
        if (si !== G.turn) throw new Error('notYourTurn');
        const hand = G.hands[si];
        if (a.k === 'dis') {
          if (!Array.isArray(a.cs) || a.cs.length !== 1 || !hand.includes(a.cs[0])) throw new Error('badDiscard');
          const t = tt(idsOf(a.cs, X)[0]);
          G.hands[si] = hand.filter((c) => c !== a.cs[0]); G.disc[si].push(a.cs[0]); G.discards++;
          G.hist.push({ si, k: 'dis', c: a.cs[0] });
          G.claim = { from: si, c: a.cs[0], t, r: {}, rob: false }; G.ph = 'claim'; G.drawn = -1;
          return;
        }
        if (a.k === 'zimo') {
          if (!Array.isArray(a.cs) || a.cs.length !== hand.length || !ownAll(a.cs, hand)) throw new Error('badHand');
          const ts = idsOf(a.cs, X).map(tt);
          const how = { zimo: true, gsh: G.gsh, hd: G.w > G.e, tian: si === G.dealer && G.discards === 0 && !G.anyMeld, di: si !== G.dealer && G.discards <= 3 && !G.anyMeld && G.disc[si].length === 0 };
          const fz = fans(G, si, ts, how); if (!fz) throw new Error('notWin');
          G.win = { si, from: -1, ...fz }; G.ph = 'over'; G.hist.push({ si, k: 'zimo' }); return;
        }
        if (a.k === 'angang') {
          if (!Array.isArray(a.cs) || a.cs.length !== 4 || !ownAll(a.cs, hand) || G.w > G.e) throw new Error('badKong');
          const ts = idsOf(a.cs, X).map(tt); if (new Set(ts).size !== 1) throw new Error('badKong');
          G.hands[si] = hand.filter((c) => !a.cs.includes(c)); G.melds[si].push({ k: 'angang', cs: a.cs.slice(), ts, from: si });
          G.hist.push({ si, k: 'angang' }); draw(G, si, true); return;
        }
        if (a.k === 'jiagang') {
          if (!Array.isArray(a.cs) || a.cs.length !== 1 || !hand.includes(a.cs[0]) || G.w > G.e) throw new Error('badKong');
          const t = tt(idsOf(a.cs, X)[0]), m = G.melds[si].find((x) => x.k === 'peng' && x.ts[0] === t);
          if (!m) throw new Error('noPung');
          G.hands[si] = hand.filter((c) => c !== a.cs[0]); m.k = 'jiagang'; m.cs.push(a.cs[0]); m.ts.push(t);
          G.hist.push({ si, k: 'jiagang' });
          G.claim = { from: si, c: a.cs[0], t, r: {}, rob: true }; G.ph = 'claim'; return;
        }
        throw new Error('badAction');
      }
      if (G.ph === 'claim') {
        const C = G.claim;
        if (si === C.from || C.r[si] !== undefined || a.k !== 'claim' || !['pass', 'chi', 'peng', 'gang', 'hu'].includes(a.c)) throw new Error('badClaim');
        if (C.rob && a.c !== 'hu' && a.c !== 'pass') throw new Error('robOnlyHu');
        if (a.c === 'chi' && si !== next(C.from)) throw new Error('chiNext');
        if (a.c === 'gang' && G.w > G.e) throw new Error('noTiles');
        if (X.strict && a.c !== 'pass') { const ts = G.hands[si].map((c) => tt(X.pub(c))); if (!options(G, si, ts, C.t, C.from, C.rob).includes(a.c)) throw new Error('falseClaim'); }
        C.r[si] = a.c;
        if (Object.keys(C.r).length === 3) resolve(G);
        return;
      }
      if (G.ph === 'meld' || G.ph === 'hu') {
        if (si !== G.turn) throw new Error('notYourTurn');
        const C = G.claim, hand = G.hands[si];
        if (a.k === 'cancel') { C.r[si] = 'pass'; G.hist.push({ si, k: 'cancel' }); resolve(G); return; }
        if (G.ph === 'hu') {
          if (a.k !== 'hu' || !Array.isArray(a.cs) || a.cs.length !== hand.length || !ownAll(a.cs, hand)) throw new Error('badHand');
          const ts = [...idsOf(a.cs, X).map(tt), C.t];
          const how = { hd: G.w > G.e, qg: C.rob, di: C.from === G.dealer && G.discards === 1 && !G.anyMeld };
          const fz = fans(G, si, ts, how); if (!fz) throw new Error('notWin');
          if (C.rob) { const m = G.melds[C.from].find((x) => x.k === 'jiagang' && x.cs.includes(C.c)); if (m) { m.k = 'peng'; m.cs = m.cs.filter((c) => c !== C.c); m.ts.pop(); } }
          G.win = { si, from: C.from, ...fz }; G.ph = 'over'; G.hist.push({ si, k: 'hu' }); return;
        }
        const want = C.won;
        if (a.k !== want || !Array.isArray(a.cs) || !ownAll(a.cs, hand)) throw new Error('badMeld');
        const ts = idsOf(a.cs, X).map(tt);
        if (want === 'peng' && !(a.cs.length === 2 && ts.every((t) => t === C.t))) throw new Error('badPung');
        if (want === 'gang' && !(a.cs.length === 3 && ts.every((t) => t === C.t))) throw new Error('badKong');
        if (want === 'chi') { const s = [...ts, C.t].sort((x, y) => x - y); if (a.cs.length !== 2 || s[0] >= 27 || suit(s[0]) !== suit(s[2]) || s[1] !== s[0] + 1 || s[2] !== s[0] + 2) throw new Error('badChow'); }
        G.hands[si] = hand.filter((c) => !a.cs.includes(c));
        G.disc[C.from] = G.disc[C.from].filter((c) => c !== C.c);
        G.melds[si].push({ k: want, cs: [...a.cs, C.c], ts: [...ts, C.t], from: C.from }); G.anyMeld = true;
        G.hist.push({ si, k: want });
        G.claim = null;
        if (want === 'gang') draw(G, si, true); else { G.ph = 'act'; G.turn = si; G.drawn = -1; G.gsh = false; }
        return;
      }
      throw new Error('notPlaying');
    },
    over(G) {
      if (G.ph !== 'over') return null;
      const d = [0, 0, 0, 0];
      if (!G.win) return { d, sum: '🀫 流局', carry: { dealer: G.dealer } };
      const W = G.win, F = W.f;
      if (W.from < 0) { for (let s = 0; s < 4; s++) d[s] = s === W.si ? 3 * F : -F; } else { d[W.si] = F; d[W.from] = -F; }
      return { d, sum: `🀄 ${W.from < 0 ? '自摸' : '点炮'} ${F}番`, carry: { dealer: W.si === G.dealer ? G.dealer : next(G.dealer) }, win: W };
    },
    auto(G, si, X) {
      if ((G.ph === 'hu' || G.ph === 'meld') && si === G.turn) {
        const ids = G.hands[si].map((c) => [c, X.mine(c)]);
        if (ids.some((x) => x[1] === null)) return null;
        return G.ph === 'hu' ? { k: 'hu', cs: G.hands[si].slice() } : meldFor(G, si, ids) || { k: 'cancel' };
      }
      if (G.ph !== 'claim') return null;
      const C = G.claim, ts = G.hands[si].map((c) => X.mine(c));
      if (ts.some((x) => x === null)) return null;
      return options(G, si, ts.map(tt), C.t, C.from, C.rob).length ? null : { k: 'claim', c: 'pass' };
    },
    bot(G, si, X) {
      const hand = G.hands[si], ids = hand.map((c) => [c, X.mine(c)]).filter((x) => x[1] !== null), ts = ids.map((x) => tt(x[1]));
      if (G.ph === 'act') {
        if (winInfo(ts, G.melds[si])) return { k: 'zimo', cs: hand.slice() };
        const c = counts(ts);
        for (let t = 0; t < 34; t++) if (c[t] === 4 && G.w <= G.e) return { k: 'angang', cs: ids.filter((x) => tt(x[1]) === t).map((x) => x[0]) };
        for (const m of G.melds[si]) if (m.k === 'peng' && c[m.ts[0]] && G.w <= G.e) return { k: 'jiagang', cs: [ids.find((x) => tt(x[1]) === m.ts[0])[0]] };
        return { k: 'dis', cs: [ids[worst(ts)][0]] };
      }
      if (G.ph === 'claim') {
        const C = G.claim, o = options(G, si, ts, C.t, C.from, C.rob);
        if (o.includes('hu')) return { k: 'claim', c: 'hu' };
        if (o.includes('gang')) return { k: 'claim', c: 'gang' };
        if (o.includes('peng') && (honor(C.t) || G.melds[si].length)) return { k: 'claim', c: 'peng' };
        return { k: 'claim', c: 'pass' };
      }
      if (G.ph === 'hu') return { k: 'hu', cs: hand.slice() };
      if (G.ph === 'meld') return meldFor(G, si, ids) || { k: 'cancel' };
      return null;
    },
    winInfo, fans, options, tt, suit, counts, worst: (ts) => worst(ts), meldFor,
  };
  function resolve(G) {
    const C = G.claim, order = [1, 2, 3].map((k) => (C.from + k) % 4);
    let best = null;
    for (const s of order) { const r = C.r[s]; if (r && r !== 'pass' && (!best || PRI[r] > PRI[best[1]])) best = [s, r]; }
    if (!best) {
      G.claim = null;
      if (C.rob) { draw(G, C.from, true); return; }
      draw(G, next(C.from)); return;
    }
    /* lower claims stay recorded: if the winner cancels, resolving again falls through to them */
    C.won = best[1]; G.turn = best[0]; G.ph = best[1] === 'hu' ? 'hu' : 'meld';
  }
  function meldFor(G, si, ids) {
    const C = G.claim, t = C.t, pick = (want) => { const used = new Set(), out = []; for (const w of want) { const x = ids.find((y) => !used.has(y[0]) && tt(y[1]) === w); if (!x) return null; used.add(x[0]); out.push(x[0]); } return out; };
    if (C.won === 'peng') { const cs = pick([t, t]); return cs && { k: 'peng', cs }; }
    if (C.won === 'gang') { const cs = pick([t, t, t]); return cs && { k: 'gang', cs }; }
    if (C.won === 'chi') { for (const w of [[t - 2, t - 1], [t - 1, t + 1], [t + 1, t + 2]]) { if (w.some((x) => x < 0 || x >= 27 || suit(x) !== suit(t))) continue; const cs = pick(w); if (cs) return { k: 'chi', cs }; } }
    return null;
  }
  /* index of the least useful tile: isolated honors first, then isolated terminals, then weak suit tiles */
  function worst(ts) {
    const c = counts(ts); let bi = 0, bs = Infinity;
    ts.forEach((t, i) => {
      let s = c[t] * 4;
      if (t < 27) { const n = t % 9; for (const [d, w] of [[-2, 1], [-1, 2], [1, 2], [2, 1]]) { const m = n + d; if (m >= 0 && m <= 8 && c[t + d]) s += w; } if (n === 0 || n === 8) s -= 0.5; }
      else s -= 1;
      if (s < bs) { bs = s; bi = i; }
    });
    return bi;
  }
  return E;
})();
