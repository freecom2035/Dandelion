'use strict';
/* Dandelion — decentralized app platform (forum + plugin apps) on NKN. Reference client of protocol `dandelion/1`;
   spec: element #dandelion-spec (also Settings → About). Source: https://github.com/freecom2035/Dandelion
   This code is the platform core (§19); the static loader in the HTML file starts it via DL_BOOT. */

const REPO_URL = 'https://github.com/freecom2035/Dandelion';
const C = {
  DP: 1,
  APP: 'dandelion-html/2.3.1',
  CAPS: ['ev1', 'sum2', 'blob1', 'pex1', 'rdv1', 'app1', 'wire1'],
  TOPIC: 'dandelion-bbs-v1',
  SUB_DURS: [400000, 100000, 65535],
  RDV_N: 8,
  SEEDS: ['https://mainnet-rpc-node-0001.nkn.org/mainnet/api/wallet'],
  SUBS: 4,
  MAX_EVENT: 65536,
  FUTURE_TOL: 3600e3,
  POW: { board: 18, post: 16, reply: 15, react: 12, profile: 14, del: 11, mod: 11, x: 16 },
  POW_DEFAULT: 15,
  /* over WebRTC (the NKN client on https pages) a message is at most 64 KiB, so every message is kept under
     WIRE bytes and a blob chunk (base64 in JSON) under it */
  WIRE: 57344,
  CHUNK: 40960,
  PAR: 4,
  MAX_FILE: 5 * 1024 * 1024,
  MAX_POST: 10 * 1024 * 1024,
  MAX_ATT: 10,
  IMG_SIDE: 1600,
  IMG_TARGET: 400 * 1024,
  GIF_RAW_MAX: 2 * 1024 * 1024,
  HOLD_PUSH: 3 * 86400,
  HOLD_RDV: 7 * 86400,
  TARGET_PEERS: 6,
  LIVE_MS: 150000,
  RATE_PER_MIN: 240,
  FANOUT: 8,
  FWD: 4,
  FWD_WEAK: 2,
  PEX_PER_DAY: 60,
  OLD_MS: 2 * 864e5,
  DEMOTE_MS: 30 * 60000,
  KEEP_DAYS: 3,
  MAX_SCOPES: 300,
  BUCKET_SPLIT: 600,
};
const DEF_SETTINGS = { lang: 'auto', theme: 'auto', topicSub: true, rdv: true, replicate: true, cacheMB: 512, storeMB: 0, nostr: true, nostrRelays: '', updAuto: true, updGithub: true };
const storeBudget = () => (App.settings.storeMB || ((navigator.deviceMemory || 8) <= 4 ? 12 : 24)) * 1048576;
const HEX64 = /^[0-9a-f]{64}$/, HEX128 = /^[0-9a-f]{128}$/;
const ADDR = /^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$/;
const KIND = /^[a-z0-9_-]{1,16}$/;
const FIELDS = ['a', 'b', 'c', 'id', 'k', 'p', 's', 't', 'v', 'w'];

/* ---------- utils ---------- */
const te = new TextEncoder(), td = new TextDecoder();
const utf8 = (s) => te.encode(s);
const hex = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; };
const unhex = (h) => { const b = new Uint8Array(h.length >> 1); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return b; };
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const bin = atob(s); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; };
const b64url = (s) => b64(utf8(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => td.decode(unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const randInt = (n) => Math.floor(Math.random() * n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const toArr = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.keys(x) : []);
const addArr = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, (a = [])); a.push(v); };
const addSet = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, (a = new Set())); a.add(v); };
const day = (t) => Math.floor(t / 864e5);
const log = (...a) => console.debug('[dbbs]', ...a);

/* ---------- SHA-256 (sync, with mid-state for proof-of-work) ---------- */
const SHA_K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
const SHA_W = new Int32Array(64);
function shaBlock(H, d, o) {
  const W = SHA_W;
  for (let i = 0; i < 16; i++, o += 4) W[i] = (d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15], b = W[i - 2];
    const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
    const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  let a = H[0], b = H[1], c = H[2], dd = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (h + S1 + ((e & f) ^ (~e & g)) + SHA_K[i] + W[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (dd + t1) | 0; dd = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + dd) | 0;
  H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
}
class Sha256 {
  constructor() {
    this.h = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    this.buf = new Uint8Array(64); this.bl = 0; this.len = 0;
  }
  clone() { const s = Object.create(Sha256.prototype); s.h = this.h.slice(); s.buf = this.buf.slice(); s.bl = this.bl; s.len = this.len; return s; }
  update(d) {
    let i = 0; this.len += d.length;
    if (this.bl) {
      const n = Math.min(64 - this.bl, d.length);
      this.buf.set(d.subarray(0, n), this.bl); this.bl += n; i = n;
      if (this.bl === 64) { shaBlock(this.h, this.buf, 0); this.bl = 0; }
    }
    for (; i + 64 <= d.length; i += 64) shaBlock(this.h, d, i);
    if (i < d.length) { this.buf.set(d.subarray(i), 0); this.bl = d.length - i; }
    return this;
  }
  digest() {
    const len = this.len, padLen = (this.bl < 56 ? 56 : 120) - this.bl;
    const pad = new Uint8Array(padLen + 8); pad[0] = 0x80;
    const hi = Math.floor(len / 0x20000000), lo = (len * 8) >>> 0;
    pad[padLen] = hi >>> 24; pad[padLen + 1] = hi >>> 16; pad[padLen + 2] = hi >>> 8; pad[padLen + 3] = hi;
    pad[padLen + 4] = lo >>> 24; pad[padLen + 5] = lo >>> 16; pad[padLen + 6] = lo >>> 8; pad[padLen + 7] = lo;
    this.update(pad);
    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) { const v = this.h[i]; out[i * 4] = v >>> 24; out[i * 4 + 1] = v >>> 16; out[i * 4 + 2] = v >>> 8; out[i * 4 + 3] = v; }
    return out;
  }
}
const sha256 = (b) => new Sha256().update(b).digest();
const sha256hex = (s) => hex(sha256(typeof s === 'string' ? utf8(s) : s));

/* ---------- canonical JSON ---------- */
function canon(v) {
  if (v === null) return 'null';
  switch (typeof v) {
    case 'number': if (!Number.isSafeInteger(v) || Object.is(v, -0)) throw new Error('non-integer'); return String(v);
    case 'boolean': return v ? 'true' : 'false';
    case 'string': return JSON.stringify(v);
    case 'object':
      if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
      return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  throw new Error('bad type');
}

/* ---------- crypto ---------- */
const Cx = {
  wc: false, keys: new Map(),
  async init() {
    try {
      const kp = nacl.sign.keyPair(), m = rnd(32), sig = nacl.sign.detached(m, kp.secretKey);
      const k = await crypto.subtle.importKey('raw', kp.publicKey, { name: 'Ed25519' }, false, ['verify']);
      this.wc = (await crypto.subtle.verify({ name: 'Ed25519' }, k, sig, m)) === true;
    } catch { this.wc = false; }
  },
  async verify(msg, sigHex, pkHex) {
    const sig = unhex(sigHex), pk = unhex(pkHex);
    if (this.wc) {
      try {
        let k = this.keys.get(pkHex);
        if (!k) { k = await crypto.subtle.importKey('raw', pk, { name: 'Ed25519' }, false, ['verify']); if (this.keys.size > 4000) this.keys.clear(); this.keys.set(pkHex, k); }
        return await crypto.subtle.verify({ name: 'Ed25519' }, k, sig, msg);
      } catch { /* fall back */ }
    }
    return nacl.sign.detached.verify(msg, sig, pk);
  },
};

/* ---------- storage (IndexedDB, with in-memory fallback) ---------- */
const STORES = [['events', 'id'], ['bmeta', 'h'], ['bdata', 'h'], ['peers', 'addr'], ['kv', 'k']];
const IDB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('dandelion-bbs', 1);
      r.onupgradeneeded = () => { const d = r.result; for (const [n, k] of STORES) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: k }); };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    });
  },
  run(store, mode, fn) {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(store, mode), st = tx.objectStore(store);
      let out; const r = fn(st); if (r) r.onsuccess = () => { out = r.result; };
      tx.oncomplete = () => res(out); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  },
  get(s, k) { return this.run(s, 'readonly', (st) => st.get(k)); },
  put(s, v) { return this.run(s, 'readwrite', (st) => st.put(v)); },
  del(s, k) { return this.run(s, 'readwrite', (st) => st.delete(k)); },
  all(s) { return this.run(s, 'readonly', (st) => st.getAll()); },
  putMany(s, vs) { return this.run(s, 'readwrite', (st) => { for (const v of vs) st.put(v); }); },
  delMany(s, ks) { return this.run(s, 'readwrite', (st) => { for (const k of ks) st.delete(k); }); },
  clear(s) { return this.run(s, 'readwrite', (st) => st.clear()); },
};
const MemDB = {
  m: Object.fromEntries(STORES.map(([n, k]) => [n, { k, d: new Map() }])),
  async open() {},
  async get(s, k) { return this.m[s].d.get(k); },
  async put(s, v) { this.m[s].d.set(v[this.m[s].k], v); },
  async del(s, k) { this.m[s].d.delete(k); },
  async all(s) { return [...this.m[s].d.values()]; },
  async putMany(s, vs) { for (const v of vs) await this.put(s, v); },
  async delMany(s, ks) { for (const k of ks) this.m[s].d.delete(k); },
  async clear(s) { this.m[s].d.clear(); },
};
let DB = IDB;
const kvGet = async (k, d) => { const r = await DB.get('kv', k); return r ? r.v : d; };
const kvSet = (k, v) => DB.put('kv', { k, v });

