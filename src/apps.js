/* ---------- app platform runtime (§17) ---------- */
const AL = {
  DATA: 1 << 20, EVENT: 24000, CALLS: 3000, ROOM_MSG: 32000, ROOMS: 2, ROOM_MAX: 16, DEPTH: 3, PKG: 4 * 1048576,
  HIDE_MS: 120000, HIDE_ROOM_MS: 600000, PING_MS: 4000, HANG_MS: 20000, BEACON_MS: 15000, BEACON_TTL: 60000,
  KA_MS: 10000, ROOM_TIMEOUT: 35000,
};
const APP_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; worker-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
const APP_ALLOW = "camera 'none'; microphone 'none'; geolocation 'none'; usb 'none'; serial 'none'; hid 'none'; payment 'none'; display-capture 'none'; fullscreen 'none'";
const APP_THEME_VARS = ['bg', 'bg2', 'panel', 'panel2', 'line', 'line2', 'tx', 'tx2', 'tx3', 'ac', 'ac2', 'ok', 'warn', 'bad', 'info', 'r', 'r2', 'font', 'mono'];
const PATH_RE = /^[A-Za-z0-9/_.=&%-]{0,200}$/;
const plainData = (v, n) => { let s; try { s = JSON.stringify(v); } catch { throw new Error('badData'); } if (s === undefined) return null; if (s.length > n) throw new Error('tooBig'); return JSON.parse(s); };
const errMsg = (e) => String((e && e.message) || e).slice(0, 120);
const hostOf = (u) => { try { return new URL(u).host; } catch { return ''; } };
/* untrusted hint on a .dapp attachment (§4.1): which app and version it claims to be, and its name until downloaded */
const appHint = (a) => {
  const x = a && a.app;
  return x && typeof x === 'object' && typeof x.k === 'string' && APP_KEY.test(x.k) && typeof x.v === 'string' && SEMVER.test(x.v) && (!x.p || (typeof x.p === 'string' && APP_KEY.test(x.p)))
    ? { key: x.k, version: x.v, parent: x.p || '', title: locMap(x.t, 60), desc: locMap(x.d, 160), icon: str(x.i, 8),
      inherits: Array.isArray(x.f) ? x.f.filter((k) => typeof k === 'string' && APP_KEY.test(k)).slice(0, 8) : [] } : null;
};

