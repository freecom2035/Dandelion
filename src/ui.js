/* ---------- i18n ---------- */
const LANGS = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어', es: 'Español', fr: 'Français', de: 'Deutsch', ru: 'Русский' };
function detectLang() {
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const x = String(l).toLowerCase();
    if (x.startsWith('zh')) return /tw|hk|mo|hant/.test(x) ? 'zh-TW' : 'zh-CN';
    const b = x.split('-')[0]; if (I18N[b]) return b;
  }
  return 'en';
}
function t(k, v) {
  let s = (I18N[App.lang] && I18N[App.lang][k]) ?? I18N.en[k] ?? k;
  if (v) s = s.replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));
  return s;
}
function applyLang() {
  App.lang = App.settings.lang === 'auto' || !LANGS[App.settings.lang] ? detectLang() : App.settings.lang;
  document.documentElement.lang = App.lang;
  try { UI.rtf = new Intl.RelativeTimeFormat(App.lang, { numeric: 'auto' }); } catch { UI.rtf = new Intl.RelativeTimeFormat('en'); }
}
function applyTheme() {
  const th = App.settings.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : App.settings.theme;
  document.documentElement.dataset.theme = th;
  if (typeof Apps !== 'undefined') Apps.themeChanged();
}
const boardIcon = (b) => (b === LOBBY ? '🏠' : b === APPS_BOARD ? '🧩' : App.priv[b] ? '🔒' : '#');
const saveSettings = () => kvSet('settings', App.settings);

/* ---------- formatting ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtSize(n) { if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
function ago(ts) {
  if (!ts) return '—';
  const s = (ts - Date.now()) / 1000, a = Math.abs(s);
  if (a < 45) return t('justNow');
  if (a < 3600) return UI.rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return UI.rtf.format(Math.round(s / 3600), 'hour');
  if (a < 86400 * 30) return UI.rtf.format(Math.round(s / 86400), 'day');
  return new Date(ts).toLocaleDateString(App.lang);
}
const fullTime = (ts) => new Date(ts).toLocaleString(App.lang);
const plain = (s) => String(s || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*_`>#~]/g, '').replace(/\s+/g, ' ').trim();
const URL_RE = /\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g;
function md(src) {
  const bl = [], ph = (h) => { bl.push(h); return '\u0000' + (bl.length - 1) + '\u0000'; };
  const s = esc(src).replace(/```([\s\S]*?)```/g, (_, code) => ph('<pre><code>' + code.replace(/^\n/, '') + '</code></pre>'));
  const inline = (x) => x
    .replace(/`([^`\n]+)`/g, (_, c) => ph('<code>' + c + '</code>'))
    .replace(URL_RE, (u) => ph(`<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`))
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>')
    .replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  let out = '', q = [];
  const flushQ = () => { if (q.length) { out += '<blockquote>' + q.map(inline).join('<br>') + '</blockquote>'; q = []; } };
  for (const ln of s.split('\n')) {
    if (/^&gt;( |$)/.test(ln)) { q.push(ln.replace(/^&gt; ?/, '')); continue; }
    flushQ(); out += inline(ln) + '<br>';
  }
  flushQ();
  return out.replace(/(<br>)+$/, '').replace(/\u0000(\d+)\u0000/g, (_, i) => bl[+i]);
}
const AVC = new Map();
function avatar(pk, size = 24) {
  let svg = AVC.get(pk);
  if (!svg) {
    const hue = parseInt(pk.slice(0, 3), 16) % 360, fg = `hsl(${hue} 62% 56%)`;
    let r = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
      if (parseInt(pk[3 + y * 3 + x], 16) & 1) { r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; if (x < 2) r += `<rect x="${4 - x}" y="${y}" width="1" height="1"/>`; }
    }
    svg = `<svg viewBox="-0.6 -0.6 6.2 6.2" fill="${fg}"><rect x="-0.6" y="-0.6" width="6.2" height="6.2" fill-opacity=".16"/>${r}</svg>`;
    AVC.set(pk, svg);
  }
  return `<span class="av" style="width:${size}px;height:${size}px">${svg}</span>`;
}
const nameOf = (pk) => { const p = Store.profiles.get(pk); return (p && p.name) || t('anon'); };
function authorHtml(pk, size, b, link) {
  const o = b && ownerOf(b);
  return `<span class="au${link ? ' lk' : ''}" title="${pk}"${link ? ` data-go="#/u/${pk}"` : ''}>${avatar(pk, size)}<b class="ell">${esc(nameOf(pk))}</b><span class="fp">#${pk.slice(0, 4)}</span>`
    + (o === pk ? `<span class="tag ac">${t('owner')}</span>` : '') + (pk === App.me.pk ? `<span class="tag">${t('you')}</span>` : '') + '</span>';
}
function fileIcon(m) { m = m || ''; return /^image\//.test(m) ? '🖼' : /^audio\//.test(m) ? '🎵' : /^video\//.test(m) ? '🎬' : /pdf/.test(m) ? '📕' : /zip|rar|7z|tar|gzip|compressed/.test(m) ? '🗜' : /^text\//.test(m) ? '📝' : '📄'; }
const safeName = (n) => (str(n, 120).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'file');
const errText = (e) => { const m = String((e && e.message) || e); return ({ nopeer: t('errNoPeer'), unavailable: t('errUnavailable'), hash: t('errCorrupt'), decrypt: t('errDecrypt'), offline: t('errOffline'), badCore: t('errBadCore'), needLoader: t('errNeedLoader'), sameCore: t('errSameCore'), badUrl: t('errBadUrl'), fetchFail: t('errFetchFail'), timeout: t('errTimeout'), srcOther: t('errSrcOther'), tooBig: t('errTooBig') })[m] || (/^http\d+$/.test(m) ? t('errHttp', { s: m.slice(4) }) : m); };
const pendTag = (r) => (Store.pend.has(r.id) ? `<span class="tag pend" title="${t('pendingTip')}">⏳ ${t('pending')}</span>` : '');
function setHTML(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }

/* ---------- small widgets ---------- */
function toast(msg, cls) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + (cls || ''); el.textContent = msg;
  box.appendChild(el); setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, cls === 'bad' ? 5200 : 3200);
}
function modal({ title, body, foot, wide, onClose }) {
  const m = document.createElement('div'); m.className = 'mask';
  m.innerHTML = `<div class="modal ${wide ? 'wide' : ''}"><div class="mh"><h3>${esc(title)}</h3><button class="ibtn" data-x>✕</button></div><div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
  document.body.appendChild(m);
  let closed = false;
  const close = (silent) => { if (closed) return; closed = true; m.remove(); if (!silent && onClose) onClose(); };
  m._close = close;
  m.addEventListener('mousedown', (e) => { if (e.target === m) close(); });
  m.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => close()));
  setTimeout(() => { const f = m.querySelector('input:not([type=checkbox]),textarea'); if (f) f.focus(); }, 30);
  return { el: m, close };
}
function ask(title, html, okLabel, danger) {
  return new Promise((res) => {
    const m = modal({ title, body: `<div>${html}</div>`, foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(okLabel || t('ok'))}</button>`, onClose: () => res(false) });
    m.el.querySelector('[data-ok]').onclick = () => { m.close(true); res(true); };
  });
}
function popover(anchor, html, onPick) {
  closePop();
  const el = document.createElement('div'); el.className = 'popm'; el.innerHTML = html; document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + 'px';
  el.style.top = (r.bottom + 6 + el.offsetHeight > innerHeight ? r.top - el.offsetHeight - 6 : r.bottom + 6) + 'px';
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { closePop(); onPick(b.dataset.v); } });
  UI.pop = el;
}
function closePop() { if (UI.pop) { UI.pop.remove(); UI.pop = null; } }
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); }
  catch { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove(); }
  toast(t('copied'), 'ok');
}
function autosize(ta) { if (!ta) return; ta.style.height = 'auto'; ta.style.height = Math.min(220, ta.scrollHeight) + 'px'; }
function pickFiles(cb, accept) {
  const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (accept) i.accept = accept;
  i.onchange = () => cb([...i.files]); i.click();
}
const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

