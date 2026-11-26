import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ctx = {
  console, crypto: globalThis.crypto, TextEncoder, TextDecoder, setTimeout, clearTimeout, setInterval, btoa, atob, URL, Blob,
  BigInt, Math, JSON, Date, Promise, Uint8Array, Int32Array, Object, Array, Number, String, Error, Map, Set,
  document: { documentElement: { outerHTML: '<html></html>' }, getElementById: () => null },
  navigator: { languages: ['zh-CN'] }, location: { protocol: 'file:' },
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src('build/node_modules/tweetnacl/nacl-fast.min.js'), ctx);
ctx.UI = { schedule() {}, netChanged() {} };
ctx.Net = { relay: false, sm: new Map(), penalty() {}, active: () => [] };
vm.runInContext(src('src/core.js') + '\n' + src('src/guard.js') + '\n;DB=MemDB;globalThis.__T={sha256,Sha256,canon,checkEvent,makeEvent,makePrivEvent,mine,lzb,hex,unhex,utf8,b64,unb64,b64url,unb64url,parseCode,makeCode,privBoardId,setIdentity,App,Store,Cx,recoveryCode,parseRecovery,bodyOf,C,LOBBY,DB:()=>DB,MemDB,Guard,Gov,dupKey,day,storeBudget,threadsOf,foldedOf,packRecs,appKeyOf,appScope,pkgDigest,attestDigest,checkPackage,verifyPackage,signPackage,cmpVer,isAppAtt,isPlatformAtt,APP_KEY,APPS_BOARD,nacl};', ctx);
const T = ctx.__T;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// sha256 against node crypto, many lengths
let shaOk = true;
for (let n = 0; n < 300; n++) {
  const b = crypto.randomBytes(n);
  if (T.hex(T.sha256(new Uint8Array(b))) !== crypto.createHash('sha256').update(b).digest('hex')) { shaOk = false; console.log('len', n); break; }
}
ok(shaOk, 'sha256 matches node for lengths 0..299');
const big = crypto.randomBytes(1 << 20);
ok(T.hex(T.sha256(new Uint8Array(big))) === crypto.createHash('sha256').update(big).digest('hex'), 'sha256 1 MiB');
// incremental + clone
const a = new T.Sha256().update(T.utf8('hello ')); const c1 = a.clone().update(T.utf8('world')).digest(); const c2 = a.clone().update(T.utf8('there')).digest();
ok(T.hex(c1) === crypto.createHash('sha256').update('hello world').digest('hex') && T.hex(c2) === crypto.createHash('sha256').update('hello there').digest('hex'), 'sha256 midstate clone');

// canonical JSON
ok(T.canon({ b: 1, a: [true, null, 's"\n\u0001é'], c: { z: 1, y: 2 } }) === '{"a":[true,null,"s\\"\\n\\u0001é"],"b":1,"c":{"y":2,"z":1}}', 'canonical json');
let threw = false; try { T.canon({ x: 1.5 }); } catch { threw = true; } ok(threw, 'canonical rejects floats');

// identity + events
await ctx.__T.Cx.init();
const seed = T.hex(new Uint8Array(crypto.randomBytes(32)));
T.setIdentity(seed);
const t0 = Date.now();
const ev = await T.makeEvent('post', T.LOBBY, '', { title: 'Hello 世界', body: 'x'.repeat(3000), att: [{ h: 'a'.repeat(64), n: 'f.webp', m: 'image/webp', s: 1234 }] });
console.log('     mined post (12 bits) in', Date.now() - t0, 'ms, w =', ev.w);
ok((await T.checkEvent(JSON.parse(JSON.stringify(ev)))) === null, 'event validates');
const bodyHash = crypto.createHash('sha256').update(T.canon(T.bodyOf(ev))).digest('hex');
ok(bodyHash === ev.id, 'id = sha256(canonical body) (independent hasher)');
ok(T.lzb(T.unhex(ev.id)) >= 12, 'pow bits >= 12');
ok((await T.checkEvent({ ...ev, c: { ...ev.c, title: 'tampered' } })) === 'hash', 'tamper → hash');
ok((await T.checkEvent({ ...ev, extra: 1 })) === 'fields', 'extra top-level field rejected');
ok((await T.checkEvent({ ...ev, t: Date.now() + 7200e3 })) === 't', 'future time rejected');
const forged = { ...ev, s: ev.s.replace(/^./, (x) => (x === '0' ? '1' : '0')) };
ok((await T.checkEvent(forged)) === 'sig', 'bad signature rejected');
const t1 = Date.now();
const bev = await T.makeEvent('board', '', '', { name: 'Test', desc: '' });
console.log('     mined board (16 bits) in', Date.now() - t1, 'ms');
ok((await T.checkEvent(bev)) === null, 'board event validates');

