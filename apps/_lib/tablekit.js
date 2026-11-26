/* ===== tablekit — turn-based games on Dandelion tables (§17.11) =====
   One host-ordered log per hand. Every client replays it through the same deterministic engine and
   keeps only the hidden information it is entitled to. Cards are dealt by mental poker (SRA over
   Ed25519, see dapp.crypto.ec*): nobody, the host included, learns a card before every other seat has
   released its key for it. At the end of a hand every seat reveals its keys, each client re-checks the
   whole shuffle and replays the hand with full knowledge, and only then signs off the result.
   Bots are seats run by the host; hands with bots are for fun and are flagged by the platform.

   Engine contract (all synchronous and deterministic, G is plain data):
     init({mode, n, hand, carry}) -> G  with G.N = deck size (0 = no hidden cards: no shuffle, no keys)
     dealt(G, seed)                     deck is final; seed = public hex randomness (with N = 0 it is only
                                        derived from the room and hand, so it is not unpredictable)
     G.rv = [[pos, seat|-1], ...]       grow-only list of reveals asked for so far (to a seat, or -1 to all)
     turn(G)  -> [seat, ...]            seats expected to act
     apply(G, seat, a, X)               validate (throw Error) THEN mutate; X.pub(pos) -> card|null
     over(G)  -> null | {d:[delta per seat], sum, carry}
     shows(G, seat, a) -> [pos]         positions the action reveals with the actor's own key (default a.cs)
     bot(G, seat, X)   -> action        X.mine(pos) -> card known to this client
     auto(G, seat, X)  -> action|null   forced moves done without asking (e.g. pass when nothing fits) */
/* Options besides engine: onChange(K), turnMs (idle time before autoplay), names,
     botDelay  ms (or (G, seat) -> ms) a bot waits before acting
     hold(G, seat) -> ms   >0 postpones a bot or autoplay move (e.g. while the last move is still animating);
                           asked again after that many ms */
