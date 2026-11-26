/* ---------- Nostr relays: second transport and fast discovery (§7.1) ----------
   Public Nostr relays are WebSocket servers that forward small signed events. Dandelion uses them
   (1) as a second path for peer messages, end-to-end encrypted with X25519 keys derived from the identity,
   (2) as encrypted per-table channels (voice), and (3) for signed presence and room beacons that relays
   keep for a short while, so newcomers find peers and rooms at once. Every payload carries its own
   authentication, so relays are never trusted with content; they do see IP addresses and timing, like
   NKN nodes. The Nostr signing key is random per session and has no link to the identity. */
const modInv = (a, m) => { let x = ((a % m) + m) % m, b = m, u = 1n, v = 0n; while (b) { const q = x / b; [x, b] = [b, x - q * b]; [u, v] = [v, u - q * v]; } return ((u % m) + m) % m; };
const catBytes = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

/* BIP-340 Schnorr signatures over secp256k1 (signing only; relays verify) */
const Secp = (() => {
  const P = (1n << 256n) - (1n << 32n) - 977n, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
  const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
  const O = [0n, 1n, 0n], md = (a) => { a %= P; return a < 0n ? a + P : a; };
  function dbl(p) {
    const [X, Y, Z] = p; if (!Z || !Y) return O;
    const A = (X * X) % P, B = (Y * Y) % P, C = (B * B) % P, D = md(2n * ((X + B) * (X + B) - A - C)), E = (3n * A) % P, X3 = md(E * E - 2n * D);
    return [X3, md(E * (D - X3) - 8n * C), md(2n * Y * Z)];
  }
  function add(p, q) {
    if (!p[2]) return q; if (!q[2]) return p;
    const [X1, Y1, Z1] = p, [X2, Y2, Z2] = q, Z1Z1 = (Z1 * Z1) % P, Z2Z2 = (Z2 * Z2) % P;
    const U1 = (X1 * Z2Z2) % P, U2 = (X2 * Z1Z1) % P, S1 = (((Y1 * Z2) % P) * Z2Z2) % P, S2 = (((Y2 * Z1) % P) * Z1Z1) % P;
    const H = md(U2 - U1), r = md(2n * (S2 - S1));
    if (!H) return r ? O : dbl(p);
    const I = (4n * H * H) % P, J = (H * I) % P, V = (U1 * I) % P, X3 = md(r * r - J - 2n * V);
    return [X3, md(r * (V - X3) - 2n * S1 * J), md(((Z1 + Z2) * (Z1 + Z2) - Z1Z1 - Z2Z2) * H)];
  }
  let T = null;
  function table() { T = []; let b = G; for (let i = 0; i < 64; i++) { const row = [O, b]; for (let j = 2; j < 16; j++) row.push(add(row[j - 1], b)); T.push(row); b = add(row[15], b); } }
  function mulG(k) {
    if (!T) table();
    let acc = O; for (let i = 0; i < 64; i++) { const w = Number((k >> BigInt(4 * i)) & 15n); if (w) acc = add(acc, T[i][w]); }
    const zi = modInv(acc[2], P), z2 = (zi * zi) % P;
    return [(acc[0] * z2) % P, (((acc[1] * z2) % P) * zi) % P];
  }
  const be = (x) => { const b = new Uint8Array(32); for (let i = 31; i >= 0; i--) { b[i] = Number(x & 255n); x >>= 8n; } return b; };
  const bi = (b) => BigInt('0x' + hex(b));
  const TH = {}, th = (tag, m) => { const t = TH[tag] || (TH[tag] = sha256(utf8(tag))); return sha256(catBytes(t, t, m)); };
  return {
    N,
    key(d0) { const [x, y] = mulG(d0); return { d: y & 1n ? N - d0 : d0, x: be(x) }; },
    sign(m, kp, aux) {
      const t = be(kp.d ^ bi(th('BIP0340/aux', aux)));
      const k0 = bi(th('BIP0340/nonce', catBytes(t, kp.x, m))) % N; if (!k0) throw new Error('nonce');
      const [rx, ry] = mulG(k0), k = ry & 1n ? N - k0 : k0, rxb = be(rx);
      const e = bi(th('BIP0340/challenge', catBytes(rxb, kp.x, m))) % N;
      return catBytes(rxb, be((k + e * kp.d) % N));
    },
  };
})();

