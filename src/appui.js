/* ---------- app center, app pane and install flow (§17) ---------- */
const PERM_IC = { storage: '💾', identity: '🪪', social: '👥', publish: '📣', sign: '✍️', rooms: '🛰', children: '🧩' };
const appIco = (r, cls) => `<div class="appico ${cls || ''}">${esc((r && r.icon) || '🧩')}</div>`;
const pubTag = (pk) => `<span class="tag mono" title="${pk}">${avatar(pk, 14)} #${pk.slice(0, 8)}</span>`;

Object.assign(UI, {
  appTab: 'installed', appErr: null,

  /* ----- sidebar ----- */
  appsNav(nav) {
    let h = `<div class="navh">${t('appsNav')}<button data-go="#/apps" title="${t('appCenter')}">＋</button></div>`;
    for (const r of Apps.top()) h += nav('#/a/' + r.key, esc(r.icon || '🧩'), Apps.title(r), 0, this.v.mode === 'app' && this.v.chain[0] === r.key);
    h += nav('#/apps', '🧭', t('appCenter'), this.v.mode === 'apps' ? 0 : Apps.offers.length + Apps.updates().length, this.v.mode === 'apps');
    return h;
  },

  /* ----- running app ----- */
  renderAppBar() {
    const v = this.v, bar = $('#appBar'); if (!bar || v.mode !== 'app') return;
    const crumbs = v.chain.map((k, i) => {
      const r = Apps.reg[k], last = i === v.chain.length - 1, lbl = `${esc((r && r.icon) || '🧩')} ${esc(r ? Apps.title(r) : k)}`;
      return last ? `<b class="ell">${lbl}</b>` : `<a href="#/a/${v.chain.slice(0, i + 1).join('/')}" class="ell">${lbl}</a><span class="muted">›</span>`;
    }).join('');
    const i = Apps.inst, sub = i && i.ck === v.chain.join('/') && i.title ? `<div class="sub ell">${esc(i.title)}</div>` : '';
    setHTML(bar, `<button class="ibtn mobile-only" data-act="menu">☰</button><div class="grow" style="min-width:0"><div class="crumb">${crumbs}</div>${sub}</div>
      ${this.tableHere() ? `<button class="ibtn tpbtn" data-act="tbPanel" title="${t('tblPanel')}">💬${this.tpUnread ? `<span class="badge">${this.tpUnread}</span>` : ''}</button>` : ''}
      <button class="ibtn" data-act="appReload" title="${t('appReload')}">⟳</button>
      <button class="ibtn" data-go="#/apps/${v.chain[v.chain.length - 1]}" title="${t('appDetails')}">ⓘ</button>
      <button class="ibtn" data-act="appClose" title="${t('appClose')}">✕</button>`);
  },
  renderAppPane() {
    const v = this.v, body = $('#appBody'); if (!body) return;
    this.renderAppBar(); this.renderTablePanel();
    const ck = v.chain.join('/');
    if (!Apps.chainOk(v.chain)) {
      Apps.unmount();
      setHTML(body, `<div class="empty"><div class="big">🧩</div>${t('appNotInstalled')}<div style="margin-top:14px"><button class="btn pri" data-go="#/apps">${t('appCenter')}</button></div></div>`);
      return;
    }
    if (this.appErr === ck) return;
    const i = Apps.inst;
    if (i && i.ck === ck && body.contains(i.frame)) { if (i.path !== v.path) Apps.mount(body, v.chain, v.path); return; }
    body._h = null;
    Apps.mount(body, v.chain, v.path).catch((e) => this.appError(body, errMsg(e)));
  },
  appError(el, why) {
    if (!el || this.v.mode !== 'app') return;
    this.appErr = this.v.chain.join('/');
    const msg = t('appErr_' + why) !== 'appErr_' + why ? t('appErr_' + why) : t('appFailed', { e: why });
    el._h = null; el.innerHTML = `<div class="empty"><div class="big">⚠️</div><div>${esc(msg)}</div><div style="margin-top:14px"><button class="btn pri" data-act="appReload">⟳ ${t('appReload')}</button></div></div>`;
  },
  appStopped() { if (this.v.mode === 'app') setTimeout(() => this.renderAppBar(), 0); },

  /* ----- app center: list pane ----- */
  renderAppCenter() {
    const bar = $('#listBar'), tools = $('#listTools'), list = $('#threadList');
    const disc = Apps.discovered(), tab = this.appTab;
    setHTML(bar, `<button class="ibtn mobile-only" data-act="menu">☰</button><div class="grow" style="min-width:0"><h2 class="ell">🧭 ${t('appCenter')}</h2><div class="sub ell">${t('appCenterSub')}</div></div>
      <button class="btn sm" data-act="appFromUrl">🔗 ${t('installFromUrl')}</button><button class="btn sm" data-act="appFromFile">📂 ${t('installFromFile')}</button>`);
    const tb = (id, label, n) => `<button class="${tab === id ? 'on' : ''}" data-act="appTab" data-tab="${id}">${label}${n ? ` <span class="badge">${n}</span>` : ''}</button>`;
    setHTML(tools, `<div class="tabs">${tb('installed', t('appsInstalled'))}${tb('discover', t('appsDiscover'), disc.filter((d) => Apps.discState(d) === 'new' || Apps.discState(d) === 'update').length)}${tb('offers', t('appsOffers'), Apps.offers.length)}</div>`);
    let h = '';
    if (tab === 'installed') {
      const ups = new Map(Apps.updates().map((d) => [d.info.key, d]));
      const upBtn = (r) => { const d = ups.get(r.key); return d ? `<button class="btn pri sm" data-act="appAtt" data-h="${d.a.h}" data-e="${d.r.id}" title="${esc(t('updateFrom', { a: r.version, b: d.info.version }))}">⬆ v${esc(d.info.version)}</button>` : ''; };
      const card = (r, depth) => `<div class="card appcard ${this.v.sel === r.key ? 'on' : ''}" style="margin-left:${depth * 22}px" data-go="#/apps/${r.key}">
        <div class="row">${appIco(r)}<div class="grow" style="min-width:0"><div class="row"><b class="ell">${esc(Apps.title(r))}</b><span class="tag">v${esc(r.version)}</span>${r.builtin ? `<span class="tag ac">${t('builtin')}</span>` : ''}${Apps.successorOf(r.key) ? `<span class="tag">🔀 ${t('takenTag')}</span>` : ''}</div>
        <div class="small muted ell">${esc(locText(r.desc, 160))}</div></div>
        <div class="row" style="gap:6px">${upBtn(r)}<button class="btn sm" data-go="#/a/${Apps.chainOf(r.key).join('/')}">${t('open')}</button></div></div></div>`;
      const walk = (r, d) => card(r, d) + Apps.children(r.key).map((c) => walk(c, d + 1)).join('');
      const tops = Apps.list().filter((r) => !r.parent || !Apps.reg[r.parent]);
      h = tops.length ? tops.map((r) => walk(r, 0)).join('') : `<div class="empty"><div class="big">🧩</div>${t('noApps')}</div>`;
    } else if (tab === 'discover') {
      h = `<div class="small muted" style="padding:2px 4px 10px">${t('appsDiscoverHint')}</div>` + (disc.length ? disc.map(({ a, r, m, hint }) => this.dappCard(a, r, m, true, hint)).join('')
        : `<div class="empty"><div class="big">🔭</div>${t('noDiscovered')}<div style="margin-top:14px"><button class="btn" data-go="#/b/${APPS_BOARD}">${t('appsBoard')}</button></div></div>`);
    } else {
      h = Apps.offers.length ? Apps.offers.map((o) => `<div class="card appcard"><div class="row">${appIco(o)}<div class="grow" style="min-width:0"><div class="row"><b class="ell">${esc(locText(o.title, 60) || o.name)}</b><span class="tag">v${esc(o.version)}</span></div>
          <div class="small muted ell">${esc(locText(o.desc, 160))}</div><div class="row small" style="margin-top:4px">${pubTag(o.pub)}<span class="muted">${fmtSize(o.size || 0)}</span>${o.src ? `<span class="muted ell" title="${esc(o.src)}">🔗 ${esc(hostOf(o.src))}</span>` : ''}</div></div>
          <div class="row" style="flex-direction:column;gap:6px"><button class="btn pri sm" data-act="offerInstall" data-key="${o.key}">${t('install')}</button><button class="btn ghost sm" data-act="offerDrop" data-key="${o.key}">${t('dismiss')}</button></div></div></div>`).join('')
        : `<div class="empty"><div class="big">📦</div>${t('noOffers')}</div>`;
    }
    setHTML(list, `<div style="padding:2px">${h}</div>`);
  },
  dappCard(a, rec, m, inList, hint) {
    const info = m || hint, ex = info && Apps.reg[info.key], c = ex ? cmpVer(info.version, ex.version) : 0;
    const forkOf = !ex && info ? (info.replaces || []).filter((k) => Apps.reg[k]) : [];
    const state = forkOf.length ? `<span class="tag" title="${esc(t('forkTip'))}">🔀 ${esc(t('forkTag', { b: forkOf.map((k) => Apps.title(Apps.reg[k])).join('、') }))}</span>` : !ex ? '' : c > 0 ? `<span class="tag ac">${t('updateAvail')}</span>` : c < 0 ? `<span class="tag">${t('olderTag', { v: ex.version })}</span>` : `<span class="tag">${t('installedTag')}</span>`;
    const from = inList ? `<div class="row small muted" style="margin-top:6px;gap:6px">${authorHtml(rec.a, 16, rec.b)}<span>${ago(rec.t)}</span><a href="#/t/${rec.k === 'post' ? rec.id : rec.p}">${t('viewPost')}</a></div>` : '';
    /* before the package is downloaded, its name comes from the local install or else the attachment's hint */
    const look = m || ex || hint, name = look && locText(look.title, 60), icon = (look && look.icon) || '🧩', desc = look && locText(look.desc, 160);
    const title = `${inList ? esc(icon) + ' ' : ''}${esc(name || safeName(a.n))}${info ? ` <span class="tag">v${esc(info.version)}</span>` : ''}`;
    return `<div class="${inList ? 'card appcard' : 'file dappfile'}"><div class="${inList ? 'row' : 'row grow'}" style="min-width:0">${inList ? '' : `<div class="fi">${esc(icon)}</div>`}<div class="grow" style="min-width:0">
      <div class="row" style="gap:6px;min-width:0"><b class="ell">${title}</b>${state}</div>
      ${desc ? `<div class="small muted ell">${esc(desc)}</div>` : ''}<div class="small muted">${fmtSize(a.s)} · ${t('appPackage')}${m ? ' · ' + pubTag(m.pub) : ''}</div><div class="prog hidden"><i></i></div>${from}</div>
      ${ex && c <= 0 ? `<button class="btn sm" data-go="#/a/${Apps.chainOf(ex.key).join('/')}">${t('open')}</button>` : `<button class="btn pri sm" data-act="appAtt" data-h="${a.h}" data-e="${rec.id}">🧩 ${ex ? t('update') : t('installApp')}</button>`}${inList ? '' : `<button class="btn sm" data-act="dl" data-h="${a.h}" data-e="${rec.id}" title="${t('download')}">⬇</button>`}</div></div>`;
  },

  /* ----- app center: detail pane ----- */
  renderAppDetail() {
    const bar = $('#detailBar'), body = $('#detailBody'); if (!bar) return;
    const r = this.v.sel && Apps.reg[this.v.sel];
    if (!r) {
      setHTML(bar, `<div class="grow"><h2>${t('appPlatform')}</h2></div>`);
      const res = Apps.resources(), apps = Apps.list(), sz = apps.reduce((s, x) => s + (x.size || 0), 0);
      setHTML(body, `<div class="pad">
        <div class="box2"><h4>🧩 ${t('appPlatform')}</h4><div class="small">${md(t('appsIntro'))}</div></div>
        <div class="box2"><h4>🛡 ${t('appSecurity')}</h4><div class="small">${md(t('appSecurityText'))}</div></div>
        <div class="box2"><h4>📊 ${t('appResources')}</h4><div class="small">
          <div class="kv"><span>${t('resRunning')}</span><b>${res.running ? esc(res.running.title) + ' · ' + ago(res.running.since) : '—'}</b></div>
          <div class="kv"><span>${t('resRooms')}</span><b>${res.rooms}</b></div>
          <div class="kv"><span>${t('resBeacons')}</span><b>${res.beacons}</b></div>
          <div class="kv"><span>${t('resInstalled')}</span><b>${apps.length} · ${fmtSize(sz)}</b></div>
          <div class="muted" style="margin-top:6px">${t('resPolicy')}</div>
          ${res.running ? `<button class="btn sm" style="margin-top:8px" data-act="appStop">⏹ ${t('appStop')}</button>` : ''}</div></div>
        <div class="row wrap"><button class="btn" data-act="appFromUrl">🔗 ${t('installFromUrl')}</button><button class="btn" data-act="appFromFile">📂 ${t('installFromFile')}</button><button class="btn" data-go="#/b/${APPS_BOARD}">🧩 ${t('appsBoard')}</button><button class="btn" data-act="sharePlatform">✿ ${t('sharePlatform')}</button></div>
      </div>`);
      return;
    }
    const eff = Apps.effective(r.key), parent = r.parent ? Apps.reg[r.parent] : null, slot = parent && parent.slots && parent.slots[r.slot];
    const kids = Apps.children(r.key);
    const perms = r.permissions.length ? r.permissions.map((p) => {
      const capped = r.parent && (!slot || !slot.allow.includes(p)), on = (r.grants || []).includes(p);
      return `<label class="perm ${capped ? 'off' : ''}"><span class="pi">${PERM_IC[p] || '•'}</span><div class="grow"><b>${t('perm_' + p)}</b><div class="d">${t('permd_' + p)}${capped ? ' · ' + t('permCapped') : ''}</div></div>
        <span class="switch"><input type="checkbox" data-act="appGrant" data-key="${r.key}" data-perm="${p}" ${on ? 'checked' : ''} ${capped ? 'disabled' : ''}><span></span></span></label>`;
    }).join('') : `<div class="small muted">${t('noPerms')}</div>`;
    setHTML(bar, `<button class="ibtn back" data-go="#/apps">←</button><div class="grow" style="min-width:0"><h2 class="ell">${esc(r.icon || '🧩')} ${esc(Apps.title(r))}</h2><div class="sub ell mono">${esc(r.key)}</div></div>
      <button class="btn pri sm" data-go="#/a/${Apps.chainOf(r.key).join('/')}">${t('open')}</button>`);
    setHTML(body, `<div class="pad">
      <div class="row" style="gap:12px">${appIco(r, 'big')}<div class="grow"><div class="row wrap"><b style="font-size:16px">${esc(Apps.title(r))}</b><span class="tag">v${esc(r.version)}</span>${r.builtin ? `<span class="tag ac">${t('builtin')}</span>` : ''}</div>
        <div class="small muted">${esc(locText(r.desc, 600))}</div></div></div>
      <div class="box2 small">
        <div class="kv"><span>${t('publisher')}</span>${pubTag(r.pub)}</div>
        ${parent ? `<div class="kv"><span>${t('parentApp')}</span><a href="#/apps/${parent.key}">${esc(parent.icon)} ${esc(Apps.title(parent))}</a></div>` : ''}
        ${kids.length ? `<div class="kv"><span>${t('childApps')}</span><span>${kids.map((c) => `<a href="#/apps/${c.key}">${esc(c.icon)} ${esc(Apps.title(c))}</a>`).join(', ')}</span></div>` : ''}
        <div class="kv"><span>${t('pkgSize')}</span><b>${fmtSize(r.size || 0)}</b></div>
        <div class="kv"><span>${t('appData')}</span><b id="appDataSz">…</b></div>
        <div class="kv"><span>${t('installedAt')}</span><span>${fullTime(r.installed)}${r.updated !== r.installed ? ' · ' + t('updatedAt') + ' ' + ago(r.updated) : ''}</span></div>
        ${r.prev ? `<div class="kv"><span>${t('prevVersion')}</span><span>v${esc(r.prev.version)}</span></div>` : ''}
        ${(r.replaces || []).length ? `<div class="kv"><span>${t('replacesOf')}</span><span>${r.replaces.map((k) => Apps.reg[k] ? `<a href="#/apps/${k}">${esc(Apps.reg[k].icon)} ${esc(Apps.title(Apps.reg[k]))}</a>` : `<span class="mono">${esc(k)}</span>`).join(', ')}${(r.replaces || []).some((k) => Apps.reg[k] && Apps.succ.get(k) !== r.key) ? ` <button class="btn sm" data-act="appTake" data-key="${r.key}">🔀 ${t('takeAct')}</button>` : ''}</span></div>` : ''}
        ${Apps.successorOf(r.key) ? `<div class="kv"><span>${t('takenBy')}</span><a href="#/apps/${Apps.successorOf(r.key).key}">${esc(Apps.successorOf(r.key).icon)} ${esc(Apps.title(Apps.successorOf(r.key)))}</a></div>` : ''}
        ${r.src ? `<div class="kv"><span>${t('appSource')}</span><span class="row" style="gap:6px;min-width:0"><span class="mono ell" title="${esc(r.src)}">${esc(r.src)}</span><button class="btn sm" data-act="appCheckSrc" data-key="${r.key}">🔄 ${t('checkUpdate')}</button></span></div>
          <div class="small muted">${t('appSourceHint', { t: r.srcAt ? ago(r.srcAt) : '—' })}</div>` : ''}
      </div>
      <h4 style="margin:14px 0 4px">${t('permissions')}</h4><div class="small muted">${t('permsHint')}</div>${perms}
      <div class="small muted" style="margin-top:8px">${t('effectivePerms')}: ${[...eff].map((p) => t('perm_' + p)).join(', ') || '—'}</div>
      <div class="row wrap" style="margin-top:16px">
        <button class="btn" data-act="appShare" data-key="${r.key}">📣 ${t('appShare')}</button>
        <button class="btn" data-act="appExport" data-key="${r.key}">⬇ ${t('appExport')}</button>
        ${r.prev ? `<button class="btn" data-act="appRollback" data-key="${r.key}">↶ ${t('appRollback', { v: r.prev.version })}</button>` : ''}
        <button class="btn danger" data-act="appUninstall" data-key="${r.key}">🗑 ${t('uninstall')}</button>
      </div></div>`);
    kvGet('appdata:' + r.key, null).then((d) => { const el = $('#appDataSz'); if (el) el.textContent = d ? fmtSize(JSON.stringify(d).length) + ' / ' + fmtSize(AL.DATA) : '0 B'; });
  },

  /* ----- install flow ----- */
  async installPkg(p, from, src) {
    const key = appKeyOf(p.name, p.pub), ex = Apps.reg[key];
    if (p.parent && !Apps.reg[Apps.parentKey(p.parent)]) {
      const bp = Apps.builtins.get(p.parent) || null;
      if (!bp) { toast(t('needParent', { p: p.parent }), 'bad'); return null; }
      if (!(await this.installPkg(bp, 'builtin'))) return null;
    }
    const grants = await this.permDialog(p, ex, from, src);
    if (!grants) return null;
    try {
      await Apps.install(p, grants, src ? { src } : {});
      if (grants.take) await Apps.takeOver(key, grants.take.olds, grants.take);
      toast(t(grants.take ? 'takeDone' : ex ? 'appUpdated' : 'appInstalled', { name: locText(p.title, 60) || p.name }), 'ok');
      this.appTab = 'installed';
      return key;
    } catch (e) { toast(t('appErr_' + errMsg(e)) !== 'appErr_' + errMsg(e) ? t('appErr_' + errMsg(e)) : errMsg(e), 'bad'); return null; }
  },
  async installAndOpen(p, from, src) {
    const key = await this.installPkg(p, from, src);
    if (key) location.hash = '#/a/' + Apps.chainOf(key).join('/');
  },
  permDialog(p, ex, from, src) {
    return new Promise((res) => {
      const key = appKeyOf(p.name, p.pub), parent = p.parent ? Apps.reg[Apps.parentKey(p.parent)] : null, slot = parent && parent.slots && parent.slots[p.slot];
      const olds = Apps.replacing(p).filter((k) => Apps.succ.get(k) !== key);
      const same = Apps.list().filter((r) => r.name === p.name && r.key !== key);
      const warn = [];
      if (same.length) warn.push(t('sameNameWarn', { name: p.name }));
      if (ex) { const c = cmpVer(p.version, ex.version); warn.push(c > 0 ? t('updateFrom', { a: ex.version, b: p.version }) : c < 0 ? t('downgradeWarn', { a: ex.version, b: p.version }) : t('reinstallSame', { v: p.version })); }
      if (from !== 'builtin' && !ex) warn.push(t('thirdPartyWarn'));
      if (src) warn.push(t('fromUrlWarn', { h: hostOf(src) }));
      const added = ex ? p.permissions.filter((x) => !ex.permissions.includes(x)) : [];
      const perms = p.permissions.map((x) => {
        const capped = p.parent && (!slot || !slot.allow.includes(x)), on = ex ? ex.grants.includes(x) || added.includes(x) : true;
        return `<label class="perm ${capped ? 'off' : ''}"><span class="pi">${PERM_IC[x] || '•'}</span><div class="grow"><b>${t('perm_' + x)}</b>${added.includes(x) ? ` <span class="tag ac">${t('newPerm')}</span>` : ''}<div class="d">${t('permd_' + x)}${capped ? ' · ' + t('permCapped') : ''}</div></div>
          <span class="switch"><input type="checkbox" data-perm="${x}" ${on && !capped ? 'checked' : ''} ${capped ? 'disabled' : ''}><span></span></span></label>`;
      }).join('') || `<div class="small muted">${t('noPerms')}</div>`;
      const m = modal({
        title: t(ex ? 'updateApp' : 'installApp'),
        body: `<div class="row" style="gap:12px">${appIco(p, 'big')}<div class="grow"><div class="row wrap"><b style="font-size:16px">${esc(locText(p.title, 60) || p.name)}</b><span class="tag">v${esc(p.version)}</span></div>
            <div class="small muted">${esc(locText(p.desc, 400))}</div><div class="row small wrap" style="margin-top:6px">${t('publisher')} ${pubTag(p.pub)}<span class="muted mono">${esc(key)}</span></div>
            ${parent ? `<div class="small" style="margin-top:4px">${t('installsInto', { p: esc(Apps.title(parent)) })}</div>` : ''}</div></div>
          ${warn.map((w) => `<div class="warnbox">${esc(w)}</div>`).join('')}${olds.length ? this.takeBox(p, olds) : ''}
          <h4 style="margin:12px 0 2px">${t('permissions')}</h4><div class="small muted">${t('permsHint')}</div>${perms}
          <div class="small muted" style="margin-top:10px">🛡 ${t('sandboxNote')}</div>`,
        foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" data-ok>${t(ex ? 'update' : 'install')}</button>`,
        onClose: () => res(null),
      });
      this.takeWire(m.el);
      m.el.querySelector('[data-ok]').onclick = () => { const g = [...m.el.querySelectorAll('input[data-perm]:checked')].map((i) => i.dataset.perm); g.take = this.takeOpts(m.el, olds); m.close(true); res(g); };
    });
  },
  /* a package that declares `replaces` for installed apps: the user decides whether it takes over, and what moves */
  takeBox(p, olds) {
    const name = locText(p.title, 60) || p.name, kids = olds.reduce((n, k) => n + Apps.descendants(k).length, 0);
    const rows = olds.map((k) => { const o = Apps.reg[k]; return `<div class="row small wrap" style="gap:6px">${esc(o.icon)} <b>${esc(Apps.title(o))}</b> v${esc(o.version)} · ${t('publisher')} ${pubTag(o.pub)}</div>`; }).join('');
    const same = olds.every((k) => Apps.reg[k].pub === p.pub), oldName = olds.map((k) => Apps.title(Apps.reg[k])).join('、');
    return `<div class="box2" style="margin-top:10px"><h4>🔀 ${t('takeTitle', { a: esc(name) })}</h4>${rows}
      <div class="${same ? 'small muted' : 'warnbox'}" style="margin-top:6px">${esc(same ? t('takeSamePub') : t('takeWarn'))}</div>
      <label class="row small" style="gap:8px;margin-top:8px"><input type="checkbox" id="takeOn"> <span>${esc(t('takeOn', { a: name, b: oldName }))}</span></label>
      <label class="row small" style="gap:8px;margin-top:4px;padding-left:22px"><input type="checkbox" id="takeData" disabled> <span>${esc(t('takeData', { b: oldName }))}</span></label>
      <label class="row small" style="gap:8px;margin-top:4px;padding-left:22px"><input type="checkbox" id="takeRemove" disabled> <span>${esc(t(kids ? 'takeRemoveKids' : 'takeRemove', { b: oldName, n: kids }))}</span></label></div>`;
  },
  takeWire(el) {
    const on = el.querySelector('#takeOn'); if (!on) return;
    on.addEventListener('change', () => { for (const id of ['#takeData', '#takeRemove']) { const x = el.querySelector(id); x.disabled = !on.checked; if (!on.checked) x.checked = false; } });
  },
  takeOpts(el, olds) {
    const on = el.querySelector('#takeOn'); if (!on || !on.checked) return null;
    return { olds, migrate: el.querySelector('#takeData').checked, remove: el.querySelector('#takeRemove').checked };
  },
  async takeDialog(key) {
    const r = Apps.reg[key]; if (!r) return;
    const olds = (r.replaces || []).filter((k) => Apps.reg[k] && Apps.succ.get(k) !== key); if (!olds.length) return;
    const m = modal({ title: '🔀 ' + t('takeAct'), body: this.takeBox(r, olds), foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" data-ok>${t('ok')}</button>` });
    this.takeWire(m.el);
    m.el.querySelector('[data-ok]').onclick = async () => {
      const o = this.takeOpts(m.el, olds); m.close(true); if (!o) return;
      await Apps.takeOver(key, olds, o); toast(t('takeDone', { name: Apps.title(r) }), 'ok'); this.renderAll();
    };
  },
  async fromFile() {
    pickFiles(async (fs) => {
      for (const f of fs.slice(0, 5)) {
        try {
          if (f.size > AL.PKG) throw new Error('tooBig');
          const p = await Apps.parse(new Uint8Array(await f.arrayBuffer()));
          await this.installAndOpen(p, 'file');
        } catch (e) { toast(t('badAppFile', { name: f.name, e: errMsg(e) }), 'bad'); }
      }
    }, '.dapp,' + APP_MIME + ',application/json');
  },
  urlDialog() {
    const m = modal({
      title: '🔗 ' + t('installFromUrl'),
      body: `<div class="small muted">${md(t('installFromUrlHint'))}</div>
        <input class="inp" id="appUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…/app.dapp" style="margin-top:10px">
        <div class="prog hidden" style="margin-top:8px"><i></i></div><div class="small bad" id="appUrlErr" style="margin-top:6px"></div>`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" data-ok>${t('next')}</button>`,
    });
    const inp = m.el.querySelector('#appUrl'), ok = m.el.querySelector('[data-ok]'), pg = m.el.querySelector('.prog'), er = m.el.querySelector('#appUrlErr');
    const go = async () => {
      const u = inp.value.trim(); if (!u) return;
      ok.disabled = true; er.textContent = ''; pg.classList.remove('hidden'); pg.firstChild.style.width = '0';
      try {
        const p = await Apps.fetchUrl(u, (x) => { pg.firstChild.style.width = Math.round(x * 100) + '%'; });
        m.close(true);
        await this.installAndOpen(p, 'url', Apps.srcUrls(u)[0]);
      } catch (e) { er.textContent = errText(e); } finally { ok.disabled = false; pg.classList.add('hidden'); }
    };
    ok.onclick = go; inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    setTimeout(() => inp.focus(), 50);
  },
  async shareFile(file, title, body, b) {
    const { att } = await prepareAttachment(file, b);
    await publish('post', b, '', { title, body, att: [att] });
  },
  sharePkgDialog(kind, r) {
    const boards = App.joined.filter((b) => !App.priv[b] || ownerOf(b));
    const def = kind === 'app' ? APPS_BOARD : LOBBY;
    if (!boards.includes(def)) boards.unshift(def);
    const name = kind === 'app' ? Apps.title(r) : 'Dandelion';
    const m = modal({
      title: t(kind === 'app' ? 'appShare' : 'sharePlatform'),
      body: `<div class="small muted">${t(kind === 'app' ? 'appShareHint' : 'sharePlatformHint')}</div>
        <label class="small" style="display:block;margin-top:10px">${t('board')}</label><select class="inp" id="shB">${boards.map((b) => `<option value="${b}" ${b === def ? 'selected' : ''}>${esc(boardInfo(b).name)}</option>`).join('')}</select>
        <label class="small" style="display:block;margin-top:10px">${t('title')}</label><input class="inp" id="shT" maxlength="200" value="${esc(kind === 'app' ? `${name} v${r.version}` : t('platformPostTitle', { v: C.APP.split('/')[1] }))}">
        <label class="small" style="display:block;margin-top:10px">${t('body')}</label><textarea class="inp" id="shD" rows="4">${esc(kind === 'app' ? locText(r.desc, 600) : t('platformPostBody'))}</textarea>`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" data-ok>📣 ${t('publish')}</button>`,
    });
    const ok = m.el.querySelector('[data-ok]');
    ok.onclick = async () => {
      const b = m.el.querySelector('#shB').value, title = m.el.querySelector('#shT').value.trim(), body = m.el.querySelector('#shD').value.trim();
      ok.disabled = true; ok.innerHTML = `<span class="spin"></span> ${t('powing')}`;
      try {
        let file;
        if (kind === 'app') { const bytes = await Apps.pkgBytes(r.key); file = new File([bytes], `${r.name}-${r.version}.dapp`, { type: APP_MIME }); }
        else file = new File([exportSnapshotHtml({})], `dandelion-${C.APP.split('/')[1]}.html`, { type: 'text/html' });
        await this.shareFile(file, title || name, body, b);
        m.close(true); toast(t('shared'), 'ok'); location.hash = '#/b/' + b;
      } catch (e) { toast(errText(e), 'bad'); ok.disabled = false; ok.textContent = t('publish'); }
    };
  },

  /* ----- actions (returns true when handled) ----- */
  async appAct(a, el) {
    const key = el.dataset.key, r = key ? Apps.reg[key] : null;
    switch (a) {
      case 'appTab': this.appTab = el.dataset.tab; this.renderAppCenter(); return true;
      case 'appFromFile': this.fromFile(); return true;
      case 'appFromUrl': this.urlDialog(); return true;
      case 'appTake': await this.takeDialog(key); return true;
      case 'appCheckSrc': {
        el.disabled = true;
        try {
          const p = await Apps.checkSrc(key);
          if (!p) toast(t('appUpToDate'), 'ok');
          else { this.appTab = 'offers'; await this.installPkg(p, 'url', Apps.reg[key].src); }
        } catch (e) { toast(t('appSrcErr', { e: errText(e) }), 'bad'); } finally { el.disabled = false; this.renderAll(); }
        return true;
      }
      case 'appReload': this.appErr = null; Apps.unmount(); this.renderAppPane(); return true;
      case 'appClose': { const ch = this.v.chain || []; location.hash = ch.length > 1 ? '#/a/' + ch.slice(0, -1).join('/') : '#/apps'; return true; }
      case 'appStop': Apps.unmount(); this.renderAll(); return true;
      case 'appGrant': {
        if (!r) return true;
        const g = new Set(r.grants || []); if (el.checked) g.add(el.dataset.perm); else g.delete(el.dataset.perm);
        await Apps.setGrants(key, [...g]); this.renderAll(); return true;
      }
      case 'appExport': { const b = await Apps.pkgBytes(key); if (b && r) download(`${r.name}-${r.version}.dapp`, new Blob([b], { type: APP_MIME })); return true; }
      case 'appShare': if (r) this.sharePkgDialog('app', r); return true;
      case 'sharePlatform': this.sharePkgDialog('platform'); return true;
      case 'appRollback':
        if (r && r.prev && (await ask(t('appRollback', { v: r.prev.version }), esc(t('rollbackConfirm', { a: r.version, b: r.prev.version })), t('ok')))) {
          try { await Apps.rollback(key); toast(t('saved'), 'ok'); } catch (e) { toast(errMsg(e), 'bad'); }
          this.renderAll();
        }
        return true;
      case 'appUninstall': {
        if (!r) return true;
        const heir = Apps.successorOf(key), kids = heir ? Apps.children(key) : Apps.descendants(key);
        const html = esc(t('uninstallConfirm', { name: Apps.title(r) })) + (kids.length ? '<br>' + esc(t(heir ? 'uninstallKidsMove' : 'uninstallKids', { n: kids.length, names: kids.map((c) => Apps.title(c)).join(', '), h: heir ? Apps.title(heir) : '' })) : '')
          + `<label class="row small" style="margin-top:10px"><input type="checkbox" id="keepData"> ${t('keepAppData')}</label>`;
        const m = modal({ title: t('uninstall'), body: `<div>${html}</div>`, foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn danger" data-ok>${t('uninstall')}</button>` });
        m.el.querySelector('[data-ok]').onclick = async () => {
          const keep = m.el.querySelector('#keepData').checked; m.close(true);
          await Apps.uninstall(key, keep); toast(t('uninstalled'), 'ok');
          if (location.hash !== '#/apps') location.hash = '#/apps'; else this.renderAll();
        };
        return true;
      }
      case 'offerInstall': {
        const o = Apps.offers.find((x) => x.key === key); if (!o) return true;
        try { const b = await Blobs.getBytes(o.h); if (!b) throw new Error('pkgMissing'); await this.installAndOpen(await Apps.parse(b), 'offer', o.src); } catch (e) { toast(errMsg(e), 'bad'); }
        return true;
      }
      case 'offerDrop': await Apps.dropOffer(key); this.renderAll(); return true;
      case 'appAtt': {
        const rec = Store.ev.get(el.dataset.e), at = rec && attsOf(rec.c).find((x) => x.h === el.dataset.h); if (!at) return true;
        const pg = el.parentElement.querySelector('.prog');
        el.disabled = true; if (pg) pg.classList.remove('hidden');
        try {
          const p = await Apps.fetchAtt(rec, at, (x) => { if (pg) pg.firstChild.style.width = Math.round(x * 100) + '%'; });
          const k = appKeyOf(p.name, p.pub), ex = Apps.reg[k];
          if (ex && cmpVer(p.version, ex.version) <= 0 && ex.h === hex(sha256(utf8(JSON.stringify(p))))) location.hash = '#/a/' + Apps.chainOf(k).join('/');
          else await this.installAndOpen(p, 'post');
        } catch (e) { toast(t('badAppFile', { name: safeName(at.n), e: errText(e) }), 'bad'); } finally { el.disabled = false; if (pg) pg.classList.add('hidden'); this.renderAll(); }
        return true;
      }
      default: return this.tableAct(a, el);
    }
  },
});
