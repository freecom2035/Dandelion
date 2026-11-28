/* Signs apps/<name>/{manifest.json,index.html} into apps/dist/<name>.dapp (§17.1–17.2).
   The publisher key lives in build/publisher.key (git-ignored, generated on first run). Keep it secret:
   whoever holds it can publish updates that installed clients accept as the same app.
   Usage: node build/pack-app.mjs [--check] [name ...]   (default: every app under apps/; --check only validates manifest texts)
   Third-party publishers sign their own app with their own key, from any folder:
     node build/pack-app.mjs --key my.key --dir path/to/myapp [--out myapp.dapp]
   (my.key holds a 64-hex seed and is created on first use; includes resolve next to the app's folder first,
   then here, so apps/_lib/tablekit.js is available to everyone) */
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); if (i < 0) return ''; const v = argv[i + 1]; argv.splice(i, 2); if (!v) throw new Error(k + ' needs a value'); return v; };
const keyArg = opt('--key'), dirArg = opt('--dir'), outArg = opt('--out');
const check = argv.includes('--check'), args = argv.filter((a) => a !== '--check');
const all = fs.readdirSync(new URL('apps/', root)).filter((d) => fs.existsSync(new URL(`apps/${d}/manifest.json`, root)));
const ext = dirArg ? path.resolve(dirArg) : '';
const names = ext ? [path.basename(ext)] : args.length ? args : all;
const src = (name, f) => (ext ? fs.readFileSync(path.join(ext, f), 'utf8') : read(`apps/${name}/${f}`));
/* every user-visible text ships in each UI language */
const LANGS = ['en', 'zh-CN', 'zh-TW'];
function checkText(name, man) {
  const bad = [];
  const need = (where, v, max) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) { bad.push(`${where}: needs { ${LANGS.join(', ')} }`); return; }
    for (const l of LANGS) if (typeof v[l] !== 'string' || !v[l].trim()) bad.push(`${where}.${l} missing`); else if (v[l].length > max) bad.push(`${where}.${l} longer than ${max}`);
  };
  need('title', man.title, 80); need('desc', man.desc, 600);
  for (const [k, m] of Object.entries(man.modes || {})) { need(`modes.${k}.title`, m.title, 30); need(`modes.${k}.desc`, m.desc, 200); }
  if (bad.length) throw new Error(`apps/${name}/manifest.json:\n  ` + bad.join('\n  '));
}
for (const name of names) checkText(name, JSON.parse(src(name, 'manifest.json')));
if (check) { console.log('manifest texts ok:', names.join(', ')); process.exit(0); }

const ctx = {
  console, crypto: globalThis.crypto, TextEncoder, TextDecoder, setTimeout, clearTimeout, setInterval, btoa, atob, URL, Blob,
  BigInt, Math, JSON, Date, Promise, Uint8Array, Int32Array, Object, Array, Number, String, Error, Map, Set,
  document: { documentElement: { outerHTML: '' }, getElementById: () => null }, navigator: { languages: ['en'] }, location: { protocol: 'file:' },
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(read('build/node_modules/tweetnacl/nacl-fast.min.js'), ctx);
vm.runInContext(read('src/core.js') + '\n;globalThis.__T={signPackage,verifyPackage,appKeyOf,hex,unhex,Cx,nacl};', ctx);
const T = ctx.__T;
await T.Cx.init();

const keyFile = keyArg ? path.resolve(keyArg) : new URL('build/publisher.key', root);
let seed;
if (fs.existsSync(keyFile)) seed = fs.readFileSync(keyFile, 'utf8').trim();
else { seed = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(keyFile, seed + '\n', { mode: 0o600 }); console.log('generated a new publisher key — keep it secret, never commit it'); }
if (!/^[0-9a-f]{64}$/.test(seed)) throw new Error('the publisher key file must hold 64 hex chars');
const pub = T.hex(T.nacl.sign.keyPair.fromSeed(T.unhex(seed)).publicKey);

fs.mkdirSync(new URL('apps/dist/', root), { recursive: true });
for (const name of names) {
  const man = JSON.parse(src(name, 'manifest.json'));
  /* shared code under apps/_lib is inlined with /*@include _lib/<file>*\/ (packages are single documents) */
  const html = src(name, 'index.html').replace(/\/\*@include ([\w./-]+)\*\//g, (_, p) => {
    if (p.includes('..')) throw new Error('bad include ' + p);
    const near = ext && path.join(ext, '..', p), s = near && fs.existsSync(near) ? fs.readFileSync(near, 'utf8') : read('apps/' + p);
    if (/<\/script/i.test(s)) throw new Error(p + ' contains a closing script tag');
    return s;
  });
  /* app references: `@name` is an app of the same publisher, `dist:name` the official build in apps/dist/ */
  const ref = (k) => {
    if (k.startsWith('@')) return T.appKeyOf(k.slice(1), pub);
    if (k.startsWith('dist:')) { const d = JSON.parse(read(`apps/dist/${k.slice(5)}.dapp`)); return T.appKeyOf(d.name, d.pub); }
    return k;
  };
  const parent = man.parent ? ref(man.parent) : '';
  /* `inherits` lists apps whose data this one can import (§17.1) */
  const inherits = Array.isArray(man.inherits) ? man.inherits.map(ref) : undefined;
  const pkg = { format: 'dandelion-app', v: 1, api: 1, ...man, parent, pub, html, created: Date.now() };
  if (inherits) pkg.inherits = inherits;
  if (!parent) { delete pkg.parent; delete pkg.slot; }
  const signed = T.signPackage(pkg, seed);
  await T.verifyPackage(signed);
  const out = JSON.stringify(signed), file = outArg ? path.resolve(outArg) : new URL(`apps/dist/${name}.dapp`, root);
  fs.writeFileSync(file, out);
  console.log(outArg || `apps/dist/${name}.dapp`, (out.length / 1024).toFixed(1), 'KB', T.appKeyOf(name, pub), 'v' + man.version);
}
