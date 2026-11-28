/* ----- Gomoku UI (shared by gomoku and gomoku-pro; Pro only changes the look and the stats panel) ----- */
const TXT = {
  'zh-CN': {
    title: '五子棋', pro: '五子棋 Pro', free: '自由五子棋', hand: '第 {n} 局', spectating: '旁观中', auto: '托管', autoOn: '托管中 · 点击取消', rules: '规则',
    waitFor: '等待 {n} 落子', yourTurn: '轮到你了', black: '黑', white: '白',
    ready: '准备', unready: '取消准备', sit: '坐下', nextHand: '再来一局',
    noTable: '还没有加入房间', noTableSub: '在这里直接开一桌，或回游戏大厅浏览公开房间、输入邀请码。', create: '开一桌', public: '公开到游戏广场',
    lobby: '等待开局', lobbySub: '2 人对弈。双方准备后开始；房主可以为空位加机器人。每局交换先手。', seatEmpty: '空位', isReady: '已准备', notReady: '未准备', bot: '机器人',
    result: '本局结果', winner: '{n} 获胜', tie: '和棋', moves: '{n} 手', total: '房间积分', delta: '本局',
    stats: '我的战绩', statsLine: '{w} 胜 · {l} 负 · {d} 和', rate: '胜率 {p}%', withBots: '含机器人 · 仅供娱乐', rej: '操作被拒绝：{e}', hostBad: '⚠ 收到房主的非法记录：{e}',
    r: '<b>2 人</b>，15×15 棋盘。黑先白后，轮流在交叉点落子，先在横、竖或斜方向连成五子（或更多）者胜；棋盘下满为和棋。每局交换先手。',
  },
  en: {
    title: 'Gomoku', pro: 'Gomoku Pro', free: 'Freestyle', hand: 'Game {n}', spectating: 'spectating', auto: 'Autoplay', autoOn: 'Autoplay on · tap to stop', rules: 'Rules',
    waitFor: 'Waiting for {n}', yourTurn: 'Your move', black: 'Black', white: 'White',
    ready: 'Ready', unready: 'Not ready', sit: 'Sit', nextHand: 'Play again',
    noTable: 'You are not in a room', noTableSub: 'Open a table here, or browse public rooms in the Game Hall.', create: 'Open a table', public: 'List in the game plaza',
    lobby: 'Waiting to start', lobbySub: 'Two players. Starts when both are ready; the host can add a bot. Black alternates every game.', seatEmpty: 'empty', isReady: 'ready', notReady: 'not ready', bot: 'Bot',
    result: 'Result', winner: '{n} wins', tie: 'Draw', moves: '{n} moves', total: 'Room score', delta: 'This game',
    stats: 'My record', statsLine: '{w} won · {l} lost · {d} drawn', rate: 'win rate {p}%', withBots: 'with bots · for fun only', rej: 'Move refused: {e}', hostBad: '⚠ Invalid record from the host: {e}',
    r: '<b>2 players</b>, 15×15 board. Black moves first; take turns placing a stone on an empty point. Five (or more) in a row — across, down or diagonally — wins; a full board is a draw. Black alternates every game.',
  },
};
TXT['zh-TW'] = Object.assign({}, TXT['zh-CN'], { title: '五子棋', free: '自由五子棋', noTable: '還沒有加入房間', noTableSub: '在這裡直接開一桌，或回遊戲大廳瀏覽公開房間、輸入邀請碼。', create: '開一桌', public: '公開到遊戲廣場',
  lobby: '等待開局', lobbySub: '2 人對弈。雙方準備後開始；房主可以為空位加機器人。每局交換先手。', isReady: '已準備', notReady: '未準備', bot: '機器人', ready: '準備', unready: '取消準備', waitFor: '等待 {n} 落子', yourTurn: '輪到你了',
  result: '本局結果', winner: '{n} 獲勝', tie: '和棋', total: '房間積分', stats: '我的戰績', statsLine: '{w} 勝 · {l} 負 · {d} 和', rate: '勝率 {p}%', withBots: '含機器人 · 僅供娛樂', rej: '操作被拒絕：{e}', rules: '規則', spectating: '旁觀中', auto: '託管', autoOn: '託管中 · 點擊取消' });
