/* ----- 升级 family: 拖拉机 (4 players, 2 decks, fixed pairs) and 找朋友 (5 players, 3 decks, the banker
   calls a friend card). Trumps: jokers, every level card, the declared suit. Leads are singles, pairs or
   tractors; followers must follow suit and shape. Follow rules depend on hidden hands, so they are enforced
   locally and re-checked for everyone in the end-of-hand audit (X.strict). ----- */
const SJ = (() => {
  const CFG = {
    tlj: { n: 4, decks: 2, kitty: 8, win: 80, step: 40, total: 200 },
    zpy: { n: 5, decks: 3, kitty: 7, win: 120, step: 40, total: 300 },
  };
  const ptsOf = (id) => { const r = card(id).r; return r === 5 ? 5 : r === 10 || r === 13 ? 10 : 0; };
  const ident = (id) => id % 54;

  function ctxOf(G) { return { lv: G.rank, tr: G.trump }; }
  const isTrump = (id, k) => { const c = card(id); return c.s === 4 || c.r === k.lv || (k.tr < 4 && c.s === k.tr); };
  const suitOf = (id, k) => (isTrump(id, k) ? 'T' : card(id).s);
  function idx(id, k) {
    const c = card(id);
    if (c.s === 4) return c.r === 17 ? 15 : 14;
    if (c.r === k.lv) return k.tr < 4 && c.s === k.tr ? 13 : k.tr < 4 ? 12 : 13;
    return c.r - 2 - (c.r > k.lv ? 1 : 0);
  }
  /* shape of a set of same-suit cards: {kind:'1'|'2'|'t', k:pairs, top, suit} or null */
  function shape(ids, k) {
    if (!ids.length) return null;
    const su = suitOf(ids[0], k); if (!ids.every((i) => suitOf(i, k) === su)) return null;
    if (ids.length === 1) return { kind: '1', k: 0, top: idx(ids[0], k), suit: su };
    const g = new Map(); for (const i of ids) g.set(ident(i), (g.get(ident(i)) || 0) + 1);
    if (![...g.values()].every((c) => c === 2)) return null;
    const xs = [...g.keys()].map((i) => idx(i, k)).sort((a, b) => a - b);
    if (xs.length === 1) return { kind: '2', k: 1, top: xs[0], suit: su };
    if (!xs.every((x, j) => j === 0 || x === xs[j - 1] + 1)) return null;
    return { kind: 't', k: xs.length, top: xs[xs.length - 1], suit: su };
  }
  function pairsIn(ids) { const g = new Map(); for (const i of ids) g.set(ident(i), (g.get(ident(i)) || 0) + 1); let n = 0; for (const c of g.values()) n += c >> 1; return n; }
  /* pair identities grouped by order index, ascending */
  function pairIdx(ids, k) { const g = new Map(); for (const i of ids) g.set(ident(i), (g.get(ident(i)) || 0) + 1); const out = new Map(); for (const [i, c] of g) if (c >= 2) { const x = idx(i, k); if (!out.has(x)) out.set(x, []); out.get(x).push(i); } return out; }
  function longestRun(ids, k) { const xs = [...pairIdx(ids, k).keys()].sort((a, b) => a - b); let best = 0, cur = 0; xs.forEach((x, j) => { cur = j && x === xs[j - 1] + 1 ? cur + 1 : 1; best = Math.max(best, cur); }); return best; }

  function followOk(hand, lead, play, k) {
    if (play.length !== lead.n) return false;
    const S = hand.filter((i) => suitOf(i, k) === lead.sh.suit), inS = play.filter((i) => suitOf(i, k) === lead.sh.suit);
    if (S.length < lead.n) return inS.length === S.length;
    if (inS.length !== lead.n) return false;
    if (lead.sh.kind === '1') return true;
    const need = lead.sh.k, avail = pairsIn(S);
    if (lead.sh.kind === 't' && longestRun(S, k) >= need) { const s = shape(play, k); return !!s && s.kind === 't' && s.k === need; }
    return pairsIn(play) >= Math.min(need, avail);
  }
  function beatsTrick(best, p, sh, k) {
    if (!sh || sh.kind !== best.sh.kind || sh.k !== best.sh.k) return false;
    if (sh.suit !== 'T' && sh.suit !== best.lead) return false;
    if (best.sh.suit !== 'T' && sh.suit === 'T') return true;
    if (best.sh.suit === 'T' && sh.suit !== 'T') return false;
    return sh.top > best.sh.top;
  }

  const E = {
    title: '升级',
    init(ctx) {
      const C = CFG[ctx.mode], n = C.n, N = 54 * C.decks, per = (N - C.kitty) / n;
      const c0 = ctx.carry && Array.isArray(ctx.carry.lv) && ctx.carry.lv.length === (ctx.mode === 'tlj' ? 2 : n) ? ctx.carry : null;
      const hands = Array.from({ length: n }, () => []);
      for (let c = 0; c < per * n; c++) hands[c % n].push(c);
      const kitty = []; for (let c = per * n; c < N; c++) kitty.push(c);
      const banker = c0 ? c0.banker : -1;
      const lvOf = (s) => (c0 ? (ctx.mode === 'tlj' ? c0.lv[s % 2] : c0.lv[s]) : 2);
      return {
        N, n, mode: ctx.mode, C, ph: 'deal', hands, kitty, rv: hands.flatMap((h, s) => h.map((c) => [c, s])),
        lvs: c0 ? c0.lv.slice() : ctx.mode === 'tlj' ? [2, 2] : Array(n).fill(2), banker, rank: banker >= 0 ? lvOf(banker) : 2,
        trump: 4, declStr: 0, decl: -1, declCs: [], di: 0, dOrder: [], buried: [], call: null, friend: -1, seen: 0,
        trick: null, tricks: 0, pts: Array(n).fill(0), lastWin: -1, bonus: 0, hist: [], turn: 0, out: [],
      };
    },
    dealt(G, seed) {
      const st = G.banker >= 0 ? G.banker : seedInt(seed, 0) % G.n;
      G.dOrder = Array.from({ length: G.n }, (_, i) => (st + i) % G.n); G.di = 0; G.ph = 'decl'; G.seedSeat = st;
    },
    turn(G) {
      if (G.ph === 'decl') return [G.dOrder[G.di]];
      if (G.ph === 'bury' || G.ph === 'call' || G.ph === 'fin') return [G.banker];
      if (G.ph === 'play') return [G.turn];
      return [];
    },
    shows(G, si, a) { return a.k === 'decl' || a.k === 'play' ? a.cs : []; },
    apply(G, si, a, X) {
      const k = ctxOf(G);
      if (G.ph === 'decl') {
        if (si !== G.dOrder[G.di]) throw new Error('notYourTurn');
        if (a.k === 'decl') {
          if (!Array.isArray(a.cs) || a.cs.length < 1 || a.cs.length > 2 || !uniqIn(a.cs, G.hands[si])) throw new Error('badDecl');
          const ids = needIds(a.cs, X), cs = ids.map(card);
          let str = 0, tr = 4;
          if (cs.length === 2 && ident(ids[0]) === ident(ids[1])) { if (cs[0].s === 4) { str = cs[0].r === 17 ? 4 : 3; tr = 4; } else if (cs[0].r === G.rank) { str = 2; tr = cs[0].s; } }
          else if (cs.length === 1 && cs[0].s !== 4 && cs[0].r === G.rank) { str = 1; tr = cs[0].s; }
          if (!str || str <= G.declStr) throw new Error('weakDecl');
          G.declStr = str; G.trump = tr; G.decl = si; G.declCs = a.cs.slice();
          G.hist.push({ si, decl: a.cs.slice() });
        } else if (a.k === 'pass') G.hist.push({ si, pass: true });
        else throw new Error('badAction');
        if (++G.di === G.n) {
          if (G.banker < 0) G.banker = G.decl >= 0 ? G.decl : G.seedSeat;
          G.ph = 'bury'; for (const c of G.kitty) G.rv.push([c, G.banker]);
        }
        return;
      }
      if (G.ph === 'bury') {
        if (si !== G.banker || a.k !== 'bury') throw new Error('notBanker');
        const pool = [...G.hands[si], ...G.kitty];
        if (!Array.isArray(a.bs) || a.bs.length !== G.C.kitty || !uniqIn(a.bs, pool)) throw new Error('badBury');
        G.hands[si] = removeAll(pool, a.bs); G.buried = a.bs.slice(); G.hist.push({ si, bury: true });
        if (G.mode === 'zpy') G.ph = 'call'; else { G.ph = 'play'; G.turn = G.banker; }
        return;
      }
      if (G.ph === 'call') {
        if (si !== G.banker || a.k !== 'call' || !a.card || !Number.isInteger(a.card.s) || a.card.s < 0 || a.card.s > 3 || !Number.isInteger(a.card.r) || a.card.r < 2 || a.card.r > 14 || !Number.isInteger(a.nth) || a.nth < 1 || a.nth > 3) throw new Error('badCall');
        G.call = { s: a.card.s, r: a.card.r, nth: a.nth }; G.ph = 'play'; G.turn = G.banker; G.hist.push({ si, call: G.call });
        return;
      }
      if (G.ph === 'fin') {
        if (si !== G.banker || a.k !== 'fin') throw new Error('notBanker');
        const ids = needIds(G.buried, X), kp = ids.reduce((s, i) => s + ptsOf(i), 0);
        G.kittyPts = kp;
        if (G.lastWin >= 0 && !E.bankerSide(G, G.lastWin)) G.bonus = kp * G.lastMult;
        G.ph = 'over'; return;
      }
      if (G.ph !== 'play' || si !== G.turn || a.k !== 'play') throw new Error('notYourTurn');
      if (!Array.isArray(a.cs) || !a.cs.length || !uniqIn(a.cs, G.hands[si])) throw new Error('badPlay');
      const ids = needIds(a.cs, X);
      const T = G.trick;
      if (!T) {
        const sh = shape(ids, k); if (!sh) throw new Error('badLead');
        G.trick = { lead: si, n: ids.length, sh, plays: [[si, a.cs.slice()]], best: { si, sh, lead: sh.suit } };
      } else {
        if (ids.length !== T.n) throw new Error('wrongCount');
        if (X.strict) {
          const hand = G.hands[si].map((c) => X.pub(c));
          if (!followOk(hand, { n: T.n, sh: T.sh }, ids, k)) throw new Error('revoke');
        }
        const sh = shape(ids, k);
        if (beatsTrick(T.best, null, sh, k)) T.best = { si, sh, lead: T.best.lead };
        T.plays.push([si, a.cs.slice()]);
      }
      G.hands[si] = removeAll(G.hands[si], a.cs); G.out.push(...a.cs);
      if (G.call && G.friend < 0) for (const i of ids) { const c = card(i); if (c.s === G.call.s && c.r === G.call.r && ++G.seen === G.call.nth) { G.friend = si; G.hist.push({ si, friend: true }); } }
      const Tn = G.trick;
      if (Tn.plays.length < G.n) { G.turn = (si + 1) % G.n; return; }
      const w = Tn.best.si; let p = 0;
      for (const [, cs] of Tn.plays) for (const c of cs) p += ptsOf(X.pub(c));
      G.pts[w] += p; G.tricks++; G.lastWin = w; G.lastMult = Tn.sh.kind === '1' ? 2 : 4;
      G.hist.push({ trick: Tn.plays, w, p });
      G.prevTrick = Tn; G.trick = null; G.turn = w;
      if (!G.hands.some((h) => h.length)) { G.ph = 'fin'; for (const c of G.buried) G.rv.push([c, -1]); }
    },
    bankerSide(G, s) { return G.mode === 'tlj' ? s % 2 === G.banker % 2 : s === G.banker || s === G.friend; },
    defPts(G) { let p = 0; for (let s = 0; s < G.n; s++) if (!E.bankerSide(G, s)) p += G.pts[s]; return p + (G.bonus || 0); },
    over(G) {
      if (G.ph !== 'over') return null;
      const C = G.C, P = E.defPts(G), bw = P < C.win;
      let k;
      if (bw) k = P === 0 ? 3 : P < C.win - C.step ? 2 : P < C.win ? 1 : 0;
      else k = P >= C.win + 3 * C.step ? 3 : P >= C.win + 2 * C.step ? 2 : P >= C.win + C.step ? 1 : 0;
      if (G.mode === 'zpy' && bw) k = P === 0 ? 3 : P < 60 ? 2 : 1;
      const u = Math.max(1, k), side = (s) => E.bankerSide(G, s) === bw;
      const lvs = G.lvs.slice(); let champ = false;
      const up = (i) => { lvs[i] += k; if (lvs[i] > 14) champ = true; };
      let d, banker;
      if (G.mode === 'tlj') {
        up(bw ? G.banker % 2 : (G.banker + 1) % 2);
        d = Array.from({ length: G.n }, (_, s) => (side(s) ? u : -u));
        banker = bw ? (G.banker + 2) % 4 : (G.banker + 1) % 4;
      } else {
        const alone = G.friend < 0 || G.friend === G.banker;
        for (let s = 0; s < G.n; s++) if (side(s)) up(s);
        d = Array.from({ length: G.n }, (_, s) => {
          const bs = E.bankerSide(G, s), sign = bs === bw ? 1 : -1;
          return sign * (s === G.banker ? (alone ? 4 : 2) * u : u);
        });
        banker = bw ? G.banker : (G.banker + 1) % G.n;
      }
      if (champ) lvs.fill(2);
      const sum = `${bw ? '🏰' : '⚔️'} ${P}分${k ? ` +${k}` : ''}${champ ? ' 🏆' : ''}`;
      return { d, sum, carry: { lv: lvs, banker }, P, k, bw, champ };
    },
    auto(G, si, X) { return G.ph === 'fin' && si === G.banker ? { k: 'fin' } : null; },
    bot(G, si, X) {
      const k = ctxOf(G);
      const mine = (cs) => cs.map((c) => [c, X.mine(c)]).filter((x) => x[1] !== null);
      if (G.ph === 'decl') {
        const h = mine(G.hands[si]), lvC = h.filter(([, i]) => card(i).r === G.rank && card(i).s < 4);
        const bySuit = (s) => h.filter(([, i]) => card(i).s === s).length;
        const g = new Map(); for (const [c, i] of lvC) { const id = ident(i); if (!g.has(id)) g.set(id, []); g.get(id).push(c); }
        for (const [id, cs] of g) if (cs.length >= 2 && G.declStr < 2 && bySuit(card(id).s) >= (G.n === 4 ? 6 : 7)) return { k: 'decl', cs: cs.slice(0, 2) };
        if (G.declStr === 0) for (const [c, i] of lvC) if (bySuit(card(i).s) >= (G.n === 4 ? 7 : 8)) return { k: 'decl', cs: [c] };
        return { k: 'pass' };
      }
      if (G.ph === 'bury') {
        const pool = mine([...G.hands[si], ...G.kitty]);
        const pc = new Map(); for (const [, i] of pool) pc.set(ident(i), (pc.get(ident(i)) || 0) + 1);
        const score = ([, i]) => (isTrump(i, k) ? 1000 + idx(i, k) * 10 : 0) + ptsOf(i) * 30 + (pc.get(ident(i)) >= 2 ? 200 : 0) + idx(i, k) * 5 + (card(i).r === 14 ? 150 : 0);
        return { k: 'bury', bs: pool.sort((a, b) => score(a) - score(b)).slice(0, G.C.kitty).map((x) => x[0]) };
      }
      if (G.ph === 'call') {
        const h = mine(G.hands[si]).map((x) => card(x[1]));
        const r = G.rank === 14 ? 13 : 14;
        for (const nth of [1, 2, 3]) for (let s = 0; s < 4; s++) { if (s === G.trump) continue; if (h.filter((c) => c.s === s && c.r === r).length === nth - 1) return { k: 'call', card: { s, r }, nth }; }
        return { k: 'call', card: { s: (G.trump + 1) % 4, r }, nth: 3 };
      }
      if (G.ph === 'fin') return { k: 'fin' };
      const hand = mine(G.hands[si]), T = G.trick;
      const byIdx = (a, b) => idx(a[1], k) - idx(b[1], k);
      if (!T) {
        const groups = new Map(); for (const x of hand) { const s = suitOf(x[1], k); if (!groups.has(s)) groups.set(s, []); groups.get(s).push(x); }
        let best = null;
        for (const [s, xs] of groups) {
          const pi = pairIdx(xs.map((x) => x[1]), k), keys = [...pi.keys()].sort((a, b) => a - b);
          for (let i = 0; i < keys.length; i++) {
            let j = i; while (j + 1 < keys.length && keys[j + 1] === keys[j] + 1) j++;
            if (j > i) { const ids = keys.slice(i, j + 1).flatMap((x) => [pi.get(x)[0], pi.get(x)[0]]); const cs = pick(xs, ids); const sc = 50 + (j - i) * 20 + (s === 'T' ? -30 : 0); if (!best || sc > best.sc) best = { cs, sc }; }
          }
          if (s !== 'T') {
            const top = xs.slice().sort(byIdx).pop(); if (idx(top[1], k) >= 11 && (!best || 40 > best.sc)) best = { cs: [top[0]], sc: 40 };
            if (keys.length) { const x = keys[keys.length - 1]; if (x >= 9 && (!best || 35 > best.sc)) best = { cs: pick(xs, [pi.get(x)[0], pi.get(x)[0]]), sc: 35 }; }
          }
        }
        if (best) return { k: 'play', cs: best.cs };
        const plain = hand.filter((x) => suitOf(x[1], k) !== 'T').sort((a, b) => ptsOf(a[1]) - ptsOf(b[1]) || byIdx(a, b));
        return { k: 'play', cs: [(plain[0] || hand.slice().sort(byIdx)[0])[0]] };
      }
      return { k: 'play', cs: follow(G, si, hand, k) };
    },
    shape, followOk, isTrump, suitOf, idx, ptsOf, CFG,
  };
  function pick(xs, ids) { const used = new Set(), out = []; for (const id of ids) { const x = xs.find((y) => !used.has(y[0]) && ident(y[1]) === id); if (x) { used.add(x[0]); out.push(x[0]); } } return out; }
  /* a legal follow for a bot or the hint button */
  function follow(G, si, hand, k) {
    const T = G.trick, n = T.n, su = T.sh.suit, byIdx = (a, b) => idx(a[1], k) - idx(b[1], k);
    const S = hand.filter((x) => suitOf(x[1], k) === su).sort(byIdx), others = hand.filter((x) => suitOf(x[1], k) !== su);
    const mateWins = G.mode === 'tlj' ? T.best.si % 2 === si % 2 : E.bankerSide(G, T.best.si) === E.bankerSide(G, si) && (G.friend >= 0 || si === G.banker);
    const cheap = (a, b) => (mateWins ? ptsOf(b[1]) - ptsOf(a[1]) : ptsOf(a[1]) - ptsOf(b[1])) || byIdx(a, b);
    const ids = (xs) => xs.map((x) => x[1]);
    const out = [];
    if (S.length >= n) {
      const pi = pairIdx(ids(S), k), keys = [...pi.keys()].sort((a, b) => a - b);
      let need = T.sh.k;
      if (T.sh.kind === 't' && longestRun(ids(S), k) >= need) {
        for (let i = 0; i + need - 1 < keys.length; i++) if (keys[i + need - 1] - keys[i] === need - 1) { const ps = keys.slice(i, i + need).flatMap((x) => [pi.get(x)[0], pi.get(x)[0]]); return pick(S, ps); }
      }
      const order = mateWins ? keys.slice().reverse() : keys;
      const chosen = [];
      for (const x of order) { for (const id of pi.get(x)) { if (chosen.length >= need) break; chosen.push(id); } if (chosen.length >= need) break; }
      out.push(...pick(S, chosen.flatMap((id) => [id, id])));
      const rest = S.filter((x) => !out.includes(x[0])).sort(cheap);
      if (T.sh.kind === '1' && !mateWins) { const top = S[S.length - 1]; const sh = shape([top[1]], k); if (beatsTrick(T.best, null, sh, k)) return [top[0]]; }
      for (const x of rest) { if (out.length >= n) break; out.push(x[0]); }
      return out;
    }
    out.push(...S.map((x) => x[0]));
    let fill = others.slice().sort(cheap);
    if (!S.length && su !== 'T' && !mateWins) {
      const tr = others.filter((x) => suitOf(x[1], k) === 'T').sort(byIdx);
      if (T.sh.kind === '1' && tr.length) { for (const x of tr) if (beatsTrick(T.best, null, shape([x[1]], k), k)) return [x[0]]; }
      if (T.sh.kind === '2') { const pi = pairIdx(ids(tr), k); for (const x of [...pi.keys()].sort((a, b) => a - b)) { const cs = pick(tr, [pi.get(x)[0], pi.get(x)[0]]); if (beatsTrick(T.best, null, shape(cs.map((c) => tr.find((y) => y[0] === c)[1]), k), k)) return cs; } }
      fill = others.filter((x) => suitOf(x[1], k) !== 'T').sort(cheap).concat(tr);
    }
    for (const x of fill) { if (out.length >= n) break; out.push(x[0]); }
    return out;
  }
  E.follow = follow; E.ctxOf = ctxOf;
  return E;
})();
