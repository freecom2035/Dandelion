/* ----- poker UI: one table, four rule sets ----- */
const MODES = { ddz: DDZ, gd: GD, tlj: SJ, zpy: SJ };
const M = (G) => MODES[G.mode];
const ENG = {
  init: (ctx) => { if (!MODES[ctx.mode]) throw new Error('badMode'); return MODES[ctx.mode].init(ctx); },
  dealt: (G, s) => M(G).dealt(G, s), turn: (G) => M(G).turn(G), apply: (G, si, a, X) => M(G).apply(G, si, a, X),
  over: (G) => M(G).over(G), shows: (G, si, a) => M(G).shows(G, si, a), bot: (G, si, X) => M(G).bot(G, si, X), auto: (G, si, X) => M(G).auto(G, si, X),
};

const TXT = {
  'zh-CN': {
    ddz: '斗地主', gd: '掼蛋', tlj: '拖拉机', zpy: '找朋友', hand: '第 {n} 局', spectating: '旁观中', auto: '托管', autoOn: '托管中 · 点击取消', rules: '规则',
    shuffle: '🔐 心理扑克洗牌中', shuffleBy: '{n} 正在加密洗牌', keys: '🔑 发牌中，等待其他玩家的解密密钥…', audit: '🔍 全员核验中…',
    waitFor: '等待 {n}', yourTurn: '轮到你了', play: '出牌', pass: '不要', hint: '提示', ready: '准备', unready: '取消准备', sit: '坐下', nextHand: '准备下一局',
    noTable: '还没有加入房间', noTableSub: '在这里直接开一桌，或回游戏大厅浏览公开房间、输入邀请码。', create: '开一桌', public: '公开到游戏广场', toHall: '去游戏大厅',
    lobby: '等待开局', lobbySub: '全部坐满并准备后自动开始。空位可由房主在右侧「房间」面板加机器人，多出来的人可旁观聊天。', seatEmpty: '空位', isReady: '已准备', notReady: '未准备', bot: '机器人',
    result: '本局结果', total: '房间积分', delta: '本局', verified: '✔ 核验通过：洗牌、发牌和每一手牌都经全员复核', verifying: '🔍 核验中…', partial: '⚠ 有玩家未提交核验密钥，本局结果只由房主记录', cheat: '✖ 发现违规：{n}（{w}），本局作废', voided: '本局作废（{w}）',
    agreed: '{a}/{b} 名玩家的客户端确认了这个结果', withBots: '含机器人 · 仅供娱乐', forged: '⚠ 房主转发了你没有发出的操作，本局不予确认', hostBad: '⚠ 收到房主的非法记录：{e}',
    bid: '叫分', noBid: '不叫', bidN: '{n} 分', lord: '地主', farmer: '农民', kitty: '底牌', bidding: '{n} 正在叫分', nobid: '无人叫地主，重新发牌',
    level: '打 {l}', teamR: '红队', teamB: '蓝队', trib: '进贡', resist: '抗贡', ret: '还贡', tribHint: '请进贡你手里最大的一张牌（红桃级牌除外）', retHint: '选一张 10 或以下的牌还给进贡者', tribWait: '等待进贡 / 还贡…', resisted: '抗贡成功！', out: '第 {n} 名出完',
    decl: '亮主', noDecl: '不亮', declHint: '亮出级牌定主花色，对子可以反单张，王对定无主', trump: '主', nt: '无主', banker: '庄家', bury: '埋底', buryHint: '选出 {n} 张牌埋到底牌', callHint: '叫一张牌：打出第 N 张该牌的人就是你的朋友', call: '叫朋友', nth: '第 {n} 张', friend: '朋友', friendCall: '找 {c} 的第 {n} 张', defPts: '闲家得分 {p} / {w}',
    follow: '必须跟出相同花色，并尽量跟对子/拖拉机', count: '需要出 {n} 张', badCombo: '不是合法牌型', tooSmall: '管不上', pickOne: '选一种出法', lead: '首家出牌', single: '单张', pair: '对子', tractor: '拖拉机',
    rej: '操作被拒绝：{e}', away: '有玩家掉线，超过一分钟本局作废', leftCards: '剩余手牌', none: '—',
    t_1: '单张', t_2: '对子', t_3: '三张', t_31: '三带一', t_32: '三带二', t_s: '顺子', t_ss: '连对', t_p: '飞机', t_p1: '飞机带翅膀', t_p2: '飞机带对', t_411: '四带二', t_422: '四带两对', t_bomb: '炸弹', t_rocket: '王炸', t_pp: '钢板', t_b: '炸弹', t_sf: '同花顺', t_jj: '天王炸',
    r_ddz: '<b>3 人</b>，一副 54 张。每人 17 张，留 3 张底牌。<br>轮流叫 1–3 分，最高者为<b>地主</b>，获得底牌并先出。<br>牌型：单张、对子、三张、三带一/二、顺子（≥5）、连对（≥3 对）、飞机（可带翅膀）、四带二、炸弹、王炸。<br>先出完者所在一方获胜。得分 = 叫分 × 2^炸弹数 ×（春天 ×2），地主收/付双倍。',
    r_gd: '<b>4 人</b>，对家为队友（红队 1、3 位，蓝队 2、4 位），两副牌 108 张，每人 27 张。<br>级牌排在 A 之上、小王之下；<b>红桃级牌</b>是万能牌（逢人配），不能代替王。<br>牌型：单、对、三张、三带二、顺子（5 张）、三连对、钢板（两个连续三张）；炸弹：4 张 < 5 张 < 同花顺 < 6 张 … < 10 张 < 天王炸（四王）。<br>头游方升级：队友二游 +3、三游 +2、末游 +1。打过 A 获胜后重新从 2 打起。<br>第二局起末游向头游进贡最大的牌，头游还一张 10 以下的牌；进贡方手握两张大王可抗贡。',
    r_tlj: '<b>4 人</b>，对家为队友，两副牌，每人 25 张，底牌 8 张。<br>发牌后依次亮级牌定主（对子可反单张，王对为无主）。庄家拿底牌后埋 8 张。<br>主牌：大王 > 小王 > 主级牌 > 副级牌 > 主花色 A…2。出牌可单张、对子、拖拉机（相连的对子），必须跟花色，有对跟对、有拖拉机跟拖拉机。<br>5、10、K 为分。闲家得 80 分以上上台，每多 40 分多升一级；庄家把闲家压在 80 以下即升级（0 分 +3）。末手由闲家赢则底分翻倍。',
    r_zpy: '<b>5 人</b>，三副牌，每人 31 张，底牌 7 张。亮主同拖拉机。<br>庄家埋底后<b>叫一张牌找朋友</b>（例如「♠A 的第 2 张」），打出那张牌的人成为庄家的朋友，暗中组队；没人打出则庄家一打四。<br>闲家得 120 分以上获胜，否则庄家方获胜；积分按人数平衡，庄家独战时输赢加倍。',
  },
  en: {
    ddz: 'Dou Dizhu', gd: 'Guandan', tlj: 'Tractor', zpy: 'Find Friends', hand: 'Hand {n}', spectating: 'spectating', auto: 'Autoplay', autoOn: 'Autoplay on · tap to stop', rules: 'Rules',
    shuffle: '🔐 Mental-poker shuffle', shuffleBy: '{n} is encrypting and shuffling', keys: '🔑 Dealing — waiting for the other players’ keys…', audit: '🔍 Everyone is auditing the hand…',
    waitFor: 'Waiting for {n}', yourTurn: 'Your turn', play: 'Play', pass: 'Pass', hint: 'Hint', ready: 'Ready', unready: 'Not ready', sit: 'Sit', nextHand: 'Ready for next hand',
    noTable: 'You are not in a room', noTableSub: 'Open a table here, or browse public rooms and enter invite codes in the Game Hall.', create: 'Open a table', public: 'List in the game plaza', toHall: 'Game Hall',
    lobby: 'Waiting to start', lobbySub: 'The hand starts once every seat is taken and ready. The host can fill empty seats with bots in the Room panel; extra people watch and chat.', seatEmpty: 'empty', isReady: 'ready', notReady: 'not ready', bot: 'bot',
    result: 'Result', total: 'Room score', delta: 'This hand', verified: '✔ Audited: shuffle, deal and every play re-checked by all players', verifying: '🔍 Auditing…', partial: '⚠ Some players did not publish their audit keys; only the host recorded this result', cheat: '✖ Rule breach by {n} ({w}); hand void', voided: 'Hand void ({w})',
    agreed: '{a}/{b} players’ clients confirmed this result', withBots: 'with bots · for fun only', forged: '⚠ The host relayed a move in your name that you did not make; not confirming', hostBad: '⚠ Invalid record from the host: {e}',
    bid: 'Bid', noBid: 'No bid', bidN: '{n}', lord: 'Landlord', farmer: 'Farmer', kitty: 'Kitty', bidding: '{n} is bidding', nobid: 'Nobody bid — redeal',
    level: 'Level {l}', teamR: 'Red', teamB: 'Blue', trib: 'Tribute', resist: 'Refuse tribute', ret: 'Return', tribHint: 'Give your highest card (not the wild ♥ level card)', retHint: 'Return a card of 10 or lower', tribWait: 'Tribute in progress…', resisted: 'Tribute refused!', out: 'out #{n}',
    decl: 'Declare', noDecl: 'Pass', declHint: 'Show a level card to set trumps; a pair overrides a single, a joker pair means no trumps', trump: 'Trump', nt: 'No trump', banker: 'Banker', bury: 'Bury', buryHint: 'Pick {n} cards to bury', callHint: 'Call a card: whoever plays its N-th copy becomes your friend', call: 'Call friend', nth: 'copy {n}', friend: 'Friend', friendCall: 'friend = copy {n} of {c}', defPts: 'Defenders {p} / {w}',
    follow: 'Follow suit, and pairs/tractors when you can', count: 'Play {n} cards', badCombo: 'Not a valid combination', tooSmall: 'Does not beat the last play', pickOne: 'Choose how to play it', lead: 'Lead', single: 'single', pair: 'pair', tractor: 'tractor',
    rej: 'Move refused: {e}', away: 'A player dropped; the hand is void after one minute', leftCards: 'Cards left', none: '—',
    t_1: 'Single', t_2: 'Pair', t_3: 'Trips', t_31: 'Trips + 1', t_32: 'Full house', t_s: 'Straight', t_ss: 'Pairs run', t_p: 'Plane', t_p1: 'Plane + wings', t_p2: 'Plane + pairs', t_411: 'Four + 2', t_422: 'Four + 2 pairs', t_bomb: 'Bomb', t_rocket: 'Rocket', t_pp: 'Trips run', t_b: 'Bomb', t_sf: 'Straight flush', t_jj: 'Four jokers',
    r_ddz: '<b>3 players</b>, 54 cards, 17 each and 3 in the kitty.<br>Bid 1–3; the highest bidder becomes the <b>landlord</b>, takes the kitty and leads.<br>Combos: single, pair, trips (+1/+pair), straight (≥5), pair runs (≥3), planes, four+two, bombs, rocket.<br>First to empty their hand wins for their side. Score = bid × 2^bombs (× 2 for a spring); the landlord wins or pays double.',
    r_gd: '<b>4 players</b> in fixed pairs, 2 decks, 27 cards each.<br>The level rank ranks above A; the <b>♥ level card</b> is wild (not for jokers).<br>Combos: single, pair, trips, full house, 5-card straight, 3 pairs run, 2 trips run; bombs: 4 < 5 < straight flush < 6 … < 10 < four jokers.<br>The winner’s side goes up 3/2/1 levels depending on where the partner finished. From the second hand the last player pays tribute.',
    r_tlj: '<b>4 players</b> in pairs, 2 decks, 25 cards each, 8 in the kitty.<br>Declare trumps by showing level cards (a pair overrides a single, a joker pair = no trumps). The banker takes the kitty and buries 8.<br>Lead singles, pairs or tractors; follow suit and shape when you can.<br>5/10/K count. Defenders need 80 to take over; the kitty counts double if they win the last trick.',
    r_zpy: '<b>5 players</b>, 3 decks, 31 cards each, 7 in the kitty.<br>After burying, the banker <b>calls a card</b> (e.g. “2nd ♠A”): whoever plays that copy becomes the banker’s secret friend.<br>Defenders need 120 points to win.',
  },
};
TXT['zh-TW'] = (() => {
  const m = '斗鬥农農张張对對顺順连連飞飛机機带帶弹彈掼摜级級贡貢还還头頭游遊庄莊闲閒准準备備开開发發验驗证證结結积積托託过過观觀这這个個们們为為选選择擇须須无無赢贏输輸队隊红紅蓝藍换換规規则則说說时時间間动動后後钢鋼两兩数數钥鑰断斷线線认認确確领領号號余餘计計胜勝败敗负負应應该該点點击擊进進让讓没沒实實际際显顯隐隱请請创創从從厅廳戏戲轮輪经經写寫会會并並么麼与與当當将將终終听聽声聲设設满滿盖蓋复復杂雜风風灵靈获獲记記录錄难難众眾尽盡压壓翻翻台臺双雙仅僅娱娛乐樂违違规規废廢视視场場广廣浏瀏览覽码碼还還给給时時拿拿组組万萬张張轮輪亮亮帮幫队隊纳納缘緣达達届屆刚剛锁鎖态態门門';
  const map = new Map(); for (let i = 0; i < m.length; i += 2) map.set(m[i], m[i + 1]);
  const o = {}; for (const [k, v] of Object.entries(TXT['zh-CN'])) o[k] = v.replace(/./g, (c) => map.get(c) || c); return o;
})();
let lang = 'zh-CN';
const T = (k, v) => { const s = (TXT[lang] || TXT.en)[k] ?? TXT.en[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const S = { sel: new Set(), hintI: 0, hintKey: '', names: {}, rules: false, turnKey: '', turnAt: 0, newCs: new Set(), callS: 0, callR: 14, callN: 1, createMode: 'ddz', pub: true, toastT: 0, lastErr: '', pending: new Set() };
const COLORS = ['#f6b93b', '#4ea3ff', '#3ecf8e', '#ef5b5b', '#a77bff', '#2ec8c8', '#f0883e', '#e86fb5'];

function toast(m) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.style.display = ''; clearTimeout(S.toastT); S.toastT = setTimeout(() => { el.style.display = 'none'; }, 2600); }

const tk = TK.create({ engine: ENG, onChange: () => schedule(), turnMs: 45000, botDelay: 650, names: S.names });
const K = tk.K;
let raf = 0; function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }

/* ----- helpers ----- */
const mode = () => (K.G ? K.G.mode : K.tb ? K.tb.mode : 'ddz');
const nm = (id) => (!id ? T('seatEmpty') : TK.isBot(id) ? (K.tb && K.tb.bots[id]) || '🤖' : S.names[id] || id.slice(0, 6));
const colorOf = (id) => { if (!id) return '#555'; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const avatar = (id) => `<span class="av" style="background:${colorOf(id)}">${TK.isBot(id) ? '🤖' : esc((nm(id) || '?').slice(0, 1).toUpperCase())}</span>`;
async function loadNames() {
  const t = K.tb; if (!t) return;
  const pks = [...new Set([...t.members, ...t.seats.filter((x) => x && !TK.isBot(x))])].filter((pk) => !S.names[pk]);
  if (!pks.length) return;
  try { const r = await dapp.users.info(pks); for (const [pk, v] of Object.entries(r || {})) S.names[pk] = v.name || pk.slice(0, 6); schedule(); } catch (e) { /* names are cosmetic */ }
}
function cardHtml(id, c, cls = '') {
  if (id === null || id === undefined || id < 0) return `<div class="cd back ${cls}"></div>`;
  const k = card(id), red = k.s === 1 || k.s === 3 || k.r === 17, dc = c === undefined ? '' : ` data-c="${c}"`;
  if (k.s === 4) return `<div class="cd jk ${red ? 'red' : ''} ${cls}"${dc}><b>JOKER</b><span class="big">${k.r === 17 ? '★' : '☆'}</span></div>`;
  return `<div class="cd ${red ? 'red' : ''} ${cls}"${dc}><b>${rankTxt(k.r)}</b><i>${SUIT[k.s]}</i><span class="big">${SUIT[k.s]}</span></div>`;
}
const smallCards = (cs) => `<div class="cards" style="--po:${cs.length > 9 ? -0.68 : cs.length > 5 ? -0.62 : -0.56}">${cs.map((c) => cardHtml(K.mine[c], undefined, 'sm')).join('')}</div>`;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function sizeVars() {
  const W = innerWidth || 800, H = innerHeight || 600, cw = Math.round(clamp(Math.min(H * 0.1, W / 7.5), 40, 72));
  if (cw === S.cw) return;
  S.cw = cw;
  document.documentElement.style.setProperty('--cw', cw + 'px');
  document.documentElement.style.setProperty('--sw', Math.round(clamp(cw * 0.78, 32, 54)) + 'px');
}
const lvTxt = (r) => rankTxt(r);
const trumpTxt = (G) => (G.trump === 4 ? T('nt') : SUIT[G.trump]) + lvTxt(G.rank);

function myHand() {
  const G = K.G, me = tk.mySeat(); if (!G || me < 0) return [];
  let cs = G.hands[me].slice();
  if (G.mode !== 'ddz' && G.mode !== 'gd' && G.ph === 'bury' && G.banker === me) cs = [...cs, ...G.kitty];
  return cs;
}
function sortKey(G, id) {
  if (id === null || id < 0) return -1;
  if (G.mode === 'ddz') return DDZ.val(id) * 10 + card(id).s;
  if (G.mode === 'gd') return (GD.wild(id, G.lv) ? 200 : GD.gv(id, G.lv) * 10) + card(id).s;
  const k = SJ.ctxOf(G), tr = SJ.isTrump(id, k);
  return (tr ? 1000 : (4 - card(id).s) * 100) + SJ.idx(id, k) * 4 + card(id).s / 10;
}
function rel(s, n, me) { const r = (s - (me < 0 ? 0 : me) + n) % n; return n === 3 ? ['b', 'r', 'l'][r] : n === 4 ? ['b', 'r', 't', 'l'][r] : ['b', 'r', 'tr', 'tl', 'l'][r]; }

/* ----- top bar ----- */
function renderTop() {
  const t = K.tb, G = K.G, md = mode();
  let h = `<b>🃏 ${esc(T(md))}</b>`;
  if (t && t.play) h += `<span class="tag">${esc(T('hand', { n: t.play }))}</span>`;
  if (G && G.mode === 'gd') h += `<span class="tag" style="color:#ef5b5b">${T('teamR')} ${lvTxt(G.lvs[0])}</span><span class="tag" style="color:#4ea3ff">${T('teamB')} ${lvTxt(G.lvs[1])}</span><span class="tag ac">${T('level', { l: lvTxt(G.lv) })}</span>`;
  if (G && (G.mode === 'tlj' || G.mode === 'zpy') && G.ph !== 'deal') {
    if (G.ph !== 'decl' || G.declStr) h += `<span class="tag ac">${T('trump')} ${esc(trumpTxt(G))}</span>`;
    else h += `<span class="tag">${T('level', { l: lvTxt(G.rank) })}</span>`;
    if (G.banker >= 0) h += `<span class="tag">🏰 ${esc(nm(K.seats[G.banker]))}</span>`;
    if (G.call) h += `<span class="tag">🤝 ${esc(T('friendCall', { n: G.call.nth, c: SUIT[G.call.s] + rankTxt(G.call.r) }))}${G.friend >= 0 ? ' = ' + esc(nm(K.seats[G.friend])) : ''}</span>`;
    if (G.ph === 'play' || G.ph === 'fin' || G.ph === 'over') h += `<span class="tag ac">${esc(T('defPts', { p: SJ.defPts(G), w: G.C.win }))}</span>`;
  }
  if (G && G.mode === 'ddz' && G.lord >= 0) h += `<span class="tag ac">👑 ${esc(nm(K.seats[G.lord]))} · ${G.best}${lang.startsWith('zh') ? '分' : ''}${G.bombs ? ' · 💣×' + G.bombs : ''}</span>`;
  if (K.info && K.info.bots) h += `<span class="tag">${esc(T('withBots'))}</span>`;
  h += '<span class="grow"></span>';
  if (t && tk.mySeat() < 0 && t.play) h += `<span class="tag">👀 ${esc(T('spectating'))}</span>`;
  if (G && tk.mySeat() >= 0 && K.stage === 'play') h += `<button class="btn sm ${K.auto ? 'pri' : ''}" data-a="auto">🤖 ${esc(K.auto ? T('autoOn') : T('auto'))}</button>`;
  h += `<button class="btn sm" data-a="rules">❔ ${esc(T('rules'))}</button>`;
  $('#top').innerHTML = h;
}

/* ----- table ----- */
function seatStatus(G, s) {
  const md = G.mode, id = K.seats[s];
  const bits = [];
  if (md === 'ddz' && G.lord >= 0) bits.push(s === G.lord ? '👑 ' + T('lord') : T('farmer'));
  if (md === 'gd') { bits.push(`<span style="color:${s % 2 ? '#4ea3ff' : '#ef5b5b'}">●</span>`); const o = G.order.indexOf(s); if (o >= 0) bits.push(['🥇', '🥈', '🥉', '4'][o]); }
  if (md === 'tlj') bits.push(`<span style="color:${s % 2 === (G.banker >= 0 ? G.banker % 2 : 0) ? '#f6b93b' : '#8fa3bf'}">●</span>`);
  if ((md === 'tlj' || md === 'zpy') && s === G.banker) bits.push('🏰');
  if (md === 'zpy' && s === G.friend && s !== G.banker) bits.push('🤝');
  if ((md === 'tlj' || md === 'zpy') && G.pts && G.pts[s]) bits.push(`<span class="timer">${G.pts[s]}</span>`);
  if (K.tb && K.tb.away.includes(id)) bits.push('📴');
  return bits.join(' ');
}
function playsOf(G) {
  const n = G.n, out = Array(n).fill(null);
  if (G.mode === 'tlj' || G.mode === 'zpy') {
    if (G.ph === 'decl') { for (const h of G.hist) if (h.decl) out[h.si] = { cs: h.decl }; else if (h.pass) out[h.si] = { word: T('noDecl') }; return out; }
    const tr = G.trick || (G.ph === 'play' || G.ph === 'fin' || G.ph === 'over' ? G.prevTrick : null);
    if (tr) for (const [si, cs] of tr.plays) out[si] = { cs, win: !G.trick && G.prevTrick === tr && tr.best.si === si };
    return out;
  }
  if (G.mode === 'ddz' && (G.ph === 'bid' || G.ph === 'kitty')) { for (const h of G.hist) if (h.bid !== undefined) out[h.si] = { word: h.bid ? T('bidN', { n: h.bid }) : T('noBid') }; return out; }
  if (G.mode === 'gd' && (G.ph === 'trib' || G.ph === 'ret')) { for (const h of G.hist) if (h.k) out[h.si] = { cs: h.cs, word: T(h.k) }; return out; }
  if (!G.last && G.ph === 'play') return out;
  const recent = G.hist.slice(-n);
  for (const h of recent) if (h.cs) out[h.si] = { cs: h.cs }; else if (h.pass) out[h.si] = { word: T('pass') };
  return out;
}
function renderFelt() {
  const t = K.tb, G = K.G, felt = $('#felt');
  if (!t) { felt.innerHTML = overlayNoTable(); return; }
  const inHand = G && t.play && t.play === K.hand;
  const seats = inHand ? K.seats : t.seats, n = seats.length, me = inHand ? tk.mySeat() : t.seats.indexOf(t.me);
  const turn = inHand && K.stage === 'play' ? ENG.turn(G) : [];
  const tkKey = JSON.stringify(turn) + ':' + K.log.length; if (tkKey !== S.turnKey) { S.turnKey = tkKey; S.turnAt = Date.now(); }
  let h = '';
  const plays = inHand ? playsOf(G) : [], now = Date.now();
  if (S.pHand !== t.play) { S.pHand = t.play; S.pSig = []; S.pAt = []; }
  let lastS = -1;
  for (let s = 0; s < n; s++) {
    const sig = plays[s] ? JSON.stringify(plays[s]) : '';
    if (sig !== (S.pSig[s] || '')) { S.pSig[s] = sig; S.pAt[s] = sig ? now : 0; }
    if (sig && S.pAt[s] && (lastS < 0 || S.pAt[s] > S.pAt[lastS])) lastS = s;
  }
  for (let s = 0; s < n; s++) {
    const id = seats[s], pos = rel(s, n, me);
    const cnt = inHand && G.hands ? G.hands[s].length : null;
    const isT = turn.includes(s);
    const secs = isT ? Math.floor((Date.now() - S.turnAt) / 1000) : 0;
    if (pos !== 'b' || me < 0) {
      h += `<div class="seat p-${pos} ${isT ? 'turn' : ''}"><div class="who">${avatar(id)}<span class="nm">${esc(nm(id))}</span>${cnt !== null ? `<span class="ct">🂠${cnt}</span>` : ''}</div>`;
      h += `<div class="st">${inHand ? seatStatus(G, s) : id ? (TK.isBot(id) || t.ready.includes(id) ? '✅ ' + T('isReady') : '⏳ ' + T('notReady')) : ''}${isT ? ` <span class="timer">⏱${secs}s</span>` : ''}</div></div>`;
    } else if (inHand) h += `<div class="seat p-b ${isT ? 'turn' : ''}" style="bottom:auto;top:calc(100% - 34px)"><div class="st">${seatStatus(G, s)}${isT ? ` <span class="timer">⏱${secs}s</span>` : ''}</div></div>`;
    const p = plays[s];
    const age = p ? now - (S.pAt[s] || 0) : 1e9, fresh = age < 340;
    if (p) h += `<div class="play q-${pos} ${p.win ? 'win' : ''} ${s === lastS && n > 1 ? 'last' : ''} ${fresh ? 'fresh' : ''}"${fresh ? ` style="--ad:-${age}ms"` : ''}>${p.cs ? smallCards(p.cs) : ''}${p.word ? `<div class="word">${esc(p.word)}</div>` : ''}</div>`;
  }
  h += `<div class="center">${centerHtml()}</div>`;
  if (!inHand) h += overlayLobby();
  else if (S.rules) h += overlayRules();
  felt.innerHTML = h;
}
function centerHtml() {
  const G = K.G, t = K.tb; if (!G || !t || !t.play || t.play !== K.hand) return '';
  const n = K.seats.length;
  if (K.stage === 'p1' || K.stage === 'p2') {
    const done = K.D.length - 1 + K.P2.length, by = K.seats[K.next];
    return `<div class="msg">${esc(T('shuffle'))}</div><div class="sub">${esc(T('shuffleBy', { n: nm(by) }))}</div><div class="prog"><i style="width:${Math.round((done / (2 * n)) * 100)}%"></i></div>`;
  }
  if (K.stage === 'audit') return `<div class="msg">${esc(T('audit'))}</div>`;
  if (K.stage === 'void') return `<div class="msg">${esc(T('voided', { w: K.bad }))}</div>`;
  const me = tk.mySeat();
  if (me >= 0 && G.rv.some(([c, to]) => to === me && K.mine[c] === undefined)) return `<div class="msg">${esc(T('keys'))}</div>`;
  const turn = ENG.turn(G), who = turn.length === 1 ? nm(K.seats[turn[0]]) : '';
  let msg = '', sub = '';
  if (G.mode === 'ddz') {
    if (G.ph === 'bid') msg = T('bidding', { n: who });
    if (G.ph === 'kitty' || (G.ph === 'play' && G.lord >= 0)) sub = `<div class="sub">${T('kitty')}</div>${smallCards(G.kitty)}`;
  } else if (G.mode === 'gd') {
    if (G.ph === 'trib' || G.ph === 'ret') msg = T('tribWait');
    if (G.trib && G.trib.resisted && G.hist.length < 8) msg = T('resisted');
  } else {
    if (G.ph === 'decl') msg = T('declHint');
    if (G.ph === 'fin' || G.ph === 'over') sub = `<div class="sub">${T('kitty')}</div>${smallCards(G.buried)}`;
  }
  if (!msg && turn.length && G.ph !== 'over') msg = turn.includes(me) ? T('yourTurn') : T('waitFor', { n: who });
  if (K.bad) sub += `<div class="sub" style="color:#ffb3b3">${esc(T('hostBad', { e: K.bad }))}</div>`;
  if (t.away.length) sub += `<div class="sub" style="color:#ffd08a">📴 ${esc(T('away'))}</div>`;
  return `<div class="msg">${esc(msg)}</div>${sub}`;
}
function overlayNoTable() {
  const modes = ['ddz', 'gd', 'tlj', 'zpy'];
  return `<div class="ov"><div class="box"><h3>🃏 ${esc(T('noTable'))}</h3><div class="small muted" style="margin-bottom:10px">${esc(T('noTableSub'))}</div>
    ${modes.map((m) => `<div class="mode ${S.createMode === m ? 'on' : ''}" data-a="cmode" data-m="${m}"><b>${esc(T(m))}</b><span class="small muted">${MODES[m] === SJ ? SJ.CFG[m].n : m === 'ddz' ? 3 : 4} ${lang.startsWith('zh') ? '人' : 'players'}</span></div>`).join('')}
    <label class="small" style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="cpub" ${S.pub ? 'checked' : ''}> ${esc(T('public'))}</label>
    <div class="row" style="justify-content:flex-start"><button class="btn pri" data-a="create">${esc(T('create'))}</button></div></div></div>`;
}
function overlayLobby() {
  const t = K.tb, me = t.seats.indexOf(t.me), G = K.G;
  let h = '<div class="ov"><div class="box">';
  const last = t.rounds.length ? t.rounds[t.rounds.length - 1] : null;
  if (K.result && K.hand && last && last.n === K.hand && G) h += resultHtml(last);
  else if (S.rules) return overlayRules();
  h += `<h3>${esc(T(t.mode))} · ${esc(T('lobby'))}</h3><div class="small muted">${esc(T('lobbySub'))}</div><table>`;
  t.seats.forEach((id, i) => { h += `<tr><td>${i + 1}</td><td>${id ? avatar(id) + ' ' + esc(nm(id)) : `<span class="muted">${esc(T('seatEmpty'))}</span>`}</td><td>${id ? (TK.isBot(id) ? '🤖 ' + T('bot') : t.ready.includes(id) ? '✅ ' + T('isReady') : '⏳ ' + T('notReady')) : me < 0 ? `<button class="btn sm" data-a="sit" data-s="${i}">${esc(T('sit'))}</button>` : ''}</td><td class="num">${t.scores[id] ?? ''}</td></tr>`; });
  h += '</table>';
  if (me >= 0) h += `<div class="row">${t.ready.includes(t.me) ? `<button class="btn" data-a="ready" data-on="0">${esc(T('unready'))}</button>` : `<button class="btn pri" data-a="ready" data-on="1">${esc(K.result ? T('nextHand') : T('ready'))}</button>`}</div>`;
  return h + '</div></div>';
}
function resultHtml(round) {
  const G = K.G, r = K.result, t = K.tb;
  let h = `<h3>${esc(T('result'))} · ${esc(r.sum || '')}</h3>`;
  const v = K.verified;
  const vt = r.void ? T('voided', { w: r.sum }) : v === true ? T('verified') : v === 'run' ? T('verifying') : v === false ? T('cheat', { n: K.cheat.who >= 0 ? nm(K.seats[K.cheat.who]) : '?', w: K.cheat.why }) : T('partial');
  h += `<div class="small ${v === true ? 'pos' : v === false ? 'neg' : 'muted'}">${esc(vt)}</div>`;
  if (round) h += `<div class="small muted">${esc(T('agreed', { a: round.ok.length, b: round.players.filter((x) => !TK.isBot(x)).length }))}${round.bot ? ' · ' + esc(T('withBots')) : ''}</div>`;
  if (K.forged) h += `<div class="small neg">${esc(T('forged'))}</div>`;
  h += `<table><tr><th></th><th class="num">${esc(T('delta'))}</th><th class="num">${esc(T('total'))}</th><th>${esc(T('leftCards'))}</th></tr>`;
  K.seats.forEach((id, s) => {
    const d = r.d[s] | 0, left = G.hands[s] || [];
    const cards = K.full ? `<div class="cards" style="justify-content:flex-start">${left.slice().sort((a, b) => sortKey(G, K.full[b]) - sortKey(G, K.full[a])).map((c) => cardHtml(K.full[c], undefined, 'sm')).join('')}</div>` : left.length ? '🂠' + left.length : T('none');
    h += `<tr><td>${avatar(id)} ${esc(nm(id))}</td><td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td><td class="num">${t.scores[id] ?? 0}</td><td style="--sw:22px">${cards}</td></tr>`;
  });
  return h + '</table><hr style="border:0;border-top:1px solid var(--line,#2a2e38);margin:12px 0">';
}
function overlayRules() { const md = mode(); return `<div class="ov" data-a="rules"><div class="box"><h3>❔ ${esc(T(md))}</h3><div class="rules">${T('r_' + md)}</div><div class="row" style="margin-top:12px"><button class="btn" data-a="rules">OK</button></div></div></div>`; }

/* ----- my hand and actions ----- */
function renderHand() {
  const G = K.G, el = $('#hand'), t = K.tb;
  if (!G || !t || t.play !== K.hand || tk.mySeat() < 0) { el.innerHTML = ''; S.sel.clear(); return; }
  const cs = myHand().filter((c) => K.mine[c] !== undefined && K.mine[c] >= 0);
  for (const c of [...S.sel]) if (!cs.includes(c)) S.sel.delete(c);
  cs.sort((a, b) => sortKey(G, K.mine[b]) - sortKey(G, K.mine[a]));
  /* on a narrow screen a long hand goes on two rows, so each card keeps a tappable strip */
  const W = el.clientWidth || 800, cw = S.cw || 46, step = (n) => (n > 1 ? (W - 24 - cw) / (n - 1) : cw);
  const rows = cs.length > 12 && step(cs.length) < cw * 0.5 ? [cs.slice(0, Math.ceil(cs.length / 2)), cs.slice(Math.ceil(cs.length / 2))] : [cs];
  const ov = Math.min(-cw * 0.42, rows[0].length > 1 ? step(rows[0].length) - cw : 0);
  el.style.setProperty('--cw', cw + 'px'); el.style.setProperty('--ov', ov + 'px'); el.classList.toggle('two', rows.length > 1);
  el.innerHTML = rows.map((r) => `<div class="hrow">${r.map((c) => {
    const id = K.mine[c];
    let cls = S.sel.has(c) ? 'sel' : '';
    if (G.mode === 'gd' && GD.wild(id, G.lv)) cls += ' wild';
    if ((G.mode === 'tlj' || G.mode === 'zpy') && G.ph !== 'decl' && SJ.isTrump(id, SJ.ctxOf(G))) cls += ' tr';
    if (S.newCs.has(c)) cls += ' new';
    return cardHtml(id, c, cls);
  }).join('')}</div>`).join('');
}
const selIds = () => [...S.sel].map((c) => K.mine[c]);
function actions() {
  const G = K.G, t = K.tb, me = tk.mySeat(), out = { btns: [], hint: '' };
  if (!G || !t || t.play !== K.hand || me < 0 || K.stage !== 'play') return out;
  if (G.rv.some(([c, to]) => (to === me || to === -1) && K.mine[c] === undefined)) return out;
  const turn = ENG.turn(G); if (!turn.includes(me)) return out;
  const busy = K.unacked.size > 0, sel = [...S.sel], ids = selIds();
  const B = (label, a, opt = {}) => out.btns.push({ label, a, ...opt, dis: opt.dis || busy });
  if (G.mode === 'ddz') {
    if (G.ph === 'bid') { B(T('noBid'), { k: 'bid', v: 0 }); for (let v = 1; v <= 3; v++) B(T('bidN', { n: v }), { k: 'bid', v }, { dis: v <= G.best, pri: true }); return out; }
    if (G.ph !== 'play') return out;
    const lead = !G.last || G.last.si === me, ty = ids.length ? DDZ.type(ids.map(DDZ.val)) : null;
    const ok = ty && (lead || DDZ.beats(ty, G.last.ty));
    if (!lead) B(T('pass'), { k: 'pass' });
    B(T('hint'), null, { hint: true });
    B(T('play') + (ty ? ' · ' + T('t_' + ty.t) : ''), ok ? { k: 'play', cs: sel } : null, { dis: !ok, pri: true });
    if (ids.length && !ty) out.hint = T('badCombo'); else if (ids.length && !ok) out.hint = T('tooSmall');
    return out;
  }
  if (G.mode === 'gd') {
    if (G.ph === 'trib') {
      out.hint = T('tribHint');
      const bj = myHand().filter((c) => K.mine[c] !== null && card(K.mine[c]).r === 17);
      if (bj.length && !G.trib.must.includes(me)) B(T('resist') + ' ★×' + bj.length, { k: 'resist', cs: bj });
      B(T('trib'), sel.length === 1 ? { k: 'trib', cs: sel } : null, { dis: sel.length !== 1, pri: true });
      return out;
    }
    if (G.ph === 'ret') { out.hint = T('retHint'); const ok = sel.length === 1 && card(ids[0]).r <= 10 && card(ids[0]).s < 4 && !GD.wild(ids[0], G.lv); B(T('ret'), ok ? { k: 'ret', cs: sel } : null, { dis: !ok, pri: true }); return out; }
    if (G.ph !== 'play') return out;
    const lead = !G.last, ts = ids.length ? GD.types(ids, G.lv).filter((x) => lead || GD.beats(x, G.last.ty)) : [];
    if (!lead) B(T('pass'), { k: 'pass' });
    B(T('hint'), null, { hint: true });
    if (ts.length <= 1) B(T('play') + (ts[0] ? ' · ' + T('t_' + ts[0].t) : ''), ts[0] ? { k: 'play', cs: sel, as: ts[0] } : null, { dis: !ts.length, pri: true });
    else { out.hint = T('pickOne'); for (const x of ts.sort((a, b) => GD.power(a) - GD.power(b) || a.v - b.v)) B(T('t_' + x.t) + ' ' + (x.t === 'jj' ? '' : x.v > 14 ? lvTxt(G.lv) : rankTxt(x.v)), { k: 'play', cs: sel, as: x }, { pri: true }); }
    if (ids.length && !ts.length) out.hint = GD.types(ids, G.lv).length ? T('tooSmall') : T('badCombo');
    return out;
  }
  const k = SJ.ctxOf(G);
  if (G.ph === 'decl') {
    out.hint = T('declHint');
    B(T('noDecl'), { k: 'pass' });
    const hand = myHand().map((c) => [c, K.mine[c]]).filter((x) => x[1] !== null);
    const g = new Map(); for (const [c, i] of hand) { const cc = card(i); if (cc.s === 4 || cc.r === G.rank) { const key = i % 54; if (!g.has(key)) g.set(key, []); g.get(key).push(c); } }
    for (const [key, cs] of g) {
      const cc = card(key);
      if (cc.s === 4) { if (cs.length >= 2 && (cc.r === 17 ? 4 : 3) > G.declStr) B(T('decl') + ' ' + (cc.r === 17 ? '★★' : '☆☆') + ' ' + T('nt'), { k: 'decl', cs: cs.slice(0, 2) }, { pri: true }); continue; }
      if (G.declStr < 1) B(T('decl') + ' ' + SUIT[cc.s] + lvTxt(cc.r), { k: 'decl', cs: [cs[0]] }, { pri: true });
      if (cs.length >= 2 && G.declStr < 2) B(T('decl') + ' ' + SUIT[cc.s] + lvTxt(cc.r) + '×2', { k: 'decl', cs: cs.slice(0, 2) }, { pri: true });
    }
    return out;
  }
  if (G.ph === 'bury') { out.hint = T('buryHint', { n: G.C.kitty }) + ` (${sel.length}/${G.C.kitty})`; B(T('bury'), sel.length === G.C.kitty ? { k: 'bury', bs: sel } : null, { dis: sel.length !== G.C.kitty, pri: true }); return out; }
  if (G.ph === 'call') { out.hint = T('callHint'); out.call = true; B(T('call'), { k: 'call', card: { s: S.callS, r: S.callR }, nth: S.callN }, { pri: true }); return out; }
  if (G.ph !== 'play') return out;
  B(T('hint'), null, { hint: true });
  let ok = false;
  if (!G.trick) { const sh = ids.length ? SJ.shape(ids, k) : null; ok = !!sh; if (ids.length && !sh) out.hint = T('badCombo') + ' · ' + T('single') + '/' + T('pair') + '/' + T('tractor'); }
  else {
    const hand = myHand().map((c) => K.mine[c]);
    ok = ids.length === G.trick.n && SJ.followOk(hand, { n: G.trick.n, sh: G.trick.sh }, ids, k);
    out.hint = ids.length !== G.trick.n ? T('count', { n: G.trick.n }) : ok ? '' : T('follow');
  }
  B(T('play'), ok ? { k: 'play', cs: sel } : null, { dis: !ok, pri: true });
  return out;
}
function hintCands() {
  const G = K.G, me = tk.mySeat(), X = tk.X;
  if (G.mode === 'ddz') { const lead = !G.last || G.last.si === me; return DDZ.cands(G.hands[me], X).filter((c) => lead || DDZ.beats(c.ty, G.last.ty)).sort((a, b) => (a.ty.t === 'bomb' || a.ty.t === 'rocket') - (b.ty.t === 'bomb' || b.ty.t === 'rocket') || a.ty.v - b.ty.v).map((c) => c.cs); }
  if (G.mode === 'gd') { const ids = G.hands[me].map((c) => [c, X.mine(c)]).filter((x) => x[1] !== null); return GD.cands(ids, G.lv).filter((c) => !G.last || GD.beats(c.ty, G.last.ty)).sort((a, b) => GD.power(a.ty) - GD.power(b.ty) || a.w - b.w || a.ty.v - b.ty.v).map((c) => c.cs); }
  const a = SJ.bot(G, me, X); return a && a.cs ? [a.cs] : [];
}
function renderBar() {
  const o = actions(), bar = $('#bar');
  S.acts = o.btns;
  let h = '';
  if (o.call) {
    h += `<select id="callS">${[0, 1, 2, 3].map((s) => `<option value="${s}" ${S.callS === s ? 'selected' : ''}>${SUIT[s]}</option>`).join('')}</select>`;
    h += `<select id="callR">${[14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2].map((r) => `<option value="${r}" ${S.callR === r ? 'selected' : ''}>${rankTxt(r)}</option>`).join('')}</select>`;
    h += `<select id="callN">${[1, 2, 3].map((n) => `<option value="${n}" ${S.callN === n ? 'selected' : ''}>${esc(T('nth', { n }))}</option>`).join('')}</select>`;
  }
  h += o.btns.map((b, i) => `<button class="btn ${b.pri ? 'pri' : ''}" data-a="act" data-i="${i}" ${b.dis && !b.hint ? 'disabled' : ''}>${esc(b.label)}</button>`).join('');
  bar.innerHTML = h;
  $('#hint').textContent = o.hint || '';
}
function render() {
  try { sizeVars(); renderTop(); renderFelt(); renderHand(); renderBar(); } catch (e) { console.error(e); }
  if (K.lastErr && K.lastErr !== S.lastErr) { S.lastErr = K.lastErr; toast(T('rej', { e: K.lastErr })); setTimeout(() => { if (K.lastErr === S.lastErr) K.lastErr = ''; S.lastErr = ''; }, 3000); }
  loadNames();
}

document.addEventListener('click', (e) => {
  const c = e.target.closest('#hand .cd[data-c]');
  if (c) { const p = +c.dataset.c; if (S.sel.has(p)) S.sel.delete(p); else { if (K.G && ((K.G.mode === 'gd' && (K.G.ph === 'trib' || K.G.ph === 'ret')))) S.sel.clear(); S.sel.add(p); } S.newCs.clear(); render(); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'act') {
    const x = S.acts && S.acts[+b.dataset.i]; if (!x) return;
    if (x.hint) { const cs = hintCands(); if (!cs.length) { if (K.G.mode !== 'tlj' && K.G.mode !== 'zpy') { S.sel.clear(); render(); toast(T('tooSmall')); } return; } const key = JSON.stringify(cs.map((z) => z.join())); if (key !== S.hintKey) { S.hintKey = key; S.hintI = 0; } S.sel = new Set(cs[S.hintI++ % cs.length]); render(); return; }
    if (!x.a) return;
    if (tk.play(x.a)) { S.sel.clear(); S.hintKey = ''; }
    render(); return;
  }
  if (a === 'auto') { tk.setAuto(!K.auto); return; }
  if (a === 'rules') { if (e.target.closest('.box') && b.classList.contains('ov')) return; S.rules = !S.rules; render(); return; }
  if (a === 'ready') { tk.ready(b.dataset.on === '1').catch((err) => toast(err.message)); return; }
  if (a === 'sit') { tk.sit(+b.dataset.s).catch((err) => toast(err.message)); return; }
  if (a === 'cmode') { S.createMode = b.dataset.m; render(); return; }
  if (a === 'create') { S.pub = $('#cpub') ? $('#cpub').checked : true; dapp.table.create({ mode: S.createMode, name: '', vis: S.pub }).catch((err) => toast(err.message)); return; }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'callS') S.callS = +e.target.value;
  if (e.target.id === 'callR') S.callR = +e.target.value;
  if (e.target.id === 'callN') S.callN = +e.target.value;
});
addEventListener('resize', schedule);
setInterval(() => { if (K.G && K.stage === 'play') schedule(); }, 1000);
addEventListener('resize', schedule);

/* cards received mid-hand (landlord kitty, tribute, banker kitty) glow until the next click */
let lastHandSet = '';
dapp.on('table', schedule);
setInterval(() => {
  const G = K.G, me = tk.mySeat(); if (!G || me < 0) { lastHandSet = ''; return; }
  const now = myHand().filter((c) => K.mine[c] !== undefined).sort((a, b) => a - b).join();
  if (lastHandSet && now !== lastHandSet) { const prev = new Set(lastHandSet.split(',').map(Number)); for (const c of now.split(',').map(Number)) if (!prev.has(c)) S.newCs.add(c); }
  lastHandSet = now;
}, 500);

dapp.ready().then((info) => {
  const l = info.locale || 'en';
  lang = TXT[l] ? l : l.startsWith('zh') ? (/TW|HK|Hant/i.test(l) ? 'zh-TW' : 'zh-CN') : 'en';
  if (info.me && !S.names[info.me]) S.names[info.me] = info.name || '';
  render();
});
