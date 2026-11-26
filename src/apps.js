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

function appDoc(html) {
  const head = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${APP_CSP}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><script>${APP_SDK}<\/script></head>`;
  return head + html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, '');
}

const Apps = {
  reg: {}, removed: new Set(), offers: [], builtins: new Map(), inst: null, dataC: new Map(), pkgC: new Map(), seq: 0,
  paused: null, hideT: 0, evT: 0, meta: new Map(), tok: 0,
  async init() {
    this.reg = await kvGet('apps', {});
    this.removed = new Set(await kvGet('appsRemoved', []));
    this.offers = await kvGet('appOffers', []);
    this.refreshScopes();
    Store.onApp = (r) => this.onEvent(r);
    Hooks.packApps = (full) => this.packApps(full);
    Hooks.importApps = (pack) => this.importApps(pack);
    Hooks.appsChanged = () => this.reload();
    await this.installBuiltins().catch((e) => log('builtins', e));
    document.addEventListener('visibilitychange', () => this.onVis());
    addEventListener('pagehide', () => this.unmount());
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
  metaOf(p) { return { key: appKeyOf(p.name, p.pub), name: p.name, pub: p.pub, version: p.version, title: p.title || p.name, desc: p.desc || '', icon: p.icon || '🧩', parent: p.parent || '', slot: p.slot || '', slots: p.slots || null, permissions: [...p.permissions], size: 0 }; },
  async pkg(key) {
    if (this.pkgC.has(key)) return this.pkgC.get(key);
    const r = this.reg[key]; if (!r) throw new Error('notInstalled');
    const b = await Blobs.getBytes(r.h); if (!b) throw new Error('pkgMissing');
    const p = await this.parse(b);
    if (appKeyOf(p.name, p.pub) !== key) throw new Error('badPackage');
    this.pkgC.clear(); this.pkgC.set(key, p);
    return p;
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
    const el = document.getElementById('dandelion-apps'); if (!el) return;
    let list; try { list = JSON.parse(el.textContent || '[]'); } catch { return; }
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
  /* .dapp attachments in posts we hold (§17.8) */
  discovered() {
    const out = [], seen = new Set();
    for (const r of Store.ev.values()) {
      if ((r.k !== 'post' && r.k !== 'reply') || !r.c || isDeleted(r) || App.blocked.has(r.a) || Guard.isMuted(r.a)) continue;
      for (const a of attsOf(r.c)) if (isAppAtt(a) && !seen.has(a.h)) { seen.add(a.h); out.push({ a, r, m: this.meta.get(a.h) || null }); }
    }
    return out.sort((x, y) => y.r.t - x.r.t).slice(0, 300);
  },
  async fetchAtt(rec, a, onProg) {
    const f = Store.from.get(rec.id);
    const bytes = await Blobs.plain(a, rec.b, f ? [f] : [], onProg);
    const p = await this.parse(bytes);
    const m = this.metaOf(p); m.size = bytes.length;
    this.meta.set(a.h, m); if (this.meta.size > 500) this.meta.delete(this.meta.keys().next().value);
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
      case 'children.list': need('children'); return this.children(inst.key).map((c) => ({ key: c.key, name: c.name, title: this.title(c), desc: locText(c.desc, 300), icon: c.icon, version: c.version, slot: c.slot }));
      case 'children.open': {
        need('children');
        const c = this.reg[p.key]; if (!c || c.parent !== inst.key || c.enabled === false) throw new Error('notFound');
        const path = str(p.path, 200); if (!PATH_RE.test(path)) throw new Error('badPath');
        location.hash = '#/a/' + inst.ck + '/' + c.key + (path ? ':' + path : ''); return true;
      }
      case 'platform.openApps': location.hash = '#/apps'; return true;
      default: throw new Error('unknown');
    }
  },
  resources() {
    const i = this.inst;
    return {
      running: i ? { key: i.key, title: this.title(this.reg[i.key] || { name: i.key }), since: i.started, calls: i.calls, rooms: i.rooms.size } : null,
      rooms: Rooms.own.size + Rooms.mem.size, beacons: Rooms.nBeacons(), pkgCache: this.pkgC.size, dataCache: this.dataC.size,
    };
  },
};

/* ---------- rooms: small real-time groups over NKN, star topology through the host (§17.7) ---------- */
const Rooms = {
  own: new Map(), mem: new Map(), beacons: new Map(), relayed: new Map(), greeted: new Map(), timer: 0, lastBeacon: 0,
  pkOf: (addr) => addr.slice(addr.lastIndexOf('.') + 1),
  avail() { if (Net.relay) throw new Error('relayTab'); if (!Net.ready()) throw new Error('offline'); },
  appPeers(n, except) { return Net.pick(n * 3, except).filter((a) => { const p = Net.peers.get(a); return p && p.caps && p.caps.includes('app1'); }).slice(0, n); },
  nBeacons() { let n = 0; for (const m of this.beacons.values()) n += m.size; return n; },
  create(inst, p) {
    this.avail();
    if (inst.rooms.size >= AL.ROOMS) throw new Error('tooMany');
    const id = hex(rnd(8));
    const r = { id, app: inst.key, inst, name: str(p.name, 40), max: Math.max(2, Math.min(AL.ROOM_MAX, Number.isSafeInteger(p.max) ? p.max : 4)), meta: plainData(p.meta ?? null, 2000), open: p.open !== false, members: new Map(), at: Date.now() };
    this.own.set(id, r); inst.rooms.add(id); this.lastBeacon = 0; this.ensure();
    return { room: id, host: App.me.pk, addr: Net.addr };
  },
  list(inst) {
    const m = this.beacons.get(inst.key), now = Date.now(), out = [];
    if (m) for (const b of m.values()) if (now - b.at < AL.BEACON_TTL && !this.own.has(b.room) && !App.blocked.has(b.pk)) out.push({ room: b.room, host: b.host, pk: b.pk, hostName: nameOf(b.pk), name: b.name, n: b.n, max: b.max, meta: b.meta, age: now - b.at });
    return out.sort((x, y) => x.age - y.age).slice(0, 50);
  },
  async join(inst, p) {
    this.avail();
    if (inst.rooms.size >= AL.ROOMS) throw new Error('tooMany');
    const room = str(p.room, 16), host = str(p.host, 120);
    if (!/^[0-9a-f]{16}$/.test(room) || !ADDR.test(host)) throw new Error('badRoom');
    if (this.mem.has(room)) throw new Error('already');
    const res = await Net.req(host, { t: 'room', op: 'join', app: inst.key, room }, 15000);
    if (res.t !== 'room' || res.op !== 'welcome') throw new Error(res.op === 'deny' ? str(res.e, 40) || 'denied' : 'noRoom');
    if (!inst.alive) throw new Error('closed');
    const j = { id: room, app: inst.key, inst, host, hostPk: this.pkOf(host), members: this.pks(res.members), meta: res.meta ?? null, seen: Date.now() };
    this.mem.set(room, j); inst.rooms.add(room); this.ensure();
    return { room, host: j.hostPk, members: j.members, meta: j.meta };
  },
  pks: (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && HEX64.test(x)).slice(0, AL.ROOM_MAX) : []),
  roomOf(inst, id) { const r = this.own.get(id) || this.mem.get(id); if (!r || r.inst !== inst) throw new Error('noRoom'); return r; },
  memberList(r) { return [App.me.pk, ...[...r.members.values()].map((x) => x.pk)]; },
  send(inst, p) {
    this.avail();
    const r = this.roomOf(inst, str(p.room, 16)), d = plainData(p.d ?? null, AL.ROOM_MSG), to = typeof p.to === 'string' && HEX64.test(p.to) ? p.to : '';
    if (this.own.has(r.id)) {
      for (const [addr, x] of r.members) if (!to || x.pk === to) Net.sendNo(addr, { t: 'room', op: 'msg', app: r.app, room: r.id, from: App.me.pk, d });
    } else Net.sendNo(r.host, { t: 'room', op: 'msg', app: r.app, room: r.id, to, d });
    return true;
  },
  leave(inst, p) { const id = str(p.room, 16); this.roomOf(inst, id); this.close(id); return true; },
  close(id) {
    const o = this.own.get(id);
    if (o) { for (const addr of o.members.keys()) Net.sendNo(addr, { t: 'room', op: 'close', app: o.app, room: id }); this.own.delete(id); o.inst.rooms.delete(id); }
    const j = this.mem.get(id);
    if (j) { Net.sendNo(j.host, { t: 'room', op: 'leave', app: j.app, room: id }); this.mem.delete(id); j.inst.rooms.delete(id); }
    this.ensure();
  },
  release(inst) { for (const id of [...inst.rooms]) this.close(id); },
  deliver(r, d) { Apps.post(r.inst, 'room', Object.assign({ room: r.id }, d)); },
  peersChanged(r) {
    const members = this.memberList(r);
    for (const addr of r.members.keys()) Net.sendNo(addr, { t: 'room', op: 'peers', app: r.app, room: r.id, members });
  },
  onRoom(m, src) {
    if (!ADDR.test(src) || typeof m.room !== 'string' || typeof m.op !== 'string') return null;
    const pk = this.pkOf(src), now = Date.now();
    const o = this.own.get(m.room);
    if (o) {
      if (m.app !== o.app) return { t: 'room', op: 'deny', e: 'noRoom' };
      const x = o.members.get(src);
      switch (m.op) {
        case 'join':
          if (x) return { t: 'room', op: 'welcome', members: this.memberList(o), meta: o.meta };
          if (!o.open || App.blocked.has(pk) || Guard.isMuted(pk)) return { t: 'room', op: 'deny', e: 'closed' };
          if (o.members.size + 1 >= o.max) return { t: 'room', op: 'deny', e: 'full' };
          o.members.set(src, { pk, seen: now });
          this.deliver(o, { type: 'join', pk, members: this.memberList(o) });
          this.peersChanged(o); this.lastBeacon = 0;
          return { t: 'room', op: 'welcome', members: this.memberList(o), meta: o.meta };
        case 'msg': {
          if (!x) return null;
          x.seen = now;
          const to = typeof m.to === 'string' && HEX64.test(m.to) ? m.to : '';
          if (!to || to === App.me.pk) this.deliver(o, { type: 'msg', from: pk, d: m.d ?? null });
          if (to !== App.me.pk) for (const [addr, y] of o.members) if (addr !== src && (!to || y.pk === to)) Net.sendNo(addr, { t: 'room', op: 'msg', app: o.app, room: o.id, from: pk, d: m.d ?? null });
          return null;
        }
        case 'leave': if (x) { o.members.delete(src); this.deliver(o, { type: 'leave', pk, members: this.memberList(o) }); this.peersChanged(o); this.lastBeacon = 0; } return null;
        case 'ka': if (x) x.seen = now; return null;
        default: return null;
      }
    }
    const j = this.mem.get(m.room);
    if (j && src === j.host && m.app === j.app) {
      j.seen = now;
      switch (m.op) {
        case 'msg': this.deliver(j, { type: 'msg', from: typeof m.from === 'string' && HEX64.test(m.from) ? m.from : j.hostPk, d: m.d ?? null }); break;
        case 'peers': j.members = this.pks(m.members); this.deliver(j, { type: 'peers', members: j.members }); break;
        case 'close': this.mem.delete(j.id); j.inst.rooms.delete(j.id); this.deliver(j, { type: 'closed' }); this.ensure(); break;
        default: break;
      }
      return null;
    }
    return m.op === 'join' ? { t: 'room', op: 'deny', e: 'noRoom' } : null;
  },
  onBeacon(m, src) {
    if (!ADDR.test(src) || !Gov.take('beacon:' + src, 30)) return;
    if (typeof m.app !== 'string' || !APP_KEY.test(m.app) || typeof m.room !== 'string' || !/^[0-9a-f]{16}$/.test(m.room) || typeof m.host !== 'string' || !ADDR.test(m.host)) return;
    const hop = m.hop === 1 ? 1 : 0;
    if (hop === 0 && m.host !== src) return;
    if (m.host === Net.addr) return;
    const now = Date.now(), k = m.app + '|' + m.room;
    const b = { room: m.room, host: m.host, pk: this.pkOf(m.host), name: str(m.name, 40), n: Number.isSafeInteger(m.n) ? m.n : 1, max: Number.isSafeInteger(m.max) ? m.max : 2, meta: null, at: now };
    try { b.meta = plainData(m.meta ?? null, 2000); } catch { /* drop meta */ }
    if (Apps.reg[m.app]) {
      let s = this.beacons.get(m.app); if (!s) this.beacons.set(m.app, (s = new Map()));
      s.delete(m.room); s.set(m.room, b);
      if (s.size > 100) s.delete(s.keys().next().value);
      if (this.beacons.size > 50) this.beacons.delete(this.beacons.keys().next().value);
      if (Apps.inst && Apps.inst.key === m.app) Apps.post(Apps.inst, 'rooms', {});
    }
    if (hop === 0 && !this.relayed.has(k)) {
      this.relayed.set(k, now); if (this.relayed.size > 2000) this.relayed.clear();
      const fw = { t: 'beacon', app: m.app, room: m.room, name: b.name, n: b.n, max: b.max, meta: b.meta, host: m.host, hop: 1 };
      for (const a of this.appPeers(4, new Set([src, m.host]))) Net.sendNo(a, fw);
    }
    this.ensure();
  },
  ensure() {
    if (!this.own.size) this.greeted.clear();
    const need = this.own.size || this.mem.size || this.beacons.size || this.relayed.size;
    if (need && !this.timer) this.timer = setInterval(() => this.tick(), 5000);
    else if (!need && this.timer) { clearInterval(this.timer); this.timer = 0; }
    if (this.own.size && Date.now() - this.lastBeacon > AL.BEACON_MS) this.beacon();
  },
  beaconMsgs() {
    return [...this.own.values()].filter((o) => o.open && o.members.size + 1 < o.max)
      .map((o) => ({ t: 'beacon', app: o.app, room: o.id, name: o.name, n: o.members.size + 1, max: o.max, meta: o.meta, host: Net.addr, hop: 0 }));
  },
  beacon() {
    this.lastBeacon = Date.now();
    if (!Net.ready()) return;
    const ms = this.beaconMsgs(); if (!ms.length) return;
    const to = this.appPeers(8);
    for (const m of ms) for (const a of to) Net.sendNo(a, m);
    for (const a of to) this.greeted.set(a, this.lastBeacon);
  },
  /* a peer that just said hello learns our open rooms right away instead of waiting for the next beacon round */
  greet(addr) {
    if (!this.own.size || !Net.ready()) return;
    const now = Date.now(); if (now - (this.greeted.get(addr) || 0) < AL.BEACON_MS) return;
    this.greeted.set(addr, now); if (this.greeted.size > 500) this.greeted.clear();
    for (const m of this.beaconMsgs()) Net.sendNo(addr, m);
  },
  tick() {
    const now = Date.now();
    for (const o of [...this.own.values()]) {
      if (!o.inst.alive) { this.close(o.id); continue; }
      const ka = now - (o.ka || 0) > AL.KA_MS; if (ka) o.ka = now;
      for (const [addr, x] of [...o.members]) {
        if (now - x.seen > AL.ROOM_TIMEOUT) { o.members.delete(addr); this.deliver(o, { type: 'leave', pk: x.pk, members: this.memberList(o), timeout: true }); this.peersChanged(o); }
        else if (ka) Net.sendNo(addr, { t: 'room', op: 'ka', app: o.app, room: o.id });
      }
    }
    for (const j of [...this.mem.values()]) {
      if (!j.inst.alive) { this.close(j.id); continue; }
      if (now - j.seen > AL.ROOM_TIMEOUT) { this.mem.delete(j.id); j.inst.rooms.delete(j.id); this.deliver(j, { type: 'closed', timeout: true }); continue; }
      if (now - (j.ka || 0) > AL.KA_MS) { j.ka = now; Net.sendNo(j.host, { t: 'room', op: 'ka', app: j.app, room: j.id }); }
    }
    for (const [app, s] of this.beacons) { for (const [id, b] of s) if (now - b.at > AL.BEACON_TTL) s.delete(id); if (!s.size) this.beacons.delete(app); }
    for (const [k, at] of this.relayed) if (now - at > AL.BEACON_TTL) this.relayed.delete(k);
    this.ensure();
  },
};