/* Ed25519 public key → X25519 (birational map u = (1 + y) / (1 − y)) */
function edToX(pk) {
  const p = (1n << 255n) - 19n; let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(i === 31 ? pk[i] & 127 : pk[i]);
  const den = (((1n - y) % p) + p) % p; if (!den || y >= p) return null;
  let u = ((1n + y) * modInv(den, p)) % p; const o = new Uint8Array(32);
  for (let i = 0; i < 32; i++) { o[i] = Number(u & 255n); u >>= 8n; }
  return o;
}

const presMsg = (a, t, core) => a + '\n' + t + (core && typeof core === 'object' ? '\n' + core.h + ' ' + core.v + ' ' + core.s : '');

const Nos = {
  KIND: 25070, KIND_S: 30078, MAX: 40000, WANT: 4,
  RELAYS: ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://relay.snort.social', 'wss://nostr.oxtr.dev', 'wss://relay.damus.io'],
  on: false, kp: null, pub: '', xsk: null, inbox: '', PRES: '', rl: new Map(), seen: new Map(), pend: new Map(), chans: new Map(),
  shared: new Map(), nonces: new Map(), bcast: new Map(), appTags: new Map(), appsKey: '', lastPres: 0, lastFill: 0, rsT: 0, nIn: 0, nOut: 0, waits: new Map(),
  tag: (s) => sha256hex('dandelion/v1/nostr/' + s),
  enabled() { return App.settings.nostr !== false && !Net.relay && typeof WebSocket === 'function'; },
  ready() { if (!this.on) return false; for (const r of this.rl.values()) if (r.open) return true; return false; },
  nOpen() { let n = 0; for (const r of this.rl.values()) if (r.open) n++; return n; },
  start() {
    if (this.on || !this.enabled()) return;
    this.on = true;
    this.kp = Secp.key((BigInt('0x' + hex(rnd(32))) % (Secp.N - 1n)) + 1n); this.pub = hex(this.kp.x);
    this.inbox = this.tag('inbox/' + App.me.pk); this.PRES = this.tag('presence');
    this.xsk = nacl.hash(unhex(App.me.seed)).slice(0, 32);
    this.fill();
  },
  stop() {
    this.on = false;
    for (const r of this.rl.values()) { const ws = r.ws; r.ws = null; r.open = false; try { ws && ws.close(); } catch { /* closed */ } }
    this.rl.clear(); this.bcast.clear();
    for (const w of this.pend.values()) { clearTimeout(w.to); w.rej(new Error('offline')); }
    this.pend.clear(); UI.netChanged();
  },
  restart() { this.stop(); this.start(); },
  urls() {
    const s = String(App.settings.nostrRelays || '').split(/[\s,]+/).filter((u) => /^wss:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/.test(u));
    return s.length ? [...new Set(s)].slice(0, 12) : this.RELAYS;
  },

  /* ----- relay pool ----- */
  fill() {
    if (!this.on) return;
    this.lastFill = Date.now();
    const now = Date.now(), busy = () => [...this.rl.values()].filter((r) => r.ws).length;
    for (const u of shuffle(this.urls())) {
      if (busy() >= this.WANT) break;
      const r = this.rl.get(u); if (r && (r.ws || r.next > now)) continue;
      this.dial(u);
    }
  },
  dial(u) {
    let r = this.rl.get(u);
    if (!r) this.rl.set(u, (r = { u, ws: null, open: false, fails: 0, next: 0, subs: {}, slow: 0, at: 0 }));
    let ws; try { ws = new WebSocket(u); } catch { r.fails++; r.next = Date.now() + 120000; return; }
    r.ws = ws; r.open = false;
    const to = setTimeout(() => { if (r.ws === ws && !r.open) try { ws.close(); } catch { /* closed */ } }, 10000);
    ws.onopen = () => { if (r.ws !== ws) return; clearTimeout(to); r.open = true; r.fails = 0; r.at = Date.now(); r.subs = {}; this.resub(r); if (!this.lastPres) setTimeout(() => this.presence(), 500); UI.netChanged(); };
    ws.onmessage = (e) => this.onFrame(r, e.data);
    ws.onclose = () => {
      clearTimeout(to); if (r.ws !== ws) return;
      const was = r.open; r.ws = null; r.open = false; r.fails++;
      r.next = Date.now() + Math.min(600000, 4000 * 2 ** Math.min(r.fails, 8));
      if (was) UI.netChanged();
      if (this.on) setTimeout(() => this.fill(), 1500);
    };
    ws.onerror = () => {};
  },
  filters() {
    const now = Math.floor(Date.now() / 1000), apps = Object.keys(Apps.reg).slice(0, 40);
    this.appTags = new Map(apps.map((k) => [this.tag('app/' + k), k])); this.appsKey = apps.join();
    return {
      dl: [{ kinds: [this.KIND], '#p': [this.inbox, ...this.chans.keys()] }],
      pr: [{ kinds: [this.KIND_S], '#p': [this.PRES], since: now - 3600, limit: 100 }],
      bc: apps.length ? [{ kinds: [this.KIND_S], '#p': [...this.appTags.keys()], since: now - 120, limit: 200 }] : null,
    };
  },
  resub(r) {
    if (!r.open) return;
    for (const [id, fl] of Object.entries(this.filters())) {
      const key = fl ? JSON.stringify(fl.map((x) => ({ ...x, since: 0 }))) : '';
      if ((r.subs[id] || '') === key) continue;
      r.subs[id] = key;
      try { r.ws.send(JSON.stringify(fl ? ['REQ', id, ...fl] : ['CLOSE', id])); } catch { /* reconnects */ }
    }
  },
  resubSoon() { clearTimeout(this.rsT); this.rsT = setTimeout(() => { for (const r of this.rl.values()) this.resub(r); }, 150); },
  /* ask the relays again for stored beacons of one app; resolves after the first end-of-stored-events (or 2.5 s) */
  query(app) {
    if (!this.ready()) return Promise.resolve(0);
    const id = 'q' + hex(rnd(4)), fl = { kinds: [this.KIND_S], '#p': [this.tag('app/' + app)], since: Math.floor(Date.now() / 1000) - 120, limit: 100 };
    return new Promise((res) => {
      const done = () => { clearTimeout(to); this.waits.delete(id); for (const r of this.rl.values()) if (r.open) try { r.ws.send(JSON.stringify(['CLOSE', id])); } catch { /* closed */ } res(1); };
      const to = setTimeout(done, 2500); this.waits.set(id, done);
      for (const r of this.rl.values()) if (r.open) try { r.ws.send(JSON.stringify(['REQ', id, fl])); } catch { /* closed */ }
    });
  },
  onFrame(r, data) {
    if (typeof data !== 'string' || data.length > 262144) return;
    let x; try { x = JSON.parse(data); } catch { return; }
    if (!Array.isArray(x)) return;
    switch (x[0]) {
      case 'EVENT': this.onEvent(x[2]); break;
      case 'EOSE': { const w = this.waits.get(x[1]); if (w) w(); break; }
      case 'OK': if (x[2] === false && /rate|limit|slow|pow/i.test(String(x[3] || ''))) r.slow = Date.now() + 15000; break;
      case 'CLOSED': if (r.subs[x[1]]) r.subs[x[1]] = 'closed'; break;
      default: break;
    }
  },
  publish(kind, tags, content, lossy) {
    if (!this.ready()) return 0;
    if (!Gov.take(lossy ? 'nosoutv' : 'nosout', lossy ? 1200 : 1500)) return 0;
    const created_at = Math.floor(Date.now() / 1000);
    const id = sha256hex(JSON.stringify([0, this.pub, created_at, kind, tags, content]));
    const sig = hex(Secp.sign(unhex(id), this.kp, rnd(32)));
    const msg = JSON.stringify(['EVENT', { id, pubkey: this.pub, created_at, kind, tags, content, sig }]), now = Date.now();
    this.seen.set(id, now);
    let n = 0;
    for (const r of this.rl.values()) {
      if (!r.open || (lossy && (r.slow > now || r.ws.bufferedAmount > 262144))) continue;
      try { r.ws.send(msg); n++; } catch { /* reconnects */ }
    }
    if (n) this.nOut++;
    return n;
  },
  onEvent(ev) {
    if (!ev || typeof ev !== 'object' || typeof ev.id !== 'string' || !HEX64.test(ev.id) || typeof ev.content !== 'string' || ev.content.length > 200000 || !Array.isArray(ev.tags)) return;
    if (this.seen.has(ev.id)) return;
    this.seen.set(ev.id, Date.now()); if (this.seen.size > 6000) for (const k of [...this.seen.keys()].slice(0, 2000)) this.seen.delete(k);
    let p = '', exp = 0;
    for (const t of ev.tags.slice(0, 8)) if (Array.isArray(t)) { if (t[0] === 'p' && !p && typeof t[1] === 'string') p = t[1]; if (t[0] === 'expiration') exp = +t[1] || 0; }
    if (exp && exp * 1000 < Date.now()) return;
    this.nIn++;
    try {
      if (ev.kind === this.KIND) { if (p === this.inbox) this.onDM(ev.content); else if (this.chans.has(p)) this.onChan(p, ev.content); }
      else if (ev.kind === this.KIND_S) { if (p === this.PRES) this.onPres(ev.content); else if (this.appTags.has(p)) this.onBeacon(this.appTags.get(p), ev.content); }
    } catch (e) { log('nostr event', e); }
  },

  /* ----- end-to-end encrypted peer messages ----- */
  key(pk) {
    let k = this.shared.get(pk);
    if (!k) {
      const x = edToX(unhex(pk)); if (!x) return null;
      k = nacl.box.before(x, this.xsk); this.shared.set(pk, k);
      if (this.shared.size > 500) this.shared.delete(this.shared.keys().next().value);
    }
    return k;
  },
  dm(pk, inner) {
    const k = this.key(pk); if (!k) return false;
    const nonce = rnd(24), box = nacl.secretbox(utf8(JSON.stringify(inner)), nonce, k);
    return this.publish(this.KIND, [['p', this.tag('inbox/' + pk)]], b64(catBytes(unhex(App.me.pk), nonce, box)), false) > 0;
  },
  /* can we try to reach this address here? any peer when NKN is down, otherwise peers that announced `nos1` */
  reach(addr) {
    if (!this.ready() || typeof addr !== 'string' || !ADDR.test(addr)) return false;
    if (!Net.ready()) return true;
    const p = Net.peers.get(addr); return !!(p && p.caps && p.caps.includes('nos1'));
  },
  send(addr, s) { return s.length <= this.MAX && this.dm(Net.pkOf(addr), { a: Net.addr, t: Date.now(), p: s }); },
  req(addr, s, timeout) {
    if (s.length > this.MAX) return Promise.reject(new Error('big'));
    const pk = Net.pkOf(addr), i = hex(rnd(8));
    return new Promise((res, rej) => {
      const to = setTimeout(() => { this.pend.delete(i); rej(new Error('timeout')); }, timeout);
      this.pend.set(i, { res, rej, to, pk });
      if (!this.dm(pk, { a: Net.addr, t: Date.now(), i, p: s })) { clearTimeout(to); this.pend.delete(i); rej(new Error('offline')); }
    });
  },
  async onDM(content) {
    let b; try { b = unb64(content); } catch { return; }
    if (b.length < 32 + 24 + 16) return;
    const pk = hex(b.subarray(0, 32)); if (pk === App.me.pk || App.blocked.has(pk) || !Gov.take('nosin:' + pk, 1500)) return;
    const k = this.key(pk); if (!k) return;
    const nk = hex(b.subarray(32, 56)); if (this.nonces.has(nk)) return;
    const pl = nacl.secretbox.open(b.subarray(56), b.subarray(32, 56), k); if (!pl) return;
    let m; try { m = JSON.parse(td.decode(pl)); } catch { return; }
    if (!m || typeof m.p !== 'string' || typeof m.a !== 'string' || !ADDR.test(m.a) || Net.pkOf(m.a) !== pk || !Number.isSafeInteger(m.t) || Math.abs(Date.now() - m.t) > 90000) return;
    this.nonces.set(nk, Date.now());
    if (typeof m.r === 'string') { const w = this.pend.get(m.r); if (w && w.pk === pk) { this.pend.delete(m.r); clearTimeout(w.to); w.res(m.p); } return; }
    const out = await Net.onMsg({ src: m.a, payload: m.p });
    if (typeof m.i === 'string' && m.i.length <= 16 && typeof out === 'string') {
      this.dm(pk, { a: Net.addr, t: Date.now(), r: m.i, p: out.length <= this.MAX ? out : JSON.stringify({ dp: C.DP, t: 'err', e: 'big' }) });
    }
  },

  /* ----- per-table channels: one encrypted event reaches every member ----- */
  chanOn(nk, fn) { this.chans.set(this.tag('chan/' + nk), { key: sha256(utf8('dandelion/v1/nostr/chankey/' + nk)), fn }); this.resubSoon(); },
  chanOff(nk) { if (this.chans.delete(this.tag('chan/' + nk))) this.resubSoon(); },
  chanSend(nk, d, lossy) {
    const tag = this.tag('chan/' + nk), c = this.chans.get(tag); if (!c || !this.ready()) return false;
    const s = JSON.stringify(d), t = Date.now();
    const sig = hex(nacl.sign.detached(utf8('dandelion-chan/v1\n' + tag + '\n' + t + '\n' + s), App.me.sk));
    const nonce = rnd(24), box = nacl.secretbox(utf8(JSON.stringify({ f: App.me.pk, t, d: s, s: sig })), nonce, c.key);
    return this.publish(this.KIND, [['p', tag]], b64(catBytes(nonce, box)), lossy) > 0;
  },
  onChan(tag, content) {
    const c = this.chans.get(tag); if (!c) return;
    let b; try { b = unb64(content); } catch { return; }
    if (b.length < 24 + 16) return;
    const pl = nacl.secretbox.open(b.subarray(24), b.subarray(0, 24), c.key); if (!pl) return;
    let m; try { m = JSON.parse(td.decode(pl)); } catch { return; }
    if (!m || typeof m.f !== 'string' || !HEX64.test(m.f) || m.f === App.me.pk || typeof m.d !== 'string' || typeof m.s !== 'string' || !HEX128.test(m.s) || !Number.isSafeInteger(m.t) || Math.abs(Date.now() - m.t) > 30000) return;
    if (App.blocked.has(m.f) || !nacl.sign.detached.verify(utf8('dandelion-chan/v1\n' + tag + '\n' + m.t + '\n' + m.d), unhex(m.s), unhex(m.f))) return;
    let d; try { d = JSON.parse(m.d); } catch { return; }
    c.fn(m.f, d);
  },

  /* ----- presence and room beacons (signed with the identity, kept by relays for a while) ----- */
  signed(prefix, s) { return hex(nacl.sign.detached(utf8(prefix + '\n' + s), App.me.sk)); },
  verified(prefix, s, sig, pk) { try { return typeof sig === 'string' && HEX128.test(sig) && nacl.sign.detached.verify(utf8(prefix + '\n' + s), unhex(sig), unhex(pk)); } catch { return false; } },
  presence() {
    if (!this.ready() || !Net.addr) return;
    this.lastPres = Date.now();
    const t = Math.floor(Date.now() / 1000), a = Net.addr, caps = Net.caps(), core = Upd.ad();
    this.publish(this.KIND_S, [['d', 'dandelion/v1/presence'], ['p', this.PRES], ['expiration', String(t + 3600)]], JSON.stringify({ a, caps, t, core, s: this.signed('dandelion-presence/v1', presMsg(a, t, core)) }), false);
  },
  onPres(content) {
    let m; try { m = JSON.parse(content); } catch { return; }
    const now = Date.now() / 1000;
    if (!m || typeof m.a !== 'string' || !ADDR.test(m.a) || m.a === Net.addr || !Number.isSafeInteger(m.t) || m.t < now - 3700 || m.t > now + 600) return;
    if (!Gov.take('nospres', 300) || !this.verified('dandelion-presence/v1', presMsg(m.a, m.t, m.core), m.s, Net.pkOf(m.a))) return;
    Upd.note(m.a, m.core);
    const p = Net.addPeer(m.a, 'nostr'); if (!p) return;
    if (!p.caps && Array.isArray(m.caps)) p.caps = m.caps.slice(0, 20).map((x) => str(x, 20));
    if (Net.active().length < C.TARGET_PEERS && Date.now() - Net.lastDial > 3000) Net.dialSome();
  },
  beacons(ms) {
    if (!this.ready()) return;
    const now = Date.now(), live = new Set();
    for (const m of ms) {
      const k = m.app + '|' + m.room; live.add(k);
      const body = JSON.stringify({ app: m.app, room: m.room, name: m.name, n: m.n, max: m.max, meta: m.meta, host: m.host, tb: m.tb });
      const prev = this.bcast.get(k); if (prev && prev.body === body && now - prev.at < 45000) continue;
      this.bcast.set(k, { body, at: now, app: m.app, room: m.room });
      this.pubBeacon(m.app, m.room, body, 90);
    }
    for (const [k, b] of this.bcast) if (!live.has(k)) { this.bcast.delete(k); this.pubBeacon(b.app, b.room, JSON.stringify({ app: b.app, room: b.room, host: Net.addr, closed: 1 }), 60); }
  },
  pubBeacon(app, room, body, ttl) {
    const t = Math.floor(Date.now() / 1000);
    this.publish(this.KIND_S, [['d', 'dandelion/v1/room/' + room], ['p', this.tag('app/' + app)], ['expiration', String(t + ttl)]], JSON.stringify({ b: body, s: this.signed('dandelion-beacon/v1', body) }), false);
  },
  onBeacon(app, content) {
    let w, m; try { w = JSON.parse(content); m = JSON.parse(w.b); } catch { return; }
    if (!m || m.app !== app || typeof m.host !== 'string' || !ADDR.test(m.host) || m.host === Net.addr || typeof m.room !== 'string') return;
    if (!Gov.take('nosbeacon', 600) || !this.verified('dandelion-beacon/v1', w.b, w.s, Net.pkOf(m.host))) return;
    if (m.closed) { const s = Rooms.beacons.get(app); if (s && s.delete(m.room)) { const i = Apps.inst; if (i && (i.key === app || tableOwner(i.key) === app)) Apps.post(i, 'rooms', {}); } return; }
    Rooms.addBeacon({ ...m, hop: 0 }, m.host, 0);
  },

  tick() {
    if (!this.enabled()) { if (this.on) this.stop(); return; }
    if (!this.on) { this.start(); return; }
    const now = Date.now();
    if (now - this.lastFill > 15000) this.fill();
    if (this.ready() && (!this.lastPres || now - this.lastPres > 20 * 60000)) this.presence();
    if (Object.keys(Apps.reg).slice(0, 40).join() !== this.appsKey) this.resubSoon();
    for (const [k, at] of this.nonces) if (now - at > 120000) this.nonces.delete(k); else break;
  },
  status() { return { on: this.on, open: this.nOpen(), relays: [...this.rl.values()].map((r) => ({ u: r.u, open: r.open, fails: r.fails })), nIn: this.nIn, nOut: this.nOut }; },
};