/* ---------- app state ---------- */
const App = {
  me: null, settings: { ...DEF_SETTINGS }, joined: [], priv: {}, hints: {}, lastRead: {}, blocked: new Set(),
  trusted: new Set(), dropped: new Set(), appScopes: new Set(), notifSeen: 0, welcome: true, firstRun: false, memOnly: false, lang: 'en',
};
const LOBBY = sha256hex('dandelion-bbs/v1/board/lobby');
const privBoardId = (k, o) => sha256hex('dandelion-bbs/v1/private-board/' + k + '/' + o);
const APPS_BOARD = sha256hex('dandelion/v1/board/apps');
const saveApp = (k) => kvSet(k, App[k] instanceof Set ? [...App[k]] : App[k]);

function setIdentity(seed) {
  const kp = nacl.sign.keyPair.fromSeed(unhex(seed));
  App.me = { seed, pk: hex(kp.publicKey), sk: kp.secretKey };
}
const recoveryCode = (seed) => 'DBBS1-' + seed + '-' + hex(sha256(unhex(seed))).slice(0, 4);
function parseRecovery(s) {
  const m = /^DBBS1-([0-9a-f]{64})-([0-9a-f]{4})$/i.exec(String(s).trim());
  if (!m) return null;
  const seed = m[1].toLowerCase();
  return hex(sha256(unhex(seed))).slice(0, 4) === m[2].toLowerCase() ? seed : null;
}

/* ---------- app packages (§17): protocol primitives; the runtime is in apps.js ---------- */
const APP_API = 1, APP_MIME = 'application/vnd.dandelion.app+json';
const APP_NAME = /^[a-z][a-z0-9-]{1,31}$/, APP_KEY = /^[a-z][a-z0-9-]{1,31}\.[0-9a-f]{20}$/, SLOT = /^[a-z][a-z0-9-]{0,19}$/;
const SEMVER = /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
const APP_PERMS = ['storage', 'identity', 'social', 'publish', 'sign', 'rooms', 'children'];
const appKeyOf = (name, pub) => name + '.' + pub.slice(0, 20);
const SCOPES = new Map();
function appScope(key) {
  let s = SCOPES.get(key);
  if (!s) { s = sha256hex('dandelion/v1/app-scope/' + key); if (SCOPES.size > 5000) SCOPES.clear(); SCOPES.set(key, s); }
  return s;
}
const pkgBody = (p) => { const o = { ...p }; delete o.sig; return o; };
const pkgDigest = (p) => sha256(utf8('dandelion-app/v1\n' + canon(pkgBody(p))));
const attestDigest = (key, stmt) => sha256(utf8('dandelion-app-attest/v1\n' + key + '\n' + canon(stmt)));
const cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const isAppAtt = (a) => !!a && typeof a.n === 'string' && (/\.dapp$/i.test(a.n) || a.m === APP_MIME);
const isPlatformAtt = (a) => !!a && typeof a.n === 'string' && /^dandelion[\w.-]*\.html?$/i.test(a.n);
const locMap = (v, n) => (typeof v === 'string' ? str(v, n) : v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).filter(([l, s]) => /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(l) && typeof s === 'string').slice(0, 8).map(([l, s]) => [l, str(s, n)])) : '');
const locText = (v, n = 200) => (typeof v === 'string' ? v : v && typeof v === 'object' ? str(v[App.lang] ?? v[App.lang.split('-')[0]] ?? v.en ?? Object.values(v)[0], n) : '').slice(0, n);
function checkPackage(p) {
  const bad = 'badPackage';
  if (!p || typeof p !== 'object' || Array.isArray(p) || p.format !== 'dandelion-app' || p.v !== 1) return bad;
  if (typeof p.name !== 'string' || !APP_NAME.test(p.name) || typeof p.pub !== 'string' || !HEX64.test(p.pub)) return bad;
  if (typeof p.version !== 'string' || !SEMVER.test(p.version) || !Number.isSafeInteger(p.api) || p.api < 1 || !Number.isSafeInteger(p.created)) return bad;
  if (p.api > APP_API) return 'needPlatform';
  if (typeof p.html !== 'string' || !p.html.length || p.html.length > 3e6) return bad;
  if (!Array.isArray(p.permissions) || p.permissions.some((x) => !APP_PERMS.includes(x))) return bad;
  const parent = p.parent ?? '';
  if (typeof parent !== 'string' || (parent && !APP_KEY.test(parent)) || parent === appKeyOf(p.name, p.pub)) return bad;
  if (parent && (typeof p.slot !== 'string' || !SLOT.test(p.slot))) return bad;
  if (p.slots != null) {
    if (typeof p.slots !== 'object' || Array.isArray(p.slots) || Object.keys(p.slots).length > 8) return bad;
    for (const [k, v] of Object.entries(p.slots)) if (!SLOT.test(k) || !v || !Array.isArray(v.allow) || v.allow.some((x) => !APP_PERMS.includes(x))) return bad;
  }
  for (const f of ['title', 'desc']) if (p[f] != null && typeof p[f] !== 'string' && (typeof p[f] !== 'object' || Object.values(p[f]).some((x) => typeof x !== 'string'))) return bad;
  if (p.icon != null && (typeof p.icon !== 'string' || p.icon.length > 8)) return bad;
  if (p.inherits != null && (!Array.isArray(p.inherits) || p.inherits.length > 8 || new Set(p.inherits).size !== p.inherits.length
    || p.inherits.some((k) => typeof k !== 'string' || !APP_KEY.test(k) || k === appKeyOf(p.name, p.pub)))) return bad;
  if (typeof p.sig !== 'string' || !HEX128.test(p.sig)) return 'badSig';
  return null;
}
async function verifyPackage(p) {
  const e = checkPackage(p); if (e) throw new Error(e);
  let d; try { d = pkgDigest(p); } catch { throw new Error('badPackage'); }
  if (!(await Cx.verify(d, p.sig, p.pub))) throw new Error('badSig');
  return p;
}
function signPackage(p, seedHex) {
  const kp = nacl.sign.keyPair.fromSeed(unhex(seedHex)), o = pkgBody(p);
  o.pub = hex(kp.publicKey);
  o.sig = hex(nacl.sign.detached(pkgDigest(o), kp.secretKey));
  return o;
}

/* ---------- events ---------- */
const powBits = (k) => C.POW[k] ?? C.POW_DEFAULT;
function lzb(h) { let n = 0; for (const x of h) { if (x === 0) { n += 8; continue; } n += Math.clz32(x) - 24; break; } return n; }
const bodyOf = (ev) => ({ v: ev.v, k: ev.k, b: ev.b, a: ev.a, t: ev.t, p: ev.p, c: ev.c, w: ev.w });

async function checkEvent(ev) {
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return 'type';
  const ks = Object.keys(ev);
  if (ks.length !== 10 || !FIELDS.every((f) => Object.prototype.hasOwnProperty.call(ev, f))) return 'fields';
  if (ev.v !== 1) return 'v';
  if (typeof ev.k !== 'string' || !KIND.test(ev.k)) return 'k';
  if (typeof ev.a !== 'string' || !HEX64.test(ev.a)) return 'a';
  if (typeof ev.b !== 'string' || (ev.b !== '' && !HEX64.test(ev.b))) return 'b';
  if (typeof ev.p !== 'string' || (ev.p !== '' && !HEX64.test(ev.p))) return 'p';
  if (!Number.isSafeInteger(ev.t) || ev.t < 0 || ev.t > Date.now() + C.FUTURE_TOL) return 't';
  if (!Number.isSafeInteger(ev.w)) return 'w';
  if (!ev.c || typeof ev.c !== 'object' || Array.isArray(ev.c)) return 'c';
  if (typeof ev.id !== 'string' || !HEX64.test(ev.id) || typeof ev.s !== 'string' || !HEX128.test(ev.s)) return 'id';
  let bytes; try { bytes = utf8(canon(bodyOf(ev))); } catch { return 'canon'; }
  if (bytes.length > C.MAX_EVENT) return 'size';
  const h = sha256(bytes);
  if (hex(h) !== ev.id) return 'hash';
  if (lzb(h) < powBits(ev.k)) return 'pow';
  if (!(await Cx.verify(h, ev.s, ev.a))) return 'sig';
  return null;
}