// private board
const k = T.hex(new Uint8Array(crypto.randomBytes(32)));
const pid = T.privBoardId(k, T.App.me.pk);
T.App.priv[pid] = { k, o: T.App.me.pk, n: 'secret' };
const x = await T.makePrivEvent(pid, 'post', '', { title: 'hidden', body: 'shh' });
ok(x.k === 'x' && !JSON.stringify(x).includes('hidden'), 'private event is opaque');
ok((await T.checkEvent(x)) === null, 'private event validates');
const rec = T.Store.index(x);
ok(rec.k === 'post' && rec.c.title === 'hidden' && rec.priv, 'private event decrypts with key');
delete T.App.priv[pid];
const x2 = await T.makePrivEvent.call(null, pid, 'post', '', { title: 'a' }).catch(() => null);
ok(x2 === null, 'cannot write private board without key');
// recovery code
const rc = T.recoveryCode(seed);
ok(T.parseRecovery(rc) === seed && T.parseRecovery(rc.replace(/.$/, (c) => (c === '0' ? '1' : '0'))) === null, 'recovery code round-trip + checksum');
// share codes
const addr = 'd1-0a1b2c3d.' + T.App.me.pk;
ok(T.parseCode(addr).type === 'peer', 'raw address parsed as peer');
const pc = T.parseCode(T.makeCode('dbbs1p_', { k, o: T.App.me.pk, n: '秘密', a: [addr] }));
ok(pc && pc.type === 'priv' && pc.n === '秘密' && pc.a[0] === addr, 'private invite round-trip (unicode)');
ok(T.parseCode('https://x.y/app.html#join=' + T.makeCode('dbbs1b_', { b: bev.id, a: [] })).type === 'board', 'board code inside link');
ok(T.parseCode('garbage') === null && T.parseCode('dbbs1p_!!!') === null, 'bad codes rejected');
// ---------- scoped store, digests, removal ----------
T.App.settings.replicate = false; T.App.joined = [T.LOBBY];
const rid = () => T.hex(new Uint8Array(crypto.randomBytes(32)));
const pkOf = () => T.hex(new Uint8Array(crypto.randomBytes(32)));
const fake = (o) => ({ v: 1, id: rid(), a: o.a || pkOf(), t: o.t || Date.now(), b: o.b ?? T.LOBBY, k: o.k || 'post', p: o.p || '', c: o.c || { title: 't', body: 'hello ' + Math.random() }, n: 0, w: 0, s: '' });
const before = T.Store.sumFor([T.LOBBY], false)[T.LOBBY];
ok((await T.Store.ingest([JSON.parse(JSON.stringify(ev))], null, { sol: true })).length === 1, 'signed event ingested through full pipeline');
ok((await T.Store.ingest([JSON.parse(JSON.stringify(ev))], null, { sol: true })).length === 0, 'duplicate ingest ignored');
const after = T.Store.sumFor([T.LOBBY], false)[T.LOBBY];
ok(Array.isArray(after) && after[0] === (before ? before[0] : 0) + 1 && after[1].length === 16, 'scope digest counts the event');
const dsum = T.Store.daySums(T.LOBBY, 0), today = T.day(ev.t);
ok(Array.isArray(dsum[today]) && dsum[today][0] >= 1, 'per-day digest present');
const ids = T.Store.idsFor([[T.LOBBY, today, ''], [T.LOBBY, today, ev.id.slice(0, 1)], [T.LOBBY, today, 'zz']]);
ok(ids[T.LOBBY + '|' + today + '|'].includes(ev.id) && ids[T.LOBBY + '|' + today + '|' + ev.id[0]].includes(ev.id) && !(T.LOBBY + '|' + today + '|zz' in ids), 'id listing by scope/day/prefix');
const unrelated = T.Store.sumFor(['f'.repeat(64)], false);
ok(Object.keys(unrelated).length === 0, 'unknown scope not answered');
const rmRec = T.Store.ev.get(ev.id); await T.Store.removeMany([rmRec]);
const after2 = T.Store.sumFor([T.LOBBY], false)[T.LOBBY];
ok(!T.Store.ev.has(ev.id) && (before ? after2[0] === before[0] && after2[1] === before[1] : !after2), 'removal restores digest exactly');
ok(!T.threadsOf(T.LOBBY).some((r) => r.id === ev.id), 'removed thread leaves list');
const helperB = 'e'.repeat(64);
ok(T.Store.accepts(fake({ b: helperB })) === false, 'non-joined board refused when not helping');

