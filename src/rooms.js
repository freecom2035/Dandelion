/* ---------- rooms: small real-time groups over NKN, star topology through the host (§17.7) ----------
   An app room belongs to one app and closes when that app stops. A table (§17.11) belongs to a parent
   app such as the Game Hall: it survives switching between the parent's sub-apps, and the platform keeps
   its seats, bots, spectators, chat, voice relay and scoreboard. */
const TB = { SEATS: 8, MAX: 16, CHAT: 80, CHAT_LEN: 500, ROUNDS: 30, GRACE: 15000, STASH: 4 << 20, BOT: /^bot[1-8]$/, PASS: /^[A-Za-z0-9]{1,16}$/ };
const isSeatId = (x) => typeof x === 'string' && (HEX64.test(x) || TB.BOT.test(x));
function modesOf(r) {
  const m = r && r.modes, out = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
  for (const [k, v] of Object.entries(m).slice(0, 12)) {
    if (!SLOT.test(k) || !v || typeof v !== 'object' || !Number.isSafeInteger(v.seats) || v.seats < 1 || v.seats > TB.SEATS) continue;
    out[k] = { title: v.title || k, desc: v.desc || '', seats: v.seats, min: Number.isSafeInteger(v.min) && v.min >= 1 && v.min <= v.seats ? v.min : v.seats, bots: v.bots !== false };
  }
  return out;
}
const tableSlot = (r) => !!(r && r.slots && Object.values(r.slots).some((s) => s && s.table === true));
/* the app that owns tables for this instance: itself (a hall) or its parent when its slot is a table slot */
function tableOwner(key) {
  const r = Apps.reg[key]; if (!r) return null;
  if (tableSlot(r)) return key;
  const p = r.parent && Apps.reg[r.parent], s = p && p.slots && p.slots[r.slot];
  return s && s.table === true ? p.key : null;
}