async function mine(body, bits, onProg) {
  body.w = 0;
  const s = canon(body); // keys sort as a,b,c,k,p,t,v,w → ends with "w":0}
  const base = new Sha256().update(utf8(s.slice(0, -2)));
  let w = randInt(2 ** 31);
  for (let i = 1; ; i++) {
    const h = base.clone().update(utf8(w + '}')).digest();
    if (lzb(h) >= bits) { body.w = w; return h; }
    w++;
    if ((i & 4095) === 0) { onProg && onProg(i); await sleep(0); }
  }
}
async function makeEvent(k, b, p, c, onProg) {
  const body = { v: 1, k, b, a: App.me.pk, t: Date.now(), p, c, w: 0 };
  const h = await mine(body, powBits(k), onProg);
  return { ...body, id: hex(h), s: hex(nacl.sign.detached(h, App.me.sk)) };
}
async function makePrivEvent(b, k, p, c, onProg) {
  const key = unhex(App.priv[b].k), n = rnd(24);
  const d = nacl.secretbox(utf8(canon({ k, p, c })), n, key);
  return makeEvent('x', b, '', { n: b64(n), d: b64(d) }, onProg);
}
async function publish(k, b, p, c, onProg) {
  const ev = b && App.priv[b] ? await makePrivEvent(b, k, p, c, onProg) : await makeEvent(k, b, p, c, onProg);
  await Store.addLocal(ev);
  Net.broadcast([ev]);
  if (!App.persistAsked && navigator.storage && navigator.storage.persist) { App.persistAsked = true; navigator.storage.persist().catch(() => {}); }
  return ev;
}

