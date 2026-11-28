/* ----- Gomoku (five in a row) on a 15×15 board, 2 players. No hidden information: G.N = 0.
   Black moves first and alternates between seats every hand. Action: {k:'mv', i: 0..224} ----- */
const GOMOKU = (() => {
  const N = 15, DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const at = (b, x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -2 : b[y * N + x]);
  function runs(b, x, y, c) {
    const out = [];
    for (const [dx, dy] of DIRS) {
      let n = 1, open = 0, k;
      for (k = 1; at(b, x + dx * k, y + dy * k) === c; k++) n++;
      if (at(b, x + dx * k, y + dy * k) === -1) open++;
      for (k = 1; at(b, x - dx * k, y - dy * k) === c; k++) n++;
      if (at(b, x - dx * k, y - dy * k) === -1) open++;
      out.push([n, open, dx, dy]);
    }
    return out;
  }
  function five(b, i) {
    const c = b[i], x = i % N, y = (i / N) | 0;
    for (const [dx, dy] of DIRS) {
      const line = [i];
      for (let k = 1; at(b, x + dx * k, y + dy * k) === c; k++) line.push((y + dy * k) * N + x + dx * k);
      for (let k = 1; at(b, x - dx * k, y - dy * k) === c; k++) line.push((y - dy * k) * N + x - dx * k);
      if (line.length >= 5) return line;
    }
    return null;
  }
  const VAL = (n, open) => (n >= 5 ? 1e7 : !open ? 0 : n === 4 ? (open === 2 ? 2e5 : 1.2e4) : n === 3 ? (open === 2 ? 6e3 : 400) : n === 2 ? (open === 2 ? 250 : 40) : 8 * open);
  const score = (b, x, y, c) => runs(b, x, y, c).reduce((s, [n, o]) => s + VAL(n, o), 0);
  return {
    N, five,
    init(ctx) { return { N: 0, rv: [], n: ctx.n, ph: 'deal', first: ((ctx.hand || 1) - 1) % 2, p: 0, b: Array(N * N).fill(-1), mv: [], win: -1, line: null }; },
    dealt(G) { G.ph = 'play'; G.p = G.first; },
    turn(G) { return G.ph === 'play' ? [G.p] : []; },
    apply(G, si, a) {
      if (G.ph !== 'play' || si !== G.p) throw new Error('notYourTurn');
      if (!a || a.k !== 'mv' || !Number.isInteger(a.i) || a.i < 0 || a.i >= N * N || G.b[a.i] !== -1) throw new Error('badMove');
      G.b[a.i] = si; G.mv.push(a.i);
      const ln = five(G.b, a.i);
      if (ln) { G.win = si; G.line = ln; G.ph = 'over'; } else if (G.mv.length === N * N) G.ph = 'over'; else G.p = 1 - si;
    },
    over(G) {
      if (G.ph !== 'over') return null;
      const d = [0, 0]; if (G.win >= 0) { d[G.win] = 1; d[1 - G.win] = -1; }
      return { d, sum: (G.win < 0 ? '½–½' : (G.win === G.first ? '●' : '○') + ' ' + G.mv.length) , carry: null };
    },
    shows() { return []; },
    auto() { return null; },
    bot(G, si) {
      const b = G.b; if (!G.mv.length) return { k: 'mv', i: 7 * N + 7 };
      let best = -1, bi = -1;
      for (let i = 0; i < N * N; i++) {
        if (b[i] !== -1) continue;
        const x = i % N, y = (i / N) | 0;
        let near = false;
        for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (at(b, x + dx, y + dy) >= 0) { near = true; break; }
        if (!near) continue;
        const s = score(b, x, y, si) * 1.15 + score(b, x, y, 1 - si) + ((x * 7 + y * 13 + G.mv.length) % 5) * 0.01;
        if (s > best) { best = s; bi = i; }
      }
      return { k: 'mv', i: bi };
    },
  };
})();
