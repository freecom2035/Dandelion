/* Signs apps/<name>/{manifest.json,index.html} into apps/dist/<name>.dapp (§17.1–17.2).
   The publisher key lives in build/publisher.key (git-ignored, generated on first run). Keep it secret:
   whoever holds it can publish updates that installed clients accept as the same app.
   Usage: node build/pack-app.mjs [--check] [name ...]   (default: every app under apps/; --check only validates manifest texts) */
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const check = process.argv.includes('--check'), args = process.argv.slice(2).filter((a) => a !== '--check');
const all = fs.readdirSync(new URL('apps/', root)).filter((d) => fs.existsSync(new URL(`apps/${d}/manifest.json`, root)));
const names = args.length ? args : all;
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
for (const name of names) checkText(name, JSON.parse(read(`apps/${name}/manifest.json`)));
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

const keyFile = new URL('build/publisher.key', root);
let seed;
if (fs.existsSync(keyFile)) seed = fs.readFileSync(keyFile, 'utf8').trim();
else { seed = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(keyFile, seed + '\n', { mode: 0o600 }); console.log('generated build/publisher.key — keep it secret, never commit it'); }
if (!/^[0-9a-f]{64}$/.test(seed)) throw new Error('build/publisher.key must hold 64 hex chars');
const pub = T.hex(T.nacl.sign.keyPair.fromSeed(T.unhex(seed)).publicKey);

fs.mkdirSync(new URL('apps/dist/', root), { recursive: true });
for (const name of names) {
  const man = JSON.parse(read(`apps/${name}/manifest.json`));
  /* shared code under apps/_lib is inlined with /*@include _lib/<file>*\/ (packages are single documents) */
  const html = read(`apps/${name}/index.html`).replace(/\/\*@include ([\w./-]+)\*\//g, (_, p) => {
    if (p.includes('..')) throw new Error('bad include ' + p);
    const s = read('apps/' + p); if (/<\/script/i.test(s)) throw new Error(p + ' contains a closing script tag');
    return s;
  });
  let parent = man.parent || '';
  if (parent.startsWith('@')) parent = T.appKeyOf(parent.slice(1), pub);
  const replaces = Array.isArray(man.replaces) ? man.replaces.map((k) => (k.startsWith('@') ? T.appKeyOf(k.slice(1), pub) : k)) : undefined;
  const pkg = { format: 'dandelion-app', v: 1, api: 1, ...man, parent, pub, html, created: Date.now() };
  if (replaces) pkg.replaces = replaces;
  if (!parent) { delete pkg.parent; delete pkg.slot; }
  const signed = T.signPackage(pkg, seed);
  await T.verifyPackage(signed);
  const out = JSON.stringify(signed);
  fs.writeFileSync(new URL(`apps/dist/${name}.dapp`, root), out);
  console.log(`apps/dist/${name}.dapp`, (out.length / 1024).toFixed(1), 'KB', T.appKeyOf(name, pub), 'v' + man.version);
}
