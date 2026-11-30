/* ---------- local abuse resistance (§13.1) and resource governor (§16.1) ---------- */
/* Quotas for the 'new' tier: [window ms, max events] counted in calendar buckets of the event's own time. */
const QUOTA = {
  post: [[600e3, 4], [3600e3, 10], [864e5, 30]],
  reply: [[600e3, 12], [3600e3, 40], [864e5, 150]],
  react: [[600e3, 30], [3600e3, 120], [864e5, 500]],
  board: [[864e5, 2]],
  profile: [[3600e3, 4], [864e5, 10]],
  x: [[600e3, 16], [3600e3, 50], [864e5, 200]],
  other: [[600e3, 20], [864e5, 200]],
};
const TIER_X = { new: 1, known: 3, trusted: 10 };
const qGroup = (k) => (QUOTA[k] ? k : 'other');
function dupKey(c) {
  if (!c || typeof c !== 'object') return null;
  let s = (str(c.title, 200) + ' ' + str(c.body, 20000)).toLowerCase().replace(/\s+/g, ' ').trim();
  if (s.length < 24) return null;
  if (Array.isArray(c.att)) s += '|' + c.att.map((a) => (a && typeof a.h === 'string' ? a.h : '')).join(',');
  return sha256hex(s).slice(0, 16);
}