/* ---------- in-memory index ---------- */
const xhex = (x) => x.toString(16).padStart(16, '0');
const Store = {
  ev: new Map(), boards: new Map(), threads: new Map(), replies: new Map(), reacts: new Map(), dels: new Map(),
  mods: new Map(), profiles: new Map(), locked: new Map(), lastAct: new Map(), pend: new Set(), from: new Map(),
  modCache: new Map(), ver: 0, bytes: 0,
  sd: new Map(), // scope (board id, '' = global metadata) → Map(day → { ids: Set, x: BigInt })
  sc: new Map(), // scope → { n, bytes, last }
  hz: {}, // scope → first day still kept and synchronised
  feed: new Map(), feedDirty: new Set(), toMe: [], part: new Set(),
  appEv: new Map(), onApp: null, // app scope → event ids (kind 'app', §17.3)
  async load() {
    this.hz = await kvGet('hz', {});
    const rows = await DB.all('events');
    rows.sort((x, y) => x.ev.t - y.ev.t);
    for (const r of rows) { const rec = this.index(r.ev, r); if (rec) Guard.note(rec, 0); }
  },
  index(ev, row) {
    if (this.ev.has(ev.id)) return null;
    const rec = { ev, id: ev.id, a: ev.a, t: ev.t, b: ev.b, k: ev.k, p: ev.p, c: ev.c, priv: false, sz: utf8(JSON.stringify(ev)).length };
    this.ev.set(ev.id, rec); this.ver++; this.bytes += rec.sz;
    if (row && row.pend) this.pend.add(ev.id);
    const d = day(ev.t); let m = this.sd.get(ev.b); if (!m) this.sd.set(ev.b, (m = new Map()));
    let s = m.get(d); if (!s) m.set(d, (s = { ids: new Set(), x: 0n }));
    s.ids.add(ev.id); s.x ^= BigInt('0x' + ev.id.slice(0, 16));
    let sc = this.sc.get(ev.b); if (!sc) this.sc.set(ev.b, (sc = { n: 0, bytes: 0, last: 0 }));
    sc.n++; sc.bytes += rec.sz; if (ev.t > sc.last) sc.last = ev.t;
    if (ev.k === 'x' && !this.decrypt(rec)) { addArr(this.locked, ev.b, ev.id); return rec; }
    this.interpret(rec);
    return rec;
  },
  decrypt(rec) {
    const pi = App.priv[rec.b]; if (!pi) return false;
    try {
      const c = rec.ev.c; if (typeof c.n !== 'string' || typeof c.d !== 'string') return false;
      const pt = nacl.secretbox.open(unb64(c.d), unb64(c.n), unhex(pi.k)); if (!pt) return false;
      const inner = JSON.parse(td.decode(pt));
      if (!inner || typeof inner.k !== 'string' || !KIND.test(inner.k) || typeof inner.p !== 'string' || (inner.p && !HEX64.test(inner.p)) || !inner.c || typeof inner.c !== 'object') return false;
      rec.k = inner.k; rec.p = inner.p; rec.c = inner.c; rec.priv = true;
      return true;
    } catch { return false; }
  },
  unlock(b) {
    const ids = this.locked.get(b) || []; const left = [];
    for (const id of ids) { const r = this.ev.get(id); if (r && this.decrypt(r)) this.interpret(r); else left.push(id); }
    if (left.length) this.locked.set(b, left); else this.locked.delete(b);
    this.ver++;
  },
  interpret(rec) {
    const { k, c } = rec; if (!c || typeof c !== 'object') return;
    const me = App.me && App.me.pk;
    switch (k) {
      case 'board':
        if (!rec.priv && rec.b === '') this.boards.set(rec.id, { id: rec.id, name: str(c.name, 60), desc: str(c.desc, 500), owner: rec.a, priv: false, t: rec.t });
        else if (rec.priv && App.priv[rec.b] && rec.a === App.priv[rec.b].o) {
          const ex = this.boards.get(rec.b);
          if (!ex || ex.t < rec.t) this.boards.set(rec.b, { id: rec.b, name: str(c.name, 60), desc: str(c.desc, 500), owner: rec.a, priv: true, t: rec.t });
        }
        this.modCache.clear();
        break;
      case 'post': if (rec.b && !rec.p) { addSet(this.threads, rec.b, rec.id); this.bump(rec.id, rec.t); this.addFeed(rec); if (rec.a === me) this.part.add(rec.id); } break;
      case 'reply': if (rec.b && rec.p) { addArr(this.replies, rec.p, rec.id); this.bump(rec.p, rec.t); this.addFeed(rec); if (rec.a === me) this.part.add(rec.p); else this.noteToMe(rec); } break;
      case 'react': if (rec.p) { addArr(this.reacts, rec.p, rec.id); if (rec.a !== me) this.noteToMe(rec); } break;
      case 'del': if (rec.p) addArr(this.dels, rec.p, rec.id); break;
      case 'mod': if (rec.b) { addArr(this.mods, rec.b, rec.id); this.modCache.delete(rec.b); } break;
      case 'profile':
        if (!rec.priv && rec.b === '') { const p = this.profiles.get(rec.a); if (!p || p.t < rec.t) this.profiles.set(rec.a, { name: str(c.name, 40).trim(), bio: str(c.bio, 300), t: rec.t }); }
        break;
      case 'app':
        if (!rec.priv && typeof c.app === 'string' && APP_KEY.test(c.app) && rec.b === appScope(c.app)) { addArr(this.appEv, rec.b, rec.id); if (this.onApp) this.onApp(rec); }
        break;
    }
  },
  bump(id, t) { if ((this.lastAct.get(id) || 0) < t) this.lastAct.set(id, t); },
  noteToMe(rec) {
    const me = App.me.pk, tg = this.ev.get(rec.p), re = rec.k === 'reply' && typeof rec.c.re === 'string' ? this.ev.get(rec.c.re) : null;
    if ((tg && tg.a === me) || (re && re.a === me)) { this.toMe.push(rec.id); if (this.toMe.length > 3000) this.toMe.splice(0, 1000); }
  },
  addFeed(rec) { if (rec.t < Date.now() - 30 * 864e5) return; addArr(this.feed, rec.b, rec); this.feedDirty.add(rec.b); },
  feedOf(b) {
    let f = this.feed.get(b) || [];
    if (this.feedDirty.has(b)) { f = f.filter((r) => this.ev.get(r.id) === r).sort((x, y) => y.t - x.t).slice(0, 3000); this.feed.set(b, f); this.feedDirty.delete(b); }
    return f;
  },
  async removeMany(recs) {
    if (!recs.length) return;
    const ids = new Set(), tr = { replies: new Set(), reacts: new Set(), dels: new Set(), mods: new Set(), locked: new Set(), app: new Set() };
    for (const rec of recs) {
      if (this.ev.get(rec.id) !== rec) continue;
      ids.add(rec.id); this.ev.delete(rec.id); this.bytes -= rec.sz; this.pend.delete(rec.id); this.from.delete(rec.id);
      const d = day(rec.t), m = this.sd.get(rec.b), s = m && m.get(d);
      if (s && s.ids.delete(rec.id)) { s.x ^= BigInt('0x' + rec.id.slice(0, 16)); if (!s.ids.size) m.delete(d); }
      const sc = this.sc.get(rec.b); if (sc) { sc.n--; sc.bytes -= rec.sz; if (sc.n <= 0) { this.sc.delete(rec.b); this.sd.delete(rec.b); } }
      if (rec.ev.k === 'x' && !rec.priv) { tr.locked.add(rec.b); continue; }
      if (rec.k === 'post') { const th = this.threads.get(rec.b); if (th) th.delete(rec.id); this.lastAct.delete(rec.id); }
      else if (rec.k === 'reply') tr.replies.add(rec.p);
      else if (rec.k === 'react') tr.reacts.add(rec.p);
      else if (rec.k === 'del') tr.dels.add(rec.p);
      else if (rec.k === 'mod') tr.mods.add(rec.b);
      else if (rec.k === 'app') tr.app.add(rec.b);
      if (rec.k === 'post' || rec.k === 'reply') this.feedDirty.add(rec.b);
    }
    if (!ids.size) return;
    const prune = (map, keys) => { for (const k of keys) { const a = (map.get(k) || []).filter((id) => !ids.has(id)); if (a.length) map.set(k, a); else map.delete(k); } };
    prune(this.replies, tr.replies); prune(this.reacts, tr.reacts); prune(this.dels, tr.dels); prune(this.mods, tr.mods); prune(this.locked, tr.locked); prune(this.appEv, tr.app);
    for (const b of tr.mods) this.modCache.delete(b);
    this.toMe = this.toMe.filter((id) => !ids.has(id));
    this.ver++;
    await DB.delMany('events', [...ids]);
  },
  /* which scopes we keep: global metadata, joined boards, private boards we hold keys for,
     and (when "help store" is on and there is room) other boards seen on the network */
  wants(b) {
    if (b === '' || App.joined.includes(b) || App.priv[b] || App.appScopes.has(b)) return true;
    if (!App.settings.replicate || App.dropped.has(b)) return false;
    return this.sc.has(b) || this.bytes < storeBudget() * 0.7;
  },
  accepts(ev) {
    if (!this.wants(ev.b)) return false;
    if (ev.b && day(ev.t) < (this.hz[ev.b] || 0)) return !!(ev.p && this.ev.has(ev.p));
    return true;
  },
  held() { const s = new Set(['', ...App.joined, ...Object.keys(App.priv), ...App.appScopes]); for (const b of this.sc.keys()) if (!App.dropped.has(b)) s.add(b); return [...s]; },
  scopeSum(b, from) { let n = 0, x = 0n; const m = this.sd.get(b); if (m) for (const [d, s] of m) if (d >= from) { n += s.ids.size; x ^= s.x; } return [n, xhex(x)]; },
  daySums(b, from) { const o = {}, m = this.sd.get(b); if (m) for (const [d, s] of m) if (d >= from && s.ids.size) o[d] = [s.ids.size, xhex(s.x)]; return o; },
  sumFor(bs, all) {
    const ok = (b) => typeof b === 'string' && (b === '' || HEX64.test(b)) && this.sc.has(b) && !App.dropped.has(b);
    const list = (Array.isArray(bs) ? bs.slice(0, C.MAX_SCOPES) : []).filter(ok);
    if (all) { const have = new Set(list); for (const [b] of [...this.sc].sort((x, y) => y[1].last - x[1].last)) if (!have.has(b) && ok(b)) list.push(b); }
    const out = {};
    for (const b of list.slice(0, C.MAX_SCOPES)) { const hz = this.hz[b] || 0; out[b] = [...this.scopeSum(b, hz), hz]; }
    return out;
  },
  idsFor(q) {
    const d = {}; let total = 0;
    if (!Array.isArray(q)) return d;
    for (const it of q.slice(0, 40)) {
      if (!Array.isArray(it)) continue;
      const [b, dd, pre] = it;
      if (typeof b !== 'string' || !Number.isSafeInteger(dd) || typeof pre !== 'string' || !/^[0-9a-f]{0,2}$/.test(pre)) continue;
      const m = this.sd.get(b), s = m && m.get(dd), ids = s ? [...s.ids].filter((id) => id.startsWith(pre)) : [];
      if (total + ids.length > 800 && total) break;
      d[b + '|' + dd + '|' + pre] = ids.slice(0, 800); total += ids.length;
    }
    return d;
  },
  getEvs(ids) {
    const out = []; let sz = 0;
    if (!Array.isArray(ids)) return out;
    for (const id of ids.slice(0, 200)) {
      const r = typeof id === 'string' && this.ev.get(id); if (!r) continue;
      if (sz + r.sz > C.WIRE - 1024 && out.length) break;
      out.push(r.ev); sz += r.sz;
    }
    return out;
  },
  recent(maxBytes, maxN) {
    const today = day(Date.now()), all = [];
    for (const m of this.sd.values()) for (const d of [today, today - 1]) { const s = m.get(d); if (s) for (const id of s.ids) { const r = this.ev.get(id); if (r && !Guard.isMuted(r.a)) all.push(r); } }
    all.sort((x, y) => y.t - x.t);
    const out = []; let sz = 0;
    for (const r of all) { if (out.length >= maxN) break; if (sz + r.sz > maxBytes) continue; out.push(r.ev); sz += r.sz; }
    return out;
  },
  async ingest(evs, src, opt = {}) {
    const out = [];
    if (!Array.isArray(evs)) return out;
    const rows = [], now = Date.now();
    for (const ev of evs.slice(0, 600)) {
      if (!ev || typeof ev !== 'object' || typeof ev.id !== 'string' || typeof ev.b !== 'string' || !Number.isSafeInteger(ev.t)) continue;
      if (this.ev.has(ev.id) || Guard.rej.has(ev.id)) continue;
      if (!opt.force && !(opt.fill ? this.wants(ev.b) : this.accepts(ev))) continue;
      if (!opt.sol && !Gov.take('ing', Gov.ingRate())) { Gov.dropped++; continue; }
      const err = await checkEvent(ev);
      if (err) { Net.penalty(src, err); continue; }
      if (this.ev.has(ev.id)) continue;
      if (!appEvOk(ev)) { Guard.reject(ev, 'content'); continue; }
      const why = Guard.admit(ev, !!opt.sol);
      if (why) { Guard.reject(ev, why); continue; }
      const rec = this.index(ev);
      if (rec) { Guard.note(rec, opt.sol ? 0 : now); rows.push({ id: ev.id, ev, rx: now }); out.push(rec); if (src) this.from.set(ev.id, src); }
    }
    if (rows.length) { await DB.putMany('events', rows); this.changed(out); this.enforceSoon(); }
    return out;
  },
  async addLocal(ev) {
    const rec = this.index(ev);
    Guard.note(rec, 0);
    this.pend.add(ev.id);
    await DB.put('events', { id: ev.id, ev, rx: Date.now(), pend: 1 });
    this.changed([rec]);
  },
  async clearPend(ids) {
    const rows = [];
    for (const id of ids) if (this.pend.delete(id)) { const r = this.ev.get(id); if (r) rows.push({ id, ev: r.ev, rx: Date.now(), pend: 0 }); }
    if (rows.length) { await DB.putMany('events', rows); UI.schedule(); }
  },
  changed(recs) { UI.schedule(); Tabs.post(recs.map((r) => r.id)); Rep.consider(recs); },
  enforceSoon() { if (!this._enfT && this.bytes > storeBudget()) this._enfT = setTimeout(() => { this._enfT = 0; this.enforce(); }, 5000); },
  /* keep the local replica within budget: release other boards first, then the oldest days of
     joined boards (own posts, pinned, participated and still-active threads are kept) */
  async enforce() {
    const lim = storeBudget(), mine = new Set([...App.joined, ...Object.keys(App.priv), ...App.appScopes]);
    const helpers = [...this.sc.entries()].filter(([b]) => b && !mine.has(b)).sort((x, y) => x[1].last - y[1].last);
    if ((this.bytes <= lim && !helpers.some(([b]) => App.dropped.has(b))) || this._enf || Net.relay) return;
    this._enf = true;
    try {
      const target = lim * 0.85, me = App.me.pk;
      for (const [b] of helpers) {
        if (this.bytes <= target && !App.dropped.has(b)) continue;
        const recs = []; for (const s of (this.sd.get(b) || new Map()).values()) for (const id of s.ids) { const r = this.ev.get(id); if (r && r.a !== me) recs.push(r); }
        await this.removeMany(recs);
        App.dropped.add(b); delete this.hz[b];
        await sleep(0);
      }
      const floor = day(Date.now()) - C.KEEP_DAYS;
      for (let i = 0; this.bytes > target && i < 2000; i++) {
        let pick = null, big = -1;
        for (const b of mine) {
          const sc = this.sc.get(b), m = this.sd.get(b); if (!sc || !m) continue;
          const hz = this.hz[b] || 0; let old = Infinity;
          for (const d of m.keys()) if (d >= hz && d < old) old = d;
          if (old <= floor && sc.bytes > big) { big = sc.bytes; pick = [b, old]; }
        }
        if (!pick) break;
        const [b, d] = pick, s = this.sd.get(b).get(d);
        this.hz[b] = d + 1;
        await this.removeMany([...s.ids].map((id) => this.ev.get(id)).filter((r) => r && !this.keep(r, d + 1)));
        if (i % 20 === 19) await sleep(0);
      }
      /* still over the hard limit (e.g. someone keeps bumping old threads): keep only own, pinned and
         participated threads below the horizon, then evict new authors first, oldest first */
      if (this.bytes > lim) {
        const cand = [];
        for (const b of mine) for (const [d, s] of this.sd.get(b) || []) for (const id of s.ids) { const r = this.ev.get(id); if (r && !this.keepStrict(r)) cand.push({ r, old: d < (this.hz[b] || 0) }); }
        const weak = (r) => (Guard.weak(r.a, r.b) ? 0 : 1);
        cand.sort((x, y) => (y.old - x.old) || weak(x.r) - weak(y.r) || x.r.t - y.r.t);
        const out = []; let free = this.bytes - target;
        for (const { r } of cand) { if (free <= 0) break; out.push(r); free -= r.sz; Guard.rej.set(r.id, r.a); }
        await this.removeMany(out);
      }
      await saveApp('dropped'); await kvSet('hz', this.hz);
      UI.schedule();
    } finally { this._enf = false; }
  },
  keep(r, hz) {
    if (r.a === App.me.pk || r.k === 'mod' || r.k === 'board') return true;
    let root = r;
    if (r.k === 'react' || r.k === 'del') { root = this.ev.get(r.p); if (root && root.k === 'reply') root = this.ev.get(root.p); }
    else if (r.k === 'reply') root = this.ev.get(r.p);
    return !!root && root.k === 'post' && this.keepThread(root, hz);
  },
  keepStrict(r) {
    const me = App.me.pk;
    if (r.a === me || r.k === 'mod' || r.k === 'board') return true;
    let root = r.k === 'post' ? r : this.ev.get(r.p);
    if (root && root.k === 'reply') root = this.ev.get(root.p);
    return !!root && root.k === 'post' && (root.a === me || this.part.has(root.id) || modState(root.b).pins.has(root.id));
  },
  keepThread(p, hz) { return p.a === App.me.pk || this.part.has(p.id) || modState(p.b).pins.has(p.id) || day(this.lastAct.get(p.id) || p.t) >= hz; },
};