let lang = 'zh-CN', PRO = false;
const T = (k, v) => { const s = (TXT[lang] || TXT.en)[k] ?? TXT.en[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const N = GOMOKU.N, S = { names: {}, rules: false, lastErr: '', stats: { w: 0, l: 0, d: 0, last: '' }, toastT: 0 };
const COLORS = ['#f6b93b', '#4ea3ff', '#3ecf8e', '#ef5b5b', '#a77bff', '#2ec8c8'];
function toast(m) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.style.display = ''; clearTimeout(S.toastT); S.toastT = setTimeout(() => { el.style.display = 'none'; }, 2600); }

const tk = TK.create({ engine: GOMOKU, onChange: () => { record(); schedule(); }, turnMs: 90000, botDelay: 700, names: S.names });
const K = tk.K;
let raf = 0; function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
const nm = (id) => (!id ? T('seatEmpty') : TK.isBot(id) ? (K.tb && K.tb.bots[id]) || '🤖' : S.names[id] || id.slice(0, 6));
const colorOf = (id) => { if (!id) return '#555'; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const avatar = (id) => `<span class="av" style="background:${colorOf(id)}">${TK.isBot(id) ? '🤖' : esc((nm(id) || '?').slice(0, 1).toUpperCase())}</span>`;
async function loadNames() {
  const t = K.tb; if (!t) return;
  const pks = [...new Set([...t.members, ...t.seats.filter((x) => x && !TK.isBot(x))])].filter((pk) => !S.names[pk]);
  if (!pks.length) return;
  try { const r = await dapp.users.info(pks); for (const [pk, v] of Object.entries(r || {})) S.names[pk] = v.name || pk.slice(0, 6); schedule(); } catch (e) { /* names are cosmetic */ }
}
const inHand = () => K.tb && K.tb.play && K.tb.play === K.hand && K.G;
const stoneOf = (G, s) => (s === G.first ? 'b' : 'w');

/* my record lives in app storage: {w, l, d, last}; it is what a successor app can inherit */
async function loadStats() { try { const s = await dapp.storage.get('stats'); if (s && typeof s === 'object') S.stats = Object.assign({ w: 0, l: 0, d: 0, last: '' }, s); } catch (e) { /* no storage */ } schedule(); }
function record() {
  const G = K.G, r = K.result, me = tk.mySeat(); if (!G || !r || r.void || me < 0 || G.ph !== 'over') return;
  const id = K.room + ':' + K.hand; if (S.stats.last === id) return;
  S.stats.last = id; if (G.win < 0) S.stats.d++; else if (G.win === me) S.stats.w++; else S.stats.l++;
  dapp.storage.set('stats', S.stats).catch(() => {});
}
function statsHtml() {
  const s = S.stats, n = s.w + s.l + s.d;
  return `<div class="stats"><b>📊 ${esc(T('stats'))}</b> <span>${esc(T('statsLine', s))}</span>${PRO && n ? ` <span class="tag ac">${esc(T('rate', { p: Math.round((s.w / n) * 100) }))}</span>` : ''}</div>`;
}

function renderTop() {
  const t = K.tb, G = inHand() ? K.G : null;
  let h = `<b>${PRO ? '🏆' : '⚫'} ${esc(T(PRO ? 'pro' : 'title'))}</b>`;
  if (t && t.play) h += `<span class="tag">${esc(T('hand', { n: t.play }))}</span>`;
  if (G) for (let s = 0; s < 2; s++) h += `<span class="tag ${G.ph === 'play' && G.p === s ? 'ac' : ''}"><i class="st ${stoneOf(G, s)}"></i>${esc(nm(K.seats[s]))}</span>`;
  if (G && K.info && K.info.bots) h += `<span class="tag">${esc(T('withBots'))}</span>`;
  h += '<span class="grow"></span>';
  if (t && t.play && tk.mySeat() < 0) h += `<span class="tag">👀 ${esc(T('spectating'))}</span>`;
  if (G && tk.mySeat() >= 0 && K.stage === 'play') h += `<button class="btn sm ${K.auto ? 'pri' : ''}" data-a="auto">🤖 ${esc(K.auto ? T('autoOn') : T('auto'))}</button>`;
  h += `<button class="btn sm" data-a="rules">❔ ${esc(T('rules'))}</button>`;
  $('#top').innerHTML = h;
}
function renderBoard() {
  const G = inHand() ? K.G : null, b = G ? G.b : null, last = G && G.mv.length ? G.mv[G.mv.length - 1] : -1, win = new Set((G && G.line) || []);
  const mine = G && G.ph === 'play' && G.p === tk.mySeat() && K.stage === 'play';
  let h = '';
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0, v = b ? b[i] : -1, star = (x === 3 || x === 7 || x === 11) && (y === 3 || y === 7 || y === 11);
    h += `<div class="pt${x === 0 ? ' l' : ''}${x === N - 1 ? ' r' : ''}${y === 0 ? ' t' : ''}${y === N - 1 ? ' bm' : ''}${star ? ' star' : ''}${mine && v < 0 ? ' can' : ''}" data-i="${i}">${v >= 0 ? `<i class="st ${stoneOf(G, v)}${i === last ? ' last' : ''}${win.has(i) ? ' win' : ''}"></i>` : ''}</div>`;
  }
  $('#board').innerHTML = h;
  $('#board').classList.toggle('mine', !!mine);
}
function hintText() {
  const G = inHand() ? K.G : null; if (!G || K.stage !== 'play' || G.ph !== 'play') return '';
  let s = G.p === tk.mySeat() ? T('yourTurn') : T('waitFor', { n: nm(K.seats[G.p]) });
  if (K.bad) s += ' · ' + T('hostBad', { e: K.bad });
  return s;
}
function overlay() {
  const t = K.tb;
  if (S.rules) return `<div class="ov" data-a="rules"><div class="box"><h3>❔ ${esc(T('title'))}</h3><div class="small">${T('r')}</div><div class="row"><button class="btn" data-a="rules">OK</button></div></div></div>`;
  if (!t) return `<div class="ov"><div class="box"><h3>⚫ ${esc(T('noTable'))}</h3><div class="small muted">${esc(T('noTableSub'))}</div>
    <label class="small row"><input type="checkbox" id="cpub" checked> ${esc(T('public'))}</label><div class="row"><button class="btn pri" data-a="create">${esc(T('create'))}</button></div>${statsHtml()}</div></div>`;
  if (inHand() && K.G.ph === 'play') return '';
  if (t.play && t.play === K.hand && K.G && K.G.ph === 'over' && !K.result) return '';
  const me = t.seats.indexOf(t.me);
  let h = '<div class="ov"><div class="box">';
  const G = K.G, r = K.result;
  if (G && r && K.hand && G.ph === 'over') {
    const head = r.void ? '—' : G.win < 0 ? T('tie') : T('winner', { n: nm(K.seats[G.win]) });
    h += `<h3>${esc(T('result'))} · ${esc(head)} <span class="small muted">${esc(T('moves', { n: G.mv.length }))}</span></h3><table>`;
    K.seats.forEach((id, s) => { const d = (r.d && r.d[s]) | 0; h += `<tr><td><i class="st ${stoneOf(G, s)}"></i> ${avatar(id)} ${esc(nm(id))}</td><td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td><td class="num">${t.scores[id] ?? 0}</td></tr>`; });
    h += '</table><hr>';
  }
  h += `<h3>${esc(T('free'))} · ${esc(T('lobby'))}</h3><div class="small muted">${esc(T('lobbySub'))}</div><table>`;
  t.seats.forEach((id, i) => { h += `<tr><td>${i + 1}</td><td>${id ? avatar(id) + ' ' + esc(nm(id)) : `<span class="muted">${esc(T('seatEmpty'))}</span>`}</td><td>${id ? (TK.isBot(id) ? '🤖 ' + esc(T('bot')) : t.ready.includes(id) ? '✅ ' + esc(T('isReady')) : '⏳ ' + esc(T('notReady'))) : me < 0 ? `<button class="btn sm" data-a="sit" data-s="${i}">${esc(T('sit'))}</button>` : ''}</td></tr>`; });
  h += '</table>';
  if (me >= 0) h += `<div class="row">${t.ready.includes(t.me) ? `<button class="btn" data-a="ready" data-on="0">${esc(T('unready'))}</button>` : `<button class="btn pri" data-a="ready" data-on="1">${esc(r ? T('nextHand') : T('ready'))}</button>`}</div>`;
  return h + statsHtml() + '</div></div>';
}
function render() {
  try { renderTop(); renderBoard(); $('#hint').textContent = hintText(); $('#ov').innerHTML = overlay(); } catch (e) { console.error(e); }
  if (K.lastErr && K.lastErr !== S.lastErr) { S.lastErr = K.lastErr; toast(T('rej', { e: K.lastErr })); setTimeout(() => { if (K.lastErr === S.lastErr) K.lastErr = ''; S.lastErr = ''; }, 3000); }
  loadNames();
}
document.addEventListener('click', (e) => {
  const p = e.target.closest('#board.mine .pt.can');
  if (p) { tk.play({ k: 'mv', i: +p.dataset.i }); schedule(); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'auto') { tk.setAuto(!K.auto); return; }
  if (a === 'rules') { if (e.target.closest('.box') && b.classList.contains('ov')) return; S.rules = !S.rules; render(); return; }
  if (a === 'ready') { tk.ready(b.dataset.on === '1').catch((err) => toast(err.message)); return; }
  if (a === 'sit') { tk.sit(+b.dataset.s).catch((err) => toast(err.message)); return; }
  if (a === 'create') dapp.table.create({ mode: 'free', name: '', vis: $('#cpub') ? $('#cpub').checked : true }).catch((err) => toast(err.message));
});
setInterval(() => { if (K.G && K.stage === 'play') schedule(); }, 1000);
dapp.on('table', schedule);
dapp.ready().then((info) => {
  const l = info.locale || 'en';
  lang = TXT[l] ? l : l.startsWith('zh') ? (/TW|HK|Hant/i.test(l) ? 'zh-TW' : 'zh-CN') : 'en';
  PRO = info.name === 'gomoku-pro'; document.body.classList.toggle('pro', PRO);
  loadStats(); render();
});