const Guard = {
  st: new Map(), rej: new Map(), dup: new Map(), muted: {}, ver: 0, nRej: 0, why: {},
  _known: null, _kAt: 0, _kKey: '',
  async init() {
    this.muted = await kvGet('muted', {});
    const now = Date.now(); for (const [a, u] of Object.entries(this.muted)) if (!(u > now)) delete this.muted[a];
    setInterval(() => this.gc(), 600e3);
  },
  stat(a) { let s = this.st.get(a); if (!s) this.st.set(a, (s = { b: new Map(), rx: [], hits: [] })); return s; },
  tier(a, b) {
    if (App.me && a === App.me.pk) return 'me';
    if (App.trusted.has(a)) return 'trusted';
    if (b && (ownerOf(b) === a || modState(b).vouch.has(a))) return 'trusted';
    return this.known().has(a) ? 'known' : 'new';
  },
  weak(a, b) { return this.tier(a, b) === 'new'; },
  isMuted(a) { return this.muted[a] > Date.now(); },
  /* "known" = endorsed (replied to / reacted to) by me or someone I trust, or by ≥ 2 such endorsed authors. */
  known() {
    const now = Date.now(), key = Store.ver + '|' + this.ver;
    if (this._known && (this._kKey === key || now - this._kAt < 15000)) return this._known;
    const roots = new Set([App.me.pk, ...App.trusted]), k1 = new Set(), by = new Map();
    for (const map of [Store.replies, Store.reacts]) {
      for (const [pid, ids] of map) {
        const tg = Store.ev.get(pid); if (!tg) continue;
        for (const id of ids) {
          const r = Store.ev.get(id); if (!r || r.a === tg.a) continue;
          if (roots.has(r.a)) k1.add(tg.a);
          else { let s = by.get(tg.a); if (!s) by.set(tg.a, (s = new Set())); if (s.size < 24) s.add(r.a); }
        }
      }
    }
    const k = new Set(k1);
    for (const [a, s] of by) { let n = 0; for (const x of s) if (k1.has(x) && ++n >= 2) { k.add(a); break; } }
    for (const bd of Store.boards.values()) if (roots.has(bd.owner) || k.has(bd.owner)) for (const v of modState(bd.id).vouch) k.add(v);
    this._known = k; this._kAt = now; this._kKey = key;
    return k;
  },
  admit(ev, sol) {
    const a = ev.a, tier = this.tier(a, ev.b);
    if (tier === 'me') return null;
    if (tier !== 'trusted' && this.isMuted(a)) return 'muted';
    const x = TIER_X[tier], s = this.stat(a), g = qGroup(ev.k), now = Date.now(), old = ev.t < now - C.OLD_MS;
    for (const [W, n] of QUOTA[g]) {
      if (old && W < 864e5) continue;
      if ((s.b.get(g + W + ':' + Math.floor(ev.t / W)) || 0) >= n * x) return 'rate';
    }
    if (!sol && !old) { s.rx = s.rx.filter((t) => t > now - 600e3); if (s.rx.length >= 24 * x) return 'burst'; }
    if (tier !== 'trusted' && !old && (ev.k === 'post' || ev.k === 'reply')) {
      const h = dupKey(ev.c), d = h && this.dup.get(h);
      if (d && (d.get(a) >= 2 || (!d.has(a) && d.size >= 2))) return 'dup';
    }
    return null;
  },
  note(rec, rx) {
    const ev = rec.ev, s = this.stat(ev.a), g = qGroup(ev.k), old = ev.t < Date.now() - C.OLD_MS;
    for (const [W] of QUOTA[g]) {
      if (old && W < 864e5) continue;
      const k = g + W + ':' + Math.floor(ev.t / W); s.b.set(k, (s.b.get(k) || 0) + 1);
    }
    if (old) return;
    if (rx) s.rx.push(rx);
    if (ev.k === 'post' || ev.k === 'reply') {
      const h = dupKey(ev.c); if (!h) return;
      let d = this.dup.get(h); if (!d) this.dup.set(h, (d = new Map()));
      d.set(ev.a, (d.get(ev.a) || 0) + 1); d.t = Math.max(d.t || 0, ev.t);
    }
  },
  reject(ev, why) {
    this.rej.set(ev.id, ev.a);
    if (this.rej.size > 50000) { let i = 0; for (const k of this.rej.keys()) { this.rej.delete(k); if (++i >= 10000) break; } }
    this.nRej++; this.why[why] = (this.why[why] || 0) + 1;
    const now = Date.now();
    if (why === 'muted' || why === 'content' || ev.t < now - 3600e3) return;
    const s = this.stat(ev.a); s.hits = s.hits.filter((t) => t > now - 3600e3); s.hits.push(now);
    if (s.hits.length >= 15 && this.tier(ev.a, ev.b) === 'new') { this.muted[ev.a] = now + 864e5; this.ver++; kvSet('muted', this.muted); UI.schedule(); }
  },
  /* soft hiding: content stays stored and synced, but is collapsed in the UI */
  fold(r) {
    const tier = this.tier(r.a, r.b);
    if (tier === 'me' || tier === 'trusted') return null;
    if (this.isMuted(r.a)) return 'muted';
    if (r.b && modState(r.b).mode === 'members') return 'pending';
    return null;
  },
  fwd(rec) {
    if (rec.t < Date.now() - C.OLD_MS || this.isMuted(rec.a)) return 0;
    return this.weak(rec.a, rec.b) ? C.FWD_WEAK : C.FWD;
  },
  readmit(a) {
    for (const [id, x] of this.rej) if (x === a) this.rej.delete(id);
    delete this.muted[a];
    const s = this.st.get(a); if (s) s.hits = [];
    Net.sm.clear(); this.ver++; this._known = null;
    return kvSet('muted', this.muted);
  },
  gc() {
    const now = Date.now(), oldB = (k) => { const m = /^[a-z]+(\d+):(\d+)$/.exec(k); return m && (+m[2] + 1) * +m[1] < now - (+m[1] < 864e5 ? C.OLD_MS : 40 * 864e5); };
    for (const [a, s] of this.st) {
      for (const k of s.b.keys()) if (oldB(k)) s.b.delete(k);
      s.rx = s.rx.filter((t) => t > now - 600e3); s.hits = s.hits.filter((t) => t > now - 3600e3);
      if (!s.b.size && !s.rx.length && !s.hits.length) this.st.delete(a);
    }
    for (const [h, d] of this.dup) if (d.t < now - C.OLD_MS) this.dup.delete(h);
    for (const [a, u] of Object.entries(this.muted)) if (!(u > now)) { delete this.muted[a]; this.ver++; }
  },
};

/* Token buckets that cap CPU (signature checks), bandwidth served and gossip intake,
   tighter while the page is in the background so long-running tabs stay light. */
const Gov = {
  bk: new Map(), dropped: 0,
  hidden() { return typeof document !== 'undefined' && document.hidden; },
  ingRate() { return this.hidden() ? 600 : 1800; },
  serveRate() { return this.hidden() ? 8e6 : 24e6; },
  take(key, perMin, n = 1) {
    const now = Date.now(); let b = this.bk.get(key);
    if (!b) { if (this.bk.size > 4000) this.bk.clear(); this.bk.set(key, (b = { v: perMin, t: now })); }
    b.v = Math.min(perMin, b.v + ((now - b.t) * perMin) / 60000); b.t = now;
    if (b.v < n) return false;
    b.v -= n; return true;
  },
  async wait(key, perMin, n = 1) { for (let i = 0; i < 720 && !this.take(key, perMin, n); i++) await sleep(500); },
};