/* ---------- board semantics ---------- */
function boardInfo(b) {
  if (b === LOBBY) return { id: LOBBY, name: t('lobby'), desc: t('lobbyDesc'), owner: null, priv: false, builtin: true };
  if (b === APPS_BOARD) return { id: b, name: t('appsBoard'), desc: t('appsBoardDesc'), owner: null, priv: false, builtin: true };
  const bd = Store.boards.get(b); if (bd) return bd;
  const pi = App.priv[b]; if (pi) return { id: b, name: pi.n || t('privateBoard'), desc: '', owner: pi.o, priv: true, ph: true };
  const h = App.hints[b];
  return { id: b, name: (h && h.n) || t('board') + ' ' + b.slice(0, 6), desc: '', owner: null, priv: false, ph: true };
}
function ownerOf(b) { if (App.priv[b]) return App.priv[b].o; const bd = Store.boards.get(b); return bd ? bd.owner : null; }
function modState(b) {
  let m = Store.modCache.get(b); if (m) return m;
  const o = ownerOf(b), bans = new Set(), pins = new Set(), vouch = new Set();
  let mode = 'open';
  if (o) {
    const list = (Store.mods.get(b) || []).map((id) => Store.ev.get(id)).filter((r) => r && r.k === 'mod' && r.a === o && r.b === b).sort((x, y) => x.t - y.t);
    for (const r of list) {
      const { op, target } = r.c; if (typeof target !== 'string') continue;
      if (op === 'ban') bans.add(target); else if (op === 'unban') bans.delete(target);
      else if (op === 'pin') pins.add(target); else if (op === 'unpin') pins.delete(target);
      else if (op === 'vouch') vouch.add(target); else if (op === 'unvouch') vouch.delete(target);
      else if (op === 'mode' && (target === 'open' || target === 'members')) mode = target;
    }
  }
  m = { bans, pins, vouch, mode }; Store.modCache.set(b, m); return m;
}
/* the built-in fish tank only carries drawings that look like a fish, and take-backs (§17.14) */
function appEvOk(ev) {
  const fk = typeof FISH_APP === 'string' ? FISH_APP : '';
  if (!fk || ev.k !== 'app' || !ev.c || ev.c.app !== fk) return true;
  if (ev.c.type === 'fish') return typeof FishNet !== 'undefined' && FishNet.check(ev.c.d);
  return ev.c.type === 'del' && !!ev.c.d && typeof ev.c.d.id === 'string' && HEX64.test(ev.c.d.id);
}
function isDeleted(rec) {
  const ds = Store.dels.get(rec.id); if (!ds) return false;
  const o = ownerOf(rec.b);
  return ds.some((id) => { const d = Store.ev.get(id); return d && d.k === 'del' && d.b === rec.b && (d.a === rec.a || (o && d.a === o)); });
}
const visible = (r) => !!r && !isDeleted(r) && !App.blocked.has(r.a) && !modState(r.b).bans.has(r.a);
const validAtt = (a) => a && typeof a === 'object' && typeof a.h === 'string' && HEX64.test(a.h) && Number.isSafeInteger(a.s) && a.s > 0 && a.s <= C.MAX_FILE + 64;
const attsOf = (c) => (Array.isArray(c.att) ? c.att.filter(validAtt).slice(0, C.MAX_ATT) : []);
const isImgMime = (m) => /^image\/(webp|jpeg|png|gif|avif)$/.test(m || '');
const thCache = new Map();
function threadAll(b) {
  const key = Store.ver + '|' + Guard.ver; let c = thCache.get(b);
  if (c && c.key === key) return c;
  const pins = modState(b).pins, shown = [], folded = [];
  for (const id of Store.threads.get(b) || []) {
    const r = Store.ev.get(id); if (!r || r.k !== 'post' || !visible(r)) continue;
    (Guard.fold(r) ? folded : shown).push(r);
  }
  const score = (r) => (pins.has(r.id) ? 1e15 : 0) + (Store.lastAct.get(r.id) || r.t) - (Guard.weak(r.a, r.b) ? C.DEMOTE_MS : 0);
  for (const r of shown) r._s = score(r);
  shown.sort((x, y) => y._s - x._s); folded.sort((x, y) => y.t - x.t);
  if (thCache.size > 100) thCache.clear();
  c = { key, shown, folded }; thCache.set(b, c);
  return c;
}
const threadsOf = (b) => threadAll(b).shown;
const foldedOf = (b) => threadAll(b).folded;
function repliesOf(post) {
  return (Store.replies.get(post.id) || []).map((id) => Store.ev.get(id))
    .filter((r) => r && r.k === 'reply' && r.b === post.b && visible(r)).sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : 1));
}
function reactsOf(id) {
  const m = new Map();
  for (const rid of Store.reacts.get(id) || []) {
    const r = Store.ev.get(rid);
    if (!r || r.k !== 'react' || isDeleted(r) || App.blocked.has(r.a)) continue;
    const e = str(r.c.e, 16); if (!e) continue;
    let x = m.get(e); if (!x) m.set(e, (x = { n: 0, mine: null, who: new Set() }));
    if (x.who.has(r.a)) continue;
    x.who.add(r.a); x.n++; if (r.a === App.me.pk) x.mine = r.id;
  }
  return m;
}
const memo = (fn) => { let v = -1, val; return () => { if (v !== Store.ver) { v = Store.ver; val = fn(); } return val; }; };
const unreadMap = memo(() => {
  const out = {}, me = App.me.pk;
  for (const b of App.joined) {
    const lr = App.lastRead[b] || 0; let n = 0;
    for (const r of Store.feedOf(b)) {
      if (r.t <= lr || n >= 99) break;
      if (r.a === me || !visible(r) || Guard.fold(r)) continue;
      if (r.k === 'reply') { const p = Store.ev.get(r.p); if (!p || !visible(p)) continue; }
      n++;
    }
    out[b] = n;
  }
  return out;
});
const notifList = memo(() => {
  const out = [];
  for (let i = Store.toMe.length - 1; i >= 0 && out.length < 200; i--) {
    const r = Store.ev.get(Store.toMe[i]);
    if (r && visible(r) && !Guard.isMuted(r.a)) out.push(r);
  }
  return out.sort((x, y) => y.t - x.t);
});

