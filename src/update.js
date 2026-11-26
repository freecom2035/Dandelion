/* ---------- platform core updates (§19) ----------
   There are no release keys. A core is identified by the SHA-256 of its package. Peers tell which core
   they run (hello, Nostr presence) and the official repository publishes the hash of its build
   (release.json). The user sees who runs a newer version (how many peers, which trusted contacts,
   whether it is the GitHub build) and decides. Newer cores that GitHub, a trusted contact or several
   peers run are downloaded in the background; installing always needs the user's confirmation. */
const CoreDB = {
  db: null,
  open() {
    if (!this.db) this.db = new Promise((res, rej) => { const r = indexedDB.open('dandelion-core', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    return this.db;
  },
  async op(mode, f) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('c', mode), q = f(tx.objectStore('c')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error); }); },
  get(k) { return this.op('readonly', (s) => s.get(k)); },
  put(k, v) { return this.op('readwrite', (s) => s.put(v, k)); },
  del(k) { return this.op('readwrite', (s) => s.delete(k)); },
  keys() { return this.op('readonly', (s) => s.getAllKeys()); },
};
const coreOfHtml = (html) => { const m = /<script[^>]*id="dandelion-core"[^>]*>([\s\S]*?)<\/script>/.exec(html); return m ? m[1] : null; };

