import fs from 'node:fs';
import crypto from 'node:crypto';

const root = new URL('.', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

/* built-in apps are signed packages committed under apps/dist (made by build/pack-app.mjs) */
const dist = new URL('apps/dist/', root);
const apps = fs.existsSync(dist) ? fs.readdirSync(dist).filter((f) => f.endsWith('.dapp')).sort().map((f) => JSON.parse(read('apps/dist/' + f))) : [];
const sdk = read('src/app-sdk.js');
/* events of the built-in fish tank are checked by the core before they are stored or relayed (§17.14) */
const fish = apps.find((p) => p.name === 'fishtank'), fishKey = fish ? fish.name + '.' + fish.pub.slice(0, 20) : '';
const app = `const APP_SDK = ${JSON.stringify(sdk)};\nconst FISH_APP = ${JSON.stringify(fishKey)};\n` + ['src/core.js', 'apps/_lib/fishnet.js', 'src/ec.js', 'src/guard.js', 'src/net.js', 'src/nostr.js', 'src/i18n.js', 'src/ui.js', 'src/apps.js', 'src/update.js', 'src/rooms.js', 'src/voice.js', 'src/appui.js', 'src/tableui.js', 'src/settings.js'].map(read).join('\n');
const version = /APP: 'dandelion-html\/(\d+\.\d+\.\d+)'/.exec(read('src/core.js'))[1];
const spec = read('src/spec.md'), loader = read('src/loader.js');
for (const [k, v] of Object.entries({ spec, loader })) {
  if (/<\/script/i.test(v)) throw new Error(`${k} contains a closing script tag`);
  if (/<!--/.test(v)) throw new Error(`${k} contains "<!--", which breaks inline scripts`);
}

/* the platform core (§19): everything except the loader. Its id is the SHA-256 of JSON.stringify(core),
   which only depends on committed sources, so anyone can rebuild it and compare. */
const core = {
  format: 'dandelion-core', v: 1, version, loader: 1, api: 1,
  style: read('src/style.css'), spec, apps,
  js: [read('build/node_modules/tweetnacl/nacl-fast.min.js'), read('build/node_modules/nkn-sdk/dist/nkn.min.js'), app],
};
const text = JSON.stringify(core), h = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const parts = { SPEC: spec, CORE: text.replace(/</g, '\\u003c'), LOADER: loader };
let html = read('src/shell.html');
for (const [k, v] of Object.entries(parts)) html = html.replace(`/*@@${k}@@*/`, () => v);
html = html.replace('@@BUILD@@', `${version} core-sha256:${h}`);
fs.writeFileSync(new URL('dandelion.html', root), html);
fs.writeFileSync(new URL('release.json', root), JSON.stringify({ format: 'dandelion-release', v: 1, version, h, size: Buffer.byteLength(text), file: 'dandelion.html' }, null, 1) + '\n');
console.log('dandelion.html', (html.length / 1048576).toFixed(2), 'MB · core', version, h.slice(0, 12), (Buffer.byteLength(text) / 1048576).toFixed(2), 'MB ·', apps.length, 'built-in apps');