// ---------- local abuse policy ----------
T.Guard.st.clear(); T.Guard.dup.clear();
const spammer = pkOf(), now = Date.now(), base = Math.floor(now / 600e3) * 600e3;
let firstRate = -1;
for (let i = 0; i < 8; i++) {
  const e = fake({ a: spammer, t: base + 1000 + i * 1000 });
  const why = T.Guard.admit(e, true);
  if (why) { if (firstRate < 0) firstRate = i; T.Guard.reject(e, why); } else T.Guard.note({ ev: e }, 0);
}
ok(firstRate === 4, 'new author: 5th post in 10 min is refused (quota 4)');
const friend = pkOf(); T.App.trusted.add(friend); T.Guard.ver++;
let trustedRejected = 0;
for (let i = 0; i < 12; i++) { const e = fake({ a: friend, t: base + 2000 + i }); if (T.Guard.admit(e, true)) trustedRejected++; else T.Guard.note({ ev: e }, 0); }
ok(trustedRejected === 0, 'trusted author gets 10x quota');
const body = { title: 'BUY NOW', body: 'cheap watches cheap watches cheap watches' };
const d1 = fake({ c: body }), d2 = fake({ c: body }), d3 = fake({ c: body });
T.Guard.note({ ev: d1 }, 0); T.Guard.note({ ev: d2 }, 0);
ok(T.Guard.admit(d3, true) === 'dup', 'same text from a 3rd author refused as duplicate');
ok(T.dupKey({ title: 'hi', body: '' }) === null, 'short texts are not dup-checked');
const oldE = fake({ a: spammer, t: now - 5 * 864e5 });
ok(T.Guard.admit(oldE, true) === null, 'old history is not blocked by short-window quotas');
const burster = pkOf(); let burst = '';
for (let i = 0; i < 40 && !burst; i++) { const e = fake({ a: burster, k: 'react', p: rid(), c: { e: '👍' } }); burst = T.Guard.admit(e, false) || ''; if (!burst) T.Guard.note({ ev: e }, Date.now()); }
ok(burst === 'burst' || burst === 'rate', 'unsolicited burst from one new author is capped');
const flood = pkOf();
for (let i = 0; i < 20; i++) T.Guard.reject(fake({ a: flood, t: now - 1000 }), 'rate');
ok(T.Guard.isMuted(flood), 'repeat offender auto-muted');
ok(T.Guard.fwd({ a: pkOf(), b: T.LOBBY, t: now }) === T.C.FWD_WEAK && T.Guard.fwd({ a: friend, b: T.LOBBY, t: now }) === T.C.FWD && T.Guard.fwd({ a: friend, b: T.LOBBY, t: now - 3 * 864e5 }) === 0, 'relay fan-out: weak for new, full for trusted, none for old');
await T.Guard.readmit(flood);
ok(!T.Guard.isMuted(flood), 'unmute works');
ok(T.Gov.take('x', 2) && T.Gov.take('x', 2) && !T.Gov.take('x', 2), 'token bucket caps');