const Upd = {
  GH: ['https://cdn.jsdelivr.net/gh/freecom2035/Dandelion@main/', 'https://raw.githubusercontent.com/freecom2035/Dandelion/main/'],
  PEERS_MIN: 3, AUTO_DAY: 3, KEEP: 2,
  cur: null, seen: new Map(), bad: new Set(), skip: new Set(), have: new Set(), gh: null, ghAt: 0, ghErr: '', dl: { day: '', n: 0 },
  raw: null, rawT: 0, saveT: 0, told: new Set(), prev: null,

  async init() {
    const B = window.DL_BOOT;
    this.cur = { version: B ? B.pkg.version : C.APP.split('/')[1], h: B ? B.h : '', size: 0, src: B ? B.src : 'dev', base: B ? B.base : '' };
    const st = await kvGet('coreSeen', null);
    this.bad = new Set(await kvGet('coreBad', [])); this.skip = new Set(await kvGet('coreSkip', [])); this.ghAt = await kvGet('coreGhAt', 0); this.dl = await kvGet('coreDl', { day: '', n: 0 });
    if (st && Array.isArray(st.seen)) for (const x of st.seen) this.seen.set(x.h, { ...x, peers: new Map(x.peers || []), st: '' });
    if (st && st.gh) this.gh = st.gh;
    try {
      for (const k of await CoreDB.keys()) if (typeof k === 'string' && k.startsWith('c:')) { const h = k.slice(2); this.have.add(h); const e = this.seen.get(h); if (e) e.st = 'ready'; }
      const act = await CoreDB.get('active'), prev = await CoreDB.get('prev');
      if (act) this.have.add(act.h); if (prev) { this.have.add(prev.h); this.prev = { h: prev.h, version: prev.version }; }
      if (B && B.failed) {
        this.bad.add(B.failed); await kvSet('coreBad', [...this.bad].slice(-20));
        if (act && act.h === B.failed) await CoreDB.del('active');
        setTimeout(() => toast(t('coreFailed', { v: act ? act.version : '?' }), 'bad'), 1500);
      }
    } catch (e) { log('coredb', e); }
    if (!this.cur.h && B) setTimeout(() => { this.cur.h = hex(sha256(this.bytesNow())); this.cur.size = this.raw.length; this.dirty(); if (Nos.ready()) Nos.presence(); }, 1500);
    else if (B) this.cur.size = utf8(B.text).length;
    if (!Net.relay) { setTimeout(() => this.tick(), 20000); setInterval(() => this.tick(), 60000); }
  },
  /* what we tell peers in hello / presence */
  ad() { return this.cur && this.cur.h && this.cur.size ? { v: this.cur.version, h: this.cur.h, s: this.cur.size } : undefined; },
  bytesNow() {
    if (!this.raw) { const B = DL_BOOT; this.raw = utf8(B.src === 'embedded' ? JSON.stringify(JSON.parse(B.text)) : B.text); }
    clearTimeout(this.rawT); this.rawT = setTimeout(() => { this.raw = null; }, 120000);
    return this.raw;
  },
  /* serve cores we hold to peers that download them (bget, §8) */
  async bytes(h) {
    if (!this.cur || !HEX64.test(h)) return null;
    if (h === this.cur.h && window.DL_BOOT) return this.bytesNow();
    if (!this.have.has(h)) return null;
    for (const k of ['c:' + h, 'active', 'prev']) { const r = await CoreDB.get(k).catch(() => null); if (r && r.h === h) return utf8(r.text); }
    return null;
  },

  /* ----- who runs what ----- */
  note(addr, c) {
    if (!this.cur || !c || typeof c !== 'object' || typeof c.h !== 'string' || !HEX64.test(c.h) || typeof c.v !== 'string' || !SEMVER.test(c.v) || !Number.isSafeInteger(c.s) || c.s <= 0 || c.s > C.MAX_FILE) return;
    if (typeof addr !== 'string' || !ADDR.test(addr)) return;
    const pk = Net.pkOf(addr); if (pk === App.me.pk) return;
    for (const x of this.seen.values()) if (x.h !== c.h) x.peers.delete(pk);
    if (this.bad.has(c.h) || (c.h !== this.cur.h && cmpVer(c.v, this.cur.version) <= 0)) return;
    const e = this.entry(c.h, c.v, c.s); if (!e) return;
    e.peers.set(pk, [addr, Date.now()]);
    if (e.peers.size > 400) e.peers.delete(e.peers.keys().next().value);
    this.dirty();
  },
  entry(h, v, s) {
    let e = this.seen.get(h);
    if (e) return e.v === v && e.s === s ? e : null;
    if (this.seen.size >= 24) {
      const drop = [...this.seen.values()].filter((x) => x.h !== this.cur.h && x.st !== 'ready' && !x.gh).sort((a, b) => a.peers.size - b.peers.size || a.at - b.at)[0];
      if (!drop) return null; this.seen.delete(drop.h);
    }
    e = { h, v, s, peers: new Map(), gh: 0, at: Date.now(), st: this.have.has(h) ? 'ready' : '' }; this.seen.set(h, e);
    return e;
  },
  friends(e) { return [...e.peers.keys()].filter((pk) => App.trusted.has(pk)); },
  newer() { return [...this.seen.values()].filter((e) => e.h !== this.cur.h && !this.bad.has(e.h) && cmpVer(e.v, this.cur.version) > 0).sort((a, b) => cmpVer(b.v, a.v) || this.score(b) - this.score(a)); },
  score(e) { return (e.gh ? 1000 : 0) + this.friends(e).length * 100 + e.peers.size; },
  vouched(e) { return !!e.gh || this.friends(e).length > 0 || e.peers.size >= this.PEERS_MIN; },
  ready() { return this.newer().find((e) => e.st === 'ready' && !this.skip.has(e.h)) || null; },
  async setSkip(h, on) { if (on) this.skip.add(h); else this.skip.delete(h); await kvSet('coreSkip', [...this.skip].slice(-30)); },
  dirty() { clearTimeout(this.saveT); this.saveT = setTimeout(() => this.save(), 3000); this.refresh(); },
  refresh(force) { UI.schedule(); const b = $('#coreBox'); if (b && (force || !b.contains(document.activeElement))) setHTML(b, this.html()); },
  async save() {
    const week = Date.now() - 7 * 864e5;
    for (const e of this.seen.values()) for (const [pk, [, at]] of e.peers) if (at < week) e.peers.delete(pk);
    const seen = [...this.seen.values()].filter((e) => e.peers.size || e.gh || e.st === 'ready').map((e) => ({ h: e.h, v: e.v, s: e.s, gh: e.gh, at: e.at, via: e.via, peers: [...e.peers] }));
    await kvSet('coreSeen', { seen, gh: this.gh });
  },

  /* ----- background work (primary tab only) ----- */
  async tick() {
    if (!this.cur || !this.cur.h) return;
    if (App.settings.updGithub && Date.now() - this.ghAt > 12 * 3600e3) await this.checkGithub().catch(() => {});
    if (!App.settings.updAuto) return;
    const day = new Date().toISOString().slice(0, 10); if (this.dl.day !== day) this.dl = { day, n: 0 };
    if (this.dl.n >= this.AUTO_DAY) return;
    const e = this.newer().find((x) => !x.st && !this.skip.has(x.h) && this.vouched(x) && !(x.next > Date.now()));
    if (e) { this.dl.n++; kvSet('coreDl', this.dl); await this.download(e).catch(() => {}); }
  },
  async ghFetch(file, as) {
    const one = async (base) => { const r = await fetch(base + file, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('http ' + r.status); return as === 'json' ? r.json() : r.text(); };
    return Promise.allSettled(this.GH.map(one));
  },
  async checkGithub() {
    this.ghAt = Date.now(); kvSet('coreGhAt', this.ghAt); this.ghErr = '';
    const rs = (await this.ghFetch('release.json', 'json')).filter((r) => r.status === 'fulfilled').map((r) => r.value)
      .filter((j) => j && j.format === 'dandelion-release' && typeof j.h === 'string' && HEX64.test(j.h) && typeof j.version === 'string' && SEMVER.test(j.version) && Number.isSafeInteger(j.size) && j.size > 0 && j.size <= C.MAX_FILE)
      .sort((a, b) => cmpVer(b.version, a.version));
    if (!rs.length) { this.ghErr = 'unavailable'; this.refresh(); throw new Error('unavailable'); }
    const j = rs[0]; this.gh = { v: j.version, h: j.h, s: j.size, at: Date.now() };
    for (const e of this.seen.values()) e.gh = e.h === j.h ? 1 : 0;
    if (j.h === this.cur.h || cmpVer(j.version, this.cur.version) > 0) { const e = this.entry(j.h, j.version, j.size); if (e) e.gh = 1; }
    this.dirty();
    return this.gh;
  },
  async ghCore(h) {
    for (const r of await this.ghFetch('dandelion.html', 'text')) {
      if (r.status !== 'fulfilled') continue;
      try { const c = coreOfHtml(r.value); if (!c) continue; const text = JSON.stringify(JSON.parse(c)); if (hex(sha256(utf8(text))) === h) return text; } catch { /* next mirror */ }
    }
    return null;
  },
  async download(e) {
    if (e.st) return;
    e.st = 'dl'; e.err = ''; this.refresh();
    try {
      let text = null;
      const recent = [...e.peers.values()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
      const live = recent.filter((a) => { const p = Net.peers.get(a); return p && p.live > Date.now() - C.LIVE_MS; }).slice(0, 8);
      if (live.length && (Net.up() || Net.relay)) { try { text = td.decode(await Blobs.fetch(e.h, e.s, live)); } catch (x) { if (!e.gh) throw x; } }
      if (text === null && e.gh) text = await this.ghCore(e.h);
      if (text === null) { if (!Net.relay) for (const a of recent.slice(0, 3)) Net.hello(a); throw new Error(live.length ? 'unavailable' : 'nopeer'); }
      await this.store(text, e.h);
    } catch (x) { e.st = ''; e.err = x.message || String(x); e.next = Date.now() + (e.err === 'nopeer' ? 2 : 30) * 60000; this.refresh(); throw x; }
  },
  /* validate a core package; returns it parsed */
  parse(text) {
    let p; try { p = JSON.parse(text); } catch { throw new Error('badCore'); }
    if (!p || p.format !== 'dandelion-core' || p.v !== 1 || typeof p.version !== 'string' || !SEMVER.test(p.version) || !Number.isSafeInteger(p.loader) || p.loader < 1
      || !Array.isArray(p.js) || !p.js.length || p.js.some((x) => typeof x !== 'string') || typeof p.style !== 'string' || typeof p.spec !== 'string' || !Array.isArray(p.apps)) throw new Error('badCore');
    if (p.loader > ((window.DL_BOOT && DL_BOOT.loader) || 1)) throw new Error('needLoader');
    if (/<\/script|<!--/i.test(p.spec)) throw new Error('badCore');
    return p;
  },
  async store(text0, want, via) {
    const p = this.parse(text0), text = JSON.stringify(p), b = utf8(text), h = hex(sha256(b));
    if (want && h !== want) throw new Error('hash');
    if (h === this.cur.h) throw new Error('sameCore');
    if (b.length > C.MAX_FILE) throw new Error('tooBig');
    await CoreDB.put('c:' + h, { h, version: p.version, loader: p.loader, size: b.length, at: Date.now(), text }); this.have.add(h);
    const cands = [...this.seen.values()].filter((x) => x.st === 'ready' && x.h !== h).sort((x, y) => cmpVer(y.v, x.v));
    for (const x of cands.slice(this.KEEP - 1)) { await CoreDB.del('c:' + x.h).catch(() => {}); this.have.delete(x.h); x.st = ''; }
    let e = this.seen.get(h);
    if (!e || e.v !== p.version || e.s !== b.length) { this.seen.delete(h); e = this.entry(h, p.version, b.length); }
    e.st = 'ready'; if (via) e.via = via; this.dirty();
    if (!this.told.has(h) && !this.skip.has(h) && cmpVer(p.version, this.cur.version) > 0) { this.told.add(h); toast(t('coreReady', { v: p.version }), 'ok'); }
    return e;
  },
  async fromHtml(html, via) {
    const c = /^\s*</.test(html) ? coreOfHtml(html) : html;
    if (!c) throw new Error('badCore');
    return this.store(c, '', via);
  },

  /* ----- install / roll back (takes effect on reload) ----- */
  async install(h) {
    const rec = await CoreDB.get('c:' + h); if (!rec) throw new Error('pkgMissing');
    const act = await CoreDB.get('active');
    if (act && act.h !== h) await CoreDB.put('prev', act);
    else if (!act && this.cur.src === 'embedded') await CoreDB.del('prev');
    await CoreDB.put('active', rec); await CoreDB.del('c:' + h); await this.setSkip(h, false);
    try { localStorage.removeItem('dandelion-boot'); } catch { /* storage off */ }
    Tabs.send({ t: 'core' });
  },
  rollbackTo() {
    if (this.cur.src !== 'installed') return null;
    return this.prev && cmpVer(this.prev.version, this.cur.base || '0.0.0') > 0 ? this.prev.version : this.cur.base;
  },
  async rollback() {
    const act = await CoreDB.get('active'), prev = await CoreDB.get('prev');
    if (act) await this.setSkip(act.h, true);
    if (prev && cmpVer(prev.version, this.cur.base || '0.0.0') > 0) { await CoreDB.put('active', prev); if (act) await CoreDB.put('prev', act); }
    else { await CoreDB.del('active'); if (act) await CoreDB.put('prev', act); }
    Tabs.send({ t: 'core' });
  },
  onTab() { toast(t('coreChanged'), 'ok'); },

  /* ----- settings → about ----- */
  html() {
    if (!this.cur) return '';
    const c = this.cur, same = this.seen.get(c.h), list = this.newer().slice(0, 6);
    const who = (e) => {
      const fr = this.friends(e), others = [...e.peers.keys()].filter((pk) => !App.trusted.has(pk)).slice(0, Math.max(0, 8 - fr.length));
      return [...fr.map((pk) => `<span class="tag ac" title="${pk}">🤝 ${esc(nameOf(pk))} #${pk.slice(0, 6)}</span>`), ...others.map((pk) => `<span class="tag" title="${pk}">${avatar(pk, 14)} ${esc(nameOf(pk))} #${pk.slice(0, 6)}</span>`)].join(' ');
    };
    const all = this.newer(), row = (e) => {
      const dup = all.some((x) => x !== e && x.v === e.v), fr = this.friends(e), act = e.st === 'ready' ? `<button class="btn pri sm" data-act="coreInstall" data-h="${e.h}">⬆ ${t('coreInstall')}</button>`
        : e.st === 'dl' ? `<span class="small muted"><span class="spin"></span> ${t('coreDownloading')}</span>` : `<button class="btn sm" data-act="coreDl" data-h="${e.h}">⬇ ${t('download')}</button>`;
      const sk = this.skip.has(e.h), skipBtn = e.st === 'dl' ? '' : sk ? `<span class="tag">${t('coreSkipped')}</span>` : `<button class="btn ghost sm" data-act="coreSkip" data-h="${e.h}">${t('coreSkip')}</button>`;
      return `<div class="box2" style="margin:8px 0 0"><div class="row wrap" style="gap:6px"><b>v${esc(e.v)}</b><span class="tag mono" title="${e.h}">${e.h.slice(0, 12)}</span><span class="small muted">${fmtSize(e.s)}</span>
          ${e.gh ? `<span class="tag ac">✔ ${t('coreGh')}</span>` : ''}<span class="tag">${t('corePeers', { n: e.peers.size })}</span>${fr.length ? `<span class="tag ac">🤝 ${t('coreFriends', { n: fr.length })}</span>` : ''}
          ${e.via ? `<span class="tag">${esc(e.via)}</span>` : ''}${dup ? `<span class="tag" style="color:var(--bad)" title="${esc(t('coreDupTip'))}">⚠ ${t('coreDup')}</span>` : ''}<span class="grow"></span>${skipBtn}${act}</div>
        ${e.peers.size ? `<div class="row wrap small" style="gap:4px;margin-top:6px">${who(e)}</div>` : ''}
        ${!this.vouched(e) ? `<div class="small muted" style="margin-top:6px">⚠ ${t('coreUnvouched')}</div>` : ''}${e.err ? `<div class="small muted" style="margin-top:4px">${esc(t('coreErr', { e: errText({ message: e.err }) }))}</div>` : ''}</div>`;
    };
    const rb = this.rollbackTo(), gh = this.gh;
    return `<div class="box2"><h4>⬆ ${t('coreTitle')}</h4>
      <div class="kv"><span>${t('coreRunning')}</span><span><b>v${esc(c.version)}</b> · ${t('coreSrc_' + c.src)}${c.h ? ` · <span class="mono" title="${c.h}">${c.h.slice(0, 12)}</span>` : ''}${same && same.peers.size ? ' · ' + t('coreSame', { n: same.peers.size }) : ''}${same && same.gh ? ` · ✔ ${t('coreGh')}` : ''}</span></div>
      <div class="kv"><span>GitHub</span><span>${gh ? `v${esc(gh.v)} · ${ago(gh.at)}` : '—'}${this.ghErr ? ' · ' + t('coreGhFail') : ''}</span></div>
      ${list.length ? list.map(row).join('') : `<div class="small muted" style="margin-top:6px">${t('coreNone')}</div>`}
      <div class="small muted" style="margin-top:8px">${t('coreHint')}</div>
      <div class="layer"><div class="grow"><b>${t('updAuto')}</b><div class="small muted">${t('updAutoDesc')}</div></div><label class="switch"><input type="checkbox" data-set="updAuto" ${App.settings.updAuto ? 'checked' : ''}><span></span></label></div>
      <div class="layer"><div class="grow"><b>${t('updGithub')}</b><div class="small muted">${t('updGithubDesc')}</div></div><label class="switch"><input type="checkbox" data-set="updGithub" ${App.settings.updGithub ? 'checked' : ''}><span></span></label></div>
      <div class="row wrap" style="margin-top:10px"><button class="btn sm" data-act="coreCheck">↻ ${t('coreCheck')}</button><button class="btn sm" data-act="coreFile">📂 ${t('coreFile')}</button>
        ${rb ? `<button class="btn sm" data-act="coreRollback">↶ ${t('coreRollback', { v: rb })}</button>` : ''}</div></div>`;
  },
  async confirmInstall(h) {
    const e = this.seen.get(h); if (!e) return;
    const fr = this.friends(e);
    const body = `<div><b>v${esc(this.cur.version)} → v${esc(e.v)}</b> · <span class="mono">${e.h.slice(0, 16)}</span> · ${fmtSize(e.s)}</div>
      <ul class="small" style="margin:8px 0;padding-left:18px"><li>${e.gh ? '✔ ' + t('coreGhYes') : '✘ ' + t('coreGhNo')}</li><li>${t('corePeers', { n: e.peers.size })}</li>
      <li>${fr.length ? '🤝 ' + fr.map((pk) => esc(nameOf(pk))).join(', ') : t('coreNoFriends')}</li>${e.via ? `<li>${esc(e.via)}</li>` : ''}</ul>
      <div class="small" style="color:var(--bad)">⚠ ${t('coreWarn')}</div>`;
    if (!(await ask(t('coreInstall') + ' v' + e.v, body, t('coreInstall'), !this.vouched(e)))) return;
    await this.install(h);
    if (await ask(t('coreInstalled'), esc(t('coreRestartQ')), t('coreRestart'))) location.reload();
    else this.refresh(true);
  },
  async act(a, el) {
    const h = el.dataset.h;
    try {
      switch (a) {
        case 'coreInstall': await this.confirmInstall(h); break;
        case 'coreSkip': { await this.setSkip(h, true); const e = this.seen.get(h); if (e && e.st === 'ready') { await CoreDB.del('c:' + h); this.have.delete(h); e.st = ''; } this.dirty(); break; }
        case 'coreDl': { const e = this.seen.get(h); if (e) { e.next = 0; this.download(e).catch((x) => toast(t('coreErr', { e: errText(x) }), 'bad')); } break; }
        case 'coreCheck': {
          el.disabled = true;
          try { const g = await this.checkGithub(); toast(g.h === this.cur.h ? t('coreUpToDate') : t('coreGhSays', { v: g.v }), 'ok'); } catch { toast(t('coreGhFail'), 'bad'); }
          const e = this.newer().find((x) => x.gh && !x.st); if (e) this.download(e).catch(() => {});
          break;
        }
        case 'coreFile':
          pickFiles(async (fs) => {
            try { const e = await this.fromHtml(await fs[0].text(), t('coreViaFile', { n: safeName(fs[0].name) })); this.confirmInstall(e.h); } catch (x) { toast(t('coreErr', { e: errText(x) }), 'bad'); }
          }, '.html,.htm,.json,text/html,application/json');
          break;
        case 'coreRollback':
          if (await ask(t('coreRollback', { v: this.rollbackTo() }), esc(t('coreRollbackQ')), t('ok'))) { await this.rollback(); location.reload(); }
          break;
        case 'coreAtt': {
          const rec = Store.ev.get(el.dataset.e), at = rec && attsOf(rec.c).find((x) => x.h === el.dataset.h); if (!rec || !at) break;
          el.disabled = true;
          try {
            const f = Store.from.get(rec.id), b = await Blobs.plain(at, rec.b, f ? [f] : []);
            const e = await this.fromHtml(td.decode(b), t('coreViaPost', { n: nameOf(rec.a) }));
            this.confirmInstall(e.h);
          } finally { el.disabled = false; }
          break;
        }
        default: return false;
      }
    } catch (x) { toast(t('coreErr', { e: errText(x) }), 'bad'); }
    this.refresh(true);
    return true;
  },
};
