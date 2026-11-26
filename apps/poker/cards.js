/* ----- cards: deck index i -> {s, r}; decks of 54 repeat (s: 0♠ 1♥ 2♣ 3♦ 4 joker; r: 2..14, jokers 16/17) ----- */
const card = (i) => { const k = i % 54; return k < 52 ? { s: (k / 13) | 0, r: (k % 13) + 2 } : { s: 4, r: k === 52 ? 16 : 17 }; };
const SUIT = ['♠', '♥', '♣', '♦', ''];
const RANK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 16: '🃏', 17: '🃏' };
const rankTxt = (r) => RANK[r] || String(r);
const same = (a, b) => a.s === b.s && a.r === b.r;
const idOf = (c) => (c.s === 4 ? (c.r === 16 ? 52 : 53) : c.s * 13 + c.r - 2);
/* deterministic integer from a hex seed */
const seedInt = (seed, k) => parseInt(String(seed).slice(k * 8, k * 8 + 8), 16) >>> 0;
const nextSeat = (s, n) => (s + 1) % n;
const removeAll = (arr, xs) => { const set = new Set(xs); return arr.filter((x) => !set.has(x)); };
const uniqIn = (xs, pool) => { const s = new Set(xs); return s.size === xs.length && xs.every((x) => pool.includes(x)); };
function needIds(cs, X) { const ids = cs.map((c) => X.pub(c)); if (ids.some((x) => x === null)) throw new Error('unrevealed'); return ids; }
