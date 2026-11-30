/* Dandelion app SDK — injected by the platform at the top of every app document (§17.5). */
(() => {
  'use strict';
  let port = null, info = null, n = 0;
  const queue = [], pend = new Map(), hs = new Map(), readyQ = [];
  for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCIceCandidate', 'WebTransport']) {
    try { Object.defineProperty(window, k, { value: undefined, configurable: false, writable: false }); } catch (e) { /* not present */ }
  }
  for (const E of [window.HTMLIFrameElement, window.HTMLFrameElement, window.HTMLObjectElement, window.HTMLEmbedElement]) {
    if (!E) continue;
    for (const k of ['contentWindow', 'contentDocument']) { try { Object.defineProperty(E.prototype, k, { get: () => null, configurable: false }); } catch (e) { /* ignore */ } }
  }
  const emit = (ev, d) => { for (const f of hs.get(ev) || []) { try { f(d); } catch (e) { console.error(e); } } };
  addEventListener('message', function init(e) {
    const d = e.data;
    if (port || !d || d.t !== 'dapp-init' || !e.ports || !e.ports[0]) return;
    port = e.ports[0]; info = d.info; removeEventListener('message', init);
    port.onmessage = (m) => {
      const x = m.data || {};
      if (x.ev === 'ping') { port.postMessage({ pong: x.n }); return; }
      if (x.ev) { if (x.ev === 'route') info.path = x.d.path; emit(x.ev, x.d); return; }
      const p = pend.get(x.id); if (!p) return;
      pend.delete(x.id); if (x.e) p.rej(new Error(x.e)); else p.res(x.r);
    };
    for (const o of queue.splice(0)) port.postMessage(o);
    applyTheme(info);
    for (const f of readyQ.splice(0)) f(info);
  });
  function applyTheme(i) {
    if (!i || !i.colors) return;
    const r = document.documentElement.style;
    for (const [k, v] of Object.entries(i.colors)) r.setProperty('--' + k, v);
    document.documentElement.dataset.theme = i.theme;
  }
  const call = (m, p) => new Promise((res, rej) => {
    const o = { id: ++n, m, p: p || {} };
    pend.set(o.id, { res, rej });
    if (!port) { queue.push(o); return; }
    try { port.postMessage(o); } catch (e) { pend.delete(o.id); rej(e); }
  });
  const ns = (prefix, names) => Object.fromEntries(names.map((x) => [x, (p) => call(prefix + '.' + x, p)]));
  window.dapp = {
    call,
    ready: () => (info ? Promise.resolve(info) : new Promise((r) => readyQ.push(r))),
    get info() { return info; },
    on(ev, f) { if (!hs.has(ev)) hs.set(ev, new Set()); hs.get(ev).add(f); return () => hs.get(ev).delete(f); },
    t(v) {
      if (typeof v === 'string' || !v) return v || '';
      const l = (info && info.locale) || 'en';
      return v[l] ?? v[l.split('-')[0]] ?? v.en ?? Object.values(v)[0] ?? '';
    },
    app: ns('app', ['info']),
    ui: Object.assign(ns('ui', ['toast', 'title', 'route']), { openUser: (pk) => call('ui.openUser', { pk }) }),
    storage: {
      get: (k) => call('storage.get', { k }), set: (k, v) => call('storage.set', { k, v }),
      del: (k) => call('storage.del', { k }), keys: () => call('storage.keys'),
    },
    identity: ns('identity', ['me']),
    users: { info: (pks) => call('users.info', { pks }) },
    events: { publish: (type, d) => call('events.publish', { type, d }), query: (q) => call('events.query', q || {}) },
    attest: { sign: (stmt) => call('attest.sign', { stmt }), verify: (items) => call('attest.verify', { items }) },
    crypto: {
      hash: (v) => call('crypto.hash', { v }),
      ecPoints: (label, n) => call('crypto.ecPoints', { label, n }),
      ecMul: (pts, k) => call('crypto.ecMul', { pts, k }),
      ecMulEach: (pts, ks) => call('crypto.ecMulEach', { pts, ks }),
    },
    table: {
      get: () => call('table.get'), list: () => call('table.list'), refresh: () => call('table.refresh'),
      create: (o) => call('table.create', o), join: (o) => call('table.join', typeof o === 'string' ? { code: o } : o), leave: () => call('table.leave'),
      send: (d, to) => call('table.send', { d, to }), seat: (a, o) => call('table.seat', Object.assign({ a }, o || {})),
      begin: () => call('table.begin'), end: (d, sum) => call('table.end', { d, sum }), agree: (hand, d) => call('table.agree', { hand, d }),
      stash: { get: (k) => call('table.stash', { k }), set: (k, v) => call('table.stash', { k, v, set: true }) },
    },
    rooms: {
      create: (o) => call('rooms.create', o), list: () => call('rooms.list'), join: (room, host) => call('rooms.join', { room, host }),
      send: (room, d, to) => call('rooms.send', { room, d, to }), leave: (room) => call('rooms.leave', { room }),
    },
    children: { list: () => call('children.list'), open: (key, path) => call('children.open', { key, path }) },
    platform: { openApps: (filter) => call('platform.openApps', { filter }) },
  };
  window.dapp.on('theme', applyTheme);
})();
