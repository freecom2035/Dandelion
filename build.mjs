import fs from 'node:fs';
import crypto from 'node:crypto';

const root = new URL('.', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

const app = ['src/core.js', 'src/guard.js', 'src/net.js', 'src/i18n.js', 'src/ui.js', 'src/settings.js'].map(read).join('\n');
const parts = {
  STYLE: read('src/style.css'),
  SPEC: read('src/spec.md'),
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
const hash = crypto.createHash('sha256').update(app).digest('hex').slice(0, 12);
html = html.replace('@@BUILD@@', `${new Date().toISOString().slice(0, 10)} app-sha256:${hash}`);
fs.writeFileSync(new URL('dandelion-bbs.html', root), html);
console.log('dandelion-bbs.html', (html.length / 1048576).toFixed(2), 'MB', hash);