function appDoc(html) {
  const head = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${APP_CSP}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><script>${APP_SDK}<\/script></head>`;
  return head + html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, '');
}

const Apps = {
  reg: {}, removed: new Set(), offers: [], builtins: new Map(), inst: null, dataC: new Map(), pkgC: new Map(), seq: 0,
  paused: null, hideT: 0, evT: 0, meta: new Map(), metaVer: 0, metaT: 0, _disc: null, tok: 0,
  async init() {
    this.reg = await kvGet('apps', {});
    this.removed = new Set(await kvGet('appsRemoved', []));
    this.offers = await kvGet('appOffers', []);
    try { this.meta = new Map((await kvGet('appMeta', [])).slice(-500)); } catch { this.meta = new Map(); }
    this.refreshScopes();
    Store.onApp = (r) => this.onEvent(r);
    Hooks.packApps = (full) => this.packApps(full);
    Hooks.importApps = (pack) => this.importApps(pack);
    Hooks.appsChanged = () => this.reload();
    await this.installBuiltins().catch((e) => log('builtins', e));
    document.addEventListener('visibilitychange', () => this.onVis());
    addEventListener('pagehide', () => { this.unmount(); Rooms.closeAll(); });
  },
  refreshScopes() {
    App.appScopes = new Set(Object.values(this.reg).filter((r) => r.enabled !== false).map((r) => appScope(r.key)));
  },
  async save() { this.refreshScopes(); await kvSet('apps', this.reg); Tabs.send({ t: 'apps' }); },
  async reload() {
    this.reg = await kvGet('apps', {}); this.removed = new Set(await kvGet('appsRemoved', [])); this.offers = await kvGet('appOffers', []);
    this.refreshScopes(); this.pkgC.clear(); this.dataC.clear();
    if (this.inst && !this.chainOk(this.inst.chain)) this.unmount();
    UI.schedule();
  },
  /* lineage (§17.1): a package lists in `inherits` the apps whose data it can import. Importing copies;
     the source app and its data stay as they are, and both apps keep running side by side. */
  importable(p) { const own = appKeyOf(p.name, p.pub); return (Array.isArray(p.inherits) ? p.inherits : []).filter((k) => k !== own && this.reg[k]); },
  async importData(key, from) {
    const r = this.reg[key]; if (!r || !this.reg[from] || !(r.inherits || []).includes(from)) throw new Error('notInherit');
    const d = await kvGet('appdata:' + from, null);
    await kvSet('appdata:' + key, d ? JSON.parse(JSON.stringify(d)) : {}); this.dataC.delete(key);
    r.imported = { from, at: Date.now() }; await this.save();
    if (this.inst && this.inst.chain.includes(key)) this.restart();
  },
  /* every package we know of: installed, waiting in offers, or seen in posts */
  known() {
    const disc = this.discovered();
    if (this._known && this._known.disc === disc && this._known.offers === this.offers) return this._known.out;
    const out = new Map();
    for (const d of disc) if (d.info) out.set(d.info.key, { info: d.info, disc: d });
    for (const o of this.offers) out.set(o.key, Object.assign(out.get(o.key) || {}, { info: o, offer: o }));
    for (const r of Object.values(this.reg)) out.set(r.key, Object.assign(out.get(r.key) || {}, { info: r, inst: r }));
    this._known = { disc, offers: this.offers, out };
    return out;
  },
  /* apps of the same lineage as `key`: what it inherits from, what inherits from it, and others inheriting the same source */
  related(key) {
    const all = this.known(), me = all.get(key), ups = new Set((me && me.info.inherits) || []), out = new Map();
    for (const k of ups) out.set(k, Object.assign({ key: k, rel: 'from' }, all.get(k)));
    for (const [k, x] of all) {
      if (k === key || out.has(k)) continue;
      const inh = x.info.inherits || [];
      if (inh.includes(key)) out.set(k, Object.assign({ key: k, rel: 'to' }, x));
      else if (inh.some((u) => ups.has(u))) out.set(k, Object.assign({ key: k, rel: 'sib' }, x));
    }
    return [...out.values()].slice(0, 24);
  },
  list() { return Object.values(this.reg).sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || a.installed - b.installed); },
  top() { return this.list().filter((r) => !r.parent && r.enabled !== false); },
  children(key) { return this.list().filter((r) => r.parent === key && r.enabled !== false); },
  descendants(key) { const out = []; const walk = (k) => { for (const c of this.list()) if (c.parent === k && !out.includes(c)) { out.push(c); walk(c.key); } }; walk(key); return out; },
  title(r) { return locText(r.title, 60) || r.name; },
  chainOk(chain) {
    if (!chain.length || chain.length > AL.DEPTH) return false;
    for (let i = 0; i < chain.length; i++) {
      const r = this.reg[chain[i]]; if (!r || r.enabled === false) return false;
      if ((r.parent || '') !== (i ? chain[i - 1] : '')) return false;
    }
    return true;
  },
  chainOf(key) { const out = []; let r = this.reg[key]; while (r && out.length <= AL.DEPTH) { out.unshift(r.key); r = r.parent ? this.reg[r.parent] : null; } return out; },
  /* permissions a child may use are capped by what its parent's slot allows */
  effective(key) {
    const r = this.reg[key]; if (!r) return new Set();
    let g = new Set((r.grants || []).filter((x) => r.permissions.includes(x)));
    if (r.parent) {
      const p = this.reg[r.parent], slot = p && p.slots && p.slots[r.slot];
      if (!slot) return new Set();
      g = new Set([...g].filter((x) => slot.allow.includes(x)));
    }
    return g;
  },

  /* ----- packages ----- */
  async parse(input) {
    let p;
    try {
      if (input instanceof Uint8Array) { if (input.length > AL.PKG) throw new Error('tooBig'); input = td.decode(input); }
      p = typeof input === 'string' ? JSON.parse(input) : input;
    } catch (e) { throw new Error(e.message === 'tooBig' ? 'tooBig' : 'badPackage'); }
    return verifyPackage(p);
  },
  metaOf(p) { return { key: appKeyOf(p.name, p.pub), name: p.name, pub: p.pub, version: p.version, title: p.title || p.name, desc: p.desc || '', icon: p.icon || '🧩', parent: p.parent || '', inherits: Array.isArray(p.inherits) ? p.inherits.slice(0, 8) : [], slot: p.slot || '', slots: p.slots || null, modes: p.modes && typeof p.modes === 'object' ? p.modes : null, permissions: [...p.permissions], size: 0 }; },
  async pkg(key) {
    if (this.pkgC.has(key)) return this.pkgC.get(key);
    const r = this.reg[key]; if (!r) throw new Error('notInstalled');
    const b = await Blobs.getBytes(r.h); if (!b) throw new Error('pkgMissing');
    const p = await this.parse(b);
    if (appKeyOf(p.name, p.pub) !== key) throw new Error('badPackage');
    this.pkgC.clear(); this.pkgC.set(key, p);
    return p;
  },
  /* packages from the web (§17.2): https only (plain http just for localhost); GitHub page links map to the raw file, jsDelivr as a mirror */
  srcUrls(u) {
    let x; try { x = new URL(String(u).trim()); } catch { throw new Error('badUrl'); }
    if (!(x.protocol === 'https:' || (x.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(x.hostname))) || x.username || x.password) throw new Error('badUrl');
    x.hash = '';
    let m = x.hostname === 'github.com' && x.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/([^/]+)\/(.+)$/);
    if (m) return [`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}/${m[4]}`, `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`];
    m = x.hostname === 'raw.githubusercontent.com' && !x.search && x.pathname.match(/^\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
    if (m && m[3] !== 'refs') return [x.href, `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`];
    return [x.href];
  },
  async fetchUrl(u, onProg) {
    let bytes = null, err = 'fetchFail';
    for (const url of this.srcUrls(u)) {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 45000);
      try {
        const r = await fetch(url, { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac.signal });
        if (!r.ok) { err = 'http' + r.status; continue; }
        const len = +r.headers.get('content-length') || 0;
        if (len > AL.PKG) throw new Error('tooBig');
        const rd = r.body.getReader(), parts = []; let n = 0;
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          n += value.length; if (n > AL.PKG) { ac.abort(); throw new Error('tooBig'); }
          parts.push(value); if (onProg && len) onProg(n / len);
        }
        bytes = new Uint8Array(n); let o = 0; for (const p of parts) { bytes.set(p, o); o += p.length; }
        break;
      } catch (e) { if (e.message === 'tooBig') throw e; err = e.name === 'AbortError' ? 'timeout' : 'fetchFail'; } finally { clearTimeout(tm); }
    }
    if (!bytes) throw new Error(err);
    return this.parse(bytes);
  },
  /* re-fetch an app's source URL; a newer package becomes an offer the user confirms (Apps.offers) */
  async checkSrc(key) {
    const r = this.reg[key]; if (!r || !r.src) return null;
    const p = await this.fetchUrl(r.src);
    if (appKeyOf(p.name, p.pub) !== key) throw new Error('srcOther');
    r.srcAt = Date.now(); await this.save();
    if (cmpVer(p.version, r.version) <= 0) return null;
    if (!this.offers.some((o) => o.key === key && o.version === p.version)) await this.addOffer(p, r.src);
    return p;
  },
  async checkSources(force) {
    let n = 0;
    for (const r of this.list()) {
      if (!r.src || (!force && Date.now() - (r.srcAt || 0) < 86400000)) continue;
      try { if (await this.checkSrc(r.key)) n++; } catch (e) { log('app source', r.key, errMsg(e)); }
    }
    if (n) Tabs.send({ t: 'apps' });
    return n;
  },
  async addOffer(p, src) {
    const key = appKeyOf(p.name, p.pub), bytes = utf8(JSON.stringify(p)), h = hex(sha256(bytes));
    await Blobs.put(h, bytes, 1);
    const old = this.offers.find((o) => o.key === key); if (old && old.h !== h) await this.unpin(old.h);
    this.offers = this.offers.filter((o) => o.key !== key);
    this.offers.push(Object.assign(this.metaOf(p), { h, size: bytes.length, at: Date.now() }, src ? { src } : null));
    if (this.offers.length > 50) { for (const o of this.offers.splice(0, this.offers.length - 50)) await this.unpin(o.h); }
    await kvSet('appOffers', this.offers);
  },
  async pkgBytes(key) { const r = this.reg[key]; return r ? Blobs.getBytes(r.h) : null; },
  async unpin(h) {
    if (!h || Object.values(this.reg).some((r) => r.h === h || (r.prev && r.prev.h === h))) return;
    const m = await DB.get('bmeta', h); if (m && m.pin) { m.pin = 0; await DB.put('bmeta', m); }
  },
  async install(p, grants, opt = {}) {
    const key = appKeyOf(p.name, p.pub), old = this.reg[key];
    if (p.parent && !this.reg[p.parent]) throw new Error('needParent');
    if (p.parent && this.chainOf(p.parent).length >= AL.DEPTH) throw new Error('tooDeep');
    const bytes = utf8(JSON.stringify(p)), h = hex(sha256(bytes));
    await Blobs.put(h, bytes, 1);
    const m = this.metaOf(p);
    this.reg[key] = Object.assign(m, {
      size: bytes.length, h, grants: (grants || []).filter((x) => p.permissions.includes(x)),
      prev: old && old.h !== h ? { version: old.version, h: old.h } : old ? old.prev : null,
      builtin: !!(opt.builtin || (old && old.builtin && opt.builtin !== false)), enabled: true,
      installed: old ? old.installed : Date.now(), updated: Date.now(),
      src: opt.src !== undefined ? opt.src : (old && old.src) || '', srcAt: opt.src ? Date.now() : (old && old.srcAt) || 0,
      imported: (old && old.imported) || null,
    });
    if (old && old.prev && old.prev.h !== h && (!this.reg[key].prev || this.reg[key].prev.h !== old.prev.h)) await this.unpin(old.prev.h);
    if (this.removed.delete(key)) await kvSet('appsRemoved', [...this.removed]);
    this.offers = this.offers.filter((o) => o.key !== key); await kvSet('appOffers', this.offers);
    this.pkgC.delete(key);
    await this.save();
    if (this.inst && this.inst.chain.includes(key)) this.restart();
    else if (this.inst && this.inst.key === m.parent) this.post(this.inst, 'children', {});
    return this.reg[key];
  },
  async rollback(key) {
    const r = this.reg[key]; if (!r || !r.prev) throw new Error('noPrev');
    const b = await Blobs.getBytes(r.prev.h); if (!b) throw new Error('pkgMissing');
    const p = await this.parse(b);
    return this.install(p, r.grants);
  },
  async setGrants(key, grants) {
    const r = this.reg[key]; if (!r) return;
    r.grants = grants.filter((x) => r.permissions.includes(x)); await this.save();
    if (this.inst && this.inst.chain.includes(key)) this.restart();
  },
  async uninstall(key, keepData) {
    const r = this.reg[key]; if (!r) return;
    for (const c of this.descendants(key).reverse()) await this.uninstall(c.key, keepData);
    if (this.inst && this.inst.chain.includes(key)) this.unmount();
    delete this.reg[key];
    await this.unpin(r.h); if (r.prev) await this.unpin(r.prev.h);
    if (!keepData) { await DB.del('kv', 'appdata:' + key); this.dataC.delete(key); }
    if (r.builtin) { this.removed.add(key); await kvSet('appsRemoved', [...this.removed]); }
    this.pkgC.delete(key);
    await this.save();
    if (this.inst && this.inst.key === r.parent) this.post(this.inst, 'children', {});
    App.dropped.add(appScope(key)); Store.enforce();
  },
  async installBuiltins() {
    let list = window.DL_BOOT ? [...DL_BOOT.pkg.apps] : null;
    if (!list) { const el = document.getElementById('dandelion-apps'); if (!el) return; try { list = JSON.parse(el.textContent || '[]'); } catch { return; } }
    if (!Array.isArray(list)) return;
    list.sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
    const keyOf = new Map(list.map((p) => [p.name, appKeyOf(p.name, p.pub)]));
    for (const raw of list) {
      try {
        const p = await this.parse(raw), key = appKeyOf(p.name, p.pub);
        this.builtins.set(key, p);
        if (p.parent && ![...keyOf.values()].includes(p.parent)) continue;
        if (this.removed.has(key)) continue;
        const ex = this.reg[key];
        if (ex && cmpVer(p.version, ex.version) <= 0) continue;
        const grants = ex ? [...new Set([...ex.grants, ...p.permissions.filter((x) => !ex.permissions.includes(x))])] : p.permissions;
        await this.install(p, grants, { builtin: true });
      } catch (e) { log('builtin', raw && raw.name, e); }
    }
  },

  /* ----- export / import (§17.9) ----- */
  async packApps(full) {
    const apps = [];
    for (const r of this.list()) {
      if (!full && r.builtin) continue;
      const b = await this.pkgBytes(r.key); if (b) apps.push(JSON.parse(td.decode(b)));
    }
    const out = { apps };
    if (full) {
      const state = {};
      for (const r of this.list()) state[r.key] = { grants: r.grants, enabled: r.enabled !== false, data: await kvGet('appdata:' + r.key, null) };
      out.appState = { reg: state, removed: [...this.removed] };
    }
    return out;
  },
  async importApps(pack) {
    if (!Array.isArray(pack.apps) || !pack.apps.length) return 0;
    const st = pack.full && pack.appState && typeof pack.appState === 'object' ? pack.appState : null;
    const ps = [];
    for (const raw of pack.apps.slice(0, 100)) { try { ps.push(await this.parse(raw)); } catch { /* skip bad package */ } }
    ps.sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
    let n = 0;
    for (const p of ps) {
      const key = appKeyOf(p.name, p.pub), ex = this.reg[key];
      if (st && st.reg && st.reg[key]) {
        if (ex && cmpVer(p.version, ex.version) < 0) continue;
        try {
          const s = st.reg[key];
          await this.install(p, Array.isArray(s.grants) ? s.grants : []);
          if (s.data && typeof s.data === 'object' && JSON.stringify(s.data).length <= AL.DATA) await kvSet('appdata:' + key, s.data);
          n++;
        } catch (e) { log('restore app', key, e); }
      } else if (!ex || cmpVer(p.version, ex.version) > 0) {
        const bytes = utf8(JSON.stringify(p)), h = hex(sha256(bytes));
        await Blobs.put(h, bytes, 1);
        this.offers = this.offers.filter((o) => o.key !== key);
        this.offers.push(Object.assign(this.metaOf(p), { h, size: bytes.length, at: Date.now() }));
        n++;
      }
    }
    if (this.offers.length > 50) { for (const o of this.offers.splice(0, this.offers.length - 50)) await this.unpin(o.h); }
    await kvSet('appOffers', this.offers);
    if (st && Array.isArray(st.removed)) { for (const k of st.removed) if (typeof k === 'string' && APP_KEY.test(k)) this.removed.add(k); await kvSet('appsRemoved', [...this.removed]); }
    Tabs.send({ t: 'apps' });
    return n;
  },
  async dropOffer(key) {
    const o = this.offers.find((x) => x.key === key); this.offers = this.offers.filter((x) => x.key !== key);
    await kvSet('appOffers', this.offers); if (o) await this.unpin(o.h);
  },
  /* .dapp attachments in posts we hold (§17.2): one entry per app key, the highest version wins.
     The key and version come from the package once downloaded, else from the attachment's hint. */
  discovered() {
    const ck = Store.ver + ':' + this.metaVer + ':' + Blobs.miss.size + ':' + Object.values(this.reg).map((r) => r.h).join();
    if (this._disc && this._disc.v === ck) return this._disc.list;
    const byH = new Map(Object.values(this.reg).map((r) => [r.h, r])), best = new Map();
    for (const r of Store.ev.values()) {
      if ((r.k !== 'post' && r.k !== 'reply') || !r.c || isDeleted(r) || App.blocked.has(r.a) || Guard.isMuted(r.a)) continue;
      for (const a of attsOf(r.c)) {
        if (!isAppAtt(a)) continue;
        const m = this.meta.get(a.h) || (byH.has(a.h) ? this.metaOf2(byH.get(a.h)) : null), hint = m ? null : appHint(a), info = m || hint;
        const k = info ? info.key : 'h:' + a.h, cur = best.get(k);
        if (!cur || (info && cmpVer(info.version, cur.info.version) > 0) || ((!info || cmpVer(info.version, cur.info.version) === 0) && r.t > cur.r.t)) best.set(k, { a, r, m, hint, info });
      }
    }
    const list = [...best.values()].sort((x, y) => (Blobs.missed(x.a.h) - Blobs.missed(y.a.h)) || y.r.t - x.r.t).slice(0, 300);
    this._disc = { v: ck, list };
    return list;
  },
  metaOf2(r) { return { key: r.key, name: r.name, pub: r.pub, version: r.version, title: r.title, desc: r.desc, icon: r.icon, parent: r.parent, inherits: r.inherits || [], size: r.size }; },
  /* status of a discovered entry: 'new', 'kin' (same lineage as an installed app), 'update', 'installed' or 'old' */
  discState(d) {
    if (!d.info) return 'new';
    const ex = this.reg[d.info.key]; if (!ex) return this.kinOf(d.info).length ? 'kin' : 'new';
    const c = cmpVer(d.info.version, ex.version); return c > 0 ? 'update' : c === 0 ? 'installed' : 'old';
  },
  /* installed apps that `info` inherits from, or that inherit from it */
  kinOf(info) { return Object.values(this.reg).filter((r) => r.key !== info.key && ((info.inherits || []).includes(r.key) || (r.inherits || []).includes(info.key))); },
  updates() { return this.discovered().filter((d) => this.discState(d) === 'update'); },
  /* the same app version is often attached to several posts; when no peer holds one, any other will do */
  alts(rec, a) {
    const info = this.meta.get(a.h) || appHint(a), out = []; if (!info) return out;
    for (const r of Store.ev.values()) {
      if ((r.k !== 'post' && r.k !== 'reply') || !r.c || isDeleted(r) || App.blocked.has(r.a) || Guard.isMuted(r.a)) continue;
      for (const x of attsOf(r.c)) {
        if (!isAppAtt(x) || (r.id === rec.id && x.h === a.h)) continue;
        const i = this.meta.get(x.h) || appHint(x);
        if (i && i.key === info.key && i.version === info.version && !out.some((o) => o.a.h === x.h && o.r.b === r.b)) out.push({ r, a: x });
      }
    }
    return out.sort((x, y) => y.r.t - x.r.t).slice(0, 6);
  },
  async fetchAtt(rec, a, onProg) {
    const bytes = await Blobs.plain(a, rec.b, Blobs.hintsOf(rec, a), onProg);
    const p = await this.parse(bytes);
    const m = this.metaOf(p); m.size = bytes.length;
    this.meta.set(a.h, m); if (this.meta.size > 500) this.meta.delete(this.meta.keys().next().value);
    this.metaVer++; clearTimeout(this.metaT); this.metaT = setTimeout(() => kvSet('appMeta', [...this.meta]), 2000);
    return p;
  },

  /* ----- running instance (one at a time) ----- */
  info(inst) {
    const r = this.reg[inst.key], cs = getComputedStyle(document.documentElement), colors = {};
    for (const v of APP_THEME_VARS) colors[v] = cs.getPropertyValue('--' + v).trim();
    return {
      key: r.key, name: r.name, title: this.title(r), version: r.version, parent: r.parent, api: APP_API, platform: C.APP,
      locale: App.lang, theme: document.documentElement.dataset.theme || 'dark', colors, path: inst.path,
      grants: [...inst.grants], relay: Net.relay,
    };
  },
  async mount(el, chain, path) {
    const ck = chain.join('/');
    if (this.inst && this.inst.ck === ck && this.inst.el === el && el.contains(this.inst.frame)) {
      if (path !== this.inst.path) { this.inst.path = path; this.post(this.inst, 'route', { path }); }
      return this.inst;
    }
    this.unmount();
    if (!this.chainOk(chain)) throw new Error('notInstalled');
    const tok = this.tok, key = chain[chain.length - 1], p = await this.pkg(key);
    if (tok !== this.tok || !document.contains(el)) return null;
    const inst = { id: ++this.seq, key, chain, ck, path, el, grants: this.effective(key), alive: true, port: null, frame: null, rooms: new Set(), started: Date.now(), calls: 0, waiting: false, pingAt: 0, title: '' };
    const f = document.createElement('iframe');
    f.className = 'appframe'; f.setAttribute('sandbox', 'allow-scripts'); f.setAttribute('referrerpolicy', 'no-referrer'); f.setAttribute('allow', APP_ALLOW);
    f.title = this.title(this.reg[key]);
    let loads = 0;
    f.addEventListener('load', () => {
      if (!inst.alive) return;
      if (++loads > 1) { this.kill(inst, 'appNavigated'); return; }
      const ch = new MessageChannel();
      inst.port = ch.port1;
      ch.port1.onmessage = (e) => this.onPort(inst, e.data);
      f.contentWindow.postMessage({ t: 'dapp-init', info: this.info(inst) }, '*', [ch.port2]);
    });
    f.srcdoc = appDoc(p.html);
    el.textContent = ''; el.appendChild(f);
    inst.frame = f; this.inst = inst;
    Rooms.attach(inst);
    inst.wd = setInterval(() => {
      if (!inst.alive || !inst.port) return;
      const now = Date.now();
      if (inst.waiting && now - inst.pingAt > AL.HANG_MS) { this.kill(inst, 'appHung'); return; }
      if (!inst.waiting) { inst.waiting = true; inst.pingAt = now; inst.port.postMessage({ ev: 'ping', n: now }); }
    }, AL.PING_MS);
    return inst;
  },
  unmount() {
    this.tok++;
    const inst = this.inst; if (!inst) return;
    this.inst = null; inst.alive = false;
    clearInterval(inst.wd); clearTimeout(this.evT); clearTimeout(this.hideT); this.evT = 0;
    Rooms.release(inst);
    try { if (inst.port) { inst.port.onmessage = null; inst.port.close(); } } catch { /* closed */ }
    if (inst.frame) { inst.frame.srcdoc = ''; inst.frame.remove(); }
    Gov.bk.delete('app:' + inst.id);
    UI.appStopped && UI.appStopped(inst);
  },
  restart() { const i = this.inst; if (!i) return; const { el, chain, path } = i; this.unmount(); this.mount(el, chain, path).catch((e) => UI.appError(el, errMsg(e))); },
  kill(inst, why) { if (this.inst !== inst) return; const el = inst.el; this.unmount(); UI.appError(el, why); },
  post(inst, ev, d) { if (inst && inst.alive && inst.port) try { inst.port.postMessage({ ev, d }); } catch (e) { log('post', e); } },
  onVis() {
    const inst = this.inst; if (!inst) return;
    this.post(inst, 'visibility', { hidden: document.hidden });
    clearTimeout(this.hideT);
    if (document.hidden) {
      this.hideT = setTimeout(() => { if (document.hidden && this.inst === inst) { this.paused = location.hash; this.unmount(); } }, inst.rooms.size ? AL.HIDE_ROOM_MS : AL.HIDE_MS);
    }
  },
  resumeIfPaused() { if (this.paused && !document.hidden) { this.paused = null; return true; } return false; },
  themeChanged() { const i = this.inst; if (i) this.post(i, 'theme', this.info(i)); },
  onEvent(rec) {
    const i = this.inst; if (!i || rec.b !== appScope(i.key) || this.evT) return;
    this.evT = setTimeout(() => { this.evT = 0; this.post(i, 'events', {}); }, 800);
  },
  onPort(inst, d) {
    if (!inst.alive || !d || typeof d !== 'object') return;
    if (d.pong !== undefined) { inst.waiting = false; return; }
    if (!Number.isSafeInteger(d.id) || typeof d.m !== 'string') return;
    const reply = (o) => {
      if (!inst.alive || !inst.port) return;
      try { inst.port.postMessage(Object.assign({ id: d.id }, o)); } catch { try { inst.port.postMessage({ id: d.id, e: 'badData' }); } catch { /* closed */ } }
    };
    inst.calls++;
    if (!Gov.take('app:' + inst.id, AL.CALLS)) return reply({ e: 'rate' });
    this.api(inst, d.m, d.p && typeof d.p === 'object' ? d.p : {}).then((r) => reply({ r: r === undefined ? null : r }), (e) => reply({ e: errMsg(e) }));
  },
  async data(key) { if (!this.dataC.has(key)) this.dataC.set(key, (await kvGet('appdata:' + key, null)) || {}); return this.dataC.get(key); },
  async api(inst, m, p) {
    const need = (x) => { if (!inst.grants.has(x)) throw new Error('denied:' + x); };
    const r = this.reg[inst.key]; if (!r) throw new Error('notInstalled');
    const k = typeof p.k === 'string' ? p.k.slice(0, 128) : '';
    switch (m) {
      case 'app.info': return this.info(inst);
      case 'ui.toast': toast(this.title(r) + ': ' + str(p.text, 200), ['ok', 'bad'].includes(p.kind) ? p.kind : ''); return true;
      case 'ui.title': inst.title = str(p.text, 80); UI.renderAppBar(); return true;
      case 'ui.route': {
        const path = str(p.path, 200); if (!PATH_RE.test(path)) throw new Error('badPath');
        inst.path = path; history.replaceState(null, '', '#/a/' + inst.ck + (path ? ':' + path : '')); UI.v.path = path; return true;
      }
      case 'storage.get': need('storage'); { const v = (await this.data(inst.key))[k]; return v === undefined ? null : v; }
      case 'storage.keys': need('storage'); return Object.keys(await this.data(inst.key));
      case 'storage.set': case 'storage.del': {
        need('storage'); if (!k) throw new Error('badKey');
        const d = { ...(await this.data(inst.key)) };
        if (m === 'storage.del' || p.v === null || p.v === undefined) delete d[k]; else d[k] = plainData(p.v, AL.DATA);
        if (JSON.stringify(d).length > AL.DATA) throw new Error('quota');
        this.dataC.set(inst.key, d); await kvSet('appdata:' + inst.key, d); return true;
      }
      case 'identity.me': need('identity'); return { pk: App.me.pk, name: nameOf(App.me.pk) };
      case 'users.info': {
        const pks = Array.isArray(p.pks) ? p.pks.filter((x) => typeof x === 'string' && HEX64.test(x)).slice(0, 200) : [], out = {};
        for (const pk of pks) { out[pk] = { name: nameOf(pk) }; if (inst.grants.has('social')) out[pk].tier = App.blocked.has(pk) ? 'blocked' : Guard.tier(pk, ''); }
        return out;
      }
      case 'events.publish': {
        need('publish');
        const type = str(p.type, 24); if (!/^[a-z0-9_-]{1,24}$/.test(type)) throw new Error('badType');
        const c = { app: inst.key, type, d: plainData(p.d ?? null, AL.EVENT) };
        try { if (canon(c).length > AL.EVENT) throw new Error('tooBig'); } catch (e) { throw new Error(e.message === 'tooBig' ? 'tooBig' : 'nonInteger'); }
        if (!appEvOk({ k: 'app', c })) throw new Error('rejected');
        if (!Gov.take('apppub:' + inst.key, 30)) throw new Error('rate');
        const ev = await publish('app', appScope(inst.key), '', c);
        return ev.id;
      }
      case 'events.query': {
        const type = str(p.type, 24), since = Number.isSafeInteger(p.since) ? p.since : 0, lim = Math.min(1000, Number.isSafeInteger(p.limit) ? p.limit : 200);
        const by = typeof p.author === 'string' && HEX64.test(p.author) ? p.author : null;
        const out = [];
        for (const id of Store.appEv.get(appScope(inst.key)) || []) {
          const e = Store.ev.get(id);
          if (!e || e.c.app !== inst.key || (type && e.c.type !== type) || e.t < since || (by && e.a !== by) || App.blocked.has(e.a) || Guard.isMuted(e.a)) continue;
          out.push({ id: e.id, a: e.a, t: e.t, type: e.c.type, d: e.c.d });
        }
        return out.sort((x, y) => y.t - x.t).slice(0, lim);
      }
      case 'attest.sign': {
        need('sign');
        let dg; try { dg = attestDigest(inst.key, plainData(p.stmt, AL.EVENT)); } catch { throw new Error('nonInteger'); }
        if (!Gov.take('appsig:' + inst.key, 60)) throw new Error('rate');
        return { pk: App.me.pk, sig: hex(nacl.sign.detached(dg, App.me.sk)) };
      }
      case 'attest.verify': {
        const items = Array.isArray(p.items) ? p.items.slice(0, 500) : [];
        if (!Gov.take('appcpu', 3000, items.length)) throw new Error('rate');
        return Promise.all(items.map(async (it) => {
          try { return !!it && HEX64.test(it.pk) && HEX128.test(it.sig) && (await Cx.verify(attestDigest(inst.key, it.stmt), it.sig, it.pk)); } catch { return false; }
        }));
      }
      case 'crypto.hash': try { return sha256hex(canon(p.v)); } catch { throw new Error('nonInteger'); }
      case 'rooms.create': need('rooms'); return Rooms.create(inst, p);
      case 'rooms.list': need('rooms'); return Rooms.list(inst);
      case 'rooms.join': need('rooms'); return Rooms.join(inst, p);
      case 'rooms.send': need('rooms'); return Rooms.send(inst, p);
      case 'rooms.leave': need('rooms'); return Rooms.leave(inst, p);
      case 'table.get': return Rooms.tView(inst);
      case 'table.list': need('rooms'); { const o = tableOwner(inst.key); return o ? Rooms.beaconList(o).filter((b) => b.tb) : []; }
      case 'table.refresh': need('rooms'); { const o = tableOwner(inst.key); if (!o) throw new Error('noTable'); return Rooms.query(o); }
      case 'table.create': need('rooms'); return Rooms.tCreate(inst, p);
      case 'table.join': need('rooms'); { const c = p.code ? Rooms.parseCode(p.code) : { room: p.room, host: p.host, pass: p.pass }; if (!c) throw new Error('badCode'); return Rooms.tJoin(inst, c); }
      case 'table.leave': { const r = Rooms.table(); if (r && inst.chain.includes(r.app)) Rooms.close(r.id); return true; }
      case 'table.send': need('rooms'); return Rooms.tSend(inst, p);
      case 'table.seat': {
        need('rooms'); const r = Rooms.tOf(inst); if (!r) throw new Error('noTable');
        const a = str(p.a, 12); if (!['sit', 'stand', 'ready'].includes(a)) throw new Error('badAction');
        return Rooms.tCtl(r, App.me.pk, { a, s: p.s, on: !!p.on });
      }
      case 'table.begin': need('rooms'); return Rooms.tBegin(inst);
      case 'table.end': need('rooms'); return Rooms.tEnd(inst, p);
      case 'table.agree': need('rooms'); return Rooms.tAgree(inst, p);
      case 'table.stash': need('rooms'); return Rooms.stash(inst, p);
      case 'crypto.ecPoints': {
        const n = Number.isSafeInteger(p.n) ? p.n : 0, label = str(p.label, 80);
        if (n < 1 || n > 512 || !label) throw new Error('badData');
        if (!Gov.take('appec:' + inst.key, 60000, n)) throw new Error('rate');
        return Ec.points(label, n);
      }
      case 'crypto.ecMul': case 'crypto.ecMulEach': {
        const pts = Array.isArray(p.pts) ? p.pts : [];
        if (!pts.length || pts.length > 512) throw new Error('badData');
        if (!Gov.take('appec:' + inst.key, 60000, pts.length)) throw new Error('rate');
        return m === 'crypto.ecMul' ? Ec.mul(pts, str(p.k, 64)) : Ec.mulEach(pts, Array.isArray(p.ks) ? p.ks.map((x) => str(x, 64)) : []);
      }
      case 'children.list': need('children'); return this.children(inst.key).map((c) => ({ key: c.key, name: c.name, title: this.title(c), desc: locText(c.desc, 300), icon: c.icon, version: c.version, slot: c.slot, modes: Object.fromEntries(Object.entries(modesOf(c)).map(([k, v]) => [k, { ...v, title: locText(v.title, 40), desc: locText(v.desc, 200) }])) }));
      case 'children.open': {
        need('children');
        const c = this.reg[p.key]; if (!c || c.parent !== inst.key || c.enabled === false) throw new Error('notFound');
        const path = str(p.path, 200); if (!PATH_RE.test(path)) throw new Error('badPath');
        location.hash = '#/a/' + inst.ck + '/' + c.key + (path ? ':' + path : ''); return true;
      }
      case 'platform.openApps': location.hash = '#/apps'; return true;
      case 'ui.openUser': { const pk = str(p.pk, 64); if (!HEX64.test(pk)) throw new Error('badData'); location.hash = '#/u/' + pk; return true; }
      default: throw new Error('unknown');
    }
  },
  resources() {
    const i = this.inst;
    return {
      running: i ? { key: i.key, title: this.title(this.reg[i.key] || { name: i.key }), since: i.started, calls: i.calls, rooms: i.rooms.size } : null,
      rooms: Rooms.own.size + Rooms.mem.size, beacons: Rooms.nBeacons(), pkgCache: this.pkgC.size, dataCache: this.dataC.size,
      voice: typeof Voice !== 'undefined' && Voice.on ? (Voice.mic ? 'mic' : 'listen') : '',
    };
  },
};
