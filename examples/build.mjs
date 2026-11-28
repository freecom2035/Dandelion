/* Example third-party apps, signed as two independent publishers would: Gomoku (key build/example-gomoku.key)
   and Gomoku Pro (key build/example-gomoku-pro.key), which declares it can inherit Gomoku's data.
   Keys are created on first use and must never be committed. Packages go to examples/dist/; anyone can install
   them from their URL, e.g. https://raw.githubusercontent.com/freecom2035/Dandelion/main/examples/dist/gomoku.dapp
   usage: node examples/build.mjs */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const ex = new URL('.', import.meta.url).pathname, repo = new URL('..', import.meta.url).pathname;
const pack = (key, dir, out) => execFileSync('node', [repo + 'build/pack-app.mjs', '--key', repo + 'build/' + key, '--dir', ex + dir, '--out', ex + 'dist/' + out], { encoding: 'utf8' }).trim();
const gm = JSON.parse(fs.readFileSync(ex + 'gomoku/manifest.json', 'utf8'));
console.log(pack('example-gomoku.key', 'gomoku', 'gomoku.dapp'));
const g = JSON.parse(fs.readFileSync(ex + 'dist/gomoku.dapp', 'utf8')), gk = 'gomoku.' + g.pub.slice(0, 20);
const pro = { ...gm, name: 'gomoku-pro', version: '1.0.0', icon: '🏆',
  title: { en: 'Gomoku Pro', 'zh-CN': '五子棋 Pro', 'zh-TW': '五子棋 Pro' },
  desc: { en: 'A community take on Gomoku by another publisher: walnut board and win-rate stats. It can inherit your Gomoku record.', 'zh-CN': '另一位发布者基于五子棋做的社区版：胡桃木棋盘、胜率统计。可以继承你在五子棋里的战绩。', 'zh-TW': '另一位發佈者基於五子棋做的社群版：胡桃木棋盤、勝率統計。可以繼承你在五子棋裡的戰績。' },
  inherits: [gk] };
fs.writeFileSync(ex + 'gomoku-pro/manifest.json', JSON.stringify(pro, null, 2) + '\n');
console.log(pack('example-gomoku-pro.key', 'gomoku-pro', 'gomoku-pro.dapp'));
