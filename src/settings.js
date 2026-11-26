/* ---------- settings ---------- */
const SRC_LABEL = () => ({ nostr: 'Nostr', topic: t('srcTopic'), rdv: t('srcRdv'), pex: t('srcPex'), manual: t('srcManual'), inbound: t('srcInbound'), pack: t('srcPack'), dial: t('srcPex') });
function guardHtml() {
  const now = Date.now(), muted = Object.entries(Guard.muted).filter(([, u]) => u > now).slice(0, 30), tr = [...App.trusted].slice(0, 50);
  const row = (pk, act, label) => `<div class="row" style="padding:3px 0">${authorHtml(pk, 20)}<span class="grow"></span><button class="btn sm" data-act="${act}" data-pk="${pk}">${label}</button></div>`;
  return `<h4>🛡 ${t('guardTitle')}</h4><div class="box2"><div class="small muted">${t('guardDesc')}</div>
    <div class="kv" style="margin-top:8px"><div>${t('filteredN')}</div><div>${Guard.nRej}${Gov.dropped ? ' · ' + t('throttledN', { n: Gov.dropped }) : ''}</div></div>
    <div class="small" style="margin-top:8px"><b>${t('mutedUsers')}</b></div>${muted.map(([pk]) => row(pk, 'unmute', t('unmute'))).join('') || `<div class="small muted">${t('none')}</div>`}
    <div class="small" style="margin-top:8px"><b>${t('trustedUsers')}</b></div>${tr.map((pk) => row(pk, 'untrust', t('untrust'))).join('') || `<div class="small muted">${t('none')}</div>`}</div>`;
}
function nostrHtml(dot) {
  const st = Nos.status(), on = App.settings.nostr !== false;
  const list = st.relays.map((r) => `<div class="pi">${dot(r.open, !r.open && r.fails < 3)}<span class="mono grow ell">${esc(r.u)}</span><span class="muted">${r.open ? t('connected') : r.fails ? t('failed') : t('connecting')}</span></div>`).join('');
  return `<h4>${t('nostrTitle')}</h4><div class="box2">
      <div class="layer">${dot(on && st.open, on)}<div class="grow"><b>${t('nostrLayer')}</b><div class="small muted">${t('nostrDesc')}</div>
        <div class="small">${on ? t('nostrState', { n: st.open, m: Nos.WANT, i: st.nIn, o: st.nOut }) : t('disabled')}</div></div><label class="switch"><input type="checkbox" data-set="nostr" ${on ? 'checked' : ''}><span></span></label></div>
      ${on && list ? `<div class="plist" style="margin-top:6px">${list}</div>` : ''}
      <label class="f" style="margin-top:8px">${t('nostrRelays')}</label>
      <textarea class="inp mono" rows="2" data-set="nostrRelays" placeholder="${esc(Nos.RELAYS.join(' '))}">${esc(App.settings.nostrRelays || '')}</textarea>
      <div class="small muted">${t('nostrRelaysDesc')}</div></div>`;
}
function netDynHtml() {
  if (Net.relay) return `<div class="box2"><b>${t('otherTabNet')}</b><div class="small muted">${t('otherTabNetDesc')}</div><div class="small" style="margin-top:6px">${t('livePeers')}: ${Tabs.net && Date.now() - Tabs.net.at < 15000 ? Tabs.net.n : '—'}</div></div>${guardHtml()}`;
  const act = Net.active(), k = Net.kv, now = Date.now(), L = SRC_LABEL();
  const st = Net.state === 'on' ? t('online') : Net.state === 'connecting' ? t('connecting') : t('offlineLocal');
  const dot = (ok, warn) => `<span class="dot ${ok ? 'ok' : warn ? 'warn' : ''}"></span>`;
  const sub = !App.settings.topicSub ? t('disabled') : !Net.primary ? t('subOtherTab') : k.subState === 'ok' ? t('subOk', { d: ago(k.subAt) }) : k.subState === 'paid' ? t('subPaid') : k.subState === 'err' ? t('subErr') : t('waiting');
  const tp = Net.layer.topic, tpTxt = tp ? (tp.err ? t('failed') : t('foundN', { n: tp.n })) : t('waiting');
  const rv = Net.layer.rdv, rvTxt = !App.settings.rdv ? t('disabled') : Net.visiting ? t('visiting') : rv ? (rv.err ? t('failed') : t('rdvRes', { n: rv.peers, e: rv.evs, d: ago(rv.at) })) : t('waiting');
  const bySrc = {}; for (const p of Net.peers.values()) bySrc[p.src] = (bySrc[p.src] || 0) + 1;
  const peers = [...Net.peers.values()].sort((a, b) => (b.live > now - C.LIVE_MS) - (a.live > now - C.LIVE_MS) || b.seen - a.seen).slice(0, 40);
  const https = isHttps();
  const nodes = [...C.SEEDS.map((u) => ({ u, src: 'seed' })), ...Net.nodes].filter((n, i, a) => a.findIndex((x) => x.u === n.u) === i);
  return `<div class="box2"><div class="kv">
      <div>${t('status')}</div><div>${dot(Net.state === 'on' && act.length, Net.state !== 'off')} ${st}</div>
      <div>${t('myAddress')}</div><div><span class="mono">${esc(Net.addr || t('notConnected'))}</span> ${Net.addr ? `<button class="btn sm" data-act="copy" data-copy="${esc(Net.addr)}">${t('copy')}</button>` : ''}</div>
      <div>${t('entryNode')}</div><div class="mono">${esc(Net.rpc || '—')} ${Net.modeObj ? '· ' + Net.modeObj.name : ''}</div>
      <div>${t('livePeers')}</div><div>${act.length} / ${Net.peers.size}${Net.syncing.size ? ` · <span class="spin"></span> ${t('syncing')}` : ''}</div>
      <div>${t('pendingOut')}</div><div>${Store.pend.size}</div>
    </div><div class="small muted" style="margin-top:8px">${t('myAddressDesc')}</div></div>
    ${nostrHtml(dot)}
    <h4>${t('discovery')}</h4>
    <div class="box2">
      <div class="layer">${dot(k.subState === 'ok' || (tp && tp.n), App.settings.topicSub && k.subState !== 'paid')}<div class="grow"><b>${t('layerTopic')}</b><div class="small muted">${t('layerTopicDesc')}</div><div class="small">${t('subscription')}: ${sub} · ${t('directory')}: ${tpTxt}</div></div><label class="switch"><input type="checkbox" data-set="topicSub" ${App.settings.topicSub ? 'checked' : ''}><span></span></label></div>
      <div class="layer">${dot(rv && !rv.err, App.settings.rdv)}<div class="grow"><b>${t('layerRdv')}</b><div class="small muted">${t('layerRdvDesc')}</div><div class="small">${rvTxt}</div></div><label class="switch"><input type="checkbox" data-set="rdv" ${App.settings.rdv ? 'checked' : ''}><span></span></label></div>
      <div class="layer">${dot(bySrc.pex)}<div class="grow"><b>${t('layerPex')}</b><div class="small muted">${t('layerPexDesc')}</div><div class="small">${t('learnedN', { n: (bySrc.pex || 0) + (bySrc.dial || 0) })}</div></div></div>
      <div class="layer">${dot(Net.peers.size)}<div class="grow"><b>${t('layerCache')}</b><div class="small muted">${t('layerCacheDesc')}</div><div class="small">${t('knownN', { n: Net.peers.size })} · ${t('nodesN', { n: Net.nodes.length })}</div></div></div>
      <div class="layer">${dot(bySrc.manual)}<div class="grow"><b>${t('layerManual')}</b><div class="small muted">${t('layerManualDesc')}</div><div class="small">${t('knownN', { n: bySrc.manual || 0 })}</div></div></div>
    </div>
    <h4>${t('peers')}</h4>
    <div class="plist">${peers.map((p) => `<div class="pi">${dot(p.live > now - C.LIVE_MS)}<span class="mono grow ell" title="${esc(p.addr)}">${esc(p.addr)}</span><span class="tag">${esc(L[p.src] || p.src)}</span><span class="muted" style="min-width:70px;text-align:right">${p.seen ? ago(p.seen) : '—'}</span><button class="ibtn" style="width:24px;height:24px;font-size:12px" data-act="rmPeer" data-addr="${esc(p.addr)}" title="${t('remove')}">✕</button></div>`).join('') || `<div class="pi muted">${t('noPeersYet')}</div>`}</div>
    <h4>${t('entryNodes')}</h4>
    ${https ? `<div class="small muted" style="margin-bottom:6px">${t('httpsNote')}</div>` : ''}
    <div class="plist">${nodes.map((n) => `<div class="pi">${dot(n.ok && now - n.ok < 864e5 * 7 || Net.rpc === n.u, 0)}<span class="mono grow ell" style="${https && n.u.startsWith('http:') ? 'opacity:.45' : ''}">${esc(n.u)}</span><span class="tag">${esc(n.src === 'seed' ? t('srcSeed') : n.src === 'manual' ? t('srcManual') : t('srcHarvest'))}</span>${n.src === 'seed' ? '' : `<button class="ibtn" style="width:24px;height:24px;font-size:12px" data-act="rmNode" data-u="${esc(n.u)}" title="${t('remove')}">✕</button>`}</div>`).join('')}</div>
    ${guardHtml()}`;
}