const TK = (() => {
  'use strict';
  const L = (1n << 252n) + 27742317777372353535851937790883648493n;
  const pow = (b, e) => { let r = 1n; b %= L; while (e > 0n) { if (e & 1n) r = (r * b) % L; b = (b * b) % L; e >>= 1n; } return r; };
  const inv = (k) => pow(k, L - 2n);
  const rnd = () => { const u = crypto.getRandomValues(new Uint8Array(40)); let x = 0n; for (const v of u) x = (x << 8n) | BigInt(v); return (x % (L - 1n)) + 1n; };
  const H = (k) => k.toString(16);
  const B = (h) => BigInt('0x' + h) % L;
  const HEX = /^[0-9a-f]{1,64}$/;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const u = new Uint32Array(1); crypto.getRandomValues(u); const j = u[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const CH = 36;
  async function mulEach(pts, ks) { const out = []; for (let i = 0; i < pts.length; i += CH) out.push(...(await dapp.crypto.ecMulEach(pts.slice(i, i + CH), ks.slice(i, i + CH)))); return out; }
  async function mul(pts, k) { const out = []; for (let i = 0; i < pts.length; i += CH) out.push(...(await dapp.crypto.ecMul(pts.slice(i, i + CH), k))); return out; }
  const isBot = (id) => /^bot[1-8]$/.test(id || '');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function create(opt) {
    const E = opt.engine;
    const K = {
      tb: null, me: '', room: '', hand: 0, log: [], buf: new Map(), seats: [], N: 0, G: null, stage: '', next: 0,
      base: [], baseIdx: new Map(), D: [], P2: [], F: null, keys: [], pub: [], mine: [], sec: {}, sentKeys: new Set(),
      n: 0, sent: {}, unacked: new Map(), lastN: {}, audit: {}, verified: null, cheat: '', forged: false, bad: '',
      result: null, ended: 0, agreed: 0, auto: false, queued: new Set(), turnAt: 0, busy: false, q: Promise.resolve(), ver: 0, info: null, beginAt: 0,
    };
    const changed = () => { K.ver++; try { opt.onChange && opt.onChange(K); } catch (e) { console.error(e); } };
    const isHost = () => !!(K.tb && K.tb.isHost);
    const seatOf = (id) => K.seats.indexOf(id);
    const mySeat = () => seatOf(K.me);
    const mySeats = () => K.seats.map((id, i) => (id === K.me || (isHost() && isBot(id)) ? i : -1)).filter((i) => i >= 0);
    const X = { pub: (c) => (K.pub[c] && K.mine[c] >= 0 ? K.mine[c] : null), mine: (c) => (K.mine[c] >= 0 ? K.mine[c] : null), strict: false, seats: () => K.seats };
    const need = () => (K.G && K.G.rv) || [];
    const stashKey = (k) => 'tk:' + K.room + ':' + k;

    /* ----- transport ----- */
    const send = (d, to) => dapp.table.send(d, to).catch(() => {});
    function toHost(d) { if (isHost()) onMsg({ from: K.me, d }); else send(d, K.tb.host); }

    /* ----- hand lifecycle ----- */
    function reset(h) {
      Object.assign(K, { sec_loaded: false, overAt: 0, awaySince: 0, full: null, Gfull: null, toAgree: null, hand: h, log: [], buf: new Map(), seats: [], N: 0, G: null, stage: '', next: 0, D: [], P2: [], F: null, keys: [], pub: [], mine: [], sec: {}, sentKeys: new Set(), n: 0, sent: {}, unacked: new Map(), lastN: {}, audit: {}, verified: null, cheat: '', forged: false, bad: '', result: null, ended: 0, agreed: 0, turnAt: 0 });
    }
    async function loadSecrets() {
      const s = await dapp.table.stash.get(stashKey('sec:' + K.hand)).catch(() => null);
      if (s && typeof s === 'object') for (const [i, v] of Object.entries(s)) K.sec[i] = { a: B(v.a), b: v.b.map(B) };
      const m = await dapp.table.stash.get(stashKey('me:' + K.hand)).catch(() => null);
      if (m && Number.isSafeInteger(m.n)) { K.n = m.n; K.sent = m.sent || {}; }
    }
    function saveSecrets() {
      const o = {}; for (const [i, v] of Object.entries(K.sec)) o[i] = { a: H(v.a), b: v.b.map(H) };
      return dapp.table.stash.set(stashKey('sec:' + K.hand), o).catch(() => {});
    }
    const saveMe = () => dapp.table.stash.set(stashKey('me:' + K.hand), { n: K.n, sent: K.sent }).catch(() => {});

    /* ----- applying one log entry (identical on every client) ----- */
    /* public: every seat released its key; private: only my seat's key is missing and the card is owed to it */
    async function decrypt(only) {
      const want = [], ks = [], pubs = [], n = K.seats.length, owed = new Set();
      for (const [c, to] of K.G.rv) if (to >= 0 && K.sec[to]) owed.add(c + ':' + to);
      for (let c = 0; c < K.N; c++) {
        if (K.pub[c] || (only && !only.has(c))) continue;
        let miss = -1, many = false;
        for (let s = 0; s < n; s++) if (K.keys[c][s] === undefined) { if (miss >= 0) { many = true; break; } miss = s; }
        if (many) continue;
        if (miss >= 0 && (K.mine[c] !== undefined || !owed.has(c + ':' + miss))) continue;
        let p = 1n; for (let s = 0; s < n; s++) p = (p * (s === miss ? K.sec[s].b[c] : B(K.keys[c][s]))) % L;
        want.push(c); ks.push(H(inv(p))); pubs.push(miss < 0);
      }
      if (!want.length) return;
      const pts = await mulEach(want.map((c) => K.F[c]), ks);
      pts.forEach((pt, i) => { const c = want[i]; K.mine[c] = K.baseIdx.has(pt) ? K.baseIdx.get(pt) : -1; if (pubs[i]) K.pub[c] = true; });
    }
        const keyArr = (n) => Array.from({ length: n }, () => undefined);

    async function apply(e) {
      const a = e.a, f = e.f;
      if (!a || typeof a !== 'object' || typeof a.k !== 'string') throw new Error('badEntry');
      if (a.k === 'start') {
        if (f !== -1 || e.i !== 0) throw new Error('badStart');
        K.seats = a.seats.slice(); K.info = { mode: a.mode, carry: a.carry || null, bots: K.seats.some(isBot) };
        K.G = E.init({ mode: a.mode, n: K.seats.length, hand: K.hand, carry: a.carry || null });
        K.N = K.G.N; K.keys = Array.from({ length: K.N }, () => keyArr(K.seats.length)); K.pub = []; K.mine = [];
        if (!K.N) { K.base = []; K.baseIdx = new Map(); K.D = [[]]; K.P2 = []; K.F = []; K.stage = 'play'; E.dealt(K.G, await seedOf()); return; }
        K.base = await dapp.crypto.ecPoints('tk/v1/' + K.N, K.N); K.baseIdx = new Map(K.base.map((p, i) => [p, i]));
        K.D = [K.base]; K.P2 = []; K.stage = 'p1'; K.next = 0;
        return;
      }
      if (!K.G) throw new Error('noStart');
      if (a.k === 'void') { if (f !== -1) throw new Error('notHost'); K.stage = 'void'; K.bad = K.bad || String(a.why || 'void').slice(0, 60); return; }
      if (f < 0 || f >= K.seats.length) throw new Error('badSeat');
      const okPts = (d) => Array.isArray(d) && d.length === K.N && d.every((s) => typeof s === 'string' && s.length === 43);
      if (a.k === 'p1' || a.k === 'p2') {
        if (K.stage !== a.k || K.next !== f || !okPts(a.d)) throw new Error('badPass');
        if (a.k === 'p1') { K.D.push(a.d); if (++K.next === K.seats.length) { K.stage = 'p2'; K.next = 0; } return; }
        K.P2.push(a.d);
        if (++K.next === K.seats.length) { K.F = a.d; K.stage = 'play'; E.dealt(K.G, await seedOf()); }
        return;
      }
      if (a.k === 'keys') {
        if (K.stage !== 'play' || !a.ks || typeof a.ks !== 'object') throw new Error('badKeys');
        const need = new Map(); for (const [c, to] of K.G.rv) { if (!need.has(c)) need.set(c, new Set()); need.get(c).add(to); }
        const ent = Object.entries(a.ks);
        if (!ent.length || ent.length > K.N) throw new Error('badKeys');
        for (const [cs, v] of ent) {
          const c = +cs, tos = need.get(c);
          if (!tos || !HEX.test(v) || ![...tos].some((to) => to !== f)) throw new Error('keyNotNeeded');
        }
        for (const [cs, v] of ent) if (K.keys[+cs][f] === undefined) K.keys[+cs][f] = v;
        await decrypt();
        return;
      }
      if (a.k === 'audit') {
        if (K.stage !== 'audit' || K.audit[f] || !HEX.test(a.a) || !Array.isArray(a.b) || a.b.length !== K.N || !a.b.every((x) => HEX.test(x))) throw new Error('badAudit');
        K.audit[f] = { a: a.a, b: a.b };
        return;
      }
      if (K.stage !== 'play') throw new Error('notPlaying');
      const shows = (E.shows ? E.shows(K.G, f, a) : a.cs) || [];
      const sh = a.show && typeof a.show === 'object' ? a.show : {};
      const added = [];
      for (const c of shows) {
        if (!Number.isInteger(c) || c < 0 || c >= K.N) throw new Error('badPos');
        if (K.pub[c]) continue;
        const v = sh[c]; if (K.keys[c][f] === undefined) { if (!HEX.test(v || '')) throw new Error('noShow'); K.keys[c][f] = v; added.push(c); }
      }
      const old = new Map(shows.map((c) => [c, [K.mine[c], K.pub[c]]]));
      try {
        if (shows.length) await decrypt(new Set(shows));
        E.apply(K.G, f, a, X);
      } catch (err) {
        for (const c of added) K.keys[c][f] = undefined;
        for (const [c, [m, p]] of old) { K.mine[c] = m; K.pub[c] = p; }
        throw err;
      }
      if (E.over(K.G)) K.stage = 'audit';
      await decrypt();
    }

    /* ----- host: ordering ----- */
    async function hostAppend(f, n, a, from) {
      const e = { h: K.hand, i: K.log.length, f, a }; if (n !== undefined) e.n = n;
      try { await apply(e); } catch (err) {
        if (from && from !== K.me) send({ t: 'rej', h: K.hand, n, e: String(err.message || err) }, from);
        else if (from === K.me) { K.unacked.delete(n); }
        return false;
      }
      K.log.push(e); if (f >= 0 && n !== undefined) K.lastN[f] = n;
      dapp.table.stash.set(stashKey('L' + K.hand + ':' + e.i), e).catch(() => {});
      dapp.table.stash.set(stashKey('cur'), { h: K.hand, n: K.log.length, seats: K.seats }).catch(() => {});
      send({ t: 'log', ...e });
      if (f >= 0 && K.seats[f] === K.me) ackOwn(e);
      return true;
    }
    function enqueue(fn) { K.q = K.q.then(fn).catch((e) => console.error(e)).then(() => drive()); return K.q; }

    function onMsg({ from, d }) {
      if (!d || typeof d !== 'object' || !K.tb) return;
      if (isHost()) {
        if (d.t === 'act' && d.h === K.hand && K.G !== null) {
          const f = seatOf(from); if (f < 0 || !Number.isSafeInteger(d.n)) return;
          const qk = f + ':' + d.n;
          if (from !== K.me && (d.n <= (K.lastN[f] || 0) || K.queued.has(qk))) return;
          K.queued.add(qk);
          enqueue(() => hostAppend(f, d.n, d.a, from).finally(() => K.queued.delete(qk)));
        } else if (d.t === 'sync' && from !== K.me) {
          if (d.h !== K.hand) { if (K.log.length) sendLogs(from, 0); return; }
          sendLogs(from, Math.max(0, d.i | 0));
        }
        return;
      }
      if (from !== K.tb.host) return;
      if (d.t === 'log') onLog(d);
      else if (d.t === 'logs' && Array.isArray(d.es)) { for (const e of d.es) onLog(e); }
      else if (d.t === 'rej' && d.h === K.hand) { K.unacked.delete(d.n); K.lastErr = d.e; changed(); setTimeout(drive, 300); }
    }
    function sendLogs(to, i) {
      let es = [], sz = 0;
      for (let j = i; j < K.log.length; j++) {
        const s = JSON.stringify(K.log[j]).length;
        if (es.length && sz + s > 24000) { send({ t: 'logs', es }, to); es = []; sz = 0; }
        es.push(K.log[j]); sz += s;
      }
      if (es.length) send({ t: 'logs', es }, to);
    }

    /* ----- guest: following the host's log ----- */
    function onLog(e) {
      if (!e || !Number.isSafeInteger(e.h) || !Number.isSafeInteger(e.i)) return;
      if (e.h < K.hand) return;
      if (e.h > K.hand) { if (e.i !== 0) { requestSync(e.h, 0); return; } reset(e.h); }
      if (e.i < K.log.length || K.buf.has(e.i)) return;
      K.buf.set(e.i, e);
      pump();
    }
    let pumping = false, syncT = 0;
    async function pump() {
      if (pumping) return; pumping = true;
      try {
        if (K.log.length === 0 && !K.sec_loaded) { K.sec_loaded = true; await loadSecrets(); }
        while (K.buf.has(K.log.length)) {
          const e = K.buf.get(K.log.length); K.buf.delete(e.i);
          try { await apply(e); } catch (err) { K.bad = 'host:' + (err.message || err); console.warn('bad entry from host', e, err); }
          K.log.push(e);
          if (e.f >= 0 && K.seats[e.f] === K.me) ackOwn(e);
        }
        if (K.buf.size) { clearTimeout(syncT); syncT = setTimeout(() => requestSync(K.hand, K.log.length), 1500); }
      } finally { pumping = false; }
      changed(); drive();
    }
    function requestSync(h, i) { if (K.tb && !isHost()) send({ t: 'sync', h, i }, K.tb.host); }
    function ackOwn(e) {
      if (e.n === undefined) return;
      const mine = K.sent[e.n];
      if (!mine || mine !== JSON.stringify(e.a)) { K.forged = true; console.warn('log entry in my name that I did not send', e); }
      K.unacked.delete(e.n);
    }

    /* ----- acting ----- */
    function attachShows(si, a) {
      const shows = (E.shows ? E.shows(K.G, si, a) : a.cs) || [];
      if (!shows.length) return a;
      const s = K.sec[si]; if (!s) return a;
      const show = {}; for (const c of shows) if (!K.pub[c] && K.keys[c] && K.keys[c][si] === undefined) show[c] = H(s.b[c]);
      return Object.keys(show).length ? { ...a, show } : a;
    }
    function act(si, a) {
      a = attachShows(si, a);
      const id = K.seats[si];
      if (isBot(id)) { if (isHost()) enqueue(() => hostAppend(si, undefined, a, null)); return; }
      if (id !== K.me) return;
      const n = ++K.n; K.sent[n] = JSON.stringify(a); saveMe();
      const msg = { t: 'act', h: K.hand, n, a };
      K.unacked.set(n, { msg, at: Date.now(), tries: 0 });
      if (isHost()) enqueue(() => hostAppend(si, n, a, K.me)); else send(msg, K.tb.host);
      changed();
    }
    function play(a) { const si = mySeat(); if (si < 0 || K.stage !== 'play') return false; if (K.unacked.size) return false; K.auto = false; act(si, a); return true; }

    /* ----- driving: crypto passes, key releases, bots, forced moves, audit ----- */
    let driving = false, again = false;
    const seedOf = () => dapp.crypto.hash(K.N ? K.F : ['tk/v1/nodeck', K.room, K.hand]);
    let holdT = 0;
    async function drive() {
      if (driving) { again = true; return; }
      driving = true;
      try {
        do { again = false; await driveOnce(); } while (again);
      } catch (e) { console.error(e); } finally { driving = false; }
    }
    const pendingMine = () => K.unacked.size > 0;
    async function driveOnce() {
      if (!K.G || !K.tb) return;
      const mine = mySeats();
      if (K.stage === 'p1' || K.stage === 'p2') {
        const si = K.next; if (!mine.includes(si) || K.busy) return;
        if (K.seats[si] === K.me && pendingMine()) return;
        if (!K.sec[si]) { K.sec[si] = { a: rnd(), b: Array.from({ length: K.N }, rnd) }; await saveSecrets(); }
        K.busy = true; changed();
        try {
          const s = K.sec[si];
          if (K.stage === 'p1') { const d = shuffle(await mul(K.D[K.D.length - 1], H(s.a))); act(si, { k: 'p1', d }); }
          else { const ai = inv(s.a), prev = K.P2.length ? K.P2[K.P2.length - 1] : K.D[K.D.length - 1]; const d = await mulEach(prev, s.b.map((b) => H((ai * b) % L))); act(si, { k: 'p2', d }); }
        } finally { K.busy = false; }
        return;
      }
      if (K.stage === 'play') {
        for (const si of mine) {
          if (K.seats[si] === K.me && pendingMine()) continue;
          const ks = {};
          for (const [c, to] of need()) {
            if (to === si || K.keys[c][si] !== undefined || K.sentKeys.has(c + ':' + si)) continue;
            ks[c] = H(K.sec[si].b[c]);
          }
          const list = Object.keys(ks); if (!list.length) continue;
          for (const c of list) K.sentKeys.add(c + ':' + si);
          act(si, { k: 'keys', ks });
        }
        const turn = E.turn(K.G);
        const my = mySeat();
        if (turn.includes(my) && my >= 0) { if (!K.turnAt) K.turnAt = Date.now(); } else K.turnAt = 0;
        for (const si of turn) {
          if (!mine.includes(si) || need().some(([c, to]) => K.keys[c][si] === undefined && to !== si)) continue;
          if (K.seats[si] === K.me && pendingMine()) continue;
          if (!readyToAct(si)) continue;
          let a = E.auto ? E.auto(K.G, si, X) : null;
          if (!a && (isBot(K.seats[si]) || (K.seats[si] === K.me && K.auto))) {
            const w = opt.hold ? opt.hold(K.G, si) : 0;
            if (w > 0) { if (!holdT) holdT = setTimeout(() => { holdT = 0; drive(); }, w); continue; }
            if (isBot(K.seats[si])) await sleep(typeof opt.botDelay === 'function' ? opt.botDelay(K.G, si) : opt.botDelay ?? 700);
            if (!K.G || K.stage !== 'play' || !E.turn(K.G).includes(si)) continue;
            a = E.bot(K.G, si, X);
          }
          if (a) { act(si, a); return; }
        }
        return;
      }
      if (K.stage === 'void') { if (!K.result) finish(); return; }
      if (K.stage === 'audit') {
        for (const si of mine) {
          if (!K.sec[si] && !K.N) K.sec[si] = { a: rnd(), b: [] };
          if (K.audit[si] || K.sentKeys.has('audit:' + si) || !K.sec[si]) continue;
          if (K.seats[si] === K.me && pendingMine()) continue;
          K.sentKeys.add('audit:' + si);
          act(si, { k: 'audit', a: H(K.sec[si].a), b: K.sec[si].b.map(H) });
        }
        if (K.verified === null && K.seats.every((_, s) => K.audit[s]) && K.F) { K.verified = 'run'; changed(); verify().then(finish); }
      }
    }
    /* a seat may act only once every position it is owed has reached it */
    function readyToAct(si) {
      for (const [c, to] of need()) if ((to === si || to === -1) && K.mine[c] === undefined) return false;
      return true;
    }

    /* ----- audit: re-check both passes, every released key, then replay with full knowledge ----- */
    async function verify() {
      const n = K.seats.length;
      try {
        if (K.N) for (let j = 0; j < n; j++) {
          const a = B(K.audit[j].a);
          const back = await mul(K.D[j + 1], H(inv(a)));
          if (back.slice().sort().join() !== K.D[j].slice().sort().join()) throw blame(j, 'shuffle');
        }
        if (K.N) for (let j = 0; j < n; j++) {
          const ai = inv(B(K.audit[j].a)), prev = j ? K.P2[j - 1] : K.D[n];
          const chk = await mulEach(prev, K.audit[j].b.map((b) => H((ai * B(b)) % L)));
          if (chk.join() !== K.P2[j].join()) throw blame(j, 'rekey');
        }
        for (let c = 0; c < K.N; c++) for (let s = 0; s < n; s++) if (K.keys[c][s] !== undefined && B(K.keys[c][s]) !== B(K.audit[s].b[c])) throw blame(s, 'key');
        const ks = []; for (let c = 0; c < K.N; c++) { let p = 1n; for (let s = 0; s < n; s++) p = (p * B(K.audit[s].b[c])) % L; ks.push(H(inv(p))); }
        const ids = (await mulEach(K.F, ks)).map((pt) => (K.baseIdx.has(pt) ? K.baseIdx.get(pt) : -1));
        if (ids.some((x) => x < 0) || new Set(ids).size !== K.N) throw blame(-1, 'deck');
        for (let c = 0; c < K.N; c++) if (K.mine[c] !== undefined && K.mine[c] !== ids[c]) throw blame(-1, 'reveal');
        K.full = ids;
        if (K.stage !== 'void') {
          const st = K.log.find((e) => e.a.k === 'start').a, G = E.init({ mode: st.mode, n, hand: K.hand, carry: st.carry || null });
          E.dealt(G, await seedOf());
          const FX = { pub: (c) => ids[c], mine: (c) => ids[c], strict: true, seats: () => K.seats };
          for (const e of K.log) {
            if (e.f < 0 || ['p1', 'p2', 'keys', 'audit'].includes(e.a.k)) continue;
            try { E.apply(G, e.f, e.a, FX); } catch (err) { throw blame(e.f, 'rule:' + (err.message || err)); }
          }
          K.Gfull = G;
        }
        K.verified = true;
      } catch (err) { K.verified = false; K.cheat = err.who !== undefined ? err : { who: -1, why: String(err.message || err) }; }
      changed();
    }
    function blame(who, why) { const e = new Error(why); e.who = who; e.why = why; return e; }

    /* ----- results ----- */
    function finish() {
      if (!K.result) {
        if (K.stage === 'void') K.result = { d: K.seats.map(() => 0), sum: 'void:' + (K.bad || ''), void: true };
        else if (K.verified === false) K.result = { d: K.seats.map(() => 0), sum: 'void:' + (K.cheat.who >= 0 ? K.seats[K.cheat.who] : '') + ':' + K.cheat.why, void: true };
        else { const r = E.over(K.G); if (r) K.result = r; }
      }
      changed();
      if (!K.result) return;
      const d = {}; K.seats.forEach((id, i) => { d[id] = K.result.d[i] | 0; });
      if (isHost() && !K.ended && K.tb.play === K.hand) {
        K.ended = K.hand;
        if (!K.result.void && K.result.carry !== undefined) { K.carry = { mode: K.info.mode, seats: K.seats.join(), v: K.result.carry }; dapp.table.stash.set(stashKey('carry'), K.carry).catch(() => {}); }
        dapp.table.end(K.result.void ? {} : d, String(K.result.sum || '').slice(0, 200)).catch((e) => console.warn('end', e));
      }
      K.toAgree = K.result.void ? null : { hand: K.hand, d };
      tryAgree();
    }
    function tryAgree() {
      if (isHost() || !K.toAgree || K.agreed === K.toAgree.hand || !K.tb) return;
      if (!K.tb.rounds.some((r) => r.n === K.toAgree.hand) || K.forged || K.bad) return;
      K.agreed = K.toAgree.hand; dapp.table.agree(K.toAgree.hand, K.toAgree.d).catch(() => {});
    }

    /* ----- host: starting hands, timeouts ----- */
    async function maybeBegin() {
      const t = K.tb; if (!t || !t.isHost || !t.attached || t.play || K.beginning) return;
      const sat = t.seats.filter(Boolean);
      if (sat.length < Math.max(1, t.min || t.seats.length) || !sat.some((x) => !isBot(x))) return;
      if (!sat.every((x) => isBot(x) || t.ready.includes(x))) return;
      if (Date.now() - K.beginAt < 1500) return;
      K.beginning = true;
      try {
        const h = await dapp.table.begin();
        reset(h); K.sec_loaded = true;
        const seats = t.seats.filter(Boolean);
        const c = K.carry || (await dapp.table.stash.get(stashKey('carry')).catch(() => null));
        const carry = c && c.mode === t.mode && c.seats === seats.join() ? c.v : null;
        dropOld(h);
        await enqueue(() => hostAppend(-1, undefined, { k: 'start', seats, mode: t.mode, carry }, null));
      } catch (e) { console.warn('begin', e); } finally { K.beginning = false; K.beginAt = Date.now(); }
    }
    async function dropOld(h) {
      const old = await dapp.table.stash.get(stashKey('cur')).catch(() => null);
      if (old && old.h !== h) for (let i = 0; i < old.n; i++) dapp.table.stash.set(stashKey('L' + old.h + ':' + i), null).catch(() => {});
      for (const k of ['sec:', 'me:']) dapp.table.stash.set(stashKey(k + (h - 1)), null).catch(() => {});
    }
    async function hostRestore() {
      const cur = await dapp.table.stash.get(stashKey('cur')).catch(() => null);
      if (!cur || cur.h !== K.tb.play) return false;
      reset(cur.h); await loadSecrets(); K.sec_loaded = true;
      for (let i = 0; i < cur.n; i++) {
        const e = await dapp.table.stash.get(stashKey('L' + cur.h + ':' + i)).catch(() => null);
        if (!e) break;
        try { await apply(e); } catch (err) { console.warn('restore', err); }
        K.log.push(e); if (e.f >= 0 && e.n !== undefined) K.lastN[e.f] = e.n;
      }
      return true;
    }
    function tick() {
      const t = K.tb; if (!t) return;
      const now = Date.now();
      for (const [n, u] of K.unacked) if (now - u.at > 5000 && !isHost()) { if (u.tries++ > 4) { K.unacked.delete(n); continue; } u.at = now; send(u.msg, t.host); }
      if (!isHost() && t.play && (t.play !== K.hand || K.buf.size || !K.G) && now - (K.lastSync || 0) > 4000) { K.lastSync = now; requestSync(t.play, t.play === K.hand ? K.log.length : 0); }
      if (isHost()) {
        maybeBegin();
        if (t.play && t.play === K.hand && K.G && !K.result && t.away.length) {
          K.awaySince = K.awaySince || now;
          if (now - K.awaySince > (opt.awayMs || 60000)) { K.awaySince = 0; enqueue(() => hostAppend(-1, undefined, { k: 'void', why: 'away' }, null)); }
        } else K.awaySince = 0;
        if (t.play && t.play === K.hand && K.stage === 'audit' && !K.ended && K.overAt && now - K.overAt > 20000 && K.verified !== 'run') {
          if (K.verified === null) { K.verified = 'partial'; const r = E.over(K.G); if (r) { K.result = r; finish(); } }
        }
        if (K.stage === 'audit' && !K.overAt) K.overAt = now;
        if (t.play && t.play !== K.hand && !K.beginning && !K.restoring) {
          K.restoring = true;
          hostRestore().then((ok) => { if (!ok) dapp.table.end({}, 'void:lost').catch(() => {}); changed(); drive(); }).finally(() => { K.restoring = false; });
        }
      }
      if (K.turnAt && !K.auto && opt.turnMs && now - K.turnAt > opt.turnMs) { K.auto = true; changed(); drive(); }
      changed();
    }

    async function onTable() {
      const t = await dapp.table.get().catch(() => null);
      const prevHost = K.tb && K.tb.host;
      K.tb = t;
      if (!t) { changed(); return; }
      K.me = t.me; K.room = t.room;
      if (prevHost && prevHost !== t.host) reset(0);
      if (!isHost() && t.play && t.play !== K.hand) requestSync(t.play, 0);
      if (!t.play && K.stage && K.stage !== 'audit' && K.stage !== 'void' && K.hand && t.rounds.some((r) => r.n === K.hand)) { K.stage = 'void'; K.bad = K.bad || 'ended'; }
      tryAgree();
      if (isHost()) maybeBegin();
      changed(); drive();
    }

    dapp.on('table', onTable);
    dapp.on('tmsg', onMsg);
    setInterval(tick, 1000);
    onTable();

    return {
      K, X, E, isBot, mySeat, mySeats, isHost, play, drive,
      setAuto(on) { K.auto = !!on; K.turnAt = on ? K.turnAt : Date.now(); changed(); drive(); },
      ready(on) { return dapp.table.seat('ready', { on }); },
      sit(s) { return dapp.table.seat('sit', { s }); },
      stand() { return dapp.table.seat('stand'); },
      name(id) { if (!id) return ''; if (isBot(id)) return (K.tb && K.tb.bots[id]) || '🤖'; return (opt.names && opt.names[id]) || id.slice(0, 6); },
    };
  }
  return { create, isBot };
})();