/* ---------- blobs ---------- */
const Blobs = {
  urls: new Map(), inflight: new Map(), mem: new Map(), total: 0, metaCount: 0, miss: new Map(), relayAt: new Map(),
  async init() {
    const ms = await DB.all('bmeta'); this.total = ms.reduce((s, m) => s + (m.s || 0), 0); this.metaCount = ms.length;
    const now = Date.now(); for (const [h, at] of await kvGet('blobMiss', [])) if (now - at < 864e5) this.miss.set(h, at);
  },
  /* blobs a user-initiated fetch could not find on any peer during the last day */
  missed(h) { const at = this.miss.get(h); return !!at && Date.now() - at < 864e5; },
  noteMiss(h, gone) {
    if (gone) { this.miss.delete(h); this.miss.set(h, Date.now()); if (this.miss.size > 300) this.miss.delete(this.miss.keys().next().value); } else if (!this.miss.delete(h)) return;
    kvSet('blobMiss', [...this.miss]);
  },
  remember(h, b) {
    this.mem.delete(h); this.mem.set(h, b);
    let sz = 0; for (const v of this.mem.values()) sz += v.length;
    for (const k of this.mem.keys()) { if (sz <= 24e6) break; sz -= this.mem.get(k).length; this.mem.delete(k); }
  },
  async getBytes(h) {
    const m = this.mem.get(h); if (m) return m;
    const r = await DB.get('bdata', h); if (!r) return null;
    const b = new Uint8Array(r.d); this.remember(h, b); return b;
  },
  async has(h) { return this.mem.has(h) || !!(await DB.get('bmeta', h)); },
  async put(h, bytes, pin) {
    const old = await DB.get('bmeta', h);
    await DB.put('bdata', { h, d: bytes.slice().buffer });
    await DB.put('bmeta', { h, s: bytes.length, at: Date.now(), pin: pin || (old && old.pin) || 0 });
    if (!old) { this.total += bytes.length; this.metaCount++; }
    this.remember(h, bytes); this.evict(); this.noteMiss(h, false);
  },
  async evict() {
    const lim = App.settings.cacheMB * 1048576; if (this.total <= lim) return;
    const ms = (await DB.all('bmeta')).filter((m) => !m.pin).sort((x, y) => x.at - y.at);
    for (const m of ms) { if (this.total <= lim * 0.9) break; await DB.del('bdata', m.h); await DB.del('bmeta', m.h); this.mem.delete(m.h); this.total -= m.s; this.metaCount--; }
  },
  /* Fetch a blob from the hinted peers and the live ones. When nobody there holds it, a user-initiated fetch
     (wide) asks recently seen peers we are not connected to, in parallel, and downloads from those that have it. */
  async fetch(h, size, hints, onProg, wide = true) {
    const cur = this.inflight.get(h);
    if (cur) { if (!wide) return cur; try { return await cur; } catch { /* that attempt may have been narrow */ } }
    const p = (async () => {
      const have = await this.getBytes(h); if (have) return have;
      if (!(size > 0 && size <= C.MAX_FILE + 64)) throw new Error('size');
      if (Net.relay) {
        await Tabs.fetchBlob(h, size, hints);
        const b = await this.getBytes(h); if (!b) throw new Error('unavailable');
        return b;
      }
      const srcs = Net.blobSources(hints);
      try { if (!srcs.length) throw new Error('nopeer'); return await this.pull(h, size, srcs, onProg); } catch (e) {
        if (!wide || !/^(unavailable|nopeer)$/.test(e && e.message)) throw e;
        const more = await this.probe(h, Net.recent(24).filter((a) => !srcs.includes(a)));
        if (!more.length) { this.noteMiss(h, true); throw e; }
        return this.pull(h, size, more, onProg);
      }
    })();
    this.inflight.set(h, p);
    p.finally(() => { if (this.inflight.get(h) === p) this.inflight.delete(h); }).catch(() => {});
    return p;
  },
  /* ask peers whether they hold a blob; settles 1.5 s after the first holder answers, or when all have replied */
  probe(h, addrs, ms = 10000) {
    return new Promise((res) => {
      const out = []; let left = addrs.length, t = 0;
      const end = () => { clearTimeout(t); res(out.slice()); };
      if (!left) return end();
      for (const a of addrs) Net.req(a, { t: 'bget', h, o: 0, l: 1 }, ms).then((x) => { if (x.t === 'bdat' && x.h === h) { out.push(a); if (out.length === 1) t = setTimeout(end, 1500); } }, () => {}).finally(() => { if (!--left) end(); });
    });
  },
  async pull(h, size, srcs, onProg) {
    /* without NKN the chunks travel over Nostr: messages hold at most Nos.MAX characters, and relays drop
       some replies, so a lost chunk is retried sooner */
    const nk = Net.ready(), CH = nk ? C.CHUNK : 24576, wait = nk ? 30000 : 10000, buf = new Uint8Array(size), n = Math.ceil(size / CH), done = new Set(), taken = new Set(), bad = new Set(), slow = new Map();
    const on = new Set(Net.active().map((p) => p.addr)); /* a peer we are not connected to gets one short try */
    let got = 0, rr = 0;
    const next = () => { for (let i = 0; i < n; i++) if (!done.has(i) && !taken.has(i)) { taken.add(i); return i; } return -1; };
    const worker = async () => {
      for (;;) {
        const i = next(); if (i < 0) return;
        let ok = false, busy = 0, later = 0;
        for (let a = 0; a < 8 && !ok; a++) {
          const live = srcs.filter((s) => !bad.has(s)); if (!live.length) break;
          const src = live[rr++ % live.length], o = i * CH, l = Math.min(CH, size - o);
          try {
            const r = await Net.req(src, { t: 'bget', h, o, l }, on.has(src) ? wait : Math.min(wait, 10000));
            if (r.t === 'err' && r.e === 'busy') { if (++busy <= 6) a--; await sleep(1500 + Math.random() * 1500); continue; }
            /* "not here" does not use up a try: the peer is dropped (or, while it fetches the blob itself, asked
               again later) and its hints join the sources */
            if (r.t === 'bno') { if (r.f === 1 && ++later <= 12) await sleep(2500); else bad.add(src); a--; if (Array.isArray(r.alt)) for (const x of r.alt.slice(0, 6)) if (typeof x === 'string' && ADDR.test(x) && x !== Net.addr && !srcs.includes(x) && srcs.length < 24) srcs.push(x); continue; }
            if (r.t !== 'bdat' || r.h !== h || r.o !== o || r.s !== size || typeof r.d !== 'string') { bad.add(src); continue; }
            const d = unb64(r.d); if (d.length !== l) { bad.add(src); continue; }
            buf.set(d, o); done.add(i); got += l; ok = true; onProg && onProg(got / size);
          } catch { slow.set(src, (slow.get(src) || 0) + 1); if (slow.get(src) >= (on.has(src) ? 2 : 1)) bad.add(src); await sleep(300); }
        }
        if (!ok) throw new Error('unavailable');
      }
    };
    await Promise.all(Array.from({ length: Math.min(C.PAR, n) }, worker));
    if (hex(sha256(buf)) !== h) throw new Error('hash');
    await this.put(h, buf, 0);
    return buf;
  },
  /* where a post's attachment can be fetched: the uploader's own address in the attachment (`o`), the peer that
     delivered the post, the author's known addresses */
  originOf(a) { return a && Array.isArray(a.o) ? a.o.filter((x) => typeof x === 'string' && ADDR.test(x) && x !== Net.addr).slice(0, 2) : []; },
  hintsOf(rec, a) { const f = Store.from.get(rec.id); return [...new Set([...this.originOf(a), ...(f ? [f] : []), ...Net.addrsOf(rec.a)])]; },
  /* peers likely to hold a blob we lack, sent back with `bno` so the asker can go on looking */
  refsOf(h) {
    if (!this._alt || this._alt.v !== Store.ver) {
      const m = new Map();
      for (const r of Store.ev.values()) if (r.c && (r.k === 'post' || r.k === 'reply')) for (const a of attsOf(r.c)) { if (!m.has(a.h)) m.set(a.h, []); m.get(a.h).push([r, a]); }
      this._alt = { v: Store.ver, m };
    }
    return this._alt.m.get(h) || [];
  },
  altOf(h) {
    const out = new Set();
    for (const [r, a] of this.refsOf(h)) for (const x of this.hintsOf(r, a)) { if (out.size >= 6) break; out.add(x); }
    return [...out];
  },
  /* NKN cannot always deliver between two given peers, so a peer asked for a blob it lacks but knows the
     holders of fetches it itself (a pull-through cache) and tells the asker to come back */
  relayFor(h, alt, src) {
    if (this.inflight.has(h)) return true;
    const refs = this.refsOf(h), now = Date.now();
    if (!refs.length || now - (this.relayAt.get(h) || 0) < 60000 || [...this.relayAt.values()].filter((t) => now - t < 30000).length >= 3) return false;
    this.relayAt.set(h, now); if (this.relayAt.size > 200) this.relayAt.delete(this.relayAt.keys().next().value);
    this.fetch(h, refs[0][1].s, alt.filter((x) => x !== src), null, false).catch(() => {});
    return true;
  },
  async plain(att, b, hints, onProg) {
    let bytes = await this.getBytes(att.h);
    if (!bytes) bytes = await this.fetch(att.h, att.s, hints, onProg);
    const pi = App.priv[b];
    if (pi) { const pt = nacl.secretbox.open(bytes.subarray(24), bytes.subarray(0, 24), unhex(pi.k)); if (!pt) throw new Error('decrypt'); return pt; }
    return bytes;
  },
  async url(att, b, hints, onProg) {
    if (this.urls.has(att.h)) return this.urls.get(att.h);
    const pt = await this.plain(att, b, hints, onProg);
    const u = URL.createObjectURL(new Blob([pt], { type: isImgMime(att.m) ? att.m : 'application/octet-stream' }));
    this.urls.set(att.h, u);
    if (this.urls.size > 400) { let i = 0; for (const [k, v] of this.urls) { URL.revokeObjectURL(v); this.urls.delete(k); if (++i >= 100) break; } }
    return u;
  },
  async serve(m, src) {
    if (typeof m.h !== 'string' || !HEX64.test(m.h) || !Number.isSafeInteger(m.o) || !Number.isSafeInteger(m.l) || m.o < 0 || m.l <= 0 || m.l > 131072) return { t: 'err', e: 'bad' };
    const b = (await this.getBytes(m.h)) || (await Upd.bytes(m.h)); if (!b) {
      const alt = this.altOf(m.h); if (!alt.length) return { t: 'bno', h: m.h };
      return this.relayFor(m.h, alt, src) ? { t: 'bno', h: m.h, alt, f: 1 } : { t: 'bno', h: m.h, alt };
    }
    return { t: 'bdat', h: m.h, o: m.o, s: b.length, d: b64(b.subarray(m.o, m.o + m.l)) };
  },
};