// ---------- storage budget ----------
const own = T.App.me.pk, jb = 'a'.repeat(64);
T.App.joined = [T.LOBBY, jb]; T.App.settings.storeMB = 1; T.App.settings.replicate = true; T.App.dropped.clear();
const pad = 'x'.repeat(9000), old = now - 20 * 864e5;
for (let i = 0; i < 60; i++) T.Store.index(fake({ b: helperB, t: now - i * 3600e3, c: { title: 'h', body: pad + i } }));
for (let i = 0; i < 120; i++) T.Store.index(fake({ b: jb, t: old + i * 3600e3, c: { title: 'j', body: pad + i } }));
const mine = T.Store.index(fake({ a: own, b: jb, t: old, c: { title: 'mine', body: pad } }));
ok(T.Store.bytes > T.storeBudget(), 'over budget before enforcement');
await T.Store.enforce();
ok(T.Store.bytes <= T.storeBudget(), 'enforce brings store under budget (' + Math.round(T.Store.bytes / 1024) + ' KB)');
ok(!T.Store.sc.has(helperB) && T.App.dropped.has(helperB), 'other boards released first');
ok(T.Store.ev.has(mine.id), 'own post kept');
ok((T.Store.hz[jb] || 0) > T.day(old) && T.Store.hz[jb] <= T.day(now) - T.C.KEEP_DAYS + 1, 'joined board horizon advanced but recent days kept');
ok(T.Store.accepts(fake({ b: jb, t: old })) === false && T.Store.accepts(fake({ b: jb })) === true, 'events before horizon refused, recent accepted');
const pr = T.packRecs(false, 200 * 1024);
ok(pr.reduce((s, r) => s + r.sz, 0) <= 200 * 1024 && pr[0].a === own, 'snapshot capped and own content first');