Object.assign(UI, {
  openSettings(tab) {
    document.querySelectorAll('.mask.settings').forEach((m) => m._close(true));
    this.settingsTab = tab;
    const tabs = ['profile', 'network', 'data', 'identity', 'appearance', 'about'];
    const m = modal({ title: t('settings'), wide: true, body: `<div id="setBody"></div>`, onClose: () => { clearInterval(this._setTimer); this.settingsTab = null; } });
    m.el.classList.add('settings');
    const mb = m.el.querySelector('.mb');
    mb.insertAdjacentHTML('beforebegin', `<div class="tabs">${tabs.map((x) => `<button data-tab="${x}" class="${x === tab ? 'on' : ''}">${t('tab_' + x)}</button>`).join('')}</div>`);
    m.el.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { for (const x of b.parentElement.children) x.classList.toggle('on', x === b); this.renderTab(b.dataset.tab); } };
    this.renderTab(tab);
  },
  renderTab(tab) {
    this.settingsTab = tab; clearInterval(this._setTimer);
    const el = $('#setBody'); if (!el) return;
    const me = App.me.pk, prof = Store.profiles.get(me) || { name: '', bio: '' };
    if (tab === 'profile') {
      el.innerHTML = `<div class="row" style="gap:14px">${avatar(me, 56)}<div class="grow"><div class="small muted">${t('avatarNote')}</div><div class="mono">#${me.slice(0, 8)}</div></div></div>
        <label class="f">${t('nickname')}</label><input class="inp" id="pfName" maxlength="40" value="${esc(prof.name)}" placeholder="${t('nickPh')}">
        <label class="f">${t('bio')}</label><textarea class="inp" id="pfBio" maxlength="300" rows="3">${esc(prof.bio)}</textarea>
        <div class="row" style="margin-top:12px"><span class="small muted grow">${t('profilePublic')}</span><button class="btn pri" data-act="saveProfile">${t('save')}</button></div>`;
    } else if (tab === 'network') {
      el.innerHTML = `<div class="box2"><h4>${t('addPeer')}</h4><div class="small muted">${t('addPeerDesc')}</div><div class="row" style="margin-top:8px"><input class="inp" id="apIn" placeholder="d1-xxxxxxxx.0123…  /  dbbs1n_…"><button class="btn" data-act="addPeer">${t('add')}</button></div></div>
        <div class="box2"><h4>${t('addNode')}</h4><div class="small muted">${t('addNodeDesc')}</div><div class="row" style="margin-top:8px"><input class="inp" id="anIn" placeholder="http://1.2.3.4:30003"><button class="btn" data-act="addNode">${t('add')}</button><button class="btn ghost" data-act="reconnect">↻ ${t('reconnect')}</button></div></div>
        <div id="netDyn"></div>`;
      const d = $('#netDyn'); setHTML(d, netDynHtml());
      this._setTimer = setInterval(() => { const x = $('#netDyn'); if (x && !x.contains(document.activeElement)) setHTML(x, netDynHtml()); }, 2000);
    } else if (tab === 'data') {
      el.innerHTML = `<div class="box2"><div class="kv" id="dStats"><div>${t('loading')}</div><div></div></div></div>
        <div class="box2">
          <div class="layer"><div class="grow"><b>${t('replicate')}</b><div class="small muted">${t('replicateDesc')}</div></div><label class="switch"><input type="checkbox" data-set="replicate" ${App.settings.replicate ? 'checked' : ''}><span></span></label></div>
          <div class="layer"><div class="grow"><b>${t('storeLimit')}</b><div class="small muted">${t('storeLimitDesc')}</div></div><select class="inp" style="width:auto" data-set="storeMB">${[0, 12, 24, 48, 96, 192].map((n) => `<option value="${n}" ${(App.settings.storeMB || 0) === n ? 'selected' : ''}>${n ? n + ' MB' : t('storeAuto', { n: storeBudget() / 1048576 })}</option>`).join('')}</select></div>
          <div class="layer"><div class="grow"><b>${t('cacheLimit')}</b><div class="small muted">${t('cacheLimitDesc')}</div></div><select class="inp" style="width:auto" data-set="cacheMB">${[256, 512, 1024, 2048, 4096].map((n) => `<option value="${n}" ${App.settings.cacheMB === n ? 'selected' : ''}>${n >= 1024 ? n / 1024 + ' GB' : n + ' MB'}</option>`).join('')}</select></div>
        </div>
        <div class="box2"><h4>🌼 ${t('spreadTitle')}</h4><div class="small muted">${t('spreadDesc')}</div>
          <label class="row small" style="margin-top:8px"><input type="checkbox" id="exBlobs" checked> ${t('includeAtt')}</label>
          <label class="row small" style="margin-top:4px"><input type="checkbox" id="exApps"> ${t('includeApps')}</label>
          <div class="small muted" style="margin-left:22px">${t('includeAppsDesc')}</div>
          <div class="row wrap" style="margin-top:10px"><button class="btn pri" data-act="exportHtml">⬇ ${t('exportHtml')}</button><button class="btn" data-act="exportPack">⬇ ${t('exportPack')}</button></div></div>
        <div class="box2"><h4>🔐 ${t('backupTitle')}</h4><div class="small muted">${t('backupDesc')} ${t('backupAppsDesc')}</div>
          <div class="row wrap" style="margin-top:10px"><button class="btn" data-act="exportFull">⬇ ${t('exportFull')}</button><button class="btn" data-act="importPack">⬆ ${t('importPack')}</button></div></div>
        <div class="box2"><h4>🚀 ${t('upgradeTitle')}</h4><div class="small">${md(t('upgradeDesc'))}</div>
          <div class="row wrap" style="margin-top:10px"><button class="btn" data-act="sharePlatform">✿ ${t('sharePlatform')}</button><button class="btn" data-act="exportClean">⬇ ${t('exportClean')}</button></div></div>`;
      this.fillStats();
    } else if (tab === 'identity') {
      el.innerHTML = `<div class="box2"><div class="row" style="gap:12px">${avatar(me, 44)}<div style="min-width:0"><b>${esc(nameOf(me))}</b><div class="mono">${me}</div></div></div></div>
        <div class="box2"><h4>🔑 ${t('recovery')}</h4><div class="small muted">${t('recoveryDesc')}</div>
          <div class="codebox" style="margin-top:8px"><code id="recCode">••••••••••••••••••••••••</code><button class="btn sm" data-act="showRec">${t('show')}</button><button class="btn sm" data-act="copyRec">${t('copy')}</button></div></div>
        <div class="box2"><h4>${t('restoreTitle')}</h4><div class="small muted">${t('restoreDesc')}</div>
          <div class="row" style="margin-top:8px"><input class="inp" id="recIn" placeholder="DBBS1-…"><button class="btn danger" data-act="restoreId">${t('restore')}</button></div></div>
        <div class="box2"><h4>${t('blockedUsers')}</h4>${App.blocked.size ? [...App.blocked].map((pk) => `<div class="row" style="padding:4px 0">${authorHtml(pk, 22)}<span class="grow"></span><button class="btn sm" data-act="unblock" data-pk="${pk}">${t('unblock')}</button></div>`).join('') : `<div class="small muted">${t('none')}</div>`}</div>`;
    } else if (tab === 'appearance') {
      el.innerHTML = `<label class="f">${t('language')}</label><select class="inp" data-set="lang" style="max-width:320px"><option value="auto" ${App.settings.lang === 'auto' ? 'selected' : ''}>${t('auto')} (${LANGS[detectLang()]})</option>${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" ${App.settings.lang === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="small muted" style="margin-top:6px">${t('langNote')}</div>
        <label class="f">${t('theme')}</label><div class="seg" id="thSeg">${['auto', 'dark', 'light'].map((x) => `<button data-v="${x}" class="${App.settings.theme === x ? 'on' : ''}">${t('theme_' + x)}</button>`).join('')}</div>`;
      $('#thSeg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; App.settings.theme = b.dataset.v; saveSettings(); applyTheme(); for (const x of b.parentElement.children) x.classList.toggle('on', x === b); };
    } else if (tab === 'about') {
      const spec = specText();
      el.innerHTML = `<div id="coreBox">${Upd.html()}</div><div class="box2"><b>Dandelion</b> <span class="mono">${C.APP}</span> · <span class="mono">dandelion/1</span><div class="small" style="margin-top:6px">${t('aboutText')}</div>
          <div class="small" style="margin-top:6px">${t('sourceCode')}: <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">${REPO_URL}</a></div></div>
        <div class="box2"><h4>🧩 ${t('appPlatform')}</h4><div class="small">${md(t('appsIntro'))}</div><div class="small" style="margin-top:6px">${md(t('appsDevIntro'))}</div></div>
        <div class="box2 small">${t('licenses')}</div>
        <div class="row" style="margin:14px 0 8px"><h4 class="grow" style="margin:0">📘 ${t('protocol')}</h4><button class="btn sm" data-act="dlSpec">⬇ spec.md</button></div>
        <pre class="spec">${esc(spec.trim())}</pre>`;
    }
  },
  async fillStats() {
    const el = $('#dStats'); if (!el) return;
    let est = null; try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch { /* ignore */ }
    let persisted = false; try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch { /* ignore */ }
    const nPriv = [...Store.ev.values()].filter((r) => r.ev.k === 'x').length;
    if (!$('#dStats')) return;
    const mine = new Set(['', ...App.joined, ...Object.keys(App.priv), ...App.appScopes]), helpers = [...Store.sc.keys()].filter((b) => !mine.has(b)).length;
    el.innerHTML = `<div>${t('events')}</div><div>${Store.ev.size} <span class="muted small">(${t('encryptedN', { n: nPriv })})</span></div>
      <div>${t('storeLimit')}</div><div>${fmtSize(Store.bytes)} / ${fmtSize(storeBudget())}${helpers ? ' · ' + t('helperBoards', { n: helpers }) : ''}</div>
      <div>${t('attCache')}</div><div>${Blobs.metaCount} · ${fmtSize(Blobs.total)}</div>
      <div>${t('browserStorage')}</div><div>${est ? fmtSize(est.usage || 0) + ' / ' + fmtSize(est.quota || 0) : '—'}${App.memOnly ? ' · ⚠ ' + t('memOnly') : ''}</div>
      <div>${t('persist')}</div><div>${persisted ? '✅ ' + t('persistOn') : `⚠ ${t('persistOff')} <button class="btn sm" data-act="persist">${t('requestPersist')}</button>`}</div>`;
  },
  async settingsAct(a, el) {
    switch (a) {
      case 'saveProfile': {
        const name = $('#pfName').value.trim().slice(0, 40), bio = $('#pfBio').value.trim().slice(0, 300);
        el.disabled = true;
        try { await publish('profile', '', '', { name, bio }); App.welcome = false; saveApp('welcome'); this.viewKey = null; toast(t('saved'), 'ok'); this.renderAll(); } finally { el.disabled = false; }
        break;
      }
      case 'addPeer': {
        const raw = $('#apIn').value, parts = raw.split(/[\s,;]+/).filter(Boolean); let n = 0, go = null;
        for (const p of parts) { const c = parseCode(p); if (!c) continue; const r = await applyCode(c); if (r && r.go) go = r.go; n += (c.a || []).length; }
        if (!n && !go) return toast(t('badCode'), 'bad');
        $('#apIn').value = ''; toast(t('peersAdded', { n }), 'ok');
        if (Net.state !== 'on' && !Net.connecting) Net.connect();
        if (go) location.hash = go;
        break;
      }
      case 'addNode': {
        const u = normNode($('#anIn').value); if (!u) return toast(t('badNode'), 'bad');
        if (isHttps() && u.startsWith('http:')) toast(t('httpsNote'), 'bad');
        el.disabled = true; const ok = await Net.probe(u); el.disabled = false;
        Net.addNodes([u], 'manual'); $('#anIn').value = '';
        toast(ok ? t('nodeOk') : t('nodeUnreachable'), ok ? 'ok' : 'bad');
        if (Net.state !== 'on' && !Net.connecting) Net.connect();
        break;
      }
      case 'reconnect': if (Net.c) Net.reset(); else if (!Net.connecting) Net.connect(); break;
      case 'rmPeer': Net.removePeer(el.dataset.addr); break;
      case 'rmNode': Net.removeNode(el.dataset.u); this.netChanged(); break;
      case 'persist': try { await navigator.storage.persist(); } catch { /* ignore */ } this.fillStats(); break;
      case 'exportHtml': case 'exportPack': {
        el.disabled = true;
        try {
          const pack = await buildPack({ full: false, blobs: !!($('#exBlobs') || {}).checked, apps: !!($('#exApps') || {}).checked, maxBlob: 30 * 1048576 });
          if (a === 'exportHtml') download(`dandelion-${stamp()}.html`, exportSnapshotHtml(pack), 'text/html');
          else download(`dandelion-pack-${stamp()}.json`, JSON.stringify(pack), 'application/json');
        } finally { el.disabled = false; }
        break;
      }
      case 'exportFull': {
        if (!(await ask(t('exportFull'), esc(t('fullWarn')), t('exportFull'), true))) return;
        const pack = await buildPack({ full: true, blobs: true, maxBlob: 200 * 1048576 });
        download(`dandelion-backup-${stamp()}.json`, JSON.stringify(pack), 'application/json');
        break;
      }
      case 'exportClean': download(`dandelion-${C.APP.split('/')[1]}.html`, exportSnapshotHtml({}), 'text/html'); break;
      case 'importPack':
        pickFiles(async (fs) => {
          for (const f of fs) {
            try {
              let txt = await f.text();
              if (/^\s*</.test(txt)) { const m = /<script[^>]*id="dandelion-snapshot"[^>]*>([\s\S]*?)<\/script>/.exec(txt); txt = m ? m[1] : '{}'; }
              const r = await importPack(JSON.parse(txt));
              toast(t('importDone', { n: r.added, total: r.total }), 'ok');
              if (r.apps) toast(t(JSON.parse(txt).full ? 'appsRestored' : 'appsOffered', { n: r.apps }), 'ok');
              if (r.identity && r.identity !== App.me.seed && (await ask(t('restoreTitle'), esc(t('importIdentity')), t('restore'), true))) {
                await kvSet('identity', { seed: r.identity, created: Date.now() }); location.reload();
              }
            } catch (e) { toast(t('importFail') + ': ' + (e.message || e), 'bad'); }
          }
          this.fillStats();
        }, '.json,.html,application/json,text/html');
        break;
      case 'showRec': $('#recCode').textContent = recoveryCode(App.me.seed); break;
      case 'copyRec': copyText(recoveryCode(App.me.seed)); break;
      case 'restoreId': {
        const seed = parseRecovery($('#recIn').value); if (!seed) return toast(t('badRecovery'), 'bad');
        if (seed === App.me.seed) return toast(t('sameIdentity'));
        if (!(await ask(t('restoreTitle'), esc(t('restoreWarn')), t('restore'), true))) return;
        await kvSet('identity', { seed, created: Date.now() }); location.reload();
        break;
      }
      case 'unblock': App.blocked.delete(el.dataset.pk); await saveApp('blocked'); Store.ver++; this.renderTab('identity'); this.renderAll(); break;
      case 'unmute': await Guard.readmit(el.dataset.pk); Tabs.kv(); setHTML($('#netDyn'), netDynHtml()); this.renderAll(); break;
      case 'untrust': App.trusted.delete(el.dataset.pk); await saveApp('trusted'); Guard.ver++; Guard._known = null; Tabs.kv(); setHTML($('#netDyn'), netDynHtml()); this.renderAll(); break;
      case 'dlSpec': download('dandelion-protocol-v1.md', specText(), 'text/markdown'); break;
      default: await Upd.act(a, el);
    }
  },
});