/* background replication of attachments in joined boards */
const Rep = {
  q: [], busy: false, seen: new Set(),
  consider(recs) {
    if (!App.settings.replicate || Net.relay) return;
    if (this.seen.size > 20000) this.seen.clear();
    for (const r of recs) {
      if (!r || (r.k !== 'post' && r.k !== 'reply') || !App.joined.includes(r.b) || Guard.weak(r.a, r.b) || Guard.isMuted(r.a)) continue;
      for (const a of attsOf(r.c)) if (!this.seen.has(a.h) && this.q.length < 2000) { this.seen.add(a.h); this.q.push({ a, id: r.id }); }
    }
    this.kick();
  },
  async kick() {
    if (this.busy) return; this.busy = true;
    try {
      while (this.q.length && App.settings.replicate) {
        if (!Net.active().length) { this.seen.clear(); this.q.length = 0; break; }
        if (Blobs.total > App.settings.cacheMB * 1048576 * 0.8) break;
        const { a, id } = this.q.shift();
        try { if (!(await Blobs.has(a.h))) { const r = Store.ev.get(id); await Blobs.fetch(a.h, a.s, r ? Blobs.hintsOf(r, a) : [], null, false); } } catch { /* try later */ }
        await sleep(Gov.hidden() ? 2000 : 400);
      }
    } finally { this.busy = false; }
  },
  scanAll() { this.consider([...Store.ev.values()]); },
};

/* ---------- cross-tab ---------- */
/* Only one tab per browser profile talks to the network; the others are relays that share
   IndexedDB and ask the primary tab to publish their events and fetch attachments. */
const Tabs = {
  ch: null, wait: new Map(), net: null,
  init() {
    try {
      this.ch = new BroadcastChannel('dandelion-bbs');
      this.ch.onmessage = (e) => this.on(e.data || {}).catch((x) => log('tabs', x));
    } catch { this.ch = null; }
  },
  async on(m) {
    if (m.t === 'ev' && Array.isArray(m.ids)) {
      const got = [];
      for (const id of m.ids.slice(0, 2000)) {
        if (typeof id !== 'string' || Store.ev.has(id)) continue;
        const row = await DB.get('events', id); if (!row) continue;
        const rec = Store.index(row.ev, row); if (!rec) continue;
        Guard.note(rec, 0); got.push(rec);
      }
      if (!got.length) return;
      UI.schedule();
      if (!Net.relay) { Rep.consider(got); const evs = got.filter((r) => Store.pend.has(r.id)).map((r) => r.ev); if (evs.length) Net.broadcast(evs); }
    } else if (m.t === 'kv') {
      for (const k of ['joined', 'priv', 'hints', 'blocked']) App[k] = await kvGet(k, App[k]);
      if (!Array.isArray(App.joined)) App.joined = [];
      for (const k of ['trusted', 'dropped']) App[k] = new Set(await kvGet(k, []));
      App.blocked = new Set(App.blocked);
      Guard.muted = await kvGet('muted', {}); Guard.ver++; Guard._known = null;
      for (const b of Object.keys(App.priv)) Store.unlock(b);
      UI.schedule();
    } else if (m.t === 'bf' && !Net.relay && typeof m.h === 'string' && HEX64.test(m.h)) {
      let ok = false;
      try { await Blobs.fetch(m.h, m.s, Array.isArray(m.hints) ? m.hints.slice(0, 8) : []); ok = true; } catch { /* report failure */ }
      this.send({ t: 'bd', q: m.q, ok });
    } else if (m.t === 'bd') {
      const w = this.wait.get(m.q); if (w) { this.wait.delete(m.q); w(m.ok); }
    } else if (m.t === 'core') {
      Upd.onTab();
    } else if (m.t === 'apps' && Hooks.appsChanged) {
      await Hooks.appsChanged();
    } else if (m.t === 'net' && Net.relay) {
      this.net = { n: m.n, st: m.st, at: Date.now() }; UI.netChanged && UI.netChanged();
    }
  },
  send(m) { try { this.ch && this.ch.postMessage(m); } catch { /* closed */ } },
  post(ids) { this.send({ t: 'ev', ids }); },
  kv() { this.send({ t: 'kv' }); },
  fetchBlob(h, s, hints) {
    const q = Math.random().toString(36).slice(2);
    return new Promise((res, rej) => {
      const to = setTimeout(() => { this.wait.delete(q); rej(new Error('unavailable')); }, 180000);
      this.wait.set(q, (ok) => { clearTimeout(to); ok ? res() : rej(new Error('unavailable')); });
      this.send({ t: 'bf', q, h, s, hints });
    });
  },
};