{ // ---- app packages (§17) ----
const pubSeed = T.hex(new Uint8Array(crypto.randomBytes(32)));
const base = { format: 'dandelion-app', v: 1, name: 'demo-app', version: '1.2.3', api: 1, title: { en: 'Demo' }, icon: '🧪', permissions: ['storage', 'rooms'], slots: { game: { allow: ['storage'] } }, html: '<p>hi</p>', created: Date.now() };
const pkg = T.signPackage(base, pubSeed), key = T.appKeyOf('demo-app', pkg.pub);
ok(T.APP_KEY.test(key) && (await T.verifyPackage(JSON.parse(JSON.stringify(pkg)))) && pkg.sig.length === 128, 'package signs and verifies');
let perr = ''; try { await T.verifyPackage({ ...pkg, html: '<p>evil</p>' }); } catch (e) { perr = e.message; } ok(perr === 'badSig', 'tampered package → badSig');
perr = ''; try { await T.verifyPackage({ ...pkg, pub: T.hex(new Uint8Array(crypto.randomBytes(32))) }); } catch (e) { perr = e.message; } ok(perr === 'badSig', 'package re-attributed to another key → badSig');
ok(T.checkPackage({ ...pkg, name: 'Bad Name' }) === 'badPackage' && T.checkPackage({ ...pkg, permissions: ['root'] }) === 'badPackage' && T.checkPackage({ ...pkg, api: 99 }) === 'needPlatform', 'package structure checks');
ok(T.checkPackage({ ...pkg, parent: 'games.0123456789abcdef0123' }) === 'badPackage' && T.checkPackage({ ...pkg, parent: 'games.0123456789abcdef0123', slot: 'game' }) === null, 'child package needs a slot');
ok(T.cmpVer('1.10.0', '1.9.9') > 0 && T.cmpVer('2.0.0', '2.0.0') === 0 && T.cmpVer('0.9.1', '1.0.0') < 0, 'semver compare');
ok(T.isAppAtt({ n: 'x.dapp' }) && T.isAppAtt({ n: 'x.json', m: 'application/vnd.dandelion.app+json' }) && !T.isAppAtt({ n: 'x.html' }) && T.isPlatformAtt({ n: 'dandelion-2.0.0.html' }), 'attachment detection');
const scope = T.appScope(key);
ok(scope === crypto.createHash('sha256').update('dandelion/v1/app-scope/' + key).digest('hex') && T.APPS_BOARD === crypto.createHash('sha256').update('dandelion/v1/board/apps').digest('hex'), 'app scope / apps board derivation');
const aev = await T.makeEvent('app', scope, '', { app: key, type: 'match', d: { x: 1 } });
ok((await T.checkEvent(aev)) === null && T.lzb(T.unhex(aev.id)) >= 15, 'app event valid with default PoW (accepted by 1.x clients)');
const arec = T.Store.index(aev);
ok((T.Store.appEv.get(scope) || []).includes(aev.id), 'app event indexed under its scope');
const wrong = T.Store.index(await T.makeEvent('app', T.LOBBY, '', { app: key, type: 'x', d: 1 }));
ok(!(T.Store.appEv.get(T.LOBBY) || []).length && wrong, 'app event outside its scope not indexed as app data');
T.App.appScopes = new Set([scope]);
ok(T.Store.wants(scope) && T.Store.held().includes(scope), 'installed app scope is held and synced');
await T.Store.removeMany([arec]);
ok(!T.Store.appEv.has(scope), 'app index pruned on removal');
const stmt = { g: 'demo', n: 3 }, kp = T.nacl.sign.keyPair.fromSeed(T.unhex(seed));
const asig = T.hex(T.nacl.sign.detached(T.attestDigest(key, stmt), kp.secretKey));
ok(await T.Cx.verify(T.attestDigest(key, stmt), asig, T.App.me.pk), 'attestation verifies');
ok(!(await T.Cx.verify(T.attestDigest('other.0123456789abcdef0123', stmt), asig, T.App.me.pk)), 'attestation bound to the app key');

// ---- Minesweeper logic (apps/minesweeper, §17.10) ----
const msHtml = src('apps/minesweeper/index.html');
const MS = new Function(/<script id="logic">([\s\S]*?)<\/script>/.exec(msHtml)[1] + '\nreturn MS;')();
let shaMs = true;
for (let n = 0; n < 200; n++) { const s = crypto.randomBytes(n).toString('base64') + 'é漢'; if (MS.sha256hex(s) !== crypto.createHash('sha256').update(s).digest('hex')) { shaMs = false; break; } }
ok(shaMs, 'game sha256 matches node');
ok(MS.canon({ b: [1, 'x'], a: { d: null, c: true } }) === T.canon({ b: [1, 'x'], a: { d: null, c: true } }), 'game canonical JSON = platform canonical JSON');
const P = MS.PRESETS.i, rv = { [T.App.me.pk]: 'a'.repeat(64), ['f'.repeat(64)]: 'b'.repeat(64) };
const sd = MS.seedOf('0123456789abcdef', rv), L1 = MS.layout(sd, P.w, P.h, P.m), L2 = MS.layout(sd, P.w, P.h, P.m);
const centre = MS.nbrs(L1, L1.start).concat(L1.start);
ok(L1.mine.join() === L2.mine.join() && L1.mine.reduce((s, x) => s + x, 0) === P.m && centre.every((i) => !L1.mine[i]), 'board deterministic, right mine count, centre safe');
const play = (seedHex, speed) => { const g = MS.newGame(seedHex, P.w, P.h, P.m); let t = 0; for (let i = 0; i < g.L.n; i++) if (!g.L.mine[i] && !g.open[i]) { t += speed; MS.reveal(g, i, t); } return g; };
const gA = play(sd, 400), rA = MS.replay(sd, P.w, P.h, P.m, gA.moves);
ok(gA.won && rA.ok && rA.ms === gA.endT && rA.cells === P.w * P.h - P.m && rA.plausible, 'replay reproduces a won game');
const gB = MS.newGame(sd, P.w, P.h, P.m); MS.reveal(gB, L1.mine.indexOf(1), 5000);
const rB = MS.replay(sd, P.w, P.h, P.m, gB.moves);
ok(gB.dead && rB && !rB.ok && rB.dead && rB.ms === 5000, 'replay reproduces a loss');
ok(!MS.replay(sd, P.w, P.h, P.m, play(sd, 5).moves).plausible, 'superhuman speed flagged implausible');
ok(MS.replay(sd, P.w, P.h, P.m, [...gB.moves, 0, 10]) === null, 'moves after the end rejected');
const pA = T.App.me.pk, pB = 'f'.repeat(64), players = [pA, pB].sort();
const sec = { [pA]: T.hex(new Uint8Array(crypto.randomBytes(32))), [pB]: T.hex(new Uint8Array(crypto.randomBytes(32))) };
const commits = Object.fromEntries(players.map((p) => [p, MS.hash({ r: sec[p] })]));
const gid = 'aa00bb11cc22dd33', seedM = MS.seedOf(gid, sec);
const g1 = play(seedM, 300), g2 = MS.newGame(seedM, P.w, P.h, P.m); MS.reveal(g2, g2.L.mine.indexOf(1), 9000);
const res = { [pA]: { ...MS.replay(seedM, P.w, P.h, P.m, g1.moves), mv: g1.moves }, [pB]: { ...MS.replay(seedM, P.w, P.h, P.m, g2.moves), mv: g2.moves } };
for (const r of Object.values(res)) { delete r.dead; delete r.plausible; }
const st = { g: 'minesweeper', v: 1, id: gid, lvl: 'i', w: P.w, h: P.h, m: P.m, t0: Date.now(), players, commits, reveals: sec, res, rank: MS.rankOf(res) };
ok(MS.checkStmt(st) === null && st.rank[0] === pA, 'match statement verifies, winner first');
ok(MS.checkStmt({ ...st, res: { ...res, [pA]: { ...res[pA], ms: res[pA].ms - 1000 } } }) !== null, 'faked time rejected by replay');
ok(MS.checkStmt({ ...st, reveals: { ...sec, [pB]: 'c'.repeat(64) } }) === 'reveal', 'reveal not matching commit rejected');
ok(MS.checkStmt({ ...st, rank: [...st.rank].reverse() }) === 'rank', 'wrong ranking rejected');
ok(T.canon(st).length < 24000, 'statement fits in one app event (' + T.canon(st).length + ' B)');
const rt = MS.ratings([{ s: st }, { s: { ...st, t0: st.t0 + 1 } }]);
ok(rt[0].pk === pA && rt[0].r > 1200 && rt[1].r < 1200 && rt[0].w === 2, 'Elo ratings');
const many = Array.from({ length: 9 }, (_, i) => ({ s: { ...st, t0: st.t0 + i } }));
ok(MS.ratings(many)[0].r === MS.ratings(many.slice(0, 5))[0].r, 'same pair counted at most 5×/day');
}

