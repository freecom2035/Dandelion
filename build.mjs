import fs from 'node:fs';
import crypto from 'node:crypto';

const root = new URL('.', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

/* built-in apps are signed packages committed under apps/dist (made by build/pack-app.mjs) */
const dist = new URL('apps/dist/', root);
const apps = fs.existsSync(dist) ? fs.readdirSync(dist).filter((f) => f.endsWith('.dapp')).sort().map((f) => JSON.parse(read('apps/dist/' + f))) : [];
const sdk = read('src/app-sdk.js');
const app = `const APP_SDK = ${JSON.stringify(sdk)};\n` + ['src/core.js', 'src/ec.js', 'src/guard.js', 'src/net.js', 'src/nostr.js', 'src/i18n.js', 'src/ui.js', 'src/apps.js', 'src/rooms.js', 'src/voice.js', 'src/appui.js', 'src/tableui.js', 'src/settings.js'].map(read).join('\n');
const parts = {
  STYLE: read('src/style.css'),
  SPEC: read('src/spec.md'),
  APPS: JSON.stringify(apps).replace(/</g, '\\u003c'),
  NACL: read('build/node_modules/tweetnacl/nacl-fast.min.js'),
  NKN: read('build/node_modules/nkn-sdk/dist/nkn.min.js'),
  APP: app,
};
for (const [k, v] of Object.entries(parts)) {
  if (/<\/script/i.test(v)) throw new Error(`${k} contains a closing script tag`);
  if (k !== 'STYLE' && /<!--/.test(v)) throw new Error(`${k} contains "<!--", which breaks inline scripts`);
}
let html = read('src/shell.html');
for (const [k, v] of Object.entries(parts)) html = html.replace(`/*@@${k}@@*/`, () => v);
const hash = crypto.createHash('sha256').update(app + parts.APPS).digest('hex').slice(0, 12);
html = html.replace('@@BUILD@@', `${new Date().toISOString().slice(0, 10)} app-sha256:${hash}`);
fs.writeFileSync(new URL('dandelion.html', root), html);
console.log('dandelion.html', (html.length / 1048576).toFixed(2), 'MB', hash, '·', apps.length, 'built-in apps');