/* ---------- attachments ---------- */
function loadImgEl(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; im.src = u; });
}
const toBlobP = (cv, type, q) => new Promise((r) => cv.toBlob(r, type, q));
async function compressImage(file) {
  let src; try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { src = await loadImgEl(file); }
  const W0 = src.width || src.naturalWidth, H0 = src.height || src.naturalHeight;
  if (!W0 || !H0) throw new Error('img');
  let scale = Math.min(1, C.IMG_SIDE / Math.max(W0, H0)), q = 0.85, out = null, w = 0, h = 0;
  for (let i = 0; i < 7; i++) {
    w = Math.max(1, Math.round(W0 * scale)); h = Math.max(1, Math.round(H0 * scale));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.drawImage(src, 0, 0, w, h);
    out = await toBlobP(cv, 'image/webp', q);
    if (!out || out.type !== 'image/webp') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(src, 0, 0, w, h); out = await toBlobP(cv, 'image/jpeg', q); }
    if (!out) throw new Error('img');
    if (out.size <= C.IMG_TARGET) break;
    if (q > 0.62) q -= 0.1; else scale *= 0.8;
  }
  return { blob: out, w, h };
}
async function prepareAttachment(file, b) {
  let bytes = null, mime = file.type || 'application/octet-stream', name = str(file.name, 120) || 'file', iw = 0, ih = 0;
  if (/\.dapp$/i.test(name)) mime = APP_MIME;
  const image = /^image\//.test(mime) && !/svg/.test(mime);
  if (image && !(mime === 'image/gif' && file.size <= C.GIF_RAW_MAX)) {
    try {
      const r = await compressImage(file);
      bytes = new Uint8Array(await r.blob.arrayBuffer()); mime = r.blob.type; iw = r.w; ih = r.h;
      name = name.replace(/\.[^.]+$/, '') + (mime === 'image/webp' ? '.webp' : '.jpg');
    } catch { bytes = null; mime = file.type || 'application/octet-stream'; }
  }
  if (!bytes) { if (file.size > C.MAX_FILE) throw new Error('tooBig'); bytes = new Uint8Array(await file.arrayBuffer()); }
  if (bytes.length > C.MAX_FILE) throw new Error('tooBig');
  let hint = null;
  if (mime === APP_MIME) try {
    const p = await Apps.parse(bytes); hint = { k: appKeyOf(p.name, p.pub), v: p.version, t: locMap(p.title, 60) || p.name, d: locMap(p.desc, 160), i: str(p.icon, 8) };
    if (!hint.d) delete hint.d; if (!hint.i) delete hint.i; if (p.parent) hint.p = p.parent; if (p.inherits && p.inherits.length) hint.f = p.inherits.slice(0, 8);
    name = `${p.name}-${p.version}.dapp`;
  } catch { /* not a valid package: a plain file */ }
  const prev = isImgMime(mime) ? URL.createObjectURL(new Blob([bytes], { type: mime })) : null;
  let stored = bytes; const pi = App.priv[b];
  if (pi) { const n = rnd(24), box = nacl.secretbox(bytes, n, unhex(pi.k)); stored = new Uint8Array(24 + box.length); stored.set(n); stored.set(box, 24); }
  const h = hex(sha256(stored));
  await Blobs.put(h, stored, 1);
  if (prev) Blobs.urls.set(h, prev);
  const att = { h, n: name, m: str(mime, 80), s: stored.length };
  if (iw && ih) { att.iw = iw; att.ih = ih; }
  if (hint) att.app = hint;
  if (ADDR.test(Net.addr || '')) att.o = [Net.addr];
  return { att, prev };
}

/* ---------- views ---------- */
function imgBox(a, rec, thumb) {
  const u = Blobs.urls.get(a.h);
  const ar = !thumb && a.iw > 0 && a.ih > 0 && Number.isSafeInteger(a.iw) && Number.isSafeInteger(a.ih) ? ` style="aspect-ratio:${a.iw}/${a.ih}"` : '';
  return `<div class="im ${u ? '' : 'loading'}" data-h="${a.h}" data-e="${rec.id}"${thumb ? '' : ' data-act="img"'}${ar}>${u ? `<img src="${u}" class="ld" alt="">` : '<span class="st"></span>'}</div>`;
}
function attHtml(rec) {
  const all = attsOf(rec.c); if (!all.length) return '';
  const imgs = all.filter((a) => isImgMime(a.m)), files = all.filter((a) => !isImgMime(a.m));
  let h = '';
  if (imgs.length) h += `<div class="gal ${imgs.length === 1 ? 'one' : ''}">${imgs.map((a) => imgBox(a, rec)).join('')}</div>`;
  if (files.length) h += `<div class="files">${files.map((a) => (isAppAtt(a) ? UI.dappCard(a, rec, Apps.meta.get(a.h) || null, false, appHint(a)) : `<div class="file"><div class="fi">${isPlatformAtt(a) ? '✿' : fileIcon(a.m)}</div><div class="grow" style="min-width:0"><div class="ell">${esc(safeName(a.n))}</div><div class="small muted">${fmtSize(a.s)} · ${esc(str(a.m, 60))}${isPlatformAtt(a) ? ` · <span class="tag ac" title="${esc(t('platformPkgTip'))}">✿ ${t('platformPkg')}</span>` : ''}</div><div class="prog hidden"><i></i></div></div>${isPlatformAtt(a) ? `<button class="btn sm" data-act="coreAtt" data-h="${a.h}" data-e="${rec.id}" title="${esc(t('coreFromPostTip'))}">⬆ ${t('coreFromPost')}</button>` : ''}<button class="btn sm" data-act="dl" data-h="${a.h}" data-e="${rec.id}">⬇ ${t('download')}</button></div>`)).join('')}</div>`;
  return h;
}
function actsHtml(r, isRoot) {
  let h = '<div class="acts">';
  for (const [e, x] of reactsOf(r.id)) h += `<button class="react ${x.mine ? 'on' : ''}" data-act="react" data-id="${r.id}" data-e="${esc(e)}" title="${esc([...x.who].slice(0, 12).map(nameOf).join(', '))}">${esc(e)}<span class="n">${x.n}</span></button>`;
  h += `<button class="react" data-act="pick" data-id="${r.id}" title="${t('addReaction')}">☺<span class="n">+</span></button>`;
  h += `<button class="btn ghost sm" data-act="replyTo" data-id="${isRoot ? '' : r.id}">↩ ${t('reply')}</button>`;
  return h + `<span class="grow"></span><button class="btn ghost sm" data-act="more" data-id="${r.id}" title="${t('more')}">⋯</button></div>`;
}
function threadCard(r, on, folded) {
  const c = r.c, reps = repliesOf(r), all = attsOf(c), imgs = folded ? [] : all.filter((a) => isImgMime(a.m) && a.s <= 700000).slice(0, 4), files = all.length - all.filter((a) => isImgMime(a.m)).length;
  const pinned = modState(r.b).pins.has(r.id), body = plain(str(c.body, 400));
  return `<button class="card ${on ? 'on' : ''} ${folded ? 'folded' : ''}" data-go="#/t/${r.id}">
    <div class="row">${authorHtml(r.a, 22, r.b, true)}<span class="grow"></span><span class="small muted" title="${fullTime(r.t)}">${ago(r.t)}</span></div>
    <h3>${pinned ? '📌 ' : ''}${esc(str(c.title, 200) || t('untitled'))}</h3>
    ${body ? `<div class="ex">${esc(body)}</div>` : ''}
    ${imgs.length ? `<div class="thumbs">${imgs.map((a) => imgBox(a, r, true)).join('')}</div>` : ''}
    <div class="meta"><span>💬 ${reps.length}</span>${files ? `<span>📎 ${files}</span>` : ''}<span>${t('lastActive')} ${ago(Store.lastAct.get(r.id) || r.t)}</span>${pendTag(r)}${folded ? `<span class="tag">${t(Guard.fold(r) === 'pending' ? 'pendingApproval' : 'mutedTag')}</span>` : ''}</div></button>`;
}
function replyHtml(x) {
  const re = typeof x.c.re === 'string' ? Store.ev.get(x.c.re) : null;
  return `<article class="post reply" id="p-${x.id}"><div class="hd">${authorHtml(x.a, 26, x.b, true)}<span class="tm" title="${fullTime(x.t)}">${ago(x.t)}</span>${pendTag(x)}</div>`
    + (re && re.k === 'reply' && visible(re) ? `<div class="quote" data-act="jump" data-id="${re.id}">↪ <b>${esc(nameOf(re.a))}</b>: ${esc(plain(str(re.c.body, 160)))}</div>` : '')
    + `<div class="body">${md(str(x.c.body, 20000))}</div>${attHtml(x)}${actsHtml(x, false)}</article>`;
}