// ---- tables and mental poker (§17.11, §17.13) ----
{
ctx.Apps = { reg: {} };
vm.runInContext(src('src/ec.js') + '\n' + src('src/rooms.js') + '\n;globalThis.__R={Ec,Rooms,modesOf,tableOwner,TB};', ctx);
const { Ec, Rooms, modesOf, tableOwner } = ctx.__R, L = Ec.L;
const k = () => (BigInt('0x' + crypto.randomBytes(40).toString('hex')) % (L - 1n)) + 1n;
const inv = (x) => { let r = 1n, b = x % L, e = L - 2n; while (e > 0n) { if (e & 1n) r = (r * b) % L; b = (b * b) % L; e >>= 1n; } return r; };
const pts = Ec.points('test/deck', 20);
ok(pts.length === 20 && new Set(pts).size === 20 && pts.every((p) => Ec.valid(p)) && Ec.points('test/deck', 20).join() === pts.join(), 'card points: distinct, valid, deterministic');
const a = k(), b = k(), ha = a.toString(16), hb = b.toString(16);
ok(Ec.mul(Ec.mul(pts, ha), hb).join() === Ec.mul(Ec.mul(pts, hb), ha).join(), 'SRA encryption commutes');
ok(Ec.mul(Ec.mul(pts, ha), inv(a).toString(16)).join() === pts.join(), 'k⁻¹ removes k');
const ks = pts.map(() => k().toString(16));
ok(Ec.mulEach(Ec.mulEach(pts, ks), ks.map((x) => inv(BigInt('0x' + x)).toString(16))).join() === pts.join(), 'per-card keys round-trip');
let bad = 0; for (const f of [() => Ec.mul(pts, '0'), () => Ec.mul(['A'.repeat(43)], ha), () => Ec.mul(pts, 'xyz'), () => Ec.mulEach(pts, ks.slice(1))]) try { f(); } catch { bad++; }
ok(bad === 4, 'zero key, bad point, bad scalar and length mismatch rejected');
const addr = 'tab.' + 'c'.repeat(64);
ok(JSON.stringify(Rooms.parseCode('0123456789abcdef@' + addr + '/Pw12')) === JSON.stringify({ room: '0123456789abcdef', host: addr, pass: 'Pw12' }) && Rooms.parseCode('0123456789abcdef@' + addr).pass === '' && !Rooms.parseCode('xyz@' + addr) && !Rooms.parseCode('0123456789abcdef@' + addr + '/bad pass'), 'invite codes');
const md = modesOf({ modes: { ddz: { seats: 3 }, gd: { seats: 4, min: 2, bots: false }, Bad: { seats: 3 }, big: { seats: 9 } } });
ok(Object.keys(md).join() === 'ddz,gd' && md.ddz.min === 3 && md.ddz.bots && md.gd.min === 2 && !md.gd.bots, 'game modes parsed and bounded');
ctx.Apps.reg = { 'games.0123456789abcdef0123': { key: 'games.0123456789abcdef0123', slots: { game: { allow: [], table: true } } }, 'poker.0123456789abcdef0123': { key: 'poker.0123456789abcdef0123', parent: 'games.0123456789abcdef0123', slot: 'game' }, 'solo.0123456789abcdef0123': { key: 'solo.0123456789abcdef0123' } };
ok(tableOwner('poker.0123456789abcdef0123') === 'games.0123456789abcdef0123' && tableOwner('games.0123456789abcdef0123') === 'games.0123456789abcdef0123' && tableOwner('solo.0123456789abcdef0123') === null, 'table owner resolution');
const clean = Rooms.cleanTb({ g: 'poker.0123456789abcdef0123', mode: 'ddz', seats: ['a'.repeat(64), 'bot1', 'evil', null, 1, 2, 3, 4, 5, 6], bots: { bot1: 'B', hacker: 'x' }, scores: { ['a'.repeat(64)]: 5, bot1: 1.5 }, rounds: [{ n: 1, d: { bot1: 2 }, ok: ['zz'] }], voice: ['nope'] });
ok(clean && clean.seats.length === 8 && clean.seats[1] === 'bot1' && clean.seats[2] === null && !clean.bots.hacker && clean.rounds[0].d.bot1 === 2 && !clean.rounds[0].ok.length && !clean.voice.length, 'table state from the host is sanitized');

// game engines: bots play hands; results are zero-sum and a strict full-knowledge replay accepts every move
const eng = (files, name) => { const c = vm.createContext({ console, Math, JSON, Error, Set, Map, Array, Object, Number, String }); for (const f of files) vm.runInContext(src('apps/' + f), c); return vm.runInContext(name, c); };
const PK = ['poker/cards.js', 'poker/ddz.js', 'poker/gd.js', 'poker/sj.js'];
const games = [['ddz', 3, eng(PK, 'DDZ')], ['gd', 4, eng(PK, 'GD')], ['tlj', 4, eng(PK, 'SJ')], ['zpy', 5, eng(PK, 'SJ')], ['tdh', 4, eng(['mahjong/mj.js'], 'MJ')]];
for (const [mode, n, E] of games) {
  let carry = null, good = 0; const H = 12;
  for (let h = 1; h <= H; h++) {
    try {
      const G = E.init({ mode, n, hand: h, carry }), perm = [...Array(G.N).keys()];
      for (let i = perm.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
      const seen = Array.from({ length: n }, () => new Set()), pub = new Set(), sync = () => { for (const [c, to] of G.rv) (to < 0 ? pub : seen[to]).add(c); };
      const X = (si) => ({ pub: (c) => (pub.has(c) ? perm[c] : null), mine: (c) => (pub.has(c) || seen[si].has(c) ? perm[c] : null), strict: false });
      const seedH = crypto.randomBytes(32).toString('hex'); E.dealt(G, seedH); sync();
      const log = []; let steps = 0;
      while (!E.over(G)) {
        if (++steps > 3000) throw new Error('stuck');
        const si = E.turn(G).find((s) => (E.auto && E.auto(G, s, X(s))) || E.bot(G, s, X(s)));
        if (si === undefined) throw new Error('nobody can act');
        const act = (E.auto && E.auto(G, si, X(si))) || E.bot(G, si, X(si));
        for (const c of (E.shows ? E.shows(G, si, act) : act.cs) || []) pub.add(c);
        E.apply(G, si, act, X(si)); log.push([si, act]); sync();
      }
      const r = E.over(G), G2 = E.init({ mode, n, hand: h, carry }), XS = { pub: (c) => perm[c], mine: (c) => perm[c], strict: true };
      E.dealt(G2, seedH); for (const [si, act] of log) E.apply(G2, si, act, XS);
      if (r.d.reduce((x, y) => x + y, 0) === 0 && JSON.stringify(E.over(G2).d) === JSON.stringify(r.d)) good++;
      if (r.carry !== undefined) carry = r.carry;
    } catch (e) { console.log('     ', mode, 'hand', h, e.message); }
  }
  ok(good === H, `${mode}: ${H} bot hands, zero-sum, strict replay agrees`);
}
}

// ---- Nostr transport (§7.1) ----
{
vm.runInContext(src('src/nostr.js') + '\n;globalThis.__N={Secp,edToX};', ctx);
const { Secp, edToX } = ctx.__N, U = (h) => new Uint8Array(Buffer.from(h, 'hex'));
const vec = [
  ['0000000000000000000000000000000000000000000000000000000000000003', 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9', '00'.repeat(32), '00'.repeat(32), 'e907831f80848d1069a5371b402410364bdf1c5f8307b0084c55f1ce2dca821525f66a4a85ea8b71e482a74f382d2ce5ebeee8fdb2172f477df4900d310536c0'],
  ['b7e151628aed2a6abf7158809cf4f3c762e7160f38b4da56a784d9045190cfef', 'dff1d77f2a671c5f36183726db2341be58feae1da2deced843240f7b502ba659', '00'.repeat(31) + '01', '243f6a8885a308d313198a2e03707344a4093822299f31d0082efa98ec4e6c89', '6896bd60eeae296db48a229ff71dfe071bde413e6d43f917dc8dcf8c78de33418906d11ac976abccb20b091292bff4ea897efcb639ea871cfa95f6de339e4b0a'],
];
ok(vec.every(([sk, pk, aux, m, sig]) => { const kp = Secp.key(BigInt('0x' + sk)); return T.hex(kp.x) === pk && T.hex(Secp.sign(U(m), kp, U(aux))) === sig; }), 'BIP-340 Schnorr test vectors');
const nacl = ctx.nacl, ids = [0, 1].map(() => { const seed = new Uint8Array(crypto.randomBytes(32)); return { pk: nacl.sign.keyPair.fromSeed(seed).publicKey, xsk: nacl.hash(seed).slice(0, 32) }; });
ok(ids.every((x) => T.hex(edToX(x.pk)) === T.hex(nacl.scalarMult.base(x.xsk))), 'Ed25519 → X25519 public key map');
ok(T.hex(nacl.box.before(edToX(ids[1].pk), ids[0].xsk)) === T.hex(nacl.box.before(edToX(ids[0].pk), ids[1].xsk)), 'both sides derive the same message key');
}

if (process.env.BENCH) {
  T.App.settings.storeMB = 4096; T.Store.enforceSoon = () => {};
  const N = +process.env.BENCH || 100000, sb = 'b'.repeat(64); T.App.joined.push(sb);
  const authors = Array.from({ length: 2000 }, pkOf), posts = [];
  let t = Date.now();
  for (let i = 0; i < N; i++) {
    const isPost = i % 5 === 0 || !posts.length;
    const e = fake({ a: authors[i % authors.length], b: sb, t: now - (N - i) * 30000, k: isPost ? 'post' : 'reply', p: isPost ? '' : posts[(Math.random() * posts.length) | 0], c: { title: 'x', body: 'body ' + i } });
    const r = T.Store.index(e); T.Guard.note(r, 0); if (isPost) posts.push(e.id);
  }
  console.log(`bench: indexed ${N} events in ${Date.now() - t} ms, ${Math.round(T.Store.bytes / 1048576)} MB JSON`);
  t = Date.now(); const s1 = T.Store.sumFor([sb], true); console.log(`bench: sumFor ${Date.now() - t} ms (${Object.keys(s1).length} scopes)`);
  t = Date.now(); T.Store.daySums(sb, 0); console.log(`bench: daySums ${Date.now() - t} ms`);
  t = Date.now(); const th = T.threadsOf(sb); console.log(`bench: thread list (cold) ${Date.now() - t} ms, ${th.length} threads`);
  t = Date.now(); T.threadsOf(sb); console.log(`bench: thread list (memo) ${Date.now() - t} ms`);
  t = Date.now(); T.Guard._known = null; T.Guard.known(); console.log(`bench: trust graph ${Date.now() - t} ms`);
  t = Date.now(); T.Store.recent(200 * 1024, 40); console.log(`bench: recent ${Date.now() - t} ms`);
  T.App.settings.storeMB = 12; delete T.Store.enforceSoon;
  t = Date.now(); await T.Store.enforce(); console.log(`bench: enforce to 12 MB ${Date.now() - t} ms → ${T.Store.ev.size} events kept`);
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