/* ---------- share codes & packs ---------- */
const makeCode = (prefix, o) => prefix + b64url(JSON.stringify(o));
function parseCode(s) {
  s = String(s || '').trim();
  const j = /#join=([A-Za-z0-9_-]+)/.exec(s); if (j) s = j[1];
  if (ADDR.test(s)) return { type: 'peer', a: [s] };
  const m = /^(dbbs1[nbp])_([A-Za-z0-9_-]+)$/.exec(s); if (!m) return null;
  let o; try { o = JSON.parse(unb64url(m[2])); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  const a = Array.isArray(o.a) ? o.a.filter((x) => typeof x === 'string' && ADDR.test(x)).slice(0, 10) : [];
  if (m[1] === 'dbbs1n') return a.length ? { type: 'peer', a } : null;
  if (m[1] === 'dbbs1b') return typeof o.b === 'string' && HEX64.test(o.b) ? { type: 'board', b: o.b, n: str(o.n, 60), a } : null;
  if (typeof o.k === 'string' && HEX64.test(o.k) && typeof o.o === 'string' && HEX64.test(o.o)) return { type: 'priv', k: o.k, o: o.o, n: str(o.n, 60), a };
  return null;
}
const myAddrs = () => (Net.addr ? [Net.addr] : []);
function boardCode(b) {
  const bi = boardInfo(b), pi = App.priv[b];
  return pi ? makeCode('dbbs1p_', { k: pi.k, o: pi.o, n: bi.name, a: myAddrs() }) : makeCode('dbbs1b_', { b, n: bi.name, a: myAddrs() });
}
async function joinBoard(b) {
  if (App.dropped.delete(b)) await saveApp('dropped');
  if (!App.joined.includes(b)) { App.joined.push(b); await saveApp('joined'); Tabs.kv(); }
  Rep.consider([...Store.ev.values()].filter((r) => r.b === b));
}
async function leaveBoard(b) {
  if (b === LOBBY) return;
  App.joined = App.joined.filter((x) => x !== b); await saveApp('joined'); Tabs.kv();
}
async function applyCode(code) {
  const c = typeof code === 'string' ? parseCode(code) : code; if (!c) return null;
  if (c.a && c.a.length) { Net.addPeers(c.a, 'manual'); for (const a of c.a) Net.hello(a); }
  if (c.type === 'board') {
    if (c.n && !Store.boards.has(c.b)) { App.hints[c.b] = { n: c.n }; await saveApp('hints'); }
    await joinBoard(c.b); return { go: '#/b/' + c.b };
  }
  if (c.type === 'priv') {
    const id = privBoardId(c.k, c.o);
    App.priv[id] = { k: c.k, o: c.o, n: c.n }; await saveApp('priv');
    Store.unlock(id); await joinBoard(id); return { go: '#/b/' + id };
  }
  return { peers: c.a.length };
}

/* Public snapshots are capped and prioritised: own content, board/mod metadata, joined boards
   (most recently active threads first), then everything else; muted, blocked and deleted content is left out. */
function packRecs(full, maxBytes) {
  if (full) return [...Store.ev.values()];
  const me = App.me.pk, joined = new Set(App.joined), recs = [];
  const act = (r) => { const root = r.k === 'post' ? r : Store.ev.get(r.p); return (root && Store.lastAct.get(root.id)) || r.t; };
  for (const r of Store.ev.values()) {
    if (r.ev.k === 'x' || App.blocked.has(r.a) || Guard.isMuted(r.a)) continue;
    if ((r.k === 'post' || r.k === 'reply') && isDeleted(r)) continue;
    const cls = r.a === me ? 0 : r.k === 'board' || r.k === 'mod' ? 1 : joined.has(r.b) ? 2 : r.k === 'profile' ? 3 : 4;
    recs.push({ r, cls, act: act(r) });
  }
  recs.sort((x, y) => x.cls - y.cls || y.act - x.act);
  const out = []; let sz = 0;
  for (const { r } of recs) { if (sz + r.sz > maxBytes) continue; out.push(r); sz += r.sz; }
  return out;
}
/* filled in by apps.js: packApps(full) → { apps?, appState? }, importApps(pack) → number of apps offered/restored */
const Hooks = { packApps: null, importApps: null, appsChanged: null };
async function buildPack({ full = false, blobs = false, apps = false, maxBlob = 30 * 1048576, maxEv = 8 * 1048576 } = {}) {
  const recs = packRecs(full, maxEv), events = recs.map((r) => r.ev);
  const pack = { format: 'dandelion-pack', v: 1, created: Date.now(), app: C.APP, events, peers: Net.sample(40), nodes: Net.nodes.filter((n) => n.src !== 'manual' && !n.fail).sort((a, b) => b.ok - a.ok).map((n) => n.u).slice(0, 30), full };
  if (blobs) {
    pack.blobs = {}; let tot = 0;
    outer: for (const r of recs) {
      if (r.ev.k === 'x' && !full) continue;
      for (const a of attsOf(r.c)) {
        if (pack.blobs[a.h]) continue;
        if (tot + a.s > maxBlob) break outer;
        const bytes = await Blobs.getBytes(a.h);
        if (bytes) { pack.blobs[a.h] = b64(bytes); tot += bytes.length; }
      }
    }
  }
  if (full) Object.assign(pack, { identity: { seed: App.me.seed }, priv: App.priv, joined: App.joined, hints: App.hints, settings: App.settings });
  if ((apps || full) && Hooks.packApps) Object.assign(pack, await Hooks.packApps(full));
  return pack;
}
async function importPack(pack, onProg) {
  if (!pack || pack.format !== 'dandelion-pack' || pack.v !== 1) throw new Error('format');
  const evs = Array.isArray(pack.events) ? pack.events : [];
  if (pack.full) {
    if (pack.priv && typeof pack.priv === 'object') for (const [b, v] of Object.entries(pack.priv)) if (HEX64.test(b) && v && HEX64.test(v.k) && HEX64.test(v.o) && privBoardId(v.k, v.o) === b) App.priv[b] = { k: v.k, o: v.o, n: str(v.n, 60) };
    if (Array.isArray(pack.joined)) for (const b of pack.joined) if (HEX64.test(b) && !App.joined.includes(b)) App.joined.push(b);
  }
  let added = 0;
  for (let i = 0; i < evs.length; i += 300) {
    added += (await Store.ingest(evs.slice(i, i + 300), null, { sol: true, force: !!pack.full })).length;
    onProg && onProg(i / Math.max(1, evs.length));
    await sleep(0);
  }
  if (pack.blobs && typeof pack.blobs === 'object') {
    for (const [h, d] of Object.entries(pack.blobs)) {
      if (!HEX64.test(h) || typeof d !== 'string' || (await Blobs.has(h))) continue;
      try { const bytes = unb64(d); if (bytes.length <= C.MAX_FILE + 64 && hex(sha256(bytes)) === h) await Blobs.put(h, bytes, 0); } catch { /* skip */ }
    }
  }
  if (Array.isArray(pack.peers)) Net.addPeers(pack.peers, 'pack');
  if (Array.isArray(pack.nodes)) Net.addNodes(pack.nodes, 'pack');
  if (pack.full) {
    await saveApp('priv'); for (const b of Object.keys(App.priv)) Store.unlock(b);
    await saveApp('joined');
    if (pack.hints && typeof pack.hints === 'object') { Object.assign(App.hints, pack.hints); await saveApp('hints'); }
    Tabs.kv();
  }
  const apps = Hooks.importApps ? await Hooks.importApps(pack).catch((e) => { log('apps import', e); return 0; }) : 0;
  UI.schedule();
  return { added, apps, total: evs.length, identity: pack.full && pack.identity && typeof pack.identity.seed === 'string' && HEX64.test(pack.identity.seed) ? pack.identity.seed : null };
}
async function importSnapshot() {
  const el = document.getElementById('dandelion-snapshot'); if (!el) return;
  const txt = (el.textContent || '').trim(); if (!txt || txt === '{}') return;
  const h = sha256hex(txt).slice(0, 16), done = await kvGet('snapImported', []);
  if (done.includes(h)) return;
  try {
    const pack = JSON.parse(txt); pack.full = false; delete pack.identity;
    const r = await importPack(pack);
    done.push(h); await kvSet('snapImported', done);
    toast(t('snapImported', { n: r.added }), 'ok');
  } catch (e) { log('snapshot', e); }
}
/* the file as it is shared: the static shell (§19) carrying the core that runs now */
function platformHtml() {
  const B = window.DL_BOOT;
  if (!B) return '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  if (B.src === 'embedded') return B.shell;
  const core = B.text.replace(/</g, '\\u003c'), spec = String(B.pkg.spec || ''), h = typeof Upd !== 'undefined' && Upd.cur ? Upd.cur.h : '';
  return B.shell.replace(/(<script[^>]*id="dandelion-core"[^>]*>)[\s\S]*?(<\/script>)/, (_, a, b) => a + core + b)
    .replace(/(<script[^>]*id="dandelion-spec"[^>]*>)[\s\S]*?(<\/script>)/, (_, a, b) => a + '\n' + spec + '\n' + b)
    .replace(/Build: [^\n]*/, () => 'Build: ' + B.pkg.version + ' core-sha256:' + h);
}
function exportSnapshotHtml(pack) {
  const json = JSON.stringify(pack).replace(/</g, '\\u003c');
  return platformHtml().replace(/(<script[^>]*id="dandelion-snapshot"[^>]*>)[\s\S]*?(<\/script>)/, (_, a, b) => a + json + b);
}
function download(name, data, type) {
  const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