const UI = {
  v: { mode: 'board', b: null, t: null }, q: '', drafts: {}, atts: { reply: [], thread: [] }, replyTo: null, compFor: null,
  rtf: null, pop: null, _s: 0, _n: 0, viewKey: null, settingsTab: null,

  init() {
    this.renderShell();
    document.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('change', (e) => this.onChange(e));
    document.addEventListener('keydown', (e) => this.onKey(e));
    addEventListener('hashchange', () => this.route());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.schedule(); this.netChanged(); } });
    setInterval(() => this.schedule(), 30000);
    this.initPtt();
    this.route();
  },
  renderShell() {
    $('#app').innerHTML = `
      <aside id="side">
        <div class="brand"><div class="logo">✿</div><div><b>Dandelion</b><span>${t('tagline')}</span></div></div>
        <button class="pill" id="netPill" data-act="settings" data-tab="network"></button>
        <nav id="nav" class="scroll"></nav>
        <div class="side-foot"><button class="me" id="meBtn" data-act="settings" data-tab="profile"></button><button class="ibtn" data-act="settings" data-tab="network" title="${t('settings')}">⚙</button></div>
      </aside>
      <section id="listPane"><header class="bar" id="listBar"></header><div id="listTools"></div><div id="threadList" class="scroll"></div></section>
      <section id="detailPane"><header class="bar" id="detailBar"></header><div id="detailBody" class="scroll"></div><div id="composerWrap"></div></section>
      <section id="appPane"><header class="bar" id="appBar"></header><div id="appWrap"><div id="appBody"></div><aside id="tablePanel"></aside></div></section>`;
    this.viewKey = null; this.compFor = null;
    if (typeof Apps !== 'undefined') Apps.unmount();
  },
  /* background tabs don't render at all; they catch up once on visibilitychange */
  schedule() { if (this._s || document.hidden) return; this._s = setTimeout(() => { this._s = 0; this.renderAll(); }, Store.ev.size > 50000 ? 400 : 120); },
  renderAll() {
    if (this.v.mode === 'app') { this.renderSide(); this.renderAppPane(); this.renderPill(); return; }
    if (Apps.inst) Apps.unmount();
    this.renderSide(); this.renderList(); this.renderDetail(); this.renderComposer(); this.renderPill();
  },
  netChanged() {
    if (this._n || document.hidden) return;
    this._n = setTimeout(() => { this._n = 0; this.renderPill(); const d = $('#netDyn'); if (d && !d.contains(document.activeElement)) setHTML(d, netDynHtml()); }, 700);
  },
  route() {
    const h = location.hash; let m;
    if ((m = /^#\/t\/([0-9a-f]{64})/.exec(h))) { const r = Store.ev.get(m[1]); this.v = { mode: 'board', b: r ? r.b : this.v.b || LOBBY, t: m[1] }; }
    else if ((m = /^#\/b\/([0-9a-f]{64})/.exec(h))) this.v = { mode: 'board', b: m[1], t: null };
    else if (h === '#/discover') this.v = { mode: 'discover', b: null, t: null };
    else if ((m = /^#\/u\/([0-9a-f]{64})$/.exec(h))) this.v = { mode: 'user', pk: m[1], b: null, t: null };
    else if (h === '#/notif') { this.v = { mode: 'notif', b: null, t: null }; App.notifSeen = Date.now(); saveApp('notifSeen'); Store.ver++; }
    else if ((m = /^#\/apps(?:\/([a-z0-9.-]+))?$/.exec(h))) this.v = { mode: 'apps', sel: m[1] && APP_KEY.test(m[1]) ? m[1] : null, b: null, t: null };
    else if ((m = /^#\/a\/([a-z0-9./-]+?)(?::(.*))?$/.exec(h))) {
      const chain = m[1].split('/').filter(Boolean), path = m[2] && PATH_RE.test(m[2]) ? m[2] : '';
      if (!(this.v.mode === 'app' && this.v.chain.join('/') === chain.join('/'))) this.appErr = null;
      this.v = { mode: 'app', chain: chain.every((k) => APP_KEY.test(k)) ? chain.slice(0, AL.DEPTH) : [], path, b: null, t: null };
    } else if (h.startsWith('#join=')) { const code = h.slice(6); history.replaceState(null, '', location.pathname + location.search + '#/b/' + LOBBY); this.v = { mode: 'board', b: LOBBY, t: null }; setTimeout(() => this.joinDialog(code), 50); }
    else this.v = { mode: 'board', b: LOBBY, t: null };
    const app = $('#app'); app.classList.toggle('thread', !!this.v.t || (this.v.mode === 'apps' && !!this.v.sel)); app.classList.remove('drawer');
    app.classList.toggle('appmode', this.v.mode === 'app');
    this.viewKey = null; this.replyTo = null; closePop();
    this.renderAll();
    const db = $('#detailBody'); if (db && this.v.t) db.scrollTop = 0;
  },
  /* the network may die out locally; nudge the user to pass on a snapshot while they still have content */
  lonelyHtml() {
    if (Net.relay || !Net.lonelySince || Date.now() - Net.lonelySince < 10 * 60000 || this._lonelyHide) return '';
    return `<div class="welcome"><h4>🌱 ${t('lonelyTitle')}</h4><div class="small">${t('lonelyText')}</div>
      <div class="row small" style="margin-top:8px"><button class="btn pri sm" data-act="exportHtml">⬇ ${t('exportNow')}</button><button class="btn sm" data-act="settings" data-tab="network">${t('addPeer')}</button><span class="grow"></span><a href="#" data-act="hideLonely">${t('dismiss')}</a></div></div>`;
  },
  markRead(b) { if ((App.lastRead[b] || 0) < Date.now() - 2000) { App.lastRead[b] = Date.now(); Store.ver++; clearTimeout(this._lr); this._lr = setTimeout(() => saveApp('lastRead'), 1500); } },

  renderPill() {
    const el = $('#netPill'); if (!el) return;
    const rl = Net.relay ? (Tabs.net && Date.now() - Tabs.net.at < 15000 ? Tabs.net : null) : null;
    const n = rl ? rl.n : Net.active().length, st = Net.relay ? (rl ? rl.st : 'connecting') : !Net.ready() && Nos.ready() ? 'nostr' : Net.state;
    const dot = st === 'on' ? (n ? 'ok' : 'warn') : st === 'connecting' || st === 'nostr' ? 'warn' : 'bad';
    const txt = (st === 'on' ? (n ? t('onlinePeers', { n }) : t('searchingPeers')) : st === 'nostr' ? t('nostrOnly', { n }) : st === 'connecting' ? t('connecting') : t('offlineLocal')) + (Net.relay ? ' · ' + t('relayTab') : '');
    const up = Upd.cur && Upd.ready(); el.dataset.tab = up ? 'about' : 'network';
    setHTML(el, `<span class="dot ${dot}"></span><span class="grow ell">${txt}</span>${Store.pend.size ? `<span class="tag pend">⏳ ${Store.pend.size}</span>` : ''}${up ? `<span class="tag ac" title="${esc(t('coreReady', { v: up.v }))}">⬆ v${esc(up.v)}</span>` : ''}`);
    setHTML($('#meBtn'), `${avatar(App.me.pk, 30)}<div style="min-width:0"><div class="ell"><b>${esc(nameOf(App.me.pk))}</b></div><div class="small muted mono">#${App.me.pk.slice(0, 8)}</div></div>`);
  },
  renderSide() {
    const un = unreadMap(), nNotif = notifList().filter((r) => r.t > App.notifSeen).length;
    const nav = (go, ic, label, badge, on) => `<button class="nv ${on ? 'on' : ''}" data-go="${go}"><span class="ic">${ic}</span><span class="ell grow">${esc(label)}</span>${badge ? `<span class="badge">${badge > 99 ? '99+' : badge}</span>` : ''}</button>`;
    let h = `<div class="navh">${t('myBoards')}<button data-act="newBoard" title="${t('newBoard')}">＋</button></div>`;
    for (const b of App.joined) {
      const bi = boardInfo(b);
      h += nav('#/b/' + b, boardIcon(b), bi.name, this.v.mode === 'board' && this.v.b === b ? 0 : un[b], this.v.mode === 'board' && this.v.b === b);
    }
    h += this.appsNav(nav);
    h += `<div class="navh">${t('explore')}</div>`;
    h += nav('#/discover', '🧭', t('discover'), 0, this.v.mode === 'discover');
    h += nav('#/notif', '🔔', t('notifications'), this.v.mode === 'notif' ? 0 : nNotif, this.v.mode === 'notif');
    h += `<button class="nv" data-act="join"><span class="ic">🔗</span><span class="ell grow">${t('joinByCode')}</span></button>`;
    setHTML($('#nav'), h);
  },
  renderList() {
    if (this.v.mode === 'apps') { this.viewKey = null; this.renderAppCenter(); return; }
    const v = this.v, bar = $('#listBar'), tools = $('#listTools'), list = $('#threadList');
    const key = [v.mode, v.b, v.pk, v.pk && nameOf(v.pk), App.lang, App.joined.includes(v.b), v.b && boardInfo(v.b).name, App.welcome].join('|');
    if (this.viewKey !== key) {
      this.viewKey = key;
      if (v.mode === 'board') {
        const bi = boardInfo(v.b), joined = App.joined.includes(v.b);
        setHTML(bar, `<button class="ibtn mobile-only" data-act="menu">☰</button>
          <div class="grow" style="min-width:0"><h2 class="ell">${boardIcon(v.b)} ${esc(bi.name)}</h2><div class="sub ell">${esc(bi.desc || (bi.priv ? t('privateHint') : t('publicHint')))}</div></div>
          ${joined ? '' : `<button class="btn sm" data-act="joinBoard">${t('join')}</button>`}
          <button class="ibtn" data-act="boardMenu" title="${t('more')}">⋯</button>
          <button class="btn pri sm" data-act="newThread">＋ ${t('newThread')}</button>`);
        const welcome = v.b === LOBBY && App.welcome ? `<div class="welcome"><h4>🌼 ${t('welcomeTitle')}</h4><div class="small">${t('welcomeText')}</div>
          <div class="row" style="margin-top:10px"><input class="inp" id="wName" maxlength="40" placeholder="${t('nickPh')}"><button class="btn pri sm" data-act="saveNick">${t('save')}</button></div>
          <div class="row small" style="margin-top:8px"><a href="#" data-act="settings" data-tab="identity">🔑 ${t('backupNow')}</a><span class="grow"></span><a href="#" data-act="dismissWelcome">${t('dismiss')}</a></div></div>` : '';
        setHTML(tools, `<div style="padding:10px 10px 0">${welcome}<div class="search"><span class="muted">⌕</span><input id="q" placeholder="${t('searchPh')}" value="${esc(this.q)}"></div></div>`);
        const qi = $('#q'); if (qi) qi.oninput = () => { this.q = qi.value; this.renderList(); };
      } else if (v.mode === 'user') {
        const pf = Store.profiles.get(v.pk);
        setHTML(bar, `<button class="ibtn" data-act="histBack">←</button>${avatar(v.pk, 30)}<div class="grow" style="min-width:0"><h2 class="ell">${esc(nameOf(v.pk))} <span class="fp mono small muted">#${v.pk.slice(0, 8)}</span></h2><div class="sub ell">${esc(str(pf && pf.bio, 300) || t('userPosts'))}</div></div>`);
        setHTML(tools, '');
      } else {
        setHTML(bar, `<button class="ibtn mobile-only" data-act="menu">☰</button><div class="grow"><h2>${v.mode === 'discover' ? '🧭 ' + t('discover') : '🔔 ' + t('notifications')}</h2><div class="sub">${v.mode === 'discover' ? t('discoverSub') : t('notifSub')}</div></div>`
          + (v.mode === 'discover' ? `<button class="btn sm" data-act="join">🔗 ${t('joinByCode')}</button><button class="btn pri sm" data-act="newBoard">＋ ${t('newBoard')}</button>` : ''));
        setHTML(tools, '');
      }
    }
    if (v.mode === 'board') {
      if (document.visibilityState === 'visible') this.markRead(v.b);
      let th = threadsOf(v.b), fd = foldedOf(v.b);
      const q = this.q.trim().toLowerCase(), match = (r) => (str(r.c.title, 200) + ' ' + str(r.c.body, 20000)).toLowerCase().includes(q);
      if (q) { th = th.filter(match); fd = fd.filter(match); }
      const locked = App.priv[v.b] ? 0 : (Store.locked.get(v.b) || []).length, showF = this.showFolded === v.b;
      const fold = fd.length ? `<button class="foldbar" data-act="toggleFolded">${showF ? '▾ ' + t('hideFolded') : '▸ ' + t('foldedN', { n: fd.length })}</button>${showF ? fd.slice(0, 200).map((r) => threadCard(r, r.id === v.t, true)).join('') : ''}` : '';
      setHTML(list, this.lonelyHtml() + (th.length ? th.slice(0, 300).map((r) => threadCard(r, r.id === v.t)).join('') + fold
        : `<div class="empty"><div class="big">${q ? '🔍' : '🌱'}</div>${q ? t('noMatch') : t('noThreads')}${locked ? `<div class="small">${t('lockedN', { n: locked })}</div>` : ''}${q ? '' : `<div style="margin-top:14px"><button class="btn pri" data-act="newThread">＋ ${t('newThread')}</button></div>`}</div>` + fold));
    } else if (v.mode === 'user') {
      const ps = App.blocked.has(v.pk) ? [] : [...Store.ev.values()].filter((r) => r.a === v.pk && r.k === 'post' && !isDeleted(r) && !Guard.fold(r)).sort((x, y) => y.t - x.t).slice(0, 200);
      setHTML(list, ps.length ? ps.map((r) => threadCard(r, false)).join('') : `<div class="empty"><div class="big">🌱</div>${t(App.blocked.has(v.pk) ? 'userBlocked' : 'noUserPosts')}</div>`);
    } else if (v.mode === 'discover') {
      const bs = [...Store.boards.values()].filter((b) => !b.priv && !App.joined.includes(b.id) && !App.blocked.has(b.owner) && !Guard.isMuted(b.owner))
        .map((b) => { const th = threadsOf(b.id); let last = b.t; for (const r of th) last = Math.max(last, Store.lastAct.get(r.id) || r.t); return { b, n: th.length, last }; })
        .sort((x, y) => y.last - x.last).slice(0, 200);
      setHTML(list, bs.length ? bs.map(({ b, n, last }) => `<div class="card" data-go="#/b/${b.id}"><div class="row"><h3 class="grow ell"># ${esc(b.name)}</h3><button class="btn sm" data-act="joinBoard" data-b="${b.id}">${t('join')}</button></div>${b.desc ? `<div class="ex">${esc(b.desc)}</div>` : ''}<div class="meta">${authorHtml(b.owner, 18)}<span>📝 ${n}</span><span>${t('lastActive')} ${ago(last)}</span></div></div>`).join('')
        : `<div class="empty"><div class="big">🧭</div>${t('noBoards')}<div style="margin-top:14px"><button class="btn pri" data-act="newBoard">＋ ${t('newBoard')}</button></div></div>`);
    } else {
      const ns = notifList();
      setHTML(list, ns.length ? ns.map((r) => {
        const tg = Store.ev.get(r.p); const root = r.k === 'reply' ? Store.ev.get(r.p) : tg && tg.k === 'reply' ? Store.ev.get(tg.p) : tg;
        const title = root && root.k === 'post' ? str(root.c.title, 120) : '';
        const what = r.k === 'reply' ? t('nReplied', { title }) : t('nReacted', { e: str(r.c.e, 16), title });
        return `<button class="card" data-go="#/t/${root ? root.id : r.p}"><div class="row">${authorHtml(r.a, 22, '', true)}<span class="grow"></span><span class="small muted">${ago(r.t)}</span></div><div class="ex" style="margin-top:6px">${esc(what)}</div>${r.k === 'reply' ? `<div class="quote">${esc(plain(str(r.c.body, 160)))}</div>` : ''}</button>`;
      }).join('') : `<div class="empty"><div class="big">🔔</div>${t('noNotif')}</div>`);
    }
    this.hydrate(list);
  },
  renderDetail() {
    if (this.v.mode === 'apps') { this.renderAppDetail(); return; }
    const bar = $('#detailBar'), body = $('#detailBody'); if (!bar) return;
    const r = this.v.t ? Store.ev.get(this.v.t) : null;
    if (!this.v.t) {
      setHTML(bar, `<div class="grow"><h2>${t('welcomeShort')}</h2></div>`);
      setHTML(body, `<div class="empty"><div class="big">✿</div><div>${t('pickThread')}</div><div class="small" style="max-width:420px;margin:12px auto 0">${t('howItWorks')}</div></div>`);
      return;
    }
    if (!r || r.k !== 'post') {
      if (!r && this._fetching !== this.v.t) { this._fetching = this.v.t; Net.fetchIds([this.v.t]).catch(() => {}); }
      setHTML(bar, `<button class="ibtn back" data-act="back">←</button><div class="grow"><h2>…</h2></div>`);
      setHTML(body, `<div class="empty"><div class="spin"></div><div style="margin-top:10px">${t('lookingFor')}</div></div>`);
      return;
    }
    if (this.v.b !== r.b) { this.v.b = r.b; this.viewKey = null; this.renderList(); this.renderSide(); }
    const bi = boardInfo(r.b), c = r.c, ms = modState(r.b), allR = repliesOf(r), reps = [], frep = [];
    for (const x of allR) (Guard.fold(x) ? frep : reps).push(x);
    const showF = this.showFolded === r.id;
    const fold = frep.length ? `<button class="foldbar" data-act="toggleFolded" data-id="${r.id}">${showF ? '▾ ' + t('hideFolded') : '▸ ' + t('foldedN', { n: frep.length })}</button>${showF ? `<div class="folded">${frep.slice(0, 300).map(replyHtml).join('')}</div>` : ''}` : '';
    setHTML(bar, `<button class="ibtn back" data-act="back">←</button><div class="grow" style="min-width:0"><div class="sub ell">${bi.priv ? '🔒' : '#'} ${esc(bi.name)}</div><h2 class="ell">${esc(str(c.title, 200) || t('untitled'))}</h2></div>`);
    const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80, top = body.scrollTop;
    const html = `<article class="post root" id="p-${r.id}"><div class="hd">${authorHtml(r.a, 30, r.b, true)}<span class="tm" title="${fullTime(r.t)}">${ago(r.t)}</span>${ms.pins.has(r.id) ? `<span class="tag ac">📌 ${t('pinned')}</span>` : ''}${pendTag(r)}</div>
      <h1>${esc(str(c.title, 200) || t('untitled'))}</h1><div class="body">${md(str(c.body, 20000))}</div>${attHtml(r)}${actsHtml(r, true)}</article>
      <div class="replies-h">${t('nReplies', { n: reps.length })}</div>${reps.slice(-1000).map(replyHtml).join('') || `<div class="empty small" style="padding:20px">${t('noReplies')}</div>`}${fold}<div style="height:8px"></div>`;
    if (setHTML(body, html)) { body.scrollTop = this._stick && atBottom ? body.scrollHeight : top; this._stick = false; }
    this.hydrate(body);
  },
  renderComposer() {
    const wrap = $('#composerWrap'); if (!wrap) return;
    const r = this.v.t ? Store.ev.get(this.v.t) : null, key = r && r.k === 'post' ? r.id : '';
    if (this.compFor === key) return;
    const ta0 = $('#ctext'); if (this.compFor && ta0) this.drafts[this.compFor] = ta0.value;
    this.compFor = key; this.atts.reply = []; this.replyTo = null;
    if (!key) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = `<div class="composer"><div class="replyto hidden" id="replyTo"></div><div class="box" id="cbox"><div class="chips" id="chips-reply"></div>
      <textarea id="ctext" rows="1" placeholder="${t('replyPh')}"></textarea>
      <div class="tools"><button class="ibtn" data-act="attach" data-target="reply" title="${t('attach')}">📎</button><span class="small muted grow ell" id="cstat"></span><button class="btn pri sm" id="csend" data-act="sendReply">${t('send')}</button></div></div></div>`;
    const ta = $('#ctext'); ta.value = this.drafts[key] || ''; autosize(ta);
    ta.addEventListener('input', () => autosize(ta));
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.sendReply(); } });
    this.bindDrop($('#cbox'), 'reply', () => r.b);
  },
  bindDrop(el, target, boardFn) {
    if (!el) return;
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop'));
    el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drop'); if (e.dataTransfer.files.length) this.addFiles(target, [...e.dataTransfer.files], boardFn()); });
    el.addEventListener('paste', (e) => { const fs = [...(e.clipboardData ? e.clipboardData.files : [])]; if (fs.length) { e.preventDefault(); this.addFiles(target, fs, boardFn()); } });
  },
  hydrate(root) {
    for (const el of root.querySelectorAll('.im.loading:not([data-hy])')) {
      el.dataset.hy = '1';
      const rec = Store.ev.get(el.dataset.e); if (!rec) continue;
      const a = attsOf(rec.c).find((x) => x.h === el.dataset.h); if (!a) continue;
      const st = el.querySelector('.st');
      Blobs.url(a, rec.b, Blobs.hintsOf(rec, a), (p) => { if (st) st.textContent = Math.round(p * 100) + '%'; })
        .then((u) => {
          for (const x of document.querySelectorAll(`.im[data-h="${a.h}"]`)) {
            x.classList.remove('loading'); delete x.dataset.err;
            const im = document.createElement('img'); im.alt = ''; im.onload = () => im.classList.add('ld'); im.src = u;
            x.textContent = ''; x.appendChild(im);
          }
        })
        .catch((e) => { el.classList.remove('loading'); el.dataset.err = '1'; if (st) st.innerHTML = `⚠ ${esc(errText(e))}<br><u>${t('retry')}</u>`; });
    }
  },
  setReplyTo(id) {
    this.replyTo = id || null;
    const el = $('#replyTo'); if (!el) return;
    const r = id && Store.ev.get(id);
    if (!r) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    el.innerHTML = `↪ ${t('replyingTo')} <b>${esc(nameOf(r.a))}</b>: <span class="ell grow">${esc(plain(str(r.c.body, 100)))}</span><button class="ibtn" data-act="replyTo" data-id="">✕</button>`;
  },

  /* attachments in composers */
  async addFiles(target, files, b) {
    for (const f of files) {
      if (this.atts[target].length >= C.MAX_ATT) { toast(t('tooManyAtt', { n: C.MAX_ATT }), 'bad'); break; }
      const item = { name: f.name || 'file', st: 'proc', att: null, prev: null };
      this.atts[target].push(item); this.renderChips(target);
      try { const r = await prepareAttachment(f, b); item.att = r.att; item.prev = r.prev; item.st = 'ok'; }
      catch (e) { toast(e.message === 'tooBig' ? t('fileTooBig', { name: f.name, max: fmtSize(C.MAX_FILE) }) : t('attFail', { name: f.name }), 'bad'); this.atts[target] = this.atts[target].filter((x) => x !== item); }
      this.renderChips(target);
    }
  },
  renderChips(target) {
    const el = $('#chips-' + target); if (!el) return;
    el.innerHTML = this.atts[target].map((x, i) => `<div class="chip">${x.prev ? `<img src="${x.prev}" alt="">` : `<span class="fi" style="width:40px;height:40px;display:grid;place-items:center">${x.st === 'proc' ? '<span class="spin"></span>' : fileIcon(x.att && x.att.m)}</span>`}<div style="min-width:0"><div class="ell">${esc(x.name)}</div><div class="muted">${x.att ? fmtSize(x.att.s) : t('processing')}</div></div><button class="x" data-act="rmAtt" data-target="${target}" data-i="${i}">✕</button></div>`).join('');
  },
  collectAtts(target) {
    const items = this.atts[target];
    if (items.some((x) => x.st === 'proc')) { toast(t('waitAtt')); return null; }
    const att = items.map((x) => x.att).filter(Boolean);
    if (att.reduce((s, a) => s + a.s, 0) > C.MAX_POST) { toast(t('postTooBig', { max: fmtSize(C.MAX_POST) }), 'bad'); return null; }
    return att;
  },
  async sendReply() {
    const ta = $('#ctext'), btn = $('#csend'), st = $('#cstat'), r = Store.ev.get(this.compFor);
    if (!r || !ta || btn.disabled) return;
    const body = ta.value.trim(), att = this.collectAtts('reply'); if (!att) return;
    if (!body && !att.length) return;
    if (body.length > 20000) return toast(t('tooLong'), 'bad');
    const c = { body }; if (att.length) c.att = att; if (this.replyTo) c.re = this.replyTo;
    btn.disabled = true; st.innerHTML = `<span class="spin"></span> ${t('powing')}`;
    try {
      this._stick = true;
      await publish('reply', r.b, r.id, c);
      ta.value = ''; this.drafts[r.id] = ''; this.atts.reply = []; this.renderChips('reply'); this.setReplyTo(null); autosize(ta);
      st.textContent = Net.active().length ? '' : t('savedOffline');
      setTimeout(() => { const d = $('#detailBody'); if (d) d.scrollTop = d.scrollHeight; }, 200);
    } catch (e) { toast(String(e.message || e), 'bad'); st.textContent = ''; } finally { btn.disabled = false; }
  },

  /* events */
  onKey(e) {
    if (e.key !== 'Escape') return;
    const lb = $('#lightbox'); if (lb) { lb.remove(); return; }
    if (this.pop) { closePop(); return; }
    const ms = document.querySelectorAll('.mask'); if (ms.length) ms[ms.length - 1]._close();
  },
  onChange(e) {
    const el = e.target.closest('[data-set]'); if (!el) return;
    const k = el.dataset.set;
    App.settings[k] = el.type === 'checkbox' ? el.checked : k === 'cacheMB' || k === 'storeMB' ? +el.value : el.value;
    saveSettings();
    if (k === 'storeMB' || (k === 'replicate' && !el.checked)) { if (k === 'replicate') for (const b of Store.sc.keys()) if (b && !App.joined.includes(b) && !App.priv[b]) App.dropped.add(b); Store.enforce().then(() => this.fillStats && this.fillStats()); }
    if (k === 'replicate' && el.checked) { App.dropped.clear(); saveApp('dropped'); }
    if (k === 'lang') { applyLang(); this.renderShell(); this.renderAll(); this.openSettings('appearance'); }
    if (k === 'topicSub' && el.checked) Net.subscribeTopic();
    if (k === 'nostr' || k === 'nostrRelays') { if (App.settings.nostr === false) Nos.stop(); else Nos.restart(); }
    if (k === 'replicate' && el.checked) Rep.scanAll();
    if (k === 'cacheMB') Blobs.evict();
    if (k === 'updGithub' && el.checked) Upd.checkGithub().catch(() => {});
    this.netChanged();
  },
  onClick(e) {
    const app = $('#app');
    if (app.classList.contains('drawer') && !e.target.closest('#side') && !e.target.closest('[data-act="menu"]')) { app.classList.remove('drawer'); e.preventDefault(); return; }
    if (this.pop && !e.target.closest('.popm')) closePop();
    const act = e.target.closest('[data-act]');
    const go = e.target.closest('[data-go]');
    if (act && (!go || go.contains(act))) {
      if (act.tagName === 'A') e.preventDefault();
      e.stopPropagation();
      this.act(act.dataset.act, act, e);
      return;
    }
    if (go) { e.preventDefault(); if (location.hash === go.dataset.go) this.route(); else location.hash = go.dataset.go; }
  },
  async act(a, el) {
    const id = el.dataset.id, r = id ? Store.ev.get(id) : null;
    switch (a) {
      case 'menu': $('#app').classList.toggle('drawer'); break;
      case 'back': location.hash = '#/b/' + (this.v.b || LOBBY); break;
      case 'histBack': if (history.length > 1) history.back(); else location.hash = '#/b/' + LOBBY; break;
      case 'settings': this.openSettings(el.dataset.tab || 'network'); break;
      case 'newThread': this.newThread(); break;
      case 'newBoard': this.newBoard(); break;
      case 'join': this.joinDialog(''); break;
      case 'joinBoard': { const b = el.dataset.b || this.v.b; await joinBoard(b); toast(t('joined'), 'ok'); this.viewKey = null; this.renderAll(); break; }
      case 'boardMenu': this.boardMenu(el); break;
      case 'dismissWelcome': App.welcome = false; saveApp('welcome'); this.viewKey = null; this.renderList(); break;
      case 'hideLonely': this._lonelyHide = true; this.renderList(); break;
      case 'toggleFolded': { const k = id || this.v.b; this.showFolded = this.showFolded === k ? null : k; this.renderAll(); break; }
      case 'saveNick': { const v = ($('#wName') || {}).value || ''; if (v.trim()) { await publish('profile', '', '', { name: v.trim().slice(0, 40), bio: (Store.profiles.get(App.me.pk) || {}).bio || '' }); App.welcome = false; saveApp('welcome'); this.viewKey = null; toast(t('saved'), 'ok'); this.renderAll(); } break; }
      case 'react': if (r) await this.react(r, el.dataset.e); break;
      case 'pick': if (r) popover(el, `<div class="emo">${['👍', '❤️', '😂', '🎉', '🤔', '👀', '🙏', '🔥'].map((x) => `<button data-v="${x}">${x}</button>`).join('')}</div>`, (x) => this.react(r, x)); break;
      case 'replyTo': { this.setReplyTo(id); const ta = $('#ctext'); if (ta) ta.focus(); break; }
      case 'jump': { const x = $('#p-' + id); if (x) { x.scrollIntoView({ behavior: 'smooth', block: 'center' }); x.classList.remove('hl'); void x.offsetWidth; x.classList.add('hl'); } break; }
      case 'more': if (r) this.postMenu(el, r); break;
      case 'attach': { const target = el.dataset.target, b = target === 'reply' ? (Store.ev.get(this.compFor) || {}).b : this.v.b; pickFiles((fs) => this.addFiles(target, fs, b)); break; }
      case 'rmAtt': this.atts[el.dataset.target].splice(+el.dataset.i, 1); this.renderChips(el.dataset.target); break;
      case 'sendReply': this.sendReply(); break;
      case 'img': {
        if (el.dataset.err) { delete el.dataset.err; delete el.dataset.hy; el.classList.add('loading'); el.innerHTML = '<span class="st"></span>'; this.hydrate(el.parentElement); break; }
        const u = Blobs.urls.get(el.dataset.h); if (u) { const lb = document.createElement('div'); lb.id = 'lightbox'; lb.innerHTML = `<img src="${u}" alt="">`; lb.onclick = () => lb.remove(); document.body.appendChild(lb); }
        break;
      }
      case 'dl': this.downloadAtt(el); break;
      case 'copy': copyText(el.dataset.copy || ($('#' + el.dataset.copyEl) || {}).textContent || ''); break;
      default: if (!(await this.appAct(a, el)) && this.settingsAct) this.settingsAct(a, el);
    }
  },
  async react(r, e) {
    const x = reactsOf(r.id).get(e);
    try { if (x && x.mine) await publish('del', r.b, x.mine, {}); else await publish('react', r.b, r.id, { e }); } catch (err) { toast(String(err.message || err), 'bad'); }
  },
  async downloadAtt(el) {
    const rec = Store.ev.get(el.dataset.e); if (!rec) return;
    const a = attsOf(rec.c).find((x) => x.h === el.dataset.h); if (!a) return;
    const pg = el.parentElement.querySelector('.prog');
    pg.classList.remove('hidden'); el.disabled = true;
    try {
      const pt = await Blobs.plain(a, rec.b, Blobs.hintsOf(rec, a), (p) => { pg.firstChild.style.width = Math.round(p * 100) + '%'; });
      download(safeName(a.n), new Blob([pt], { type: 'application/octet-stream' }));
    } catch (e) { toast(errText(e), 'bad'); } finally { el.disabled = false; pg.classList.add('hidden'); }
  },
  postMenu(el, r) {
    const me = App.me.pk, o = ownerOf(r.b), ms = modState(r.b), items = [];
    if (r.a === me || o === me) items.push(['del', '🗑 ' + t('delete')]);
    if (o === me && r.k === 'post') items.push([ms.pins.has(r.id) ? 'unpin' : 'pin', '📌 ' + t(ms.pins.has(r.id) ? 'unpin' : 'pin')]);
    if (o === me && r.a !== me) items.push([ms.bans.has(r.a) ? 'unban' : 'ban', '⛔ ' + t(ms.bans.has(r.a) ? 'unbanUser' : 'banUser')]);
    if (r.a !== me) items.push([App.trusted.has(r.a) ? 'untrust' : 'trust', '🤝 ' + t(App.trusted.has(r.a) ? 'untrust' : 'trust')]);
    if (o === me && r.a !== me) items.push([ms.vouch.has(r.a) ? 'unvouch' : 'vouch', '✅ ' + t(ms.vouch.has(r.a) ? 'unvouch' : 'vouch')]);
    if (r.a !== me) items.push(['block', '🙈 ' + t('blockUser')]);
    items.push(['copyId', '# ' + t('copyId')]);
    popover(el, items.map(([v, l]) => `<button class="mi" data-v="${v}">${esc(l)}</button>`).join(''), async (v) => {
      try {
        if (v === 'del') { if (await ask(t('delete'), esc(t('confirmDelete')), t('delete'), true)) { await publish('del', r.b, r.id, {}); if (r.k === 'post') location.hash = '#/b/' + r.b; } }
        else if (v === 'pin' || v === 'unpin') await publish('mod', r.b, '', { op: v, target: r.id });
        else if (v === 'ban' || v === 'unban' || v === 'vouch' || v === 'unvouch') await publish('mod', r.b, '', { op: v, target: r.a });
        else if (v === 'trust' || v === 'untrust') {
          if (v === 'trust') App.trusted.add(r.a); else App.trusted.delete(r.a);
          if (v === 'trust') await Guard.readmit(r.a);
          await saveApp('trusted'); Guard.ver++; Guard._known = null; Tabs.kv(); toast(t(v === 'trust' ? 'trustedOk' : 'untrust'), 'ok'); this.renderAll();
        }
        else if (v === 'block') { if (await ask(t('blockUser'), esc(t('confirmBlock', { name: nameOf(r.a) })), t('blockUser'), true)) { App.blocked.add(r.a); await saveApp('blocked'); Store.ver++; Store.modCache.clear(); this.renderAll(); } }
        else if (v === 'copyId') copyText(r.id);
      } catch (e) { toast(String(e.message || e), 'bad'); }
    });
  },
  boardMenu(el) {
    const b = this.v.b, bi = boardInfo(b), items = [['share', '🔗 ' + t(bi.priv ? 'invite' : 'share')], ['info', 'ℹ️ ' + t('boardInfo')]];
    const mode = modState(b).mode;
    if (b !== LOBBY && ownerOf(b) === App.me.pk) items.push([mode === 'members' ? 'modeOpen' : 'modeMembers', '🛡 ' + t(mode === 'members' ? 'modeOpen' : 'modeMembers')]);
    if (b !== LOBBY && App.joined.includes(b)) items.push(['leave', '🚪 ' + t('leave')]);
    popover(el, items.map(([v, l]) => `<button class="mi" data-v="${v}">${esc(l)}</button>`).join(''), async (v) => {
      if (v === 'share') this.shareDialog(b);
      if (v === 'modeOpen' || v === 'modeMembers') { try { await publish('mod', b, '', { op: 'mode', target: v === 'modeOpen' ? 'open' : 'members' }); toast(t('saved'), 'ok'); } catch (e) { toast(String(e.message || e), 'bad'); } }
      if (v === 'leave' && (await ask(t('leave'), esc(t('confirmLeave', { name: bi.name })), t('leave'), true))) { await leaveBoard(b); location.hash = '#/b/' + LOBBY; }
      if (v === 'info') modal({ title: bi.name, body: `<div class="kv"><div>${t('type')}</div><div>${bi.priv ? '🔒 ' + t('private') : '# ' + t('public')}</div><div>${t('owner')}</div><div>${bi.owner ? authorHtml(bi.owner, 20) : '—'}</div><div>ID</div><div class="mono">${b}</div><div>${t('threads')}</div><div>${threadsOf(b).length}</div>${bi.t ? `<div>${t('created')}</div><div>${fullTime(bi.t)}</div>` : ''}</div>${bi.desc ? `<p>${esc(bi.desc)}</p>` : ''}` });
    });
  },

  /* dialogs */
  newThread() {
    const b = this.v.b; if (!b) return;
    const bi = boardInfo(b); this.atts.thread = [];
    const m = modal({
      title: t('newThreadIn', { board: bi.name }),
      body: `<label class="f">${t('title')}</label><input class="inp" id="ntTitle" maxlength="200">
        <label class="f">${t('content')}</label><div class="box2" id="ntBox" style="padding:8px 10px"><div class="chips" id="chips-thread"></div>
        <textarea class="inp" id="ntBody" rows="8" style="border:0;background:none;padding:4px;box-shadow:none" placeholder="${t('bodyPh')}"></textarea>
        <div class="row wrap"><button class="btn sm" data-act="attach" data-target="thread">📎 ${t('attach')}</button><span class="small muted">${t('attLimits', { file: fmtSize(C.MAX_FILE), post: fmtSize(C.MAX_POST) })}</span></div></div>
        <div class="small muted" id="ntStat">${bi.priv ? '🔒 ' + t('privNote') : ''}</div>`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" id="ntGo">${t('publish')}</button>`,
      onClose: () => { this.atts.thread = []; },
    });
    this.bindDrop($('#ntBox'), 'thread', () => b);
    const go = $('#ntGo'), body = $('#ntBody');
    body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go.click(); });
    go.onclick = async () => {
      const title = $('#ntTitle').value.trim(), text = body.value.trim(), att = this.collectAtts('thread'); if (!att) return;
      if (!title) { $('#ntTitle').focus(); return toast(t('needTitle'), 'bad'); }
      if (text.length > 20000) return toast(t('tooLong'), 'bad');
      const c = { title, body: text }; if (att.length) c.att = att;
      go.disabled = true; $('#ntStat').innerHTML = `<span class="spin"></span> ${t('powing')}`;
      try {
        const ev = await publish('post', b, '', c);
        this.atts.thread = []; m.close(true); location.hash = '#/t/' + ev.id;
        if (!Net.active().length) toast(t('savedOffline'));
      } catch (e) { toast(String(e.message || e), 'bad'); go.disabled = false; $('#ntStat').textContent = ''; }
    };
  },
  newBoard() {
    let vis = 'public';
    const m = modal({
      title: t('newBoard'),
      body: `<label class="f">${t('boardName')}</label><input class="inp" id="nbName" maxlength="60">
        <label class="f">${t('boardDesc')}</label><textarea class="inp" id="nbDesc" maxlength="500" rows="3"></textarea>
        <label class="f">${t('visibility')}</label><div class="seg" id="nbVis"><button class="on" data-v="public"># ${t('public')}</button><button data-v="private">🔒 ${t('private')}</button></div>
        <div class="small muted" id="nbHint" style="margin-top:8px">${t('publicExplain')}</div><div class="small muted" id="nbStat" style="margin-top:8px"></div>`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" id="nbGo">${t('create')}</button>`,
    });
    $('#nbVis').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; vis = b.dataset.v; for (const x of $('#nbVis').children) x.classList.toggle('on', x === b); $('#nbHint').textContent = t(vis === 'public' ? 'publicExplain' : 'privateExplain'); };
    $('#nbGo').onclick = async () => {
      const name = $('#nbName').value.trim(), desc = $('#nbDesc').value.trim();
      if (!name) { $('#nbName').focus(); return; }
      $('#nbGo').disabled = true; $('#nbStat').innerHTML = `<span class="spin"></span> ${t('powing')}`;
      try {
        let id;
        if (vis === 'public') { const ev = await publish('board', '', '', { name, desc }); id = ev.id; }
        else {
          const k = hex(rnd(32)); id = privBoardId(k, App.me.pk);
          App.priv[id] = { k, o: App.me.pk, n: name }; await saveApp('priv'); Tabs.kv();
          await publish('board', id, '', { name, desc });
        }
        await joinBoard(id); m.close(true); location.hash = '#/b/' + id;
        if (vis === 'private') setTimeout(() => this.shareDialog(id), 300);
      } catch (e) { toast(String(e.message || e), 'bad'); $('#nbGo').disabled = false; }
    };
  },
  shareDialog(b) {
    const bi = boardInfo(b), code = boardCode(b), link = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] + '#join=' + code : '';
    modal({
      title: (bi.priv ? t('invite') : t('share')) + ' · ' + bi.name,
      body: `${bi.priv ? `<div class="warnbox">🔑 ${t('inviteWarn')}</div>` : ''}
        <label class="f">${t('shareCode')}</label><div class="codebox"><code>${esc(code)}</code><button class="btn sm" data-act="copy" data-copy="${esc(code)}">${t('copy')}</button></div>
        ${link ? `<label class="f">${t('shareLink')}</label><div class="codebox"><code>${esc(link)}</code><button class="btn sm" data-act="copy" data-copy="${esc(link)}">${t('copy')}</button></div>` : ''}
        <p class="small muted">${t('shareExplain')}</p>`,
    });
  },
  joinDialog(prefill) {
    const m = modal({
      title: t('joinByCode'),
      body: `<div class="small muted">${t('joinExplain')}</div><textarea class="inp" id="jcIn" rows="4" style="margin-top:10px;font-family:var(--mono);font-size:12.5px" placeholder="dbbs1p_…  /  dbbs1b_…  /  d1-xxxx.0123…"></textarea><div id="jcPrev" class="small" style="margin-top:8px"></div>`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" id="jcGo" disabled>${t('join')}</button>`,
    });
    const inp = $('#jcIn'), prev = $('#jcPrev'), go = $('#jcGo');
    const upd = () => {
      const c = parseCode(inp.value); go.disabled = !c;
      prev.innerHTML = !inp.value.trim() ? '' : !c ? `<span style="color:var(--bad)">${t('badCode')}</span>`
        : c.type === 'priv' ? `🔒 ${t('privInvite')}: <b>${esc(c.n || '—')}</b>` : c.type === 'board' ? `# ${t('publicBoard')}: <b>${esc(c.n || c.b.slice(0, 8))}</b>` : `🛰 ${t('peerAddrs', { n: c.a.length })}`;
    };
    inp.oninput = upd; if (prefill) { inp.value = prefill; upd(); }
    go.onclick = async () => {
      const r = await applyCode(inp.value); m.close(true);
      if (!r) return toast(t('badCode'), 'bad');
      if (r.go) { location.hash = r.go; toast(t('joined'), 'ok'); } else toast(t('peersAdded', { n: r.peers }), 'ok');
    };
  },
};