/* ---------- boot ---------- */
const specText = () => (window.DL_BOOT && DL_BOOT.pkg.spec) || ($('#dandelion-spec') || {}).textContent || '';
async function acquireDevice() {
  let id = await kvGet('device', null);
  if (!id || !/^d1-[0-9a-f]{8}$/.test(id)) { id = 'd1-' + hex(rnd(4)); await kvSet('device', id); }
  if (navigator.locks && navigator.locks.request) {
    const got = await new Promise((res) => {
      navigator.locks.request('dandelion-bbs-net', { ifAvailable: true }, (lock) => { res(!!lock); return lock ? new Promise(() => {}) : null; }).catch(() => res(true));
    });
    if (!got) {
      navigator.locks.request('dandelion-bbs-net', () => { promoteTab(); return new Promise(() => {}); }).catch(() => {});
      return { id, primary: false };
    }
  }
  return { id, primary: true };
}
/* a relay tab becomes the network tab when the previous one closes */
function promoteTab() {
  if (!Net.relay) return;
  Net.relay = false; Net.primary = true; Net.state = 'connecting'; UI.netChanged();
  Store.enforceSoon();
  if (typeof nkn !== 'undefined' && nkn.MultiClient) Net.init();
}
async function main() {
  try { await IDB.open(); } catch (e) { DB = MemDB; App.memOnly = true; log('IndexedDB unavailable', e); }
  App.settings = Object.assign({}, DEF_SETTINGS, await kvGet('settings', {}));
  applyLang(); applyTheme();
  try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch { /* old browser */ }
  await Cx.init();
  try { if (typeof nkn !== 'undefined' && nkn.ready) await nkn.ready; } catch { /* wasm optional */ }
  let id = await kvGet('identity', null);
  if (!id || typeof id.seed !== 'string' || !HEX64.test(id.seed)) { id = { seed: hex(rnd(32)), created: Date.now() }; await kvSet('identity', id); App.firstRun = true; }
  setIdentity(id.seed);
  App.joined = (await kvGet('joined', [LOBBY])).filter((b) => HEX64.test(b));
  if (!App.joined.includes(LOBBY)) App.joined.unshift(LOBBY);
  App.priv = await kvGet('priv', {}); App.hints = await kvGet('hints', {}); App.lastRead = await kvGet('lastRead', {});
  App.blocked = new Set(await kvGet('blocked', [])); App.notifSeen = await kvGet('notifSeen', 0); App.welcome = await kvGet('welcome', true);
  App.trusted = new Set(await kvGet('trusted', [])); App.dropped = new Set(await kvGet('dropped', []));
  const dev = await acquireDevice(); Net.devId = dev.id; Net.primary = dev.primary;
  if (!dev.primary) { Net.relay = true; Net.state = 'relay'; }
  if (!(await kvGet('appsBoardJoined', false))) { if (!App.joined.includes(APPS_BOARD)) App.joined.push(APPS_BOARD); await saveApp('joined'); await kvSet('appsBoardJoined', true); }
  await Guard.init(); await Store.load(); await Blobs.init();
  Tabs.init();
  await Apps.init();
  Upd.init().catch((e) => log('updates', e));
  UI.init();
  if (window.DL_BOOT) DL_BOOT.ok();
  if (App.memOnly) toast(t('memOnly'), 'bad');
  await importSnapshot();
  Store.enforceSoon();
  const srcCheck = () => { if (!Net.relay && navigator.onLine !== false) Apps.checkSources().then((n) => { if (n) UI.renderAll(); }).catch((e) => log('app sources', e)); };
  setTimeout(srcCheck, 60000); setInterval(srcCheck, 3600000);
  if (typeof nkn === 'undefined' || !nkn.MultiClient) { toast('NKN SDK failed to load', 'bad'); return; }
  if (!Net.relay) Net.init();
}
main().catch((e) => { console.error(e); if (window.DL_BOOT) DL_BOOT.fail(); const d = document.createElement('div'); d.className = 'toast bad'; d.style.cssText = 'position:fixed;top:20px;left:20px;z-index:99'; d.textContent = 'Startup error: ' + (e && e.message); document.body.appendChild(d); });
