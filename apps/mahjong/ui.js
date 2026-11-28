/* ----- mahjong UI ----- */
const TXT = {
  'zh-CN': {
    title: '麻将', tdh: '推倒胡', hand: '第 {n} 局', wall: '牌墙 {n}', dealer: '庄', spectating: '旁观中', auto: '托管', autoOn: '托管中 · 点击取消', rules: '规则',
    shuffle: '🔐 心理扑克洗牌中', shuffleBy: '{n} 正在加密洗牌', keys: '🔑 摸牌中，等待其他玩家的解密密钥…', audit: '🔍 全员核验中…', waitFor: '等待 {n}', yourTurn: '轮到你出牌', claimWait: '等待其他玩家表态…',
    dis: '打出', zimo: '自摸', hu: '胡', peng: '碰', gang: '杠', chi: '吃', pass: '过', angang: '暗杠', jiagang: '加杠', pickTile: '选一张牌打出（双击直接打出）',
    claimOn: '{n} 打出', robOn: '{n} 加杠', ready: '准备', unready: '取消准备', sit: '坐下', nextHand: '准备下一局',
    noTable: '还没有加入房间', noTableSub: '在这里直接开一桌，或回游戏大厅浏览公开房间、输入邀请码。', create: '开一桌', public: '公开到游戏广场',
    lobby: '等待开局', lobbySub: '四人坐满并准备后自动开始。房主可在右侧「房间」面板为空位加机器人。', seatEmpty: '空位', isReady: '已准备', notReady: '未准备', bot: '机器人',
    result: '本局结果', delta: '本局', total: '房间积分', drawGame: '流局', winBy: '{w} {how}', zimoBy: '自摸', dianBy: '点炮（{n} 放炮）', fan: '{f} 番',
    verified: '✔ 核验通过：洗牌、每次摸牌和每一手牌都经全员复核', verifying: '🔍 核验中…', partial: '⚠ 有玩家未提交核验密钥，本局结果只由房主记录', cheat: '✖ 发现违规：{n}（{w}），本局作废', voided: '本局作废（{w}）',
    agreed: '{a}/{b} 名玩家的客户端确认了这个结果', withBots: '含机器人 · 仅供娱乐', hostBad: '⚠ 收到房主的非法记录：{e}', away: '有玩家掉线，超过一分钟本局作废', rej: '操作被拒绝：{e}', hands: '手牌',
    f_ph: '平胡', f_pph: '碰碰胡', f_qd: '七对', f_qys: '清一色', f_hys: '混一色', f_zys: '字一色', f_mq: '门清', f_zm: '自摸', f_gsh: '杠上开花', f_hd: '海底捞月', f_qg: '抢杠胡', f_tian: '天胡', f_di: '地胡', f_gang: '杠',
    winds: '东南西北',
    r: '<b>4 人</b>，136 张（万、条、筒各 36 张，风牌 16 张，箭牌 12 张），庄家 14 张，闲家 13 张。<br>轮流摸打。别人打出的牌可以<b>吃</b>（仅下家，顺子）、<b>碰</b>（两张相同）、<b>杠</b>（三张相同），或<b>胡</b>；同时有人要时 胡 > 杠/碰 > 吃，同为胡时离放炮者最近的一家胡。<br>胡牌：4 组面子 + 1 对将，或七对。<br>番：平胡 1、碰碰胡 +2、七对 +2、清一色 +4、混一色 +2、字一色 +8、门清 +1、自摸 +1、杠上开花/海底/抢杠 +1、天胡/地胡 +8、每个杠 +1。<br>自摸三家各付番数；点炮由放炮者付。庄家胡牌或流局连庄。',
  },
  en: {
    title: 'Mahjong', tdh: 'Tui Dao Hu', hand: 'Hand {n}', wall: 'Wall {n}', dealer: 'Dealer', spectating: 'spectating', auto: 'Autoplay', autoOn: 'Autoplay on · tap to stop', rules: 'Rules',
    shuffle: '🔐 Mental-poker shuffle', shuffleBy: '{n} is encrypting and shuffling', keys: '🔑 Drawing — waiting for the other players’ keys…', audit: '🔍 Everyone is auditing the hand…', waitFor: 'Waiting for {n}', yourTurn: 'Your turn to discard', claimWait: 'Waiting for the others…',
    dis: 'Discard', zimo: 'Self-draw win', hu: 'Win', peng: 'Pung', gang: 'Kong', chi: 'Chow', pass: 'Pass', angang: 'Concealed kong', jiagang: 'Add to kong', pickTile: 'Pick a tile to discard (double-click to discard)',
    claimOn: '{n} discarded', robOn: '{n} is adding a kong', ready: 'Ready', unready: 'Not ready', sit: 'Sit', nextHand: 'Ready for next hand',
    noTable: 'You are not in a room', noTableSub: 'Open a table here, or browse public rooms in the Game Hall.', create: 'Open a table', public: 'List in the game plaza',
    lobby: 'Waiting to start', lobbySub: 'Starts when all four seats are taken and ready. The host can add bots in the Room panel.', seatEmpty: 'empty', isReady: 'ready', notReady: 'not ready', bot: 'bot',
    result: 'Result', delta: 'This hand', total: 'Room score', drawGame: 'Draw', winBy: '{w} {how}', zimoBy: 'self-drawn', dianBy: 'on {n}’s discard', fan: '{f} fan',
    verified: '✔ Audited: shuffle, every draw and every move re-checked by all players', verifying: '🔍 Auditing…', partial: '⚠ Some players did not publish audit keys; only the host recorded this result', cheat: '✖ Rule breach by {n} ({w}); hand void', voided: 'Hand void ({w})',
    agreed: '{a}/{b} players’ clients confirmed this result', withBots: 'with bots · for fun only', hostBad: '⚠ Invalid record from the host: {e}', away: 'A player dropped; the hand is void after one minute', rej: 'Move refused: {e}', hands: 'Hands',
    f_ph: 'Basic', f_pph: 'All pungs', f_qd: 'Seven pairs', f_qys: 'Full flush', f_hys: 'Half flush', f_zys: 'All honors', f_mq: 'Concealed', f_zm: 'Self-drawn', f_gsh: 'Kong bloom', f_hd: 'Last tile', f_qg: 'Robbing a kong', f_tian: 'Heavenly', f_di: 'Earthly', f_gang: 'Kongs',
    winds: 'ESWN',
    r: '<b>4 players</b>, 136 tiles. Draw and discard in turn. Claim a discard to <b>chow</b> (next player only), <b>pung</b>, <b>kong</b> or <b>win</b> (win > kong/pung > chow).<br>A winning hand is four sets and a pair, or seven pairs.<br>Fans: basic 1, all pungs +2, seven pairs +2, full flush +4, half flush +2, all honors +8, concealed +1, self-drawn +1, kong bloom/last tile/robbing +1, heavenly/earthly +8, +1 per kong.<br>Self-drawn: everyone pays; on a discard: the discarder pays.',
  },
};
TXT['zh-TW'] = (() => {
  const m = '将將张張万萬条條东東发發庄莊闲閒摸摸杠槓碰碰吃吃胡胡过過对對门門清清风風箭箭组組顺順轮輪别別离離近近胜勝开開准準备備观觀戏戲厅廳从從创創听聽连連庄莊结結积積验驗证證钥鑰匙匙经經复復录錄这這个個们們为為请請线線断斷间間时時实實际際显顯隐隱满滿数數码碼没沒余餘应應该該点點击擊进進让讓与與当當会會换換规規则則说說动動后後两兩认認确確领領号號获獲记記难難众眾尽盡双雙仅僅娱娛乐樂违違废廢视視场場广廣览覽给給机機器器币幣墙牆炮炮缺缺';
  const map = new Map(); for (let i = 0; i < m.length; i += 2) map.set(m[i], m[i + 1]);
  const o = {}; for (const [k, v] of Object.entries(TXT['zh-CN'])) o[k] = v.replace(/./g, (c) => map.get(c) || c); return o;
})();
let lang = 'zh-CN';
const T = (k, v) => { const s = (TXT[lang] || TXT.en)[k] ?? TXT.en[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const S = { sel: -1, names: {}, rules: false, turnKey: '', turnAt: 0, toastT: 0, lastErr: '' };
const COLORS = ['#f6b93b', '#4ea3ff', '#3ecf8e', '#ef5b5b', '#a77bff', '#2ec8c8', '#f0883e', '#e86fb5'];
function toast(m) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.style.display = ''; clearTimeout(S.toastT); S.toastT = setTimeout(() => { el.style.display = 'none'; }, 2600); }

const tk = TK.create({ engine: MJ, onChange: () => schedule(), turnMs: 30000, botDelay: 550, names: S.names });
const K = tk.K;
let raf = 0; function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
const nm = (id) => (!id ? T('seatEmpty') : TK.isBot(id) ? (K.tb && K.tb.bots[id]) || '🤖' : S.names[id] || id.slice(0, 6));
const colorOf = (id) => { if (!id) return '#555'; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const avatar = (id) => `<span class="av" style="background:${colorOf(id)}">${TK.isBot(id) ? '🤖' : esc((nm(id) || '?').slice(0, 1).toUpperCase())}</span>`;
async function loadNames() {
  const t = K.tb; if (!t) return;
  const pks = [...new Set([...t.members, ...t.seats.filter((x) => x && !TK.isBot(x))])].filter((pk) => !S.names[pk]);
  if (!pks.length) return;
  try { const r = await dapp.users.info(pks); for (const [pk, v] of Object.entries(r || {})) S.names[pk] = v.name || pk.slice(0, 6); schedule(); } catch (e) { /* cosmetic */ }
}
const HON = ['东', '南', '西', '北', '中', '发', '白'], HON_EN = ['E', 'S', 'W', 'N', 'C', 'F', 'P'];
function tileHtml(id, c, cls = '', ex = '') {
  if (id === null || id === undefined || id < 0) return `<div class="tl back ${cls}"></div>`;
  const t = id >> 2, dc = (c === undefined ? '' : ` data-c="${c}"`) + ex;
  if (t < 27) { const s = (t / 9) | 0; return `<div class="tl s${s} ${cls}"${dc}><b>${(t % 9) + 1}</b><i>${lang === 'en' ? ['m', 's', 'p'][s] : ['万', '条', '筒'][s]}</i></div>`; }
  const h = t - 27, hc = h === 4 ? 'hz' : h === 5 ? 'hf' : h === 6 ? 'hb' : '';
  const txt = lang === 'zh-TW' ? ['東', '南', '西', '北', '中', '發', '白'][h] : HON[h];
  return `<div class="tl ${hc} ${cls}"${dc}><b>${txt}</b></div>`;
}
const tileOf = (c) => (K.mine[c] === undefined ? null : K.mine[c]);
const windOf = (G, s) => T('winds')[(s - G.dealer + 4) % 4];

function renderTop() {
  const t = K.tb, G = K.G;
  let h = `<b>🀄 ${esc(T('title'))} · ${esc(T('tdh'))}</b>`;
  if (t && t.play) h += `<span class="tag">${esc(T('hand', { n: t.play }))}</span>`;
  if (G && G.ph !== 'deal') h += `<span class="tag ac">${esc(T('wall', { n: Math.max(0, G.e - G.w + 1) }))}</span><span class="tag">${esc(T('dealer'))} ${esc(nm(K.seats[G.dealer]))}</span>`;
  if (K.info && K.info.bots) h += `<span class="tag">${esc(T('withBots'))}</span>`;
  h += '<span class="grow"></span>';
  if (t && t.play && tk.mySeat() < 0) h += `<span class="tag">👀 ${esc(T('spectating'))}</span>`;
  if (G && tk.mySeat() >= 0 && K.stage === 'play') h += `<button class="btn sm ${K.auto ? 'pri' : ''}" data-a="auto">🤖 ${esc(K.auto ? T('autoOn') : T('auto'))}</button>`;
  h += `<button class="btn sm" data-a="rules">❔ ${esc(T('rules'))}</button>`;
  $('#top').innerHTML = h;
}
function seatBox(G, s, me, turn) {
  const id = K.seats[s], isT = turn.includes(s), secs = isT ? Math.floor((Date.now() - S.turnAt) / 1000) : 0;
  const melds = G.melds[s].map((m) => `<div class="meld">${m.cs.map((c) => tileHtml(m.k === 'angang' && s !== me && K.stage === 'play' ? null : tileOf(c), undefined, 'sm')).join('')}</div>`).join('');
  const L = S.ld && S.ld.s === s ? S.ld : null, age = L ? Date.now() - L.at : 1e9;
  const river = G.disc[s].map((c) => (L && c === L.c ? tileHtml(tileOf(c), undefined, 'sm hot' + (age < 360 ? ' fresh' : ''), age < 360 ? ` style="--ad:-${age}ms"` : '') : tileHtml(tileOf(c), undefined, 'sm'))).join('');
  const conceal = s === me ? '' : `<span class="ct">🀫${G.hands[s].length}</span>`;
  return `<div class="${isT ? 'turn' : ''}" style="display:flex;flex-direction:column;align-items:center;gap:6px"><div class="who"><b>${esc(windOf(G, s))}</b>${avatar(id)}<span class="nm">${esc(nm(id))}</span>${conceal}${isT ? ` <span class="timer">⏱${secs}s</span>` : ''}${K.tb.away.includes(id) ? ' 📴' : ''}</div>${melds ? `<div class="melds">${melds}</div>` : ''}<div class="river">${river}</div></div>`;
}
function renderFelt() {
  const t = K.tb, G = K.G, felt = $('#felt');
  if (!t) { felt.innerHTML = overlayNoTable(); return; }
  const inHand = G && t.play && t.play === K.hand && G.ph !== 'deal';
  if (!inHand) { felt.innerHTML = (G && K.stage && K.stage !== 'play' && t.play === K.hand ? `<div class="mid" style="grid-column:1/4;grid-row:1/3">${centerHtml()}</div>` : '') + (t.play && t.play === K.hand ? '' : overlayLobby()) + (S.rules ? overlayRules() : ''); return; }
  const me = tk.mySeat(), base = me < 0 ? 0 : me, turn = K.stage === 'play' ? MJ.turn(G) : [];
  const key = JSON.stringify(turn) + ':' + K.log.length; if (key !== S.turnKey) { S.turnKey = key; S.turnAt = Date.now(); }
  const at = (r) => (base + r) % 4;
  trackDiscards(G, t.play);
  felt.innerHTML = `<div class="side sT">${seatBox(G, at(2), me, turn)}</div>
    <div class="side" style="grid-column:1;grid-row:2">${seatBox(G, at(3), me, turn)}</div>
    <div class="mid" style="grid-row:2">${centerHtml()}<div style="margin-top:8px">${seatBox(G, at(0), me, turn)}</div></div>
    <div class="side" style="grid-column:3;grid-row:2">${seatBox(G, at(1), me, turn)}</div>${S.rules ? overlayRules() : ''}`;
}
function trackDiscards(G, hand) {
  if (S.dHand !== hand) { S.dHand = hand; S.dl = [0, 0, 0, 0]; S.ld = null; }
  const from = G.claim ? G.claim.from : -1;
  for (let s = 0; s < 4; s++) {
    const d = G.disc[s];
    if (d.length > S.dl[s] && (from < 0 || from === s)) S.ld = { s, c: d[d.length - 1], at: Date.now() };
    S.dl[s] = d.length;
  }
  if (S.ld && !G.disc[S.ld.s].includes(S.ld.c)) S.ld = null;
}
function sizeVars(n) {
  const W = innerWidth || 800, H = innerHeight || 600, el = $('#hand');
  const fit = Math.floor(((el && el.clientWidth) || W) - 20 - 14 - 2 * n) / n;
  const tw = Math.round(Math.max(20, Math.min(fit, Math.max(34, Math.min(54, H * 0.075)))));
  const side = document.querySelector('.felt .side:not(.sT)'), sideW = (side && side.clientWidth) || 96;
  const sw = Math.max(18, Math.min(30, Math.round(tw * 0.85), Math.floor(sideW / (sideW >= 140 ? 5 : 4)) - 2));
  if (tw === S.tw && sw === S.sw) return;
  S.tw = tw; S.sw = sw;
  document.documentElement.style.setProperty('--tw', tw + 'px');
  document.documentElement.style.setProperty('--sw', sw + 'px');
}
function centerHtml() {
  const G = K.G, t = K.tb, n = K.seats.length;
  if (K.stage === 'p1' || K.stage === 'p2') { const done = K.D.length - 1 + K.P2.length; return `<div class="msg">${esc(T('shuffle'))}</div><div class="sub">${esc(T('shuffleBy', { n: nm(K.seats[K.next]) }))}</div><div class="prog"><i style="width:${Math.round((done / (2 * n)) * 100)}%"></i></div>`; }
  if (K.stage === 'audit') return `<div class="msg">${esc(T('audit'))}</div>`;
  if (K.stage === 'void') return `<div class="msg">${esc(T('voided', { w: K.bad }))}</div>`;
  const me = tk.mySeat();
  let h = '';
  if (me >= 0 && G.rv.some(([c, to]) => to === me && K.mine[c] === undefined)) h += `<div class="msg">${esc(T('keys'))}</div>`;
  else if (G.ph === 'claim') {
    const C = G.claim;
    h += `<div class="sub">${esc(T(C.rob ? 'robOn' : 'claimOn', { n: nm(K.seats[C.from]) }))}</div><div>${tileHtml(tileOf(C.c), undefined, 'big')}</div>`;
    if (!MJ.turn(G).includes(me)) h += `<div class="sub">${esc(T('claimWait'))}</div>`;
  } else {
    if (S.ld) h += `<div class="sub">${esc(T('claimOn', { n: nm(K.seats[S.ld.s]) }))}</div><div>${tileHtml(tileOf(S.ld.c), undefined, 'big')}</div>`;
    const tn = MJ.turn(G); if (tn.length) h += `<div class="msg">${esc(tn.includes(me) ? T('yourTurn') : T('waitFor', { n: nm(K.seats[tn[0]]) }))}</div>`; }
  if (K.bad) h += `<div class="sub" style="color:#ffb3b3">${esc(T('hostBad', { e: K.bad }))}</div>`;
  if (t.away.length) h += `<div class="sub" style="color:#ffd08a">📴 ${esc(T('away'))}</div>`;
  return h;
}
function overlayNoTable() {
  return `<div class="ov"><div class="box"><h3>🀄 ${esc(T('noTable'))}</h3><div class="small muted" style="margin-bottom:10px">${esc(T('noTableSub'))}</div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="cpub" checked> ${esc(T('public'))}</label>
    <div class="row" style="justify-content:flex-start"><button class="btn pri" data-a="create">${esc(T('create'))}</button></div></div></div>`;
}
function overlayLobby() {
  const t = K.tb, me = t.seats.indexOf(t.me);
  let h = '<div class="ov"><div class="box">';
  const last = t.rounds.length ? t.rounds[t.rounds.length - 1] : null;
  if (K.result && K.hand && last && last.n === K.hand && K.G) h += resultHtml(last);
  h += `<h3>${esc(T('tdh'))} · ${esc(T('lobby'))}</h3><div class="small muted">${esc(T('lobbySub'))}</div><table>`;
  t.seats.forEach((id, i) => { h += `<tr><td>${i + 1}</td><td>${id ? avatar(id) + ' ' + esc(nm(id)) : `<span class="muted">${esc(T('seatEmpty'))}</span>`}</td><td>${id ? (TK.isBot(id) ? '🤖 ' + T('bot') : t.ready.includes(id) ? '✅ ' + T('isReady') : '⏳ ' + T('notReady')) : me < 0 ? `<button class="btn sm" data-a="sit" data-s="${i}">${esc(T('sit'))}</button>` : ''}</td><td class="num">${t.scores[id] ?? ''}</td></tr>`; });
  h += '</table>';
  if (me >= 0) h += `<div class="row">${t.ready.includes(t.me) ? `<button class="btn" data-a="ready" data-on="0">${esc(T('unready'))}</button>` : `<button class="btn pri" data-a="ready" data-on="1">${esc(K.result ? T('nextHand') : T('ready'))}</button>`}</div>`;
  return h + '</div></div>';
}
function resultHtml(round) {
  const G = K.G, r = K.result, t = K.tb, W = r.win;
  let h = `<h3>${esc(T('result'))} · ${W ? esc(T('winBy', { w: nm(K.seats[W.si]), how: W.from < 0 ? T('zimoBy') : T('dianBy', { n: nm(K.seats[W.from]) }) })) + ' · ' + esc(T('fan', { f: W.f })) : esc(r.void ? T('voided', { w: r.sum }) : T('drawGame'))}</h3>`;
  if (W) h += `<div class="small">${W.list.map(([k, f]) => `${esc(T('f_' + k))} ${f}`).join(' · ')}</div>`;
  const v = K.verified;
  const vt = r.void ? '' : v === true ? T('verified') : v === 'run' ? T('verifying') : v === false ? T('cheat', { n: K.cheat.who >= 0 ? nm(K.seats[K.cheat.who]) : '?', w: K.cheat.why }) : T('partial');
  if (vt) h += `<div class="small ${v === true ? 'pos' : v === false ? 'neg' : 'muted'}">${esc(vt)}</div>`;
  if (round) h += `<div class="small muted">${esc(T('agreed', { a: round.ok.length, b: round.players.filter((x) => !TK.isBot(x)).length }))}${round.bot ? ' · ' + esc(T('withBots')) : ''}</div>`;
  h += `<table><tr><th></th><th>${esc(T('hands'))}</th><th class="num">${esc(T('delta'))}</th><th class="num">${esc(T('total'))}</th></tr>`;
  K.seats.forEach((id, s) => {
    const d = r.d[s] | 0, full = K.full;
    const ids = (G.hands[s] || []).map((c) => (full ? full[c] : tileOf(c)));
    const hand = ids.slice().sort((a, b) => (a ?? 999) - (b ?? 999)).map((i) => tileHtml(i, undefined, 'sm')).join('');
    const melds = G.melds[s].map((m) => `<span class="meld">${m.cs.map((c) => tileHtml(full ? full[c] : tileOf(c), undefined, 'sm')).join('')}</span>`).join(' ');
    h += `<tr><td>${avatar(id)} ${esc(nm(id))}${W && W.si === s ? ' 🏆' : ''}</td><td style="--sw:18px"><div style="display:flex;flex-wrap:wrap;gap:1px;align-items:center">${hand}&nbsp;${melds}</div></td><td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td><td class="num">${t.scores[id] ?? 0}</td></tr>`;
  });
  return h + '</table><hr style="border:0;border-top:1px solid var(--line,#2a2e38);margin:12px 0">';
}
function overlayRules() { return `<div class="ov" data-a="rules"><div class="box"><h3>❔ ${esc(T('tdh'))}</h3><div class="rules">${T('r')}</div><div class="row" style="margin-top:12px"><button class="btn" data-a="rules">OK</button></div></div></div>`; }

function renderHand() {
  const G = K.G, t = K.tb, el = $('#hand'), me = tk.mySeat();
  if (!G || !t || t.play !== K.hand || me < 0 || G.ph === 'deal' || K.stage !== 'play') { el.innerHTML = me >= 0 && G && K.stage === 'audit' ? '' : ''; return; }
  const cs = G.hands[me].filter((c) => tileOf(c) !== null && tileOf(c) >= 0);
  const drawn = G.ph === 'act' && G.turn === me && cs.includes(G.drawn) ? G.drawn : -1;
  const main = cs.filter((c) => c !== drawn).sort((a, b) => tileOf(a) - tileOf(b));
  if (!cs.includes(S.sel)) S.sel = -1;
  el.innerHTML = main.map((c) => tileHtml(tileOf(c), c, S.sel === c ? 'sel' : '')).join('') + (drawn >= 0 ? `<span class="gap"></span>${tileHtml(tileOf(drawn), drawn, S.sel === drawn ? 'sel' : '')}` : '');
}
function actions() {
  const G = K.G, t = K.tb, me = tk.mySeat(), out = { btns: [], hint: '' };
  if (!G || !t || t.play !== K.hand || me < 0 || K.stage !== 'play') return out;
  if (G.rv.some(([c, to]) => to === me && K.mine[c] === undefined)) return out;
  if (!MJ.turn(G).includes(me)) return out;
  const hand = G.hands[me], ids = hand.map((c) => [c, tileOf(c)]), ts = ids.map((x) => MJ.tt(x[1]));
  const B = (label, a, opt = {}) => out.btns.push({ label, a, ...opt, dis: opt.dis || K.unacked.size > 0 });
  if (G.ph === 'act' && G.turn === me) {
    if (MJ.winInfo(ts, G.melds[me])) B('🀄 ' + T('zimo'), { k: 'zimo', cs: hand.slice() }, { pri: true });
    const c = MJ.counts(ts);
    if (G.w <= G.e) {
      for (let x = 0; x < 34; x++) if (c[x] === 4) B(T('angang'), { k: 'angang', cs: ids.filter((y) => MJ.tt(y[1]) === x).map((y) => y[0]) });
      for (const m of G.melds[me]) if (m.k === 'peng' && c[m.ts[0]]) B(T('jiagang'), { k: 'jiagang', cs: [ids.find((y) => MJ.tt(y[1]) === m.ts[0])[0]] });
    }
    B(T('dis'), S.sel >= 0 ? { k: 'dis', cs: [S.sel] } : null, { dis: S.sel < 0, pri: !out.btns.length });
    out.hint = T('pickTile');
    return out;
  }
  if (G.ph === 'claim') {
    const C = G.claim, o = MJ.options(G, me, ts, C.t, C.from, C.rob);
    for (const k of ['hu', 'gang', 'peng', 'chi']) if (o.includes(k)) B(T(k), { k: 'claim', c: k }, { pri: true });
    B(T('pass'), { k: 'claim', c: 'pass' });
  }
  return out;
}
function renderBar() {
  const o = actions();
  S.acts = o.btns;
  $('#bar').innerHTML = o.btns.map((b, i) => `<button class="btn ${b.pri ? 'pri' : ''}" data-a="act" data-i="${i}" ${b.dis ? 'disabled' : ''}>${esc(b.label)}</button>`).join('');
  $('#hint').textContent = o.hint || '';
}
function render() {
  try { sizeVars(14); renderTop(); renderFelt(); renderHand(); renderBar(); } catch (e) { console.error(e); }
  if (K.lastErr && K.lastErr !== S.lastErr) { S.lastErr = K.lastErr; toast(T('rej', { e: K.lastErr })); setTimeout(() => { if (K.lastErr === S.lastErr) K.lastErr = ''; S.lastErr = ''; }, 3000); }
  loadNames();
}
function discard(c) { if (K.G && K.G.ph === 'act' && K.G.turn === tk.mySeat() && tk.play({ k: 'dis', cs: [c] })) S.sel = -1; render(); }
document.addEventListener('click', (e) => {
  const tl = e.target.closest('#hand .tl[data-c]');
  if (tl) { const c = +tl.dataset.c; S.sel = S.sel === c ? -1 : c; render(); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'act') { const x = S.acts && S.acts[+b.dataset.i]; if (x && x.a && tk.play(x.a)) S.sel = -1; render(); return; }
  if (a === 'auto') { tk.setAuto(!K.auto); return; }
  if (a === 'rules') { if (e.target.closest('.box') && b.classList.contains('ov')) return; S.rules = !S.rules; render(); return; }
  if (a === 'ready') { tk.ready(b.dataset.on === '1').catch((err) => toast(err.message)); return; }
  if (a === 'sit') { tk.sit(+b.dataset.s).catch((err) => toast(err.message)); return; }
  if (a === 'create') { dapp.table.create({ mode: 'tdh', name: '', vis: $('#cpub') ? $('#cpub').checked : true }).catch((err) => toast(err.message)); }
});
document.addEventListener('dblclick', (e) => { const tl = e.target.closest('#hand .tl[data-c]'); if (tl) discard(+tl.dataset.c); });
addEventListener('resize', schedule);
setInterval(() => { if (K.G && K.stage === 'play') schedule(); }, 1000);
addEventListener('resize', schedule);
dapp.on('table', schedule);
dapp.ready().then((info) => {
  const l = info.locale || 'en';
  lang = TXT[l] ? l : l.startsWith('zh') ? (/TW|HK|Hant/i.test(l) ? 'zh-TW' : 'zh-CN') : 'en';
  render();
});
