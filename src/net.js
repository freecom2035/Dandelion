/* ---------- network (NKN) ---------- */
async function rpcCall(url, method, params, timeout = 8000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: ac.signal });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message || 'rpc');
    return j.result;
  } finally { clearTimeout(to); }
}
const isHttps = () => location.protocol === 'https:';
function normNode(u) {
  u = String(u || '').trim(); if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = (/:\d+$/.test(u) ? 'http://' : 'https://') + u;
  try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:' ? x.href.replace(/\/$/, '') : null; } catch { return null; }
}

const Net = {
  c: null, state: 'connecting', rpc: '', modeObj: null, addr: '', devId: '', primary: true, node: null,
  peers: new Map(), nodes: [], kv: {}, rate: new Map(), bad: new Map(),
  connecting: false, lastDial: 0, lastSync: 0, lastTopic: 0, lastVisit: 0, onlineAt: 0, notReady: 0,
  syncing: new Set(), fwd: [], fwdT: 0, slowQ: [], slowT: 0, savePeersT: 0, visiting: false,
  layer: { topic: null, rdv: null },
  relay: false, intro: new Map(), sm: new Map(), lonelySince: 0, lastDecay: 0, mx: new Map(),

  async init() {
    for (const p of await DB.all('peers')) if (ADDR.test(p.addr)) this.peers.set(p.addr, Object.assign(p, { live: 0, dialing: false }));
    this.nodes = (await kvGet('nodes', [])).filter((n) => n && normNode(n.u));
    this.kv = await kvGet('net', {});
    this.addr = this.addr || (this.devId ? this.devId + '.' : '') + App.me.pk;
    Nos.start();
    this.connect();
    setInterval(() => this.tick(), 4000);
  },
  saveNet() { kvSet('net', this.kv); },
  saveNodes() { kvSet('nodes', this.nodes); },
  setState(s) { if (this.state !== s) { this.state = s; UI.netChanged(); } },
  ready() { try { return !this.relay && !!this.c && this.c.readyClientIDs().length > 0; } catch { return false; } },
  /* some transport is up: NKN, or the Nostr relays (§8.7) */
  up() { return this.ready() || (!this.relay && Nos.ready()); },
  caps() { return Nos.on ? [...C.CAPS, 'nos1'] : C.CAPS; },
  pkOf: (addr) => addr.slice(addr.lastIndexOf('.') + 1),
  noteCaps(addr, caps) { const p = Array.isArray(caps) && this.addPeer(addr, 'inbound'); if (p) p.caps = caps.slice(0, 20).map((x) => str(x, 20)); },
  active() { const now = Date.now(); return [...this.peers.values()].filter((p) => p.live > now - C.LIVE_MS); },
  /* bounded fan-out: prefer peers we dialled ourselves (harder to eclipse) and peers that have been useful */
  pick(n, except) {
    const ex = except instanceof Set ? except : new Set(except ? [except] : []);
    const act = this.active().filter((p) => !ex.has(p.addr) && (this.bad.get(p.addr) || 0) < 50);
    if (act.length <= n) return act.map((p) => p.addr);
    const best = act.map((p) => ({ a: p.addr, s: (p.out ? 4 : 0) + Math.min(4, (p.use || 0) / 50) + Math.random() * 3 })).sort((x, y) => y.s - x.s);
    const half = Math.ceil(n / 2), out = best.slice(0, half).map((x) => x.a);
    return [...out, ...shuffle(best.slice(half).map((x) => x.a)).slice(0, n - half)];
  },

  /* entry nodes */
  candidates() {
    const list = [];
    if (this.kv.lastRpc) list.push(this.kv.lastRpc);
    for (const n of this.nodes) if (n.src === 'manual') list.push(n.u);
    list.push(...C.SEEDS);
    list.push(...shuffle(this.nodes.filter((n) => n.src !== 'manual').map((n) => n.u)).slice(0, 16));
    return [...new Set(list)].filter((u) => !isHttps() || u.startsWith('https:'));
  },
  modes() { return isHttps() ? [{ name: 'webrtc', o: {} }, { name: 'wss', o: { webrtc: false, tls: true } }] : [{ name: 'ws', o: {} }]; },
  addNodes(urls, src) {
    let ch = false;
    for (const x of urls || []) {
      const u = normNode(x); if (!u || this.nodes.some((n) => n.u === u)) continue;
      this.nodes.push({ u, src, ok: 0, fail: 0 }); ch = true;
    }
    const auto = this.nodes.filter((n) => n.src !== 'manual');
    if (auto.length > 64) { const drop = new Set(auto.sort((a, b) => (a.ok - b.ok) || (b.fail - a.fail)).slice(0, auto.length - 64).map((n) => n.u)); this.nodes = this.nodes.filter((n) => !drop.has(n.u)); }
    if (ch) { this.saveNodes(); UI.netChanged(); }
  },
  removeNode(u) { this.nodes = this.nodes.filter((n) => n.u !== u); if (this.kv.lastRpc === u) { delete this.kv.lastRpc; this.saveNet(); } this.saveNodes(); },
  markNode(u, ok) {
    let n = this.nodes.find((x) => x.u === u);
    if (!n && ok && !C.SEEDS.includes(u)) { n = { u, src: 'harvest', ok: 0, fail: 0 }; this.nodes.push(n); }
    if (n) { if (ok) { n.ok = Date.now(); n.fail = 0; } else n.fail++; }
    this.nodes = this.nodes.filter((x) => x.src === 'manual' || x.fail < 6);
    this.saveNodes();
  },
  async probe(u) { try { const r = await rpcCall(u, 'getlatestblockhash', {}, 7000); return !!(r && r.height); } catch { return false; } },
  async connect() {
    if (this.connecting) return; this.connecting = true; this.setState('connecting');
    try {
      for (let round = 0; ; round++) {
        for (const u of this.candidates()) {
          if (!(await this.probe(u))) { this.markNode(u, false); continue; }
          for (const mode of this.modes()) {
            try {
              const c = await this.open(u, mode, App.me.seed, this.devId);
              this.attach(c, u, mode); this.markNode(u, true); return;
            } catch (e) { log('open failed', u, mode.name, e && e.message); }
          }
        }
        this.setState('off');
        await sleep(Math.min(120000, 15000 * (round + 1)));
        this.setState('connecting');
      }
    } finally { this.connecting = false; }
  },
  open(u, mode, seed, identifier) {
    return new Promise((res, rej) => {
      let done = false, c;
      try {
        c = new nkn.MultiClient(Object.assign({ seed, identifier, numSubClients: C.SUBS, originalClient: false, rpcServerAddr: u, responseTimeout: 15000, msgHoldingSeconds: 0 }, mode.o));
      } catch (e) { rej(e); return; }
      const fail = (e) => { if (done) return; done = true; clearTimeout(to); try { c.close(); } catch { /* ignore */ } rej(e); };
      const to = setTimeout(() => fail(new Error('timeout')), 25000);
      c.onConnect(() => { if (done) return; done = true; clearTimeout(to); res(c); });
      if (c.onConnectFailed) c.onConnectFailed(() => fail(new Error('connect failed')));
    });
  },
  attach(c, u, mode) {
    this.c = c; this.rpc = u; this.modeObj = mode; this.addr = c.addr;
    this.kv.lastRpc = u; this.saveNet();
    c.onMessage((m) => this.onMsg(m));
    this.onlineAt = Date.now(); this.notReady = 0; this.setState('on');
    try { this.node = c.defaultClient && c.defaultClient.node; } catch { this.node = null; }
    setTimeout(() => this.afterConnect(), 1200);
  },
  async afterConnect() {
    this.dialSome();
    this.harvest();
    this.announceRdv();
    this.discoverTopic();
    setTimeout(() => this.subscribeTopic(), 8000);
    setTimeout(() => Rep.scanAll(), 30000);
  },
  async reset() {
    const c = this.c; this.c = null; this.setState('connecting');
    for (const p of this.peers.values()) p.live = 0;
    try { c && (await c.close()); } catch { /* ignore */ }
    this.connect();
  },
  async harvest() {
    if (isHttps()) return;
    try {
      const ra = this.node && this.node.rpcAddr;
      const r = await rpcCall(ra ? 'http://' + ra : this.rpc, 'getneighbor', {}, 8000);
      const add = ra ? ['http://' + ra] : [];
      for (const n of (Array.isArray(r) ? r : []).slice(0, 40)) {
        const m = /^tcp:\/\/([0-9.]+):\d+$/.exec(n.addr || '');
        if (m && n.jsonRpcPort && n.syncState === 'PERSIST_FINISHED') add.push('http://' + m[1] + ':' + n.jsonRpcPort);
      }
      this.addNodes(add, 'harvest');
    } catch (e) { log('harvest', e && e.message); }
  },

  /* peers */
  addPeer(addr, src, via) {
    if (typeof addr !== 'string' || !ADDR.test(addr) || addr === this.addr) return null;
    let p = this.peers.get(addr);
    if (!p) {
      if (this.peers.size > 3000) this.prunePeers();
      p = { addr, src, via: via || '', seen: 0, fails: 0, next: 0, live: 0, ping: 0, dialing: false };
      this.peers.set(addr, p); this.savePeer(p);
    } else if (src === 'manual' && p.src !== 'manual') { p.src = 'manual'; p.next = 0; this.savePeer(p); }
    return p;
  },
  /* a single peer may introduce at most PEX_PER_DAY new addresses per day, so nobody can flood the address book */
  addPeers(list, src, via) {
    let n = 0; const d = day(Date.now());
    let q = via && this.intro.get(via);
    if (via && (!q || q.d !== d)) { if (this.intro.size > 2000) this.intro.clear(); this.intro.set(via, (q = { d, n: 0 })); }
    for (const a of (Array.isArray(list) ? list : []).slice(0, 300)) {
      if (typeof a !== 'string' || this.peers.has(a)) continue;
      if (q && q.n >= C.PEX_PER_DAY) break;
      if (this.addPeer(a, src, via)) { n++; if (q) q.n++; }
    }
    if (n) UI.netChanged();
    return n;
  },
  removePeer(addr) { this.peers.delete(addr); DB.del('peers', addr); UI.netChanged(); },
  prunePeers() {
    const old = [...this.peers.values()].filter((p) => p.src !== 'manual' && !p.live).sort((a, b) => a.seen - b.seen || b.fails - a.fails).slice(0, 500);
    for (const p of old) { this.peers.delete(p.addr); DB.del('peers', p.addr); }
  },
  savePeer(p) {
    (this._dirty || (this._dirty = new Set())).add(p.addr);
    if (this.savePeersT) return;
    this.savePeersT = setTimeout(() => {
      this.savePeersT = 0;
      const rows = [...this._dirty].map((a) => this.peers.get(a)).filter(Boolean).map((p) => ({ addr: p.addr, src: p.src, via: p.via || '', seen: p.seen, fails: p.fails, next: p.next, app: p.app || '' }));
      this._dirty.clear(); DB.putMany('peers', rows);
    }, 2000);
  },
  sample(n) {
    const now = Date.now();
    const live = shuffle(this.active().map((p) => p.addr));
    const recent = [...this.peers.values()].filter((p) => !(p.live > now - C.LIVE_MS) && p.seen > now - 7 * 864e5).sort((a, b) => b.seen - a.seen).map((p) => p.addr);
    return [...live, ...recent].slice(0, n);
  },
  /* addresses we know for an identity (its devices), most recently seen first: a post's author holds its files */
  addrsOf(pk, n = 3) {
    if (typeof pk !== 'string' || pk === App.me.pk) return [];
    return [...this.peers.values()].filter((p) => this.pkOf(p.addr) === pk).sort((a, b) => (b.live || 0) - (a.live || 0) || (b.seen || 0) - (a.seen || 0)).slice(0, n).map((p) => p.addr);
  },
  /* peers we are not connected to right now: seen in the last week, or introduced and not yet failed */
  recent(n) {
    const now = Date.now();
    return [...this.peers.values()].filter((p) => !(p.live > now - C.LIVE_MS) && (p.seen > now - 7 * 864e5 || (!p.seen && !p.fails)) && (this.bad.get(p.addr) || 0) < 50).sort((a, b) => b.seen - a.seen).slice(0, n).map((p) => p.addr);
  },
  /* connected hints first, then other live peers, then hints we are not connected to (they may be offline and only time out) */
  blobSources(hints) {
    const act = this.active().sort((a, b) => b.live - a.live).map((p) => p.addr), on = new Set(act);
    const hs = [...new Set((hints || []).filter((h) => ADDR.test(h)))].slice(0, 8);
    return [...new Set([...hs.filter((h) => on.has(h)), ...act.filter((a) => !hs.includes(a)).slice(0, 12 - hs.length), ...hs.filter((h) => !on.has(h))])];
  },
  markOk(p, r) {
    p.live = p.seen = Date.now(); p.fails = 0; p.next = 0;
    if (r) { p.app = str(r.app, 60); p.caps = Array.isArray(r.caps) ? r.caps.slice(0, 20).map((x) => str(x, 20)) : []; Upd.note(p.addr, r.core); }
    this.savePeer(p);
    if (r && p.caps.includes('app1')) Rooms.greet(p.addr);
  },
  markFail(p) { p.fails = (p.fails || 0) + 1; p.live = 0; p.out = false; p.next = Date.now() + Math.min(6 * 3600e3, 20000 * 2 ** Math.min(p.fails, 10)); this.savePeer(p); },
  penalty(src, why) {
    if (!src) return;
    const n = (this.bad.get(src) || 0) + 1; this.bad.set(src, n);
    if (n === 50) log('ignoring peer sending invalid data', src, why);
  },
  helloMsg() { return { t: 'hello', app: C.APP, caps: this.caps(), peers: this.sample(20), cnt: Store.ev.size, core: Upd.ad() }; },
  /* Dial candidates round-robin across the source that introduced them (manual, topic, rendezvous,
     each introducing peer …) so that no single introducer can fill all of our outbound slots. */
  dialSome() {
    this.lastDial = Date.now(); const now = Date.now();
    const score = (p) => (p.src === 'manual' ? 1e13 : 0) + (p.seen || 0) + Math.random() * 6e5;
    const groups = new Map();
    for (const p of this.peers.values()) {
      if (p.live > now - C.LIVE_MS || (p.next || 0) > now || p.dialing || (this.bad.get(p.addr) || 0) >= 50) continue;
      const g = p.src === 'pex' ? 'pex:' + (p.via || '') : p.src; addArr(groups, g, p);
    }
    const lists = shuffle([...groups.values()]).map((l) => l.sort((a, b) => score(b) - score(a)));
    const man = lists.findIndex((l) => l[0].src === 'manual'); if (man > 0) lists.unshift(lists.splice(man, 1)[0]);
    /* with no live peer at all, try many candidates at once: most addresses on the topic may be long gone */
    const cands = [], max = this.active().length ? 3 : 12;
    for (let i = 0; cands.length < max && lists.some((l) => l.length > i); i++) for (const l of lists) if (l[i] && cands.length < max) cands.push(l[i]);
    for (const p of cands) this.hello(p.addr);
  },
  async hello(addr) {
    const p = this.addPeer(addr, 'dial') || this.peers.get(addr); if (!p || p.dialing || !this.up()) return false;
    p.dialing = true;
    try {
      const r = await this.req(addr, this.helloMsg(), p.seen ? 12000 : 8000);
      if (r.t !== 'hello') throw new Error('bad hello');
      const was = p.live > Date.now() - C.LIVE_MS;
      this.markOk(p, r); p.out = true; this.addPeers(r.peers, 'pex', addr);
      if (!was) { this.sync(addr); this.flushPending([addr]); Rep.kick(); }
      UI.netChanged(); return true;
    } catch { this.markFail(p); return false; } finally { p.dialing = false; }
  },

  /* messaging */
  /* NKN first; when the peer also listens on Nostr and NKN has not answered after a moment, the same
     request (same `mx`, so it is handled once) goes over Nostr too and the first reply wins */
  req(addr, m, timeout = 15000) {
    const nk = this.ready(), ns = Nos.reach(addr);
    if (!nk && !ns) return Promise.reject(new Error('offline'));
    const s = JSON.stringify(Object.assign({ dp: C.DP }, m, nk && ns ? { mx: hex(rnd(6)) } : null));
    const parse = (r) => {
      if (r == null) throw new Error('noreply');
      const o = JSON.parse(typeof r === 'string' ? r : td.decode(r));
      if (!o || typeof o !== 'object' || typeof o.t !== 'string') throw new Error('bad reply');
      return o;
    };
    if (!ns) return this.nsend(addr, s, { responseTimeout: timeout }).then(parse);
    if (!nk) return Nos.req(addr, s, timeout).then(parse);
    return new Promise((res, rej) => {
      let done = false, legs = 1, fails = 0, t2 = 0, err = null;
      const ok = (r) => { if (done) return; let o; try { o = parse(r); } catch (e) { fail(e); return; } done = true; clearTimeout(t2); res(o); };
      const fail = (e) => { if (done) return; err = err || e; if (++fails >= legs) { if (t2) { clearTimeout(t2); t2 = 0; nos(); } else { done = true; rej(err); } } };
      const nos = () => { t2 = 0; legs++; Nos.req(addr, s, timeout).then((r) => (/^\{"dp":\d+,"t":"err","e":"big"\}$/.test(r) ? fail(new Error('big')) : ok(r)), fail); };
      t2 = setTimeout(nos, Math.min(2500, timeout / 3));
      this.nsend(addr, s, { responseTimeout: timeout }).then(ok, fail);
    });
  },
  /* the SDK can keep reporting sub-clients as ready after their WebRTC channels closed; every send then fails
     at once with InvalidStateError, so a few of those in a row reconnect */
  nsend(addr, s, o) {
    const c = this.c;
    return c.send(addr, s, o).then((r) => { this.dead = 0; return r; }, (e) => {
      if (/InvalidStateError/.test(String(e && e.message)) && c === this.c) {
        const now = Date.now(); if (!this.dead || now - this.deadAt > 20000) { this.dead = 0; this.deadAt = now; }
        if (++this.dead >= 3) { this.dead = 0; log('NKN channels closed, reconnecting'); this.reset(); }
      }
      throw e;
    });
  },
  /* room traffic to peers on both transports goes both ways (deduplicated by `mx`) for latency and redundancy */
  sendNo(addr, m, hold = 0) {
    const nk = this.ready(), ns = Nos.reach(addr);
    if (!nk && !ns) return;
    const dup = nk && ns && m.t === 'room' && m.op !== 'vo';
    const s = JSON.stringify(Object.assign({ dp: C.DP }, m, dup ? { mx: hex(rnd(6)) } : null));
    if (nk) this.nsend(addr, s, { noReply: true, msgHoldingSeconds: hold }).catch(() => {});
    if (ns && (!nk || dup)) Nos.send(addr, s);
  },
  rateOk(src) {
    const now = Date.now(); let b = this.rate.get(src);
    if (!b || now - b.t > 60000) { b = { t: now, n: 0 }; this.rate.set(src, b); if (this.rate.size > 2000) this.rate.clear(); }
    return ++b.n <= C.RATE_PER_MIN;
  },
  async onMsg({ src, payload }) {
    let m;
    try { m = JSON.parse(typeof payload === 'string' ? payload : td.decode(payload)); } catch { return false; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return false;
    if (typeof m.mx === 'string' && m.mx.length <= 16) {
      const k = src + '|' + m.mx, hit = this.mx.get(k);
      if (hit) return hit.r;
      const h = { at: Date.now(), r: false }; this.mx.set(k, h);
      if (this.mx.size > 4000) for (const x of [...this.mx.keys()].slice(0, 1500)) this.mx.delete(x);
      h.r = this.handle(src, m);
      return h.r;
    }
    return this.handle(src, m);
  },
  async handle(src, m) {
    const J = (o) => JSON.stringify(Object.assign({ dp: C.DP }, o));
    const busy = () => J({ t: 'err', e: 'busy' });
    if (m.dp !== C.DP) return J({ t: 'err', e: 'dp' });
    if ((this.bad.get(src) || 0) >= 50) return false;
    if (m.t === 'room' ? !Gov.take((m.op === 'vo' ? 'vo:' : 'room:') + src, m.op === 'vo' ? 2400 : 1200) : !this.rateOk(src)) return J({ t: 'err', e: 'rate' });
    const p = ADDR.test(src) ? this.addPeer(src, 'inbound') : null;
    if (p) { const was = p.live > Date.now() - C.LIVE_MS; p.live = p.seen = Date.now(); p.fails = 0; p.next = 0; this.savePeer(p); if (!was) { UI.netChanged(); setTimeout(() => this.flushPending([src]), 1500); } }
    try {
      switch (m.t) {
        case 'hello': if (p) this.markOk(p, m); this.addPeers(m.peers, 'pex', src); return J(this.helloMsg());
        case 'push': {
          const evs = Array.isArray(m.evs) ? m.evs.slice(0, 300) : [];
          if (!Gov.take('push:' + src, 600, evs.length)) return busy();
          const recs = await Store.ingest(evs, src);
          if (recs.length) { this.queueForward(recs, src); this.fillParents(recs, src); }
          return J({ t: 'ok', n: recs.length });
        }
        case 'sum': return Gov.take('sum:' + src, 30) ? J({ t: 'sum', v: 2, d: Store.sumFor(m.bs, !!m.all) }) : busy();
        case 'dsum': return typeof m.b === 'string' && Number.isSafeInteger(m.from) ? J({ t: 'dsum', d: Store.daySums(m.b, m.from) }) : J({ t: 'err', e: 'bad' });
        case 'ids': return Gov.take('ids:' + src, 60) ? J({ t: 'ids', d: Store.idsFor(m.q) }) : busy();
        case 'get': {
          const evs = Store.getEvs(m.ids), sz = evs.reduce((s, e) => s + JSON.stringify(e).length, 0);
          return Gov.take('serve', Gov.serveRate(), sz) ? J({ t: 'evs', evs }) : busy();
        }
        case 'bget':
          if (!Gov.take('bget:' + src, 96) || !Gov.take('bget', Gov.hidden() ? 216 : 576) || !Gov.take('serve', Gov.serveRate(), Number.isSafeInteger(m.l) ? m.l : 0)) return busy();
          return J(await Blobs.serve(m, src));
        case 'peers': return J({ t: 'peers', peers: this.sample(20) });
        case 'ann': this.onAnn(m, src); return false;
        case 'beacon': Rooms.onBeacon(m, src); return false;
        case 'room': { const r = Rooms.onRoom(m, src); return r ? J(r) : false; }
        case 'ok': case 'err': return false;
        default: return J({ t: 'err', e: 'unknown' });
      }
    } catch (e) { log('handler', m.t, e); return J({ t: 'err', e: 'internal' }); }
  },
  async onAnn(m, src) {
    const n = this.addPeers(m.peers, 'rdv', ADDR.test(src) ? src : 'rdv'); if (ADDR.test(src)) this.addPeer(src, 'rdv');
    const recs = Gov.take('ann', 20) ? await Store.ingest(Array.isArray(m.evs) ? m.evs.slice(0, 80) : [], null) : [];
    return { peers: n, evs: recs.length };
  },
  /* Gossip relay: established authors go to FWD peers quickly; new/fast-posting authors go to fewer
     peers after a delay; old events, muted authors and events that failed the local policy are not relayed. */
  queueForward(recs, except) {
    for (const r of recs) {
      const n = Guard.fwd(r); if (!n) continue;
      const q = n >= C.FWD ? this.fwd : this.slowQ;
      q.push({ ev: r.ev, ex: except });
      if (q.length > 1000) q.splice(0, q.length - 1000);
    }
    if (this.fwd.length && !this.fwdT) this.fwdT = setTimeout(() => { this.fwdT = 0; this.flushFwd(this.fwd, C.FWD); }, 800);
    if (this.slowQ.length && !this.slowT) this.slowT = setTimeout(() => { this.slowT = 0; this.flushFwd(this.slowQ, C.FWD_WEAK); }, 20000);
  },
  /* split events into batches that fit one message (C.WIRE) */
  packs(evs) {
    const out = []; let cur = [], sz = 0;
    for (const ev of evs) {
      const r = Store.ev.get(ev.id), n = r ? r.sz : utf8(JSON.stringify(ev)).length;
      if (cur.length && (sz + n > C.WIRE - 1024 || cur.length >= 300)) { out.push(cur); cur = []; sz = 0; }
      cur.push(ev); sz += n;
    }
    if (cur.length) out.push(cur);
    return out;
  },
  flushFwd(q, n) {
    const items = q.splice(0, 200); if (!items.length || this.relay) return;
    for (const a of this.pick(n)) for (const evs of this.packs(items.filter((x) => x.ex !== a).map((x) => x.ev))) this.sendNo(a, { t: 'push', evs });
    if (q.length) this.queueForward([], null);
  },
  /* fetch missing parents (one level) so replies don't stay orphaned */
  async fillParents(recs, src) {
    const ids = [...new Set(recs.map((r) => r.p).filter((p) => p && HEX64.test(p) && !Store.ev.has(p) && !Guard.rej.has(p)))].slice(0, 50);
    if (ids.length) await this.fetchIds(ids, src ? [src] : null);
  },
  async fetchIds(ids, from) {
    ids = ids.filter((id) => !Store.ev.has(id)); if (!ids.length || !this.up()) return 0;
    let n = 0;
    for (const a of from || this.pick(3)) {
      try {
        n += await this.getMany(a, ids.slice(0, 100), { sol: true, fill: true });
      } catch { /* next peer */ }
      ids = ids.filter((id) => !Store.ev.has(id)); if (!ids.length) break;
    }
    return n;
  },
  /* ask for events in small batches; a peer with `wire1` stops its answer at C.WIRE bytes, so ask again for the
     rest. Older peers answer up to 480 KB, which WebRTC drops: ask them for few, and fewer after a timeout. */
  async getMany(addr, ids, opt) {
    const p = this.peers.get(addr); let n = 0, per = p && p.caps && p.caps.includes('wire1') ? 20 : 6, lost = 0;
    for (let rest = ids; rest.length; ) {
      const ask = rest.slice(0, per);
      if (opt.wait) await Gov.wait('sync', Gov.ingRate() / 2, ask.length);
      let g;
      try { g = await this.req(addr, { t: 'get', ids: ask }, 30000); } catch (e) { if (per === 1 || ++lost > 3) throw e; per = Math.max(1, per >> 1); continue; }
      if (g.t === 'err' && g.e === 'busy') throw new Error('busy');
      if (g.t !== 'evs' || !Array.isArray(g.evs)) break;
      n += (await Store.ingest(g.evs, addr, opt)).length;
      const last = g.evs.length ? ask.indexOf(g.evs[g.evs.length - 1] && g.evs[g.evs.length - 1].id) : -1;
      rest = rest.slice(last >= 0 ? last + 1 : ask.length);
    }
    return n;
  },
  async pushTo(addr, evs) {
    for (const batch of this.packs(evs)) { try { const r = await this.req(addr, { t: 'push', evs: batch }, 30000); if (r.t !== 'ok') return false; } catch { return false; } }
    return true;
  },
  /* own new events: bounded fan-out to live peers, store-and-forward to a few recently seen offline
     peers, and one rendezvous mailbox */
  async broadcast(evs) {
    if (!this.up()) return;
    const targets = this.pick(C.FANOUT), acked = [], packs = this.packs(evs);
    await Promise.all(targets.map(async (a) => { try { for (const p of packs) { const r = await this.req(a, { t: 'push', evs: p }, 20000); if (r.t !== 'ok') return; } acked.push(a); } catch { /* offline */ } }));
    if (acked.length) Store.clearPend(evs.map((e) => e.id));
    const now = Date.now(), actSet = new Set(this.active().map((p) => p.addr));
    const off = [...this.peers.values()].filter((p) => !actSet.has(p.addr) && p.seen > now - 30 * 864e5).sort((a, b) => b.seen - a.seen).slice(0, 6);
    for (const p of off) for (const evs of packs) this.sendNo(p.addr, { t: 'push', evs }, C.HOLD_PUSH);
    if (App.settings.rdv) this.sendNo(this.rdvAddr(randInt(C.RDV_N)), { t: 'ann', peers: [this.addr, ...this.sample(8)], evs: packs[0] }, C.HOLD_RDV);
  },
  async flushPending(addrs) {
    if (!Store.pend.size || !this.up()) return;
    const evs = [...Store.pend].map((id) => Store.ev.get(id)).filter(Boolean).map((r) => r.ev).slice(0, 600);
    for (const a of addrs || this.pick(4)) if (await this.pushTo(a, evs)) { Store.clearPend(evs.map((e) => e.id)); break; }
  },
  credit(addr, n) { const p = this.peers.get(addr); if (p) p.use = (p.use || 0) + n; },

  /* Scoped, hierarchical anti-entropy (§9): per-scope digests → per-day digests → id lists (split by
     id prefix for large days) → fetch. Scopes that stay different after a full pass are memoised so
     a peer holding content we refuse (spam, beyond our horizon) costs nothing on later rounds. */
  async sync(addr) {
    if (this.syncing.has(addr) || !this.up()) return;
    const peer = this.peers.get(addr); if (peer && peer.caps && peer.caps.length && !peer.caps.includes('sum2')) return;
    this.syncing.add(addr); UI.netChanged();
    const ok = (r, t) => { if (r.t === 'err' && r.e === 'busy') throw new Error('busy'); return r.t === t && r.d && typeof r.d === 'object'; };
    try {
      const held = Store.held(), joined = new Set(['', ...App.joined, ...Object.keys(App.priv)]);
      const r = await this.req(addr, { t: 'sum', bs: held.slice(0, C.MAX_SCOPES), all: !!App.settings.replicate }, 20000);
      if (!ok(r, 'sum')) return;
      const diff = [];
      for (const [b, v] of Object.entries(r.d)) {
        if ((b !== '' && !HEX64.test(b)) || !Array.isArray(v) || !Number.isSafeInteger(v[0]) || typeof v[1] !== 'string' || !Store.wants(b)) continue;
        const from = Math.max(Store.hz[b] || 0, Number.isSafeInteger(v[2]) ? v[2] : 0), mine = Store.scopeSum(b, from);
        const theirs = (Store.hz[b] || 0) === (v[2] || 0) ? v[0] + ':' + v[1] : 'hz' + v.join(':');
        if (theirs === mine[0] + ':' + mine[1]) continue;
        const key = addr + '|' + b, memo = theirs + '/' + mine.join(':');
        if (this.sm.get(key) === memo) continue;
        diff.push({ b, from, key, memo, pri: joined.has(b) ? (b === '' ? 0 : 1) : 2 });
      }
      diff.sort((x, y) => x.pri - y.pri);
      for (const s of diff.slice(0, 12)) {
        const dr = await this.req(addr, { t: 'dsum', b: s.b, from: s.from }, 20000);
        if (!ok(dr, 'dsum')) continue;
        const mine = Store.daySums(s.b, s.from), q = [], est = [];
        const days = [...new Set([...Object.keys(dr.d), ...Object.keys(mine)])].map(Number).filter((d) => Number.isSafeInteger(d) && d >= s.from).sort((x, y) => y - x);
        for (const d of days) {
          const v = Array.isArray(dr.d[d]) && Number.isSafeInteger(dr.d[d][0]) ? dr.d[d] : [0, ''], m = mine[d];
          if (m && m[0] === v[0] && m[1] === v[1]) continue;
          const n = Math.max(v[0], m ? m[0] : 0);
          if (n <= C.BUCKET_SPLIT) { q.push([s.b, d, '']); est.push(n); }
          else { const w = n <= 16 * C.BUCKET_SPLIT ? 1 : 2; for (let i = 0; i < 16 ** w; i++) { q.push([s.b, d, i.toString(16).padStart(w, '0')]); est.push(n / 16 ** w); } }
          if (q.length >= 300) break;
        }
        let got = 0, give = [];
        /* about 700 ids (~48 KB) per answer; a peer that stops early answers a prefix of the buckets */
        for (let i = 0; i < q.length; ) {
          let j = i, e = 0; while (j < q.length && j - i < 20 && (j === i || e + est[j] <= 700)) e += est[j++];
          const ask = q.slice(i, j), ir = await this.req(addr, { t: 'ids', q: ask }, 25000);
          if (!ok(ir, 'ids')) break;
          i += Math.max(1, ask.filter(([b, d, pre]) => Object.prototype.hasOwnProperty.call(ir.d, b + '|' + d + '|' + pre)).length);
          const want = [];
          for (const [k, list] of Object.entries(ir.d)) {
            if (!Array.isArray(list)) continue;
            const [b, d, pre] = k.split('|'), theirs = new Set(list.filter((x) => typeof x === 'string' && HEX64.test(x)));
            for (const id of theirs) if (!Store.ev.has(id) && !Guard.rej.has(id)) want.push(id);
            const bk = b === s.b && Store.sd.get(b) && Store.sd.get(b).get(+d);
            if (bk && give.length < 300) for (const id of bk.ids) if (id.startsWith(pre) && !theirs.has(id)) give.push(id);
          }
          if (want.length) got += await this.getMany(addr, want, { sol: true, wait: true });
        }
        if (give.length) { const evs = give.slice(0, 300).map((id) => Store.ev.get(id)).filter(Boolean).map((x) => x.ev); if (evs.length) await this.pushTo(addr, evs); }
        if (got) this.credit(addr, got);
        const after = Store.scopeSum(s.b, s.from);
        if (!got || after[0] + ':' + after[1] !== s.memo.split('/')[0]) { if (this.sm.size > 5000) this.sm.clear(); this.sm.set(s.key, s.memo.split('/')[0] + '/' + after.join(':')); }
        await sleep(Gov.hidden() ? 500 : 50);
      }
    } catch (e) { log('sync', addr.slice(0, 12), e && e.message); } finally { this.syncing.delete(addr); UI.netChanged(); }
  },

  /* discovery: NKN topic (optional, free today) */
  async discoverTopic() {
    this.lastTopic = Date.now();
    if (!this.ready()) return;
    try {
      let count = 0; try { count = await this.c.getSubscribersCount(C.TOPIC); } catch { /* ignore */ }
      /* up to 1000 subscribers are read in full (live peers may be anywhere in the list), beyond that a random window */
      const offs = count > 1000 ? [randInt(count - 200)] : Array.from({ length: Math.max(1, Math.ceil(count / 200)) }, (_, i) => i * 200);
      let total = 0, n = 0;
      for (const [i, off] of offs.entries()) {
        const r = await this.c.getSubscribers(C.TOPIC, { offset: off, limit: 200, txPool: i === 0 });
        const list = [...toArr(r.subscribers), ...(i === 0 ? toArr(r.subscribersInTxPool) : [])];
        total += list.length; n += this.addPeers(list, 'topic');
        if (n && i === 0) this.dialSome();
      }
      this.layer.topic = { at: Date.now(), n: total, added: n }; this.topicErrs = 0;
      if (n) this.dialSome();
    } catch (e) { this.layer.topic = { at: Date.now(), err: str(e && e.message, 160) }; this.topicErrs = (this.topicErrs || 0) + 1; }
    UI.netChanged();
  },
  async subscribeTopic(force) {
    if (!App.settings.topicSub || !this.primary || !this.ready()) return;
    const k = this.kv, now = Date.now();
    if (!force) {
      if (k.subState === 'ok' && k.subAddr === this.addr && now - k.subAt < 30 * 864e5) return;
      if (k.subState === 'paid' && now - k.subAt < 7 * 864e5) return;
      if (k.subState === 'err' && now - k.subAt < 3600e3) return;
    }
    for (const dur of C.SUB_DURS) {
      try {
        await this.c.subscribe(C.TOPIC, dur, this.devId, 'dp1', { fee: '0' });
        Object.assign(k, { subState: 'ok', subAt: now, subAddr: this.addr, subDur: dur, subErr: '' }); break;
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (/fee|balance|insufficient|not enough|NotEnough/i.test(msg)) { Object.assign(k, { subState: 'paid', subAt: now, subErr: msg.slice(0, 200) }); break; }
        if (/duration/i.test(msg)) continue;
        Object.assign(k, { subState: 'err', subAt: now, subErr: msg.slice(0, 200) }); break;
      }
    }
    this.saveNet(); UI.netChanged();
  },

  /* discovery: rendezvous mailboxes (free, no blockchain) */
  rdvSeed(k) { return sha256hex('dandelion-bbs/v1/rendezvous/' + k); },
  rdvAddr(k) {
    this._rdv = this._rdv || {};
    if (!this._rdv[k]) this._rdv[k] = 'r.' + hex(nacl.sign.keyPair.fromSeed(unhex(this.rdvSeed(k))).publicKey);
    return this._rdv[k];
  },
  announceRdv() {
    if (!App.settings.rdv || !this.ready()) return;
    for (const k of shuffle([...Array(C.RDV_N).keys()]).slice(0, 2)) this.sendNo(this.rdvAddr(k), { t: 'ann', peers: [this.addr, ...this.sample(10)] }, C.HOLD_RDV);
  },
  async visitRdv() {
    if (this.visiting || !this.ready()) return;
    this.visiting = true; this.lastVisit = Date.now();
    const k = randInt(C.RDV_N), seenPeers = new Set(); let nEv = 0, rc = null;
    try {
      rc = await this.open(this.rpc, this.modeObj || this.modes()[0], this.rdvSeed(k), 'r');
      rc.onMessage(({ src, payload }) => {
        try {
          const m = JSON.parse(typeof payload === 'string' ? payload : td.decode(payload));
          if (m && m.t === 'ann') {
            for (const a of Array.isArray(m.peers) ? m.peers.slice(0, 100) : []) if (ADDR.test(a)) seenPeers.add(a);
            if (ADDR.test(src)) seenPeers.add(src);
            this.onAnn(m, src).then((r) => { nEv += r.evs; });
          }
        } catch { /* ignore */ }
        return false;
      });
      await sleep(10000);
      this.layer.rdv = { at: Date.now(), k, peers: seenPeers.size, evs: nEv };
    } catch (e) {
      this.layer.rdv = { at: Date.now(), k, err: str(e && e.message, 120) };
    } finally {
      try { rc && (await rc.close()); } catch { /* ignore */ }
      this.visiting = false;
    }
    const peers = [...new Set([this.addr, ...this.sample(20), ...shuffle([...seenPeers]).slice(0, 30)])].slice(0, 40);
    this.sendNo(this.rdvAddr(k), { t: 'ann', peers, evs: Store.recent(C.WIRE - 4096, 40) }, C.HOLD_RDV);
    if (seenPeers.size) this.dialSome();
    UI.netChanged();
  },

  tick() {
    Nos.tick();
    const now = Date.now();
    if (this.c && !this.ready()) {
      if (!this.notReady) this.notReady = now;
      this.setState('connecting');
      if (now - this.notReady > 60000) this.reset();
    } else if (this.c) { this.notReady = 0; this.setState('on'); }
    if (!this.up()) return;
    const act = this.active(), out = act.filter((p) => p.out);
    /* keepalive only for peers we dialled; inbound peers keep themselves alive, so cost stays flat when we are popular */
    for (const p of out.slice(0, 16)) if (now - (p.ping || 0) > 60000 && now - p.live > 50000) { p.ping = now; this.hello(p.addr); }
    if (out.length < C.TARGET_PEERS && now - this.lastDial > (act.length ? 6000 : 3000)) this.dialSome();
    this.lonelySince = act.length ? 0 : this.lonelySince || now;
    if (now - this.lastDecay > 600e3) { this.lastDecay = now; for (const p of this.peers.values()) if (p.use) p.use = Math.floor(p.use / 2); }
    const syncGap = Gov.hidden() ? 120000 : 45000;
    if (act.length && now - this.lastSync > syncGap) { this.lastSync = now; const c = this.pick(1); if (c.length) this.sync(Math.random() < 0.7 ? c[0] : act[randInt(act.length)].addr); }
    Tabs.send({ t: 'net', n: act.length, st: this.state });
    /* while lonely, a failed lookup (slow RPC node, flaky mobile network) is retried soon */
    const topicGap = act.length < 2 ? (this.topicErrs ? Math.min(180e3, 20e3 * 2 ** (this.topicErrs - 1)) : 180e3) : 900e3;
    if (now - this.lastTopic > topicGap) this.discoverTopic();
    if (App.settings.rdv && !this.visiting && now - this.onlineAt > 15000) {
      const rdvErr = this.layer.rdv && this.layer.rdv.err;
      const gap = act.length < 2 ? (!this.lastVisit ? 0 : !act.length && rdvErr ? 30000 : 8 * 60000) : 45 * 60000 + randInt(30 * 60000);
      if (now - this.lastVisit > gap) this.visitRdv();
    }
    if (Store.pend.size && act.length && now - (this.lastFlush || 0) > 20000) { this.lastFlush = now; this.flushPending(); }
    UI.netChanged();
  },
};