const Rooms = {
  own: new Map(), mem: new Map(), beacons: new Map(), relayed: new Map(), greeted: new Map(), timer: 0, lastBeacon: 0,
  pkOf: (addr) => addr.slice(addr.lastIndexOf('.') + 1),
  avail() { if (Net.relay) throw new Error('relayTab'); if (!Net.up()) throw new Error('offline'); },
  appPeers(n, except) { return Net.pick(n * 3, except).filter((a) => { const p = Net.peers.get(a); return p && p.caps && p.caps.includes('app1'); }).slice(0, n); },
  nBeacons() { let n = 0; for (const m of this.beacons.values()) n += m.size; return n; },
  pks: (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && HEX64.test(x)).slice(0, TB.MAX) : []),
  memberList(r) { return r.mine ? [App.me.pk, ...[...r.members.values()].map((x) => x.pk)] : r.members; },
  all() { return [...this.own.values(), ...this.mem.values()]; },
  table() { return this.all().find((r) => r.tb) || null; },
  alive(r) { return this.own.get(r.id) === r || this.mem.get(r.id) === r; },

  /* ----- app rooms ----- */
  create(inst, p) {
    this.avail();
    if (inst.rooms.size >= AL.ROOMS) throw new Error('tooMany');
    const id = hex(rnd(8));
    const r = { id, app: inst.key, mine: true, inst, name: str(p.name, 40), max: Math.max(2, Math.min(TB.MAX, Number.isSafeInteger(p.max) ? p.max : 4)), meta: plainData(p.meta ?? null, 2000), open: p.open !== false, members: new Map(), at: Date.now(), tb: null, chat: [] };
    this.own.set(id, r); inst.rooms.add(id); this.lastBeacon = 0; this.ensure();
    return { room: id, host: App.me.pk, addr: Net.addr };
  },
  list(inst) { return this.beaconList(inst.key).filter((b) => !b.tb); },
  beaconList(app) {
    const m = this.beacons.get(app), now = Date.now(), out = [];
    if (m) for (const b of m.values()) if (now - b.at < AL.BEACON_TTL && !this.own.has(b.room) && !App.blocked.has(b.pk)) out.push({ room: b.room, host: b.host, pk: b.pk, hostName: nameOf(b.pk), name: b.name, n: b.n, max: b.max, meta: b.meta, tb: b.tb, age: now - b.at });
    return out.sort((x, y) => x.age - y.age).slice(0, 60);
  },
  async join(inst, p) {
    this.avail();
    if (inst.rooms.size >= AL.ROOMS) throw new Error('tooMany');
    const j = await this.connect(inst.key, str(p.room, 16), str(p.host, 120), '');
    if (j.tb) { this.close(j.id); throw new Error('isTable'); }
    if (!inst.alive) { this.close(j.id); throw new Error('closed'); }
    j.inst = inst; inst.rooms.add(j.id);
    return { room: j.id, host: j.hostPk, members: j.members, meta: j.meta };
  },
  async connect(app, room, host, pass) {
    if (!/^[0-9a-f]{16}$/.test(room) || !ADDR.test(host)) throw new Error('badRoom');
    if (host === Net.addr) throw new Error('ownRoom');
    if (this.mem.has(room)) throw new Error('already');
    const res = await Net.req(host, { t: 'room', op: 'join', app, room, pw: pass || undefined, caps: Net.caps() }, 15000);
    Net.noteCaps(host, res.caps);
    if (res.t !== 'room' || res.op !== 'welcome') throw new Error(res.op === 'deny' ? str(res.e, 40) || 'denied' : 'noRoom');
    const j = { id: room, app, mine: false, inst: null, host, hostPk: this.pkOf(host), members: this.pks(res.members), meta: res.meta ?? null, seen: Date.now(), tb: null, chat: [], pass: pass || '' };
    if (res.tb) { j.tb = this.cleanTb(res.tb); if (!j.tb) throw new Error('badRoom'); j.stash = new Map(); j.stashSz = 0; j.chat = this.cleanChat(res.chat); }
    this.mem.set(room, j); if (j.tb) this.chanSync(j); this.ensure();
    return j;
  },
  roomOf(inst, id) { const r = this.own.get(id) || this.mem.get(id); if (!r || r.inst !== inst || r.tb) throw new Error('noRoom'); return r; },
  send(inst, p) {
    this.avail();
    const r = this.roomOf(inst, str(p.room, 16)), d = plainData(p.d ?? null, AL.ROOM_MSG), to = typeof p.to === 'string' && HEX64.test(p.to) ? p.to : '';
    if (r.mine) { for (const [addr, x] of r.members) if (!to || x.pk === to) Net.sendNo(addr, { t: 'room', op: 'msg', app: r.app, room: r.id, from: App.me.pk, d }); }
    else Net.sendNo(r.host, { t: 'room', op: 'msg', app: r.app, room: r.id, to, d });
    return true;
  },
  leave(inst, p) { const id = str(p.room, 16); this.roomOf(inst, id); this.close(id); return true; },
  close(id, why) {
    const o = this.own.get(id);
    if (o) {
      for (const addr of o.members.keys()) Net.sendNo(addr, { t: 'room', op: 'close', app: o.app, room: id, why });
      this.own.delete(id); if (o.inst) o.inst.rooms.delete(id); this.ended(o, why || 'left');
      Nos.beacons(this.beaconMsgs());
    }
    const j = this.mem.get(id);
    if (j) { Net.sendNo(j.host, { t: 'room', op: 'leave', app: j.app, room: id }); this.mem.delete(id); if (j.inst) j.inst.rooms.delete(id); this.ended(j, why || 'left'); }
    this.ensure();
  },
  closeAll() { for (const r of this.all()) this.close(r.id); },
  ended(r, why) {
    clearTimeout(r.detT); clearTimeout(r.warnT);
    if (r.tb) {
      this.chanSync(r);
      if (typeof Voice !== 'undefined' && Voice.r === r) Voice.leave(true);
      if (r.stash) r.stash.clear();
      if (r.inst) Apps.post(r.inst, 'table', { closed: why });
      UI.tableChanged && UI.tableChanged(null, why);
    }
  },
  /* app rooms stop with their app; a table only detaches and waits a short grace period for the next mount */
  release(inst) {
    for (const id of [...inst.rooms]) {
      const r = this.own.get(id) || this.mem.get(id);
      if (!r || !r.tb) { this.close(id); continue; }
      inst.rooms.delete(id); r.inst = null; r.det = Date.now();
      if (typeof Voice !== 'undefined' && Voice.r === r) Voice.micOff();
      clearTimeout(r.detT); clearTimeout(r.warnT);
      r.warnT = setTimeout(() => { if (!r.inst && this.alive(r)) UI.tableDetached && UI.tableDetached(r); }, 1500);
      r.detT = setTimeout(() => { if (!r.inst && this.alive(r)) this.close(r.id, 'away'); }, TB.GRACE);
    }
  },
  attach(inst) {
    const r = this.table(); if (!r || r.inst) return;
    if (!inst.chain.includes(r.app)) return;
    clearTimeout(r.detT); clearTimeout(r.warnT); r.det = 0; r.inst = inst; inst.rooms.add(r.id);
    UI.tableChanged && UI.tableChanged(r);
  },
  deliver(r, d) { if (r.inst) Apps.post(r.inst, 'room', Object.assign({ room: r.id }, d)); },
  peersChanged(r) {
    if (r.tb) { this.pushTb(r); return; }
    const members = this.memberList(r);
    for (const addr of r.members.keys()) Net.sendNo(addr, { t: 'room', op: 'peers', app: r.app, room: r.id, members });
  },

  /* ----- tables (§17.11) ----- */
  cleanTb(t) {
    if (!t || typeof t !== 'object' || typeof t.g !== 'string' || !APP_KEY.test(t.g) || typeof t.mode !== 'string' || !SLOT.test(t.mode)) return null;
    const ids = (a, n) => (Array.isArray(a) ? a.filter(isSeatId).slice(0, n) : []);
    const seats = Array.isArray(t.seats) ? t.seats.slice(0, TB.SEATS).map((x) => (isSeatId(x) ? x : null)) : [];
    const num = (x, d) => (Number.isSafeInteger(x) ? x : d);
    const bots = {}; if (t.bots && typeof t.bots === 'object') for (const [k, v] of Object.entries(t.bots)) if (TB.BOT.test(k)) bots[k] = str(v, 24);
    const scores = {}; if (t.scores && typeof t.scores === 'object') for (const [k, v] of Object.entries(t.scores).slice(0, 64)) if (isSeatId(k) && Number.isSafeInteger(v)) scores[k] = v;
    const rounds = Array.isArray(t.rounds) ? t.rounds.slice(-TB.ROUNDS).filter((x) => x && typeof x === 'object').map((x) => {
      const d = {}; if (x.d && typeof x.d === 'object') for (const [k, v] of Object.entries(x.d).slice(0, TB.SEATS)) if (isSeatId(k) && Number.isSafeInteger(v)) d[k] = v;
      return { n: num(x.n, 0), g: typeof x.g === 'string' && APP_KEY.test(x.g) ? x.g : t.g, mode: typeof x.mode === 'string' && SLOT.test(x.mode) ? x.mode : t.mode, d, ok: ids(x.ok, TB.SEATS), players: ids(x.players, TB.SEATS), bot: !!x.bot, at: num(x.at, 0), sum: str(x.sum, 200), h: typeof x.h === 'string' && HEX64.test(x.h) ? x.h : '' };
    }) : [];
    return {
      g: t.g, mode: t.mode, seats, min: Math.max(1, Math.min(seats.length || 1, num(t.min, seats.length))), bots, ready: ids(t.ready, TB.SEATS), away: ids(t.away, TB.SEATS),
      play: Math.max(0, num(t.play, 0)), hand: Math.max(0, num(t.hand, 0)), scores, rounds, voice: this.pks(t.voice), mute: this.pks(t.mute),
      name: str(t.name, 40), vis: t.vis !== false, lock: !!t.lock, max: Math.max(2, Math.min(TB.MAX, num(t.max, 12))), host: typeof t.host === 'string' && HEX64.test(t.host) ? t.host : '',
      members: this.pks(t.members), rev: num(t.rev, 0), nk: typeof t.nk === 'string' && HEX64.test(t.nk) ? t.nk : '',
      gp: this.cleanGp(t.gp),
    };
  },
  /* the host's package of the current game, so members without it can fetch it from the host (§17.11) */
  gpOf(g) { const r = Apps.reg[g]; return r && r.h ? { h: r.h, s: r.size, v: r.version } : null; },
  cleanGp(x) { return x && typeof x === 'object' && typeof x.h === 'string' && HEX64.test(x.h) && Number.isSafeInteger(x.s) && x.s > 0 && x.s <= AL.PKG && typeof x.v === 'string' && SEMVER.test(x.v) ? { h: x.h, s: x.s, v: x.v } : null; },
  cleanChat(a) { return Array.isArray(a) ? a.slice(-TB.CHAT).filter((c) => c && typeof c.f === 'string' && HEX64.test(c.f) && typeof c.x === 'string').map((c) => ({ f: c.f, x: str(c.x, TB.CHAT_LEN), at: Number.isSafeInteger(c.at) ? c.at : Date.now() })) : []; },
  newTb(g, mode, p) {
    const md = modesOf(Apps.reg[g])[mode]; if (!md) throw new Error('badMode');
    return {
      g, mode, seats: Array(md.seats).fill(null), min: md.min, bots: {}, ready: [], away: [], play: 0, hand: 0, scores: {}, rounds: [], voice: [], mute: [],
      name: str(p.name, 40), vis: p.vis !== false, lock: !!p.lock, max: Math.max(md.seats, Math.min(TB.MAX, Number.isSafeInteger(p.max) ? p.max : 12)), host: App.me.pk, members: [], rev: 0, nk: hex(rnd(32)),
    };
  },
  checkGame(owner, g, mode) {
    const r = Apps.reg[g];
    if (!r || r.enabled === false || r.parent !== owner || tableOwner(g) !== owner) throw new Error('notFound');
    if (!modesOf(r)[mode]) throw new Error('badMode');
  },
  tCreate(inst, p) {
    this.avail();
    const owner = tableOwner(inst.key); if (!owner) throw new Error('noTable');
    const g = owner === inst.key ? str(p.g, 60) : inst.key, mode = str(p.mode, 20);
    this.checkGame(owner, g, mode);
    if (p.lock && !TB.PASS.test(str(p.pass, 16))) throw new Error('badPass');
    const old = this.table(); if (old) this.close(old.id);
    const id = hex(rnd(8)), tb = this.newTb(g, mode, p);
    tb.seats[0] = App.me.pk;
    const o = { id, app: owner, mine: true, inst: null, name: tb.name, max: tb.max, meta: null, open: tb.vis, lock: tb.lock, pass: tb.lock ? str(p.pass, 16) : '', members: new Map(), at: Date.now(), tb, chat: [], stash: new Map(), stashSz: 0 };
    this.own.set(id, o); this.attach(inst); this.lastBeacon = 0; this.ensure();
    this.pushTb(o); this.follow(o);
    return this.tView(inst);
  },
  async tJoin(inst, p) {
    this.avail();
    const owner = tableOwner(inst.key); if (!owner) throw new Error('noTable');
    const room = str(p.room, 16), host = str(p.host, 120), pass = str(p.pass, 16);
    const cur = this.table(); if (cur && cur.id === room) { this.follow(cur); return this.tView(inst); }
    if (cur) this.close(cur.id);
    const j = await this.connect(owner, room, host, pass);
    if (!j.tb) { this.close(j.id); throw new Error('notTable'); }
    this.attach(inst); this.follow(j);
    UI.tableChanged && UI.tableChanged(j);
    return this.tView(inst);
  },
  /* everyone in a table follows its game: switching the game moves all members to the new sub-app */
  follow(r) {
    const g = r.tb.g;
    if (!Apps.reg[g]) { UI.tableNeedsGame && UI.tableNeedsGame(r); return; }
    const ch = Apps.chainOf(g).join('/');
    if (!(UI.v.mode === 'app' && UI.v.chain.join('/') === ch)) location.hash = '#/a/' + ch + ':table';
  },
  tOf(inst) { const r = this.table(); return r && r.inst === inst ? r : null; },
  tView(inst) {
    const r = this.table(); if (!r || !inst.chain.includes(r.app)) return null;
    const t = r.tb, host = r.mine ? App.me.pk : r.hostPk;
    return {
      room: r.id, owner: r.app, g: t.g, mode: t.mode, modes: modesOf(Apps.reg[t.g]), host, me: App.me.pk, isHost: r.mine, attached: r.inst === inst && inst.key === t.g,
      members: this.memberList(r), seats: [...t.seats], min: t.min, bots: { ...t.bots }, ready: [...t.ready], away: [...t.away], play: t.play, hand: t.hand,
      scores: { ...t.scores }, rounds: t.rounds.map((x) => ({ ...x })), voice: [...t.voice], name: t.name, vis: t.vis, lock: t.lock, max: t.max, code: this.code(r),
    };
  },
  code(r) { const addr = r.mine ? Net.addr : r.host, pass = r.mine ? r.pass : r.pass; return r.id + '@' + addr + (r.tb && r.tb.lock && pass ? '/' + pass : ''); },
  parseCode(s) { const m = /^([0-9a-f]{16})@(\S+?)(?:\/([A-Za-z0-9]{1,16}))?$/.exec(String(s || '').trim()); return m && ADDR.test(m[2]) ? { room: m[1], host: m[2], pass: m[3] || '' } : null; },
  tSend(inst, p) {
    this.avail();
    const r = this.tOf(inst); if (!r || inst.key !== r.tb.g) throw new Error('noTable');
    const d = plainData(p.d ?? null, AL.ROOM_MSG), to = isSeatId(p.to) && HEX64.test(p.to) ? p.to : '';
    const m = { t: 'room', op: 'msg', app: r.app, room: r.id, g: r.tb.g, d };
    if (r.mine) { for (const [addr, x] of r.members) if (!to || x.pk === to) Net.sendNo(addr, Object.assign({ from: App.me.pk }, m)); }
    else Net.sendNo(r.host, Object.assign({ to }, m));
    return true;
  },
  tMsg(r, from, g, d) { if (r.inst && r.inst.key === g && r.tb.g === g) Apps.post(r.inst, 'tmsg', { from, d }); },
  /* seat / ready / voice / agree requests; host-only actions are checked against the caller */
  tCtl(r, pk, c) {
    if (!r.mine) { Net.sendNo(r.host, { t: 'room', op: 'ctl', app: r.app, room: r.id, c }); return true; }
    const t = r.tb, host = pk === App.me.pk, si = Number.isSafeInteger(c.s) && c.s >= 0 && c.s < t.seats.length ? c.s : -1;
    const freeSeat = (id) => { const i = t.seats.indexOf(id); if (i >= 0) t.seats[i] = null; t.ready = t.ready.filter((x) => x !== id); };
    switch (c.a) {
      case 'sit': if (t.play || si < 0 || t.seats[si]) return false; freeSeat(pk); t.seats[si] = pk; break;
      case 'stand': if (t.play) return false; freeSeat(pk); break;
      case 'ready': if (!t.seats.includes(pk) || t.play) return false; t.ready = t.ready.filter((x) => x !== pk); if (c.on) t.ready.push(pk); break;
      case 'voice': t.voice = t.voice.filter((x) => x !== pk); if (c.on) t.voice.push(pk); break;
      case 'agree': {
        const x = t.rounds.find((y) => y.n === c.hand); if (!x || !x.players.includes(pk) || x.ok.includes(pk) || c.h !== x.h) return false;
        x.ok.push(pk); break;
      }
      case 'bot': {
        if (!host || t.play || si < 0 || t.seats[si] || !modesOf(Apps.reg[t.g])[t.mode] || !modesOf(Apps.reg[t.g])[t.mode].bots) return false;
        let n = 1; while (t.bots['bot' + n] && n < 9) n++; if (n > 8) return false;
        t.bots['bot' + n] = str(c.name, 24) || 'Bot ' + n; t.seats[si] = 'bot' + n; break;
      }
      case 'unbot': { if (!host || t.play || si < 0 || !TB.BOT.test(t.seats[si] || '')) return false; delete t.bots[t.seats[si]]; t.seats[si] = null; break; }
      case 'kick': {
        if (!host || !HEX64.test(c.pk || '') || c.pk === App.me.pk) return false;
        for (const [addr, x] of r.members) if (x.pk === c.pk) { Net.sendNo(addr, { t: 'room', op: 'close', app: r.app, room: r.id, why: 'kicked' }); r.members.delete(addr); }
        if (!t.play) freeSeat(c.pk); else if (t.seats.includes(c.pk) && !t.away.includes(c.pk)) t.away.push(c.pk);
        t.voice = t.voice.filter((x) => x !== c.pk); t.nk = hex(rnd(32)); break;
      }
      case 'mute': { if (!host || !HEX64.test(c.pk || '')) return false; t.mute = t.mute.filter((x) => x !== c.pk); if (c.on) t.mute.push(c.pk); break; }
      case 'game': {
        if (!host || t.play) return false;
        const g = str(c.g, 60), mode = str(c.mode, 20); this.checkGame(r.app, g, mode);
        const md = modesOf(Apps.reg[g])[mode], seated = t.seats.filter(Boolean), humans = seated.filter((x) => !TB.BOT.test(x)), bots = md.bots ? seated.filter((x) => TB.BOT.test(x)) : [];
        const keep = [...humans, ...bots].slice(0, md.seats);
        for (const b of Object.keys(t.bots)) if (!keep.includes(b)) delete t.bots[b];
        t.g = g; t.mode = mode; t.min = md.min; t.seats = Array(md.seats).fill(null).map((_, i) => keep[i] || null); t.ready = [];
        t.max = Math.max(t.max, md.seats);
        break;
      }
      case 'opts': {
        if (!host) return false;
        if (c.lock && !TB.PASS.test(str(c.pass, 16) || r.pass)) throw new Error('badPass');
        if (c.name !== undefined) t.name = r.name = str(c.name, 40);
        if (c.vis !== undefined) t.vis = r.open = !!c.vis;
        if (c.lock !== undefined) { t.lock = !!c.lock; r.pass = t.lock ? str(c.pass, 16) || r.pass : ''; }
        if (Number.isSafeInteger(c.max)) t.max = r.max = Math.max(t.seats.length, Math.min(TB.MAX, c.max));
        this.lastBeacon = 0; break;
      }
      case 'reset': if (!host || t.play) return false; t.scores = {}; t.rounds = []; break;
      default: return false;
    }
    this.pushTb(r); if (c.a === 'game') this.follow(r);
    return true;
  },
  tBegin(inst) {
    const r = this.tOf(inst); if (!r || !r.mine || inst.key !== r.tb.g) throw new Error('notHost');
    const t = r.tb; if (t.play) throw new Error('playing');
    if (t.seats.filter(Boolean).length < t.min) throw new Error('needPlayers');
    t.play = ++t.hand; t.away = []; this.pushTb(r);
    return t.play;
  },
  tEnd(inst, p) {
    const r = this.tOf(inst); if (!r || !r.mine || inst.key !== r.tb.g) throw new Error('notHost');
    const t = r.tb; if (!t.play) throw new Error('notPlaying');
    const players = t.seats.filter(Boolean), d = {};
    if (p.d && typeof p.d === 'object') for (const [k, v] of Object.entries(p.d)) if (players.includes(k) && Number.isSafeInteger(v) && Math.abs(v) < 1e6) d[k] = v;
    const x = { n: t.play, g: t.g, mode: t.mode, d, ok: [App.me.pk], players, bot: players.some((y) => TB.BOT.test(y)), at: Date.now(), sum: str(p.sum, 200), h: sha256hex(canon(d)) };
    for (const [k, v] of Object.entries(d)) t.scores[k] = (t.scores[k] || 0) + v;
    t.rounds.push(x); if (t.rounds.length > TB.ROUNDS) t.rounds.splice(0, t.rounds.length - TB.ROUNDS);
    t.play = 0; t.ready = t.seats.filter((y) => y && TB.BOT.test(y));
    for (const a of t.away) { const i = t.seats.indexOf(a); if (i >= 0) t.seats[i] = null; }
    t.away = [];
    this.pushTb(r);
    return x.n;
  },
  tAgree(inst, p) {
    const r = this.tOf(inst); if (!r || r.mine) return false;
    let d; try { d = plainData(p.d ?? {}, 4000); } catch { return false; }
    return this.tCtl(r, App.me.pk, { a: 'agree', hand: Number.isSafeInteger(p.hand) ? p.hand : -1, h: sha256hex(canon(d)) });
  },
  stash(inst, p) {
    const r = this.tOf(inst); if (!r) throw new Error('noTable');
    const k = str(p.k, 64); if (!k) throw new Error('badKey');
    if (p.set) {
      const old = r.stash.get(k); if (old) r.stashSz -= old.length;
      if (p.v === null || p.v === undefined) { r.stash.delete(k); return true; }
      const s = JSON.stringify(plainData(p.v, TB.STASH)); if (r.stashSz + s.length > TB.STASH) throw new Error('quota');
      r.stash.set(k, s); r.stashSz += s.length; return true;
    }
    const v = r.stash.get(k); return v === undefined ? null : JSON.parse(v);
  },
  /* the table's Nostr channel (§8.7) follows its current key */
  chanSync(r) {
    const nk = r.tb && this.alive(r) ? r.tb.nk : '';
    if (r.chan === nk) return;
    if (r.chan) Nos.chanOff(r.chan);
    r.chan = nk;
    if (nk) Nos.chanOn(nk, (from, d) => this.onChan(r, from, d));
  },
  onChan(r, from, d) {
    if (!this.alive(r) || !r.tb || !d || typeof d !== 'object') return;
    if (d.o === 'vo' && r.tb.voice.includes(from) && !r.tb.mute.includes(from) && Array.isArray(d.f) && typeof Voice !== 'undefined')
      Voice.onFrames(r, from, Number.isSafeInteger(d.q) ? d.q : 0, d.f.filter((s) => typeof s === 'string' && s.length <= 600).slice(0, 30));
  },
  pushTb(r) {
    const t = r.tb; this.chanSync(r);
    if (r.mine) {
      t.members = this.memberList(r); t.host = App.me.pk; t.gp = this.gpOf(t.g); t.rev++;
      for (const addr of r.members.keys()) Net.sendNo(addr, { t: 'room', op: 'tb', app: r.app, room: r.id, tb: t });
    }
    if (r.inst) Apps.post(r.inst, 'table', {});
    UI.tableChanged && UI.tableChanged(r);
  },
  chatSend(r, x) {
    this.avail();
    x = str(x, TB.CHAT_LEN).trim(); if (!x) return;
    if (r.mine) this.chatAdd(r, App.me.pk, x);
    else Net.sendNo(r.host, { t: 'room', op: 'chat', app: r.app, room: r.id, x });
  },
  chatAdd(r, f, x, at) {
    const c = { f, x, at: at || Date.now() };
    r.chat.push(c); if (r.chat.length > TB.CHAT) r.chat.splice(0, r.chat.length - TB.CHAT);
    if (r.mine) for (const addr of r.members.keys()) Net.sendNo(addr, { t: 'room', op: 'chat', app: r.app, room: r.id, from: f, x, at: c.at });
    UI.tableChat && UI.tableChat(r, c);
  },
  voSend(r, q, f) {
    if (!this.alive(r) || !Net.up()) return;
    if (r.tb.nk) Nos.chanSend(r.tb.nk, { o: 'vo', q, f }, true);
    if (r.mine) this.voRelay(r, App.me.pk, q, f, '');
    else Net.sendNo(r.host, { t: 'room', op: 'vo', app: r.app, room: r.id, q, f });
  },
  voRelay(r, from, q, f, src) {
    for (const [addr, x] of r.members) if (addr !== src && x.pk !== from && r.tb.voice.includes(x.pk)) Net.sendNo(addr, { t: 'room', op: 'vo', app: r.app, room: r.id, from, q, f });
    if (from !== App.me.pk && typeof Voice !== 'undefined') Voice.onFrames(r, from, q, f);
  },

  /* ----- wire ----- */
  onRoom(m, src) {
    if (!ADDR.test(src) || typeof m.op !== 'string') return null;
    if (m.op === 'q') return this.onQuery(m, src);
    if (typeof m.room !== 'string') return null;
    const pk = this.pkOf(src), now = Date.now();
    const o = this.own.get(m.room);
    if (o) {
      if (m.app !== o.app) return { t: 'room', op: 'deny', e: 'noRoom' };
      const x = o.members.get(src);
      switch (m.op) {
        case 'join': {
          const welcome = () => ({ t: 'room', op: 'welcome', members: this.memberList(o), meta: o.meta, tb: o.tb || undefined, chat: o.tb ? o.chat.slice(-30) : undefined, caps: Net.caps() });
          Net.noteCaps(src, m.caps);
          if (x) return welcome();
          if (App.blocked.has(pk) || Guard.isMuted(pk)) return { t: 'room', op: 'deny', e: 'closed' };
          if (!o.tb && !o.open) return { t: 'room', op: 'deny', e: 'closed' };
          if (o.tb && o.tb.lock && str(m.pw, 16) !== o.pass) return { t: 'room', op: 'deny', e: 'password' };
          if ([...o.members.values()].some((y) => y.pk === pk)) for (const [a, y] of o.members) if (y.pk === pk) o.members.delete(a);
          if (o.members.size + 1 >= o.max) return { t: 'room', op: 'deny', e: 'full' };
          o.members.set(src, { pk, seen: now });
          if (o.tb) {
            const t = o.tb;
            t.away = t.away.filter((y) => y !== pk);
            if (!t.play && !t.seats.includes(pk)) { const i = t.seats.indexOf(null); if (i >= 0) t.seats[i] = pk; }
            this.lastBeacon = 0; this.pushTb(o);
          } else { this.deliver(o, { type: 'join', pk, members: this.memberList(o) }); this.peersChanged(o); this.lastBeacon = 0; }
          return welcome();
        }
        case 'msg': {
          if (!x) return null;
          x.seen = now;
          const to = typeof m.to === 'string' && HEX64.test(m.to) ? m.to : '';
          if (o.tb) {
            if (m.g !== o.tb.g) return null;
            if (!to || to === App.me.pk) this.tMsg(o, pk, m.g, m.d ?? null);
            if (to !== App.me.pk) for (const [addr, y] of o.members) if (addr !== src && (!to || y.pk === to)) Net.sendNo(addr, { t: 'room', op: 'msg', app: o.app, room: o.id, g: m.g, from: pk, d: m.d ?? null });
            return null;
          }
          if (!to || to === App.me.pk) this.deliver(o, { type: 'msg', from: pk, d: m.d ?? null });
          if (to !== App.me.pk) for (const [addr, y] of o.members) if (addr !== src && (!to || y.pk === to)) Net.sendNo(addr, { t: 'room', op: 'msg', app: o.app, room: o.id, from: pk, d: m.d ?? null });
          return null;
        }
        case 'ctl': if (x && o.tb && m.c && typeof m.c === 'object') { x.seen = now; try { this.tCtl(o, pk, { ...m.c, a: str(m.c.a, 12) }); } catch { /* ignore */ } } return null;
        case 'chat': {
          if (!x || !o.tb || o.tb.mute.includes(pk) || !Gov.take('chat:' + src, 30)) return null;
          x.seen = now; const t = str(m.x, TB.CHAT_LEN).trim(); if (t) this.chatAdd(o, pk, t);
          return null;
        }
        case 'vo': if (x && o.tb && o.tb.voice.includes(pk) && Array.isArray(m.f) && m.f.length <= 30) { x.seen = now; this.voRelay(o, pk, Number.isSafeInteger(m.q) ? m.q : 0, m.f.filter((s) => typeof s === 'string' && s.length <= 600), src); } return null;
        case 'leave': if (x) this.dropMember(o, src, x, false); return null;
        case 'ka': if (x) x.seen = now; return null;
        default: return null;
      }
    }
    const j = this.mem.get(m.room);
    if (j && src === j.host && m.app === j.app) {
      j.seen = now;
      switch (m.op) {
        case 'msg': {
          const from = typeof m.from === 'string' && HEX64.test(m.from) ? m.from : j.hostPk;
          if (j.tb) this.tMsg(j, from, m.g, m.d ?? null); else this.deliver(j, { type: 'msg', from, d: m.d ?? null });
          break;
        }
        case 'peers': if (!j.tb) { j.members = this.pks(m.members); this.deliver(j, { type: 'peers', members: j.members }); } break;
        case 'tb': {
          if (!j.tb) break;
          const t = this.cleanTb(m.tb); if (!t || t.rev < j.tb.rev) break;
          const g0 = j.tb.g; j.tb = t; j.members = t.members.length ? t.members : j.members;
          this.pushTb(j); if (t.g !== g0) this.follow(j);
          break;
        }
        case 'chat': if (j.tb && typeof m.from === 'string' && HEX64.test(m.from)) this.chatAdd(j, m.from, str(m.x, TB.CHAT_LEN), Number.isSafeInteger(m.at) ? m.at : Date.now()); break;
        case 'vo': if (j.tb && typeof m.from === 'string' && HEX64.test(m.from) && Array.isArray(m.f) && typeof Voice !== 'undefined') Voice.onFrames(j, m.from, Number.isSafeInteger(m.q) ? m.q : 0, m.f.filter((s) => typeof s === 'string' && s.length <= 600).slice(0, 30)); break;
        case 'close': this.mem.delete(j.id); if (j.inst) j.inst.rooms.delete(j.id); if (!j.tb) this.deliver(j, { type: 'closed' }); this.ended(j, m.why === 'kicked' ? 'kicked' : 'closed'); this.ensure(); break;
        default: break;
      }
      return null;
    }
    return m.op === 'join' ? { t: 'room', op: 'deny', e: 'noRoom' } : null;
  },
  dropMember(o, addr, x, timeout) {
    o.members.delete(addr);
    if (o.tb) {
      const t = o.tb;
      t.voice = t.voice.filter((y) => y !== x.pk); t.nk = hex(rnd(32));
      if (t.seats.includes(x.pk)) { if (t.play) { if (!t.away.includes(x.pk)) t.away.push(x.pk); } else { t.seats[t.seats.indexOf(x.pk)] = null; t.ready = t.ready.filter((y) => y !== x.pk); } }
      this.lastBeacon = 0; this.pushTb(o);
      return;
    }
    this.deliver(o, { type: 'leave', pk: x.pk, members: this.memberList(o), timeout });
    this.peersChanged(o); this.lastBeacon = 0;
  },
  /* discovery: a peer asks which rooms we know for some apps (our own open ones and fresh beacons) */
  onQuery(m, src) {
    if (!Gov.take('rq:' + src, 20) || !Array.isArray(m.apps)) return { t: 'room', op: 'list', rooms: [] };
    const apps = m.apps.filter((a) => typeof a === 'string' && APP_KEY.test(a)).slice(0, 8), out = [];
    for (const b of this.beaconMsgs()) if (apps.includes(b.app)) out.push({ ...b, t: undefined, hop: 1 });
    const now = Date.now();
    for (const a of apps) for (const b of (this.beacons.get(a) || new Map()).values()) if (now - b.at < AL.BEACON_TTL && out.length < 40) out.push({ app: a, room: b.room, host: b.host, name: b.name, n: b.n, max: b.max, meta: b.meta, tb: b.tb || undefined, hop: 1 });
    return { t: 'room', op: 'list', rooms: out.slice(0, 40) };
  },
  async query(app) {
    this.avail();
    if (!Gov.take('rqout', 12)) return this.beaconList(app).length;
    const peers = Net.ready() ? this.appPeers(6) : [];
    await Promise.allSettled([Nos.query(app), ...peers.map(async (a) => {
      const r = await Net.req(a, { t: 'room', op: 'q', apps: [app] }, 5000);
      if (r && r.t === 'room' && r.op === 'list' && Array.isArray(r.rooms)) for (const b of r.rooms.slice(0, 40)) this.addBeacon(b, a, 1);
    })]);
    return this.beaconList(app).length;
  },
  cleanBeaconTb(x) {
    if (!x || typeof x !== 'object' || typeof x.g !== 'string' || !APP_KEY.test(x.g) || typeof x.mode !== 'string' || !SLOT.test(x.mode)) return null;
    const n = (v, lo, hi) => (Number.isSafeInteger(v) ? Math.max(lo, Math.min(hi, v)) : lo);
    return { g: x.g, mode: x.mode, seats: n(x.seats, 1, TB.SEATS), sat: n(x.sat, 0, TB.SEATS), play: !!x.play, lock: !!x.lock, gt: locText(locMap(x.gt, 40), 40), gi: str(x.gi, 8), mt: locText(locMap(x.mt, 30), 30) };
  },
  addBeacon(m, src, hop) {
    if (!m || typeof m.app !== 'string' || !APP_KEY.test(m.app) || typeof m.room !== 'string' || !/^[0-9a-f]{16}$/.test(m.room) || typeof m.host !== 'string' || !ADDR.test(m.host)) return null;
    if (hop === 0 && m.host !== src) return null;
    if (m.host === Net.addr || !Apps.reg[m.app]) return null;
    const b = { room: m.room, host: m.host, pk: this.pkOf(m.host), name: str(m.name, 40), n: Number.isSafeInteger(m.n) ? m.n : 1, max: Number.isSafeInteger(m.max) ? m.max : 2, meta: null, tb: m.tb ? this.cleanBeaconTb(m.tb) : null, at: Date.now() };
    try { b.meta = plainData(m.meta ?? null, 2000); } catch { /* drop meta */ }
    let s = this.beacons.get(m.app); if (!s) this.beacons.set(m.app, (s = new Map()));
    s.delete(m.room); s.set(m.room, b);
    if (s.size > 100) s.delete(s.keys().next().value);
    if (this.beacons.size > 50) this.beacons.delete(this.beacons.keys().next().value);
    const i = Apps.inst;
    if (i && (i.key === m.app || tableOwner(i.key) === m.app)) Apps.post(i, 'rooms', {});
    this.ensure();
    return b;
  },
  onBeacon(m, src) {
    if (!ADDR.test(src) || !Gov.take('beacon:' + src, 30)) return;
    const hop = m.hop === 1 ? 1 : 0;
    const b = this.addBeacon(m, src, hop);
    const k = m.app + '|' + m.room;
    if (typeof m.app === 'string' && APP_KEY.test(m.app) && hop === 0 && m.host === src && !this.relayed.has(k)) {
      this.relayed.set(k, Date.now()); if (this.relayed.size > 2000) this.relayed.clear();
      const fw = { t: 'beacon', app: m.app, room: m.room, name: b ? b.name : str(m.name, 40), n: b ? b.n : 1, max: b ? b.max : 2, meta: b ? b.meta : null, tb: b ? b.tb || undefined : undefined, host: m.host, hop: 1 };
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
    return [...this.own.values()].filter((o) => o.open && o.members.size + 1 < o.max).map((o) => {
      const m = { t: 'beacon', app: o.app, room: o.id, name: o.name, n: o.members.size + 1, max: o.max, meta: o.meta, host: Net.addr, hop: 0 };
      if (o.tb) { const gr = Apps.reg[o.tb.g]; m.tb = { g: o.tb.g, mode: o.tb.mode, seats: o.tb.seats.length, sat: o.tb.seats.filter(Boolean).length, play: !!o.tb.play, lock: o.tb.lock, gt: gr ? locMap(gr.title, 40) : '', gi: gr ? gr.icon : '', mt: gr && modesOf(gr)[o.tb.mode] ? locMap(modesOf(gr)[o.tb.mode].title, 30) : '' }; }
      return m;
    });
  },
  beacon() {
    this.lastBeacon = Date.now();
    const ms = this.beaconMsgs();
    Nos.beacons(ms);
    if (!Net.ready() || !ms.length) return;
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
      if (!o.tb && (!o.inst || !o.inst.alive)) { this.close(o.id); continue; }
      const ka = now - (o.ka || 0) > AL.KA_MS; if (ka) o.ka = now;
      for (const [addr, x] of [...o.members]) {
        if (now - x.seen > AL.ROOM_TIMEOUT) this.dropMember(o, addr, x, true);
        else if (ka) Net.sendNo(addr, { t: 'room', op: 'ka', app: o.app, room: o.id });
      }
    }
    for (const j of [...this.mem.values()]) {
      if (!j.tb && (!j.inst || !j.inst.alive)) { this.close(j.id); continue; }
      if (now - j.seen > AL.ROOM_TIMEOUT) { this.mem.delete(j.id); if (j.inst) j.inst.rooms.delete(j.id); if (!j.tb) this.deliver(j, { type: 'closed', timeout: true }); this.ended(j, 'timeout'); continue; }
      if (now - (j.ka || 0) > AL.KA_MS) { j.ka = now; Net.sendNo(j.host, { t: 'room', op: 'ka', app: j.app, room: j.id }); }
    }
    for (const [app, s] of this.beacons) { for (const [id, b] of s) if (now - b.at > AL.BEACON_TTL) s.delete(id); if (!s.size) this.beacons.delete(app); }
    for (const [k, at] of this.relayed) if (now - at > AL.BEACON_TTL) this.relayed.delete(k);
    this.ensure();
  },
};
