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
vm.runInContext(src('src/core.js') + '\n' + src('src/guard.js') + '\n;DB=MemDB;globalThis.__T={sha256,Sha256,canon,checkEvent,makeEvent,makePrivEvent,mine,lzb,hex,unhex,utf8,b64,unb64,b64url,unb64url,parseCode,makeCode,privBoardId,setIdentity,App,Store,Cx,recoveryCode,parseRecovery,bodyOf,C,LOBBY,DB:()=>DB,MemDB,Guard,Gov,dupKey,day,storeBudget,threadsOf,foldedOf,packRecs};', ctx);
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
