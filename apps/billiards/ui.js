/* ----- billiards UI: canvas table, aiming, shot replay ----- */
const TXT = {
  'zh-CN': {
    title: '台球', cn8: '中式八球', hand: '第 {n} 局', shot: '第 {n} 杆', spectating: '旁观中', auto: '托管', autoOn: '托管中 · 点击取消', rules: '规则',
    shuffle: '🔐 心理扑克洗牌中', shuffleBy: '{n} 正在加密洗牌', keys: '🔑 摆球中，等待解密密钥…', audit: '🔍 全员核验中…', waitFor: '等待 {n} 击球', rolling: '球在滚动…',
    shoot: '出杆', power: '力度', spin: '杆法', spinTip: '点击设置高杆 / 低杆 / 左右塞，双击复位',
    aimHint: '在台面上拖动瞄准 · ←→ 微调（Shift 加大）· ↑↓ 力度 · 回车出杆', bihHint: '自由球：拖动母球摆到任意位置，再瞄准出杆', brkHint: '开球：母球可在开球线后拖动摆放', callHint: '打黑八：先点击一个袋口指定落袋', called: '已指定袋口，瞄准后出杆',
    callFirst: '请先点击一个袋口', badPlace: '母球不能放在这里',
    solids: '全色 1–7', stripes: '花色 9–15', open: '未分组', onEight: '打黑八', bih: '✋ 自由球', breaking: '开球',
    f_scratch: '母球落袋', f_miss: '没有碰到任何球', f_wrong: '先碰到的不是目标球', f_rail: '碰球后没有球进袋或碰库', f_brk: '开球不合法（未进球且碰库球少于 4 颗）',
    foul: '犯规：{w} · {n} 获得自由球', takes: '{n} 打{g}', potted: '{n} 打进 {b}', cont: '{n} 继续击球', next: '轮到 {n}', respot: '黑八开球进袋，放回置球点', g0: '全色', g1: '花色',
    e_pot8: '{w} 打进黑八，获胜！', e_early8: '{l} 提前打进黑八，判负', e_foul8: '{l} 打黑八时犯规，判负', e_pocket8: '{l} 的黑八进错袋口，判负', e_cap: '200 杆未分胜负，平局',
    ready: '准备', unready: '取消准备', sit: '坐下', nextHand: '准备下一局',
    noTable: '还没有加入房间', noTableSub: '在这里直接开一桌，或回游戏大厅浏览公开房间、输入邀请码。', create: '开一桌', public: '公开到游戏广场',
    lobby: '等待开局', lobbySub: '两人坐下并准备后自动开始。房主可在右侧「房间」面板为空位加机器人。', seatEmpty: '空位', isReady: '已准备', notReady: '未准备', bot: '机器人',
    result: '本局结果', delta: '本局', total: '房间积分', group: '分组', remain: '剩余', drawGame: '平局',
    verified: '✔ 核验通过：摆球和每一杆都经全员复算', verifying: '🔍 核验中…', partial: '⚠ 有玩家未提交核验密钥，本局结果只由房主记录', cheat: '✖ 发现违规：{n}（{w}），本局作废', voided: '本局作废（{w}）',
    agreed: '{a}/{b} 名玩家的客户端确认了这个结果', withBots: '含机器人 · 仅供娱乐', hostBad: '⚠ 收到房主的非法记录：{e}', away: '有玩家掉线，超过一分钟本局作废', rej: '操作被拒绝：{e}', forged: '⚠ 房主转发了你没有发出的操作，本局不予确认',
    r: '<b>2 人</b>，15 颗目标球：1–7 号为全色，9–15 号为花色，8 号是黑八。摆球顺序由心理扑克洗牌决定：黑八在中间，两个后角一全一花。<br><b>开球</b>：母球放在开球线后。合法开球须进球或至少 4 颗目标球碰库，否则犯规；开球打进黑八会放回置球点。<br><b>分组</b>：开球后为开放球局，之后第一杆合法进球时，按第一颗进袋的球分全色或花色。<br>打进己方球可继续击球，否则换人。<br><b>犯规</b>：母球落袋、没碰到球、先碰到的不是己方球（开放局时先碰黑八也算）、碰球后没有球进袋也没有球碰库。犯规后对方获得自由球，可把母球摆在台面任意位置。<br><b>黑八</b>：己方球清完后打黑八，须先点击指定袋口；把黑八打进指定袋口且不犯规即获胜。提前打进黑八、黑八进错袋或打黑八时犯规均判负。<br>200 杆未分胜负判平局。<br><b>操作</b>：在台面上拖动瞄准，滑块调力度，左下小球设置杆法（高杆/低杆/左右塞），点「出杆」。',
  },
  en: {
    title: 'Billiards', cn8: 'Chinese 8-Ball', hand: 'Hand {n}', shot: 'Shot {n}', spectating: 'spectating', auto: 'Autoplay', autoOn: 'Autoplay on · tap to stop', rules: 'Rules',
    shuffle: '🔐 Mental-poker shuffle', shuffleBy: '{n} is encrypting and shuffling', keys: '🔑 Racking — waiting for the decryption keys…', audit: '🔍 Everyone is auditing the hand…', waitFor: 'Waiting for {n} to shoot', rolling: 'Balls rolling…',
    shoot: 'Shoot', power: 'Power', spin: 'Spin', spinTip: 'Click to set follow / draw / side; double-click to reset',
    aimHint: 'Drag on the table to aim · ←→ fine-tune (Shift: more) · ↑↓ power · Enter to shoot', bihHint: 'Ball in hand: drag the cue ball anywhere, then aim and shoot', brkHint: 'Break: drag the cue ball anywhere behind the head string', callHint: 'On the 8: tap a pocket to call it first', called: 'Pocket called — aim and shoot',
    callFirst: 'Tap a pocket to call it first', badPlace: 'The cue ball cannot go there',
    solids: 'Solids 1–7', stripes: 'Stripes 9–15', open: 'Open table', onEight: 'On the 8', bih: '✋ Ball in hand', breaking: 'Break',
    f_scratch: 'scratch', f_miss: 'no ball hit', f_wrong: 'wrong ball hit first', f_rail: 'no ball pocketed or reached a cushion', f_brk: 'illegal break (nothing potted, fewer than 4 balls to a cushion)',
    foul: 'Foul: {w} · {n} has ball in hand', takes: '{n} takes {g}', potted: '{n} pots {b}', cont: '{n} shoots again', next: '{n} to shoot', respot: '8 potted on the break — re-spotted', g0: 'solids', g1: 'stripes',
    e_pot8: '{w} sinks the 8 and wins!', e_early8: '{l} potted the 8 too early and loses', e_foul8: '{l} fouled on the 8 and loses', e_pocket8: '{l} potted the 8 in the wrong pocket and loses', e_cap: '200 shots without a winner — draw',
    ready: 'Ready', unready: 'Not ready', sit: 'Sit', nextHand: 'Ready for next hand',
    noTable: 'You are not in a room', noTableSub: 'Open a table here, or browse public rooms in the Game Hall.', create: 'Open a table', public: 'List in the game plaza',
    lobby: 'Waiting to start', lobbySub: 'Starts when both seats are taken and ready. The host can add a bot in the Room panel.', seatEmpty: 'empty', isReady: 'ready', notReady: 'not ready', bot: 'bot',
    result: 'Result', delta: 'This hand', total: 'Room score', group: 'Group', remain: 'Left', drawGame: 'Draw',
    verified: '✔ Audited: the rack and every shot re-simulated by all players', verifying: '🔍 Auditing…', partial: '⚠ Some players did not publish audit keys; only the host recorded this result', cheat: '✖ Rule breach by {n} ({w}); hand void', voided: 'Hand void ({w})',
    agreed: '{a}/{b} players’ clients confirmed this result', withBots: 'with bots · for fun only', hostBad: '⚠ Invalid record from the host: {e}', away: 'A player dropped; the hand is void after one minute', rej: 'Move refused: {e}', forged: '⚠ The host relayed a move in your name that you did not make; not confirming',
    r: '<b>2 players</b>, 15 object balls: 1–7 are solids, 9–15 stripes, the 8 is black. The rack order comes from a mental-poker shuffle: the 8 in the middle, one solid and one stripe in the back corners.<br><b>Break</b> from behind the head string. A legal break pots a ball or drives at least 4 balls to a cushion, otherwise it is a foul. An 8 potted on the break is re-spotted.<br><b>Groups</b>: the table is open after the break; the first legal shot that pots a ball gives the shooter the group of the first ball potted.<br>Pot one of your balls to keep shooting.<br><b>Fouls</b>: scratch, no ball hit, wrong ball hit first (the 8 on an open table too), or no ball pocketed and none reaching a cushion after contact. The opponent then has ball in hand anywhere.<br><b>The 8</b>: once your group is cleared, tap a pocket to call it and sink the 8 there without a foul to win. Potting it early, in the wrong pocket or with a foul loses.<br>200 shots without a winner is a draw.<br><b>Controls</b>: drag on the table to aim, set power with the slider and spin with the small ball, then Shoot.',
  },
};
TXT['zh-TW'] = (() => {
  const m = '扑撲摆擺钥鑰验驗轮輪击擊滚滾动動杆桿设設双雙复復调調键鍵车車线線组組规規没沒进進库庫颗顆获獲继繼续續换換点點负負错錯胜勝准準备備观觀机機积積结結经經员員这這个個们們确確认認乐樂娱娛仅僅断斷时時废廢违違现現发發门門开開场場广廣览覽厅廳请請输輸码碼为為让讓与與后後两兩对對间間实實际際种種将將应應该該当當会會说說则則给給过過从從选選择擇满滿数數单單张張并並边邊离離远遠无無须須号號么麼长長袋袋侧側块塊钮鈕处處区區内內记記录錄谁誰脚腳频頻幅幅帧幀戏戲态態';
  const map = new Map(); for (let i = 0; i < m.length; i += 2) map.set(m[i], m[i + 1]);
  const o = {}; for (const [k, v] of Object.entries(TXT['zh-CN'])) o[k] = v.replace(/./g, (c) => map.get(c) || c);
  o.title = '撞球';
  return o;
})();
let lang = 'zh-CN';
const T = (k, v) => { const s = (TXT[lang] || TXT.en)[k] ?? TXT.en[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const S = { names: {}, rules: false, turnKey: '', turnAt: 0, toastT: 0, lastErr: '', aim: [1, 0], pow: 40, sp: 0, se: 0, place: null, pk: -1, drag: '', hand: -1, shownN: 0, anim: null, animEnd: 0, bannerT: 0, prepKey: '', L: null };
const COLORS = ['#f6b93b', '#4ea3ff', '#3ecf8e', '#ef5b5b', '#a77bff', '#2ec8c8', '#f0883e', '#e86fb5'];
const BC = ['#f4f1e8', '#f2c014', '#1d4fd1', '#d7263d', '#5b2a86', '#f07a12', '#13874b', '#8a1f15', '#111111'];
const ballColor = (b) => BC[b > 8 ? b - 8 : b];
const { W, H, R, KX, FX, FY, PK } = POOL;
function toast(m) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.style.display = ''; clearTimeout(S.toastT); S.toastT = setTimeout(() => { el.style.display = 'none'; }, 2600); }

/* bots wait until the shot they answer has finished rolling on the host's screen */
const pendingMs = () => { const G = K.G; if (!G) return 0; let ms = 0; for (const h of G.hist) if (h.n > S.shownN) ms += h.t; if (S.anim) ms -= performance.now() - S.anim.t0; return Math.max(0, Math.min(20000, ms)); };
/* my own autoplay waits until the previous shot has been shown (unless the tab is hidden) */
const hold = (G, si) => (K.seats[si] === K.me && document.visibilityState === 'visible' && (pending() || performance.now() - S.animEnd < 600) ? 250 : 0);
const tk = TK.create({ engine: POOL, onChange: () => schedule(), turnMs: 60000, names: S.names, hold, botDelay: () => 900 + pendingMs() });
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
const miniBall = (b) => { const c = ballColor(b); return `<span class="mb" style="background:${b > 8 ? `linear-gradient(#f4f1e8 0 24%,${c} 24% 76%,#f4f1e8 76%)` : c}"><i>${b}</i></span>`; };

/* ----- state helpers ----- */
const inHand = () => { const G = K.G, t = K.tb; return !!(G && t && t.play && t.play === K.hand); };
const balls = () => (K.G ? POOL.ballsOf(K.G, tk.X) : null);
const pending = () => !!S.anim || !!(K.G && K.G.hist.some((h) => h.n > S.shownN));
function canAct() {
  const G = K.G, me = tk.mySeat();
  if (!inHand() || K.stage !== 'play' || me < 0 || G.ph !== 'play' || G.cur !== me || pending() || K.unacked.size) return false;
  return !!balls() && !G.rv.some(([c]) => K.mine[c] === undefined);
}
const cuePos = () => (K.G && K.G.bih && S.place ? S.place : (balls() || [])[0] || null);
const dist = (a, b) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
const unit = (x, y) => { const l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; };
function freeSpot(bs, kitchen, near) {
  let best = null, bd = Infinity;
  for (let x = R; x <= (kitchen ? KX : W - R); x += 2.5) for (let y = R; y <= H - R; y += 2.5) {
    if (!POOL.validPlace(bs, x, y, kitchen)) continue;
    const d = dist([x, y], near); if (d < bd) { bd = d; best = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; }
  }
  return best;
}
/* new turn for me: put the cue ball somewhere sensible and aim at the nearest legal ball */
function prepTurn() {
  const G = K.G, me = tk.mySeat(), key = K.hand + ':' + G.shots + ':' + G.cur;
  if (S.prepKey === key) return;
  S.prepKey = key; S.pk = -1;
  const bs = balls();
  S.place = null;
  if (G.bih) {
    const kitchen = G.bih === 1, c = bs[0];
    S.place = c && POOL.validPlace(bs, c[0], c[1], kitchen) ? [Math.round(c[0] * 10) / 10, Math.round(c[1] * 10) / 10] : freeSpot(bs, kitchen, kitchen ? [52, FY] : [KX, FY]);
  }
  const c = cuePos(); if (!c) return;
  const tg = POOL.targets(G, me, bs).sort((a, b) => dist(bs[a], c) - dist(bs[b], c));
  const to = G.brk ? [FX, FY] : tg.length ? bs[tg[0]] : [W / 2, H / 2];
  S.aim = unit(to[0] - c[0], to[1] - c[1]);
}

/* ----- shot replay ----- */
function animSync() {
  const G = K.G;
  if (!G) { S.anim = null; return; }
  if (S.hand !== K.hand) { S.hand = K.hand; S.shownN = G.hist.length ? G.hist[G.hist.length - 1].n : 0; S.anim = null; }
  if (S.anim) return;
  const pend = G.hist.filter((h) => h.n > S.shownN);
  if (!pend.length) return;
  const h = pend.length > 2 ? pend[pend.length - 1] : pend[0], frames = [];
  POOL.sim(h.b, h.a, (x, y, on) => { const f = new Float32Array(32); for (let i = 0; i < 16; i++) { f[2 * i] = on[i] ? x[i] : NaN; f[2 * i + 1] = y[i]; } frames.push(f); });
  S.anim = { h, frames, t0: performance.now() };
}
function frameBalls() {
  for (let k = 0; k < 6; k++) {
    animSync();
    if (!S.anim) return null;
    const i = Math.floor((performance.now() - S.anim.t0) / (POOL.FR * POOL.DT * 1000));
    const fr = S.anim.frames;
    if (i < fr.length) { const f = fr[i], out = []; for (let b = 0; b < 16; b++) out.push(Number.isNaN(f[2 * b]) ? null : [f[2 * b], f[2 * b + 1]]); return out; }
    const h = S.anim.h; S.anim = null; S.shownN = h.n; S.animEnd = performance.now(); shotBanner(h); schedule();
  }
  return null;
}
function shotBanner(h) {
  const n = (s) => nm(K.seats[s]), el = $('#banner');
  let txt = '', cls = '';
  if (h.e) { const G = K.G, w = G.win; txt = T('e_' + h.e, { w: w && w.s >= 0 ? n(w.s) : '', l: w && w.s >= 0 ? n(1 - w.s) : '' }); cls = w && w.s === tk.mySeat() ? 'good' : 'bad'; }
  else {
    const parts = [];
    const objs = h.p.filter((b) => b > 0);
    if (h.n === 1 && objs.includes(8)) parts.push(T('respot'));
    if (objs.length) parts.push(T('potted', { n: n(h.s), b: objs.join(lang === 'en' ? ', ' : '、') }));
    if (h.g >= 0) parts.push(T('takes', { n: n(h.s), g: T('g' + h.g) }));
    if (h.f) { parts.push(T('foul', { w: T('f_' + h.f), n: n(1 - h.s) })); cls = 'bad'; }
    else if (h.n < 200) { const cont = (K.G.hist.find((x) => x.n === h.n + 1) || { s: K.G.cur }).s === h.s; parts.push(cont ? T('cont', { n: n(h.s) }) : T('next', { n: n(1 - h.s) })); if (objs.length && cont) cls = 'good'; }
    if (h.e === '' && K.G.win && K.G.win.why === 'cap' && h.n >= 200) parts.push(T('e_cap'));
    txt = parts.join(' · ');
  }
  if (!txt) return;
  el.textContent = txt; el.className = 'banner ' + cls; el.style.opacity = '1';
  clearTimeout(S.bannerT); S.bannerT = setTimeout(() => { el.style.opacity = '0'; }, 3800);
}

/* ----- canvas ----- */
const cv = $('#cv'), ctx = cv.getContext('2d'), RW = 12;
function layout() {
  const cw = cv.clientWidth, ch = cv.clientHeight, tw = W + 2 * RW, th = H + 2 * RW, rot = ch > cw * 1.1;
  const sc = Math.max(0.1, rot ? Math.min((cw - 12) / th, (ch - 12) / tw) : Math.min((cw - 12) / tw, (ch - 12) / th));
  const ox = (cw - (rot ? th : tw) * sc) / 2, oy = (ch - (rot ? tw : th) * sc) / 2;
  return { rot, sc, ox, oy, cw, ch };
}
const w2s = (x, y) => { const L = S.L; return L.rot ? [L.ox + (y + RW) * L.sc, L.oy + (W - x + RW) * L.sc] : [L.ox + (x + RW) * L.sc, L.oy + (y + RW) * L.sc]; };
const s2w = (sx, sy) => { const L = S.L; return L.rot ? [W - ((sy - L.oy) / L.sc - RW), (sx - L.ox) / L.sc - RW] : [(sx - L.ox) / L.sc - RW, (sy - L.oy) / L.sc - RW]; };
function rectW(x0, y0, x1, y1) { const a = w2s(x0, y0), b = w2s(x1, y1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; }
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function quad(p0, p1, w0, w1, fill) {
  const [ux, uy] = unit(p1[0] - p0[0], p1[1] - p0[1]), nx = -uy, ny = ux;
  const pts = [[p0[0] + nx * w0 / 2, p0[1] + ny * w0 / 2], [p1[0] + nx * w1 / 2, p1[1] + ny * w1 / 2], [p1[0] - nx * w1 / 2, p1[1] - ny * w1 / 2], [p0[0] - nx * w0 / 2, p0[1] - ny * w0 / 2]].map((p) => w2s(p[0], p[1]));
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
const POCKET_C = [[-1.6, -1.6], [127, -2.6], [255.6, -1.6], [-1.6, 128.6], [127, 129.6], [255.6, 128.6]];
function drawTable() {
  const sc = S.L.sc;
  let [x, y, w, h] = rectW(-RW, -RW, W + RW, H + RW);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rrect(x, y, w, h, 5 * sc);
  const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#7b4a25'); g.addColorStop(0.5, '#5c3417'); g.addColorStop(1, '#43240e');
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  rrect(x + 1.2 * sc, y + 1.2 * sc, w - 2.4 * sc, h - 2.4 * sc, 4 * sc); ctx.strokeStyle = 'rgba(255,220,170,.18)'; ctx.lineWidth = 1; ctx.stroke();
  [x, y, w, h] = rectW(-3.8, -3.8, W + 3.8, H + 3.8); ctx.fillStyle = '#0d6236'; ctx.fillRect(x, y, w, h);
  [x, y, w, h] = rectW(0, 0, W, H);
  const cg = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.65); cg.addColorStop(0, '#23a062'); cg.addColorStop(1, '#14763f');
  ctx.fillStyle = cg; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = Math.max(1, 0.5 * sc); ctx.strokeRect(x, y, w, h);
  /* sights */
  ctx.fillStyle = '#ead9ae';
  const dot = (px, py) => { const p = w2s(px, py); ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.2, 0.8 * sc), 0, 7); ctx.fill(); };
  for (let k = 1; k < 8; k++) if (k !== 4) { dot((W * k) / 8, -RW * 0.55); dot((W * k) / 8, H + RW * 0.55); }
  for (let k = 1; k < 4; k++) { dot(-RW * 0.55, (H * k) / 4); dot(W + RW * 0.55, (H * k) / 4); }
  /* head string and foot spot */
  ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1;
  const a = w2s(KX, 0), b = w2s(KX, H); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; const fs = w2s(FX, FY); ctx.beginPath(); ctx.arc(fs[0], fs[1], Math.max(1.2, 0.6 * sc), 0, 7); ctx.fill();
  /* pockets */
  PK.forEach((_, k) => {
    const c = POCKET_C[k], p = w2s(c[0], c[1]), r = (k === 1 || k === 4 ? 5.2 : 6.2) * sc;
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
    const pg = ctx.createRadialGradient(p[0], p[1], r * 0.2, p[0], p[1], r); pg.addColorStop(0, '#000'); pg.addColorStop(1, '#1b1b1b');
    ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = '#2b1709'; ctx.lineWidth = Math.max(1, 0.7 * sc); ctx.stroke();
  });
}
function ringPocket(k, color, dash) {
  const c = POCKET_C[k], p = w2s(c[0], c[1]), r = (k === 1 || k === 4 ? 7 : 8) * S.L.sc;
  ctx.save(); ctx.setLineDash(dash ? [5, 4] : []); ctx.strokeStyle = color; ctx.lineWidth = dash ? 1.5 : 3; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke(); ctx.restore();
}
function drawBall(b, wx, wy) {
  const [x, y] = w2s(wx, wy), r = R * S.L.sc;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.closePath();
  ctx.fillStyle = b === 0 || b > 8 ? BC[0] : ballColor(b); ctx.fill();
  ctx.clip();
  if (b > 8) { ctx.fillStyle = ballColor(b); ctx.fillRect(x - r, y - r * 0.56, 2 * r, r * 1.12); }
  if (b > 0 && r >= 4) {
    ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 7); ctx.fillStyle = '#fbf8ef'; ctx.fill();
    ctx.fillStyle = '#111'; ctx.font = `700 ${Math.max(6, r * (b > 9 ? 0.62 : 0.72))}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(b), x, y + r * 0.04);
  }
  const sg = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.05, x, y, r * 1.05);
  sg.addColorStop(0, 'rgba(255,255,255,.75)'); sg.addColorStop(0.22, 'rgba(255,255,255,.12)'); sg.addColorStop(0.7, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.42)');
  ctx.fillStyle = sg; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}
/* local preview of the first contact: ghost ball, object line, cue deflection */
function drawAim(bs, c) {
  const sc = S.L.sc, [ux, uy] = S.aim;
  let best = Infinity, hit = -1;
  for (let b = 1; b < 16; b++) {
    const o = bs[b]; if (!o) continue;
    const px = o[0] - c[0], py = o[1] - c[1], pr = px * ux + py * uy; if (pr <= 0) continue;
    const pp = px * px + py * py - pr * pr; if (pp >= 4 * R * R) continue;
    const t = pr - Math.sqrt(4 * R * R - pp); if (t < best) { best = t; hit = b; }
  }
  const tx = ux > 0 ? (W - R - c[0]) / ux : ux < 0 ? (R - c[0]) / ux : Infinity, ty = uy > 0 ? (H - R - c[1]) / uy : uy < 0 ? (R - c[1]) / uy : Infinity, tw = Math.max(0, Math.min(tx, ty));
  const t = Math.min(best, tw), e = [c[0] + ux * t, c[1] + uy * t];
  const line = (p, q, col, w, dash) => { const a = w2s(p[0], p[1]), b = w2s(q[0], q[1]); ctx.save(); ctx.setLineDash(dash || []); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.restore(); };
  line(c, e, 'rgba(255,255,255,.75)', 1.3, [6, 5]);
  if (hit >= 0 && best <= tw) {
    const o = bs[hit], [nx, ny] = unit(o[0] - e[0], o[1] - e[1]), cos = ux * nx + uy * ny;
    const g = w2s(e[0], e[1]); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(g[0], g[1], R * sc, 0, 7); ctx.stroke(); ctx.restore();
    line(o, [o[0] + nx * (12 + 40 * cos), o[1] + ny * (12 + 40 * cos)], 'rgba(255,236,150,.9)', 2);
    const tvx = ux - nx * cos, tvy = uy - ny * cos, tl = Math.sqrt(tvx * tvx + tvy * tvy);
    if (tl > 0.02) line(e, [e[0] + (tvx / tl) * 30 * tl, e[1] + (tvy / tl) * 30 * tl], 'rgba(180,220,255,.7)', 1.3, [3, 4]);
  } else if (tw < Infinity) {
    const rx = tx <= ty ? -ux : ux, ry = tx <= ty ? uy : -uy;
    line(e, [e[0] + rx * 22, e[1] + ry * 22], 'rgba(255,255,255,.35)', 1.2, [3, 5]);
  }
  /* cue stick */
  const pull = 1.5 + (S.pow / 100) * 16, tip = [c[0] - ux * (R + pull), c[1] - uy * (R + pull)], at = (d) => [tip[0] - ux * d, tip[1] - uy * d];
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
  quad(at(0), at(1), 1.15, 1.2, '#3d6fc9');
  quad(at(1), at(3), 1.2, 1.25, '#f3efe2');
  quad(at(3), at(95), 1.25, 2.3, '#e2bf85');
  quad(at(95), at(97), 2.3, 2.35, '#111');
  quad(at(97), at(145), 2.35, 3, '#3a1d0c');
  ctx.restore();
}
function draw() {
  const dpr = window.devicePixelRatio || 1, cw = cv.clientWidth, ch = cv.clientHeight;
  if (!cw || !ch) return;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
  S.L = layout();
  drawTable();
  const G = K.G, fb = G ? frameBalls() : null, act = canAct();
  let bs = fb || (G ? balls() : null);
  if (act) prepTurn();
  if (bs && act && G.bih && S.place) { bs = bs.slice(); bs[0] = S.place; }
  const me = tk.mySeat();
  if (act && G.bih === 1) { const [x, y, w, h] = rectW(0, 0, KX, H); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x, y, w, h); }
  if (act && POOL.onEight(G, me, balls())) for (let k = 0; k < 6; k++) ringPocket(k, k === S.pk ? '#f6b93b' : 'rgba(246,185,59,.6)', k !== S.pk);
  if (S.anim && S.anim.h.a.pk !== undefined) ringPocket(S.anim.h.a.pk, '#f6b93b', false);
  if (bs) {
    const sc = S.L.sc;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    for (let b = 0; b < 16; b++) { const o = bs[b]; if (!o) continue; const p = w2s(o[0] + 0.5, o[1] + 0.7); ctx.beginPath(); ctx.ellipse(p[0], p[1], R * sc * 1.02, R * sc * 0.92, 0, 0, 7); ctx.fill(); }
    for (let b = 15; b >= 0; b--) if (bs[b]) drawBall(b, bs[b][0], bs[b][1]);
    if (act && bs[0]) {
      if (G.bih) { const p = w2s(bs[0][0], bs[0][1]); ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#f6b93b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p[0], p[1], R * sc * 1.9, 0, 7); ctx.stroke(); ctx.restore(); }
      if (S.drag !== 'cue') drawAim(bs, bs[0]);
    }
  }
  if (S.anim) requestAnimationFrame(drawLoop);
}
let drawing = false;
function drawLoop() { drawing = false; draw(); }
function drawSoon() { if (!drawing) { drawing = true; requestAnimationFrame(drawLoop); } }

/* ----- DOM ----- */
function renderTop() {
  const t = K.tb, G = K.G;
  let h = `<b>🎱 ${esc(T('title'))} · ${esc(T('cn8'))}</b>`;
  if (t && t.play) h += `<span class="tag">${esc(T('hand', { n: t.play }))}</span>`;
  if (G && inHand() && G.shots) h += `<span class="tag">${esc(T('shot', { n: pending() ? (S.anim ? S.anim.h.n : S.shownN + 1) : G.shots + (G.ph === 'play' ? 1 : 0) }))}</span>`;
  if (K.info && K.info.bots) h += `<span class="tag">${esc(T('withBots'))}</span>`;
  h += '<span class="grow"></span>';
  if (t && t.play && tk.mySeat() < 0) h += `<span class="tag">👀 ${esc(T('spectating'))}</span>`;
  if (G && tk.mySeat() >= 0 && K.stage === 'play') h += `<button class="btn sm ${K.auto ? 'pri' : ''}" data-a="auto">🤖 ${esc(K.auto ? T('autoOn') : T('auto'))}</button>`;
  h += `<button class="btn sm" data-a="rules">❔ ${esc(T('rules'))}</button>`;
  $('#top').innerHTML = h;
}
function renderPlayers() {
  const t = K.tb, G = K.G, el = $('#pl');
  if (!t) { el.innerHTML = ''; return; }
  const live = inHand() || !!(G && K.seats.length && pending()), seats = live ? K.seats : t.seats, me = seats.indexOf(t.me);
  const order = me === 1 ? [1, 0] : [0, 1];
  const bs = live ? (S.anim ? S.anim.h.b : balls()) : null;
  const turn = !live ? -1 : S.anim ? S.anim.h.s : K.stage === 'play' && G.ph === 'play' ? G.cur : -1;
  const key = turn + ':' + (G ? G.shots : 0) + ':' + K.hand; if (key !== S.turnKey) { S.turnKey = key; S.turnAt = Date.now(); }
  const card = (s) => {
    const id = seats[s]; if (id === undefined) return '';
    let info = '';
    if (live && bs) {
      const g = G.grp[s];
      if (G.brk) info = s === G.cur ? `<span class="gl">${esc(T('breaking'))}</span>` : '';
      else if (g < 0) info = `<span class="gl">${esc(T('open'))}</span>`;
      else {
        const left = []; for (let b = g ? 9 : 1; b <= (g ? 15 : 7); b++) if (bs[b]) left.push(b);
        info = left.length ? `<span class="gl">${esc(T(g ? 'stripes' : 'solids'))}</span><span class="mbs">${left.map(miniBall).join('')}</span>` : `<span class="gl">${esc(T('onEight'))}</span><span class="mbs">${miniBall(8)}</span>`;
      }
      if (s === turn && G.bih && !S.anim && !G.brk) info += `<span class="gl">${esc(T('bih'))}</span>`;
    } else if (id) info = `<span class="gl">${TK.isBot(id) || t.ready.includes(id) ? '✅' : '⏳'}</span>`;
    const secs = s === turn ? Math.floor((Date.now() - S.turnAt) / 1000) : -1;
    return `<div class="pc ${s === turn ? 'turn' : ''}">${id ? avatar(id) : ''}<span class="nm">${esc(nm(id))}</span>${info}${secs >= 0 ? `<span class="timer">⏱${secs}s</span>` : ''}${id && t.away.includes(id) ? ' 📴' : ''}</div>`;
  };
  el.innerHTML = card(order[0]) + '<span class="vs">VS</span>' + card(order[1]);
}
function centerHtml() {
  const G = K.G, t = K.tb, n = K.seats.length;
  if (!G || !inHand()) return '';
  let h = '';
  if (K.stage === 'p1' || K.stage === 'p2') { const done = K.D.length - 1 + K.P2.length; h = `<div class="msg">${esc(T('shuffle'))}</div><div class="sub">${esc(T('shuffleBy', { n: nm(K.seats[K.next]) }))}</div><div class="prog"><i style="width:${Math.round((done / (2 * n)) * 100)}%"></i></div>`; }
  else if (K.stage === 'audit' && !pending()) h = `<div class="msg">${esc(T('audit'))}</div>`;
  else if (K.stage === 'void') h = `<div class="msg">${esc(T('voided', { w: K.bad }))}</div>`;
  else if (K.stage === 'play' && !balls()) h = `<div class="msg">${esc(T('keys'))}</div>`;
  if (K.bad) h += `<div class="sub" style="color:#ffb3b3">${esc(T('hostBad', { e: K.bad }))}</div>`;
  if (t.away.length) h += `<div class="sub" style="color:#ffd08a">📴 ${esc(T('away'))}</div>`;
  return h ? `<div class="center"><div class="cbox">${h}</div></div>` : '';
}
function overlayNoTable() {
  return `<div class="ov"><div class="box"><h3>🎱 ${esc(T('noTable'))}</h3><div class="small muted" style="margin-bottom:10px">${esc(T('noTableSub'))}</div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="cpub" checked> ${esc(T('public'))}</label>
    <div class="row" style="justify-content:flex-start"><button class="btn pri" data-a="create">${esc(T('create'))}</button></div></div></div>`;
}
function overlayLobby() {
  const t = K.tb, me = t.seats.indexOf(t.me);
  let h = '<div class="ov"><div class="box">';
  const last = t.rounds.length ? t.rounds[t.rounds.length - 1] : null;
  if (K.result && K.hand && last && last.n === K.hand && K.G) h += resultHtml(last);
  h += `<h3>${esc(T('cn8'))} · ${esc(T('lobby'))}</h3><div class="small muted">${esc(T('lobbySub'))}</div><table>`;
  t.seats.forEach((id, i) => { h += `<tr><td>${i + 1}</td><td>${id ? avatar(id) + ' ' + esc(nm(id)) : `<span class="muted">${esc(T('seatEmpty'))}</span>`}</td><td>${id ? (TK.isBot(id) ? '🤖 ' + T('bot') : t.ready.includes(id) ? '✅ ' + T('isReady') : '⏳ ' + T('notReady')) : me < 0 ? `<button class="btn sm" data-a="sit" data-s="${i}">${esc(T('sit'))}</button>` : ''}</td><td class="num">${t.scores[id] ?? ''}</td></tr>`; });
  h += '</table>';
  if (me >= 0) h += `<div class="row">${t.ready.includes(t.me) ? `<button class="btn" data-a="ready" data-on="0">${esc(T('unready'))}</button>` : `<button class="btn pri" data-a="ready" data-on="1">${esc(K.result ? T('nextHand') : T('ready'))}</button>`}</div>`;
  return h + '</div></div>';
}
function resultHtml(round) {
  const G = K.G, r = K.result, t = K.tb, w = r.win || G.win;
  const n = (s) => nm(K.seats[s]);
  const head = r.void ? T('voided', { w: r.sum }) : !w || w.s < 0 ? T('drawGame') : T('e_' + w.why, { w: n(w.s), l: n(1 - w.s) });
  let h = `<h3>${esc(T('result'))} · ${esc(head)}</h3>`;
  const v = K.verified;
  const vt = r.void ? '' : v === true ? T('verified') : v === 'run' ? T('verifying') : v === false ? T('cheat', { n: K.cheat.who >= 0 ? n(K.cheat.who) : '?', w: K.cheat.why }) : T('partial');
  if (vt) h += `<div class="small ${v === true ? 'pos' : v === false ? 'neg' : 'muted'}">${esc(vt)}</div>`;
  if (round) h += `<div class="small muted">${esc(T('agreed', { a: round.ok.length, b: round.players.filter((x) => !TK.isBot(x)).length }))}${round.bot ? ' · ' + esc(T('withBots')) : ''}</div>`;
  if (K.forged) h += `<div class="small neg">${esc(T('forged'))}</div>`;
  h += `<table><tr><th></th><th>${esc(T('group'))}</th><th>${esc(T('remain'))}</th><th class="num">${esc(T('delta'))}</th><th class="num">${esc(T('total'))}</th></tr>`;
  const bs = G.balls || [];
  K.seats.forEach((id, s) => {
    const d = r.d[s] | 0, g = G.grp[s], left = [];
    if (g >= 0) for (let b = g ? 9 : 1; b <= (g ? 15 : 7); b++) if (bs[b]) left.push(b);
    h += `<tr><td>${avatar(id)} ${esc(nm(id))}${w && w.s === s ? ' 🏆' : ''}</td><td>${esc(g < 0 ? T('open') : T(g ? 'stripes' : 'solids'))}</td><td><span class="mbs">${left.map(miniBall).join('') || '—'}</span></td><td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td><td class="num">${t.scores[id] ?? 0}</td></tr>`;
  });
  return h + '</table><hr style="border:0;border-top:1px solid var(--line,#2a2e38);margin:12px 0">';
}
function overlayRules() { return `<div class="ov" data-a="rules"><div class="box"><h3>❔ ${esc(T('cn8'))}</h3><div class="rules">${T('r')}</div><div class="row" style="margin-top:12px"><button class="btn" data-a="rules">OK</button></div></div></div>`; }
function renderOverlay() {
  const t = K.tb;
  $('#center').innerHTML = t ? centerHtml() : '';
  let h = '';
  if (!t) h = overlayNoTable();
  else if (S.rules) h = overlayRules();
  else if (!inHand() && !(K.G && pending())) h = overlayLobby();
  const el = $('#ovl'); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
}
function renderControls() {
  const G = K.G, me = tk.mySeat(), show = inHand() && me >= 0 && K.stage === 'play' && G.ph === 'play', act = canAct();
  $('#bar').style.display = show ? '' : 'none';
  $('#shoot').disabled = !act;
  $('#shoot').textContent = '🎯 ' + T('shoot');
  $('#pwl').textContent = T('power'); $('#spl').textContent = T('spin'); $('.spinw').title = T('spinTip');
  $('#pw').value = S.pow; $('#pwv').textContent = S.pow;
  let hint = '';
  if (inHand() && K.stage === 'play' && G.ph === 'play') {
    if (pending()) hint = T('rolling');
    else if (act) { const on8 = POOL.onEight(G, me, balls()); hint = G.bih === 1 ? T('brkHint') : G.bih ? T('bihHint') : on8 ? (S.pk < 0 ? T('callHint') : T('called')) : T('aimHint'); }
    else if (G.cur !== me && balls()) hint = T('waitFor', { n: nm(K.seats[G.cur]) });
  }
  $('#hint').textContent = hint;
  drawSpin();
}
function drawSpin() {
  const c = $('#spc'), dpr = window.devicePixelRatio || 1, s = 46;
  if (c.width !== s * dpr) { c.width = s * dpr; c.height = s * dpr; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s, s);
  const r = 21, cx = s / 2, cy = s / 2;
  const bg = g.createRadialGradient(cx - 6, cy - 7, 2, cx, cy, r); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#c9c4b6');
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = bg; g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  g.beginPath(); g.arc(cx + (S.se / 100) * (r - 5), cy - (S.sp / 100) * (r - 5), 4.5, 0, 7); g.fillStyle = '#d7263d'; g.fill();
}
function render() {
  try { renderTop(); renderPlayers(); renderOverlay(); renderControls(); } catch (e) { console.error(e); }
  drawSoon();
  if (K.lastErr && K.lastErr !== S.lastErr) { S.lastErr = K.lastErr; toast(T('rej', { e: K.lastErr })); setTimeout(() => { if (K.lastErr === S.lastErr) K.lastErr = ''; S.lastErr = ''; }, 3000); }
  loadNames();
}

/* ----- input ----- */
function shoot() {
  if (!canAct()) return;
  const G = K.G, me = tk.mySeat(), bs = balls();
  const a = { k: 'shot', dx: Math.round(S.aim[0] * 1000000), dy: Math.round(S.aim[1] * 1000000), p: S.pow, sp: S.sp, se: S.se };
  if (a.dx === 0 && a.dy === 0) return;
  if (G.bih) {
    if (!S.place) return;
    a.cx = Math.round(S.place[0] * 10); a.cy = Math.round(S.place[1] * 10);
    if (!POOL.validPlace(bs, a.cx / 10, a.cy / 10, G.bih === 1)) { toast(T('badPlace')); return; }
  }
  if (POOL.onEight(G, me, bs)) { if (S.pk < 0) { toast(T('callFirst')); return; } a.pk = S.pk; }
  if (tk.play(a)) S.pk = -1;
  render();
}
function setAim(w) { const c = cuePos(); if (!c) return; const dx = w[0] - c[0], dy = w[1] - c[1]; if (dx * dx + dy * dy > 0.25) { S.aim = unit(dx, dy); drawSoon(); } }
function placeCue(w) {
  const G = K.G, kitchen = G.bih === 1;
  const x = Math.round(Math.max(R, Math.min(kitchen ? KX : W - R, w[0])) * 10) / 10, y = Math.round(Math.max(R, Math.min(H - R, w[1])) * 10) / 10;
  if (POOL.validPlace(balls(), x, y, kitchen)) { S.place = [x, y]; drawSoon(); }
}
cv.addEventListener('pointerdown', (e) => {
  if (!canAct() || !S.L) return;
  const w = s2w(e.offsetX, e.offsetY), G = K.G, c = cuePos();
  cv.setPointerCapture(e.pointerId);
  if (G.bih && c && dist(w, c) < R * 2.6) { S.drag = 'cue'; return; }
  if (POOL.onEight(G, tk.mySeat(), balls())) {
    let k = -1, bd = 11; PK.forEach((p, i) => { const d = dist(w, p); if (d < bd) { bd = d; k = i; } });
    if (k >= 0) { S.pk = k; S.drag = ''; render(); return; }
  }
  S.drag = 'aim'; setAim(w);
});
cv.addEventListener('pointermove', (e) => {
  if (!S.drag || !S.L) return;
  if (!canAct()) { S.drag = ''; return; }
  const w = s2w(e.offsetX, e.offsetY);
  if (S.drag === 'cue') placeCue(w); else setAim(w);
});
const endDrag = () => { if (S.drag) { S.drag = ''; drawSoon(); } };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
const spc = $('#spc');
function setSpin(e) {
  const r = 16, dx = (e.offsetX - 23) / r, dy = (e.offsetY - 23) / r, l = Math.sqrt(dx * dx + dy * dy), k = l > 1 ? 1 / l : 1;
  S.se = Math.round(dx * k * 100); S.sp = Math.round(-dy * k * 100); drawSpin();
}
spc.addEventListener('pointerdown', (e) => { spc.setPointerCapture(e.pointerId); spc._d = true; setSpin(e); });
spc.addEventListener('pointermove', (e) => { if (spc._d) setSpin(e); });
spc.addEventListener('pointerup', () => { spc._d = false; });
spc.addEventListener('dblclick', () => { S.sp = 0; S.se = 0; drawSpin(); });
$('#pw').addEventListener('input', (e) => { S.pow = +e.target.value; $('#pwv').textContent = S.pow; drawSoon(); });
$('#pw').addEventListener('change', (e) => e.target.blur());
$('#shoot').addEventListener('click', shoot);
document.addEventListener('keydown', (e) => {
  if (!canAct() || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Enter')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const a = ((e.shiftKey ? 1 : 0.1) * Math.PI / 180) * (e.key === 'ArrowLeft' ? -1 : 1), c = Math.cos(a), s = Math.sin(a);
    S.aim = unit(S.aim[0] * c - S.aim[1] * s, S.aim[0] * s + S.aim[1] * c); drawSoon(); e.preventDefault();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { S.pow = Math.max(1, Math.min(100, S.pow + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 2))); renderControls(); drawSoon(); e.preventDefault(); }
  else if (e.key === 'Enter') { shoot(); e.preventDefault(); }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'auto') { tk.setAuto(!K.auto); return; }
  if (a === 'rules') { if (e.target.closest('.box') && b.classList.contains('ov')) return; S.rules = !S.rules; render(); return; }
  if (a === 'ready') { tk.ready(b.dataset.on === '1').catch((err) => toast(err.message)); return; }
  if (a === 'sit') { tk.sit(+b.dataset.s).catch((err) => toast(err.message)); return; }
  if (a === 'create') { dapp.table.create({ mode: 'cn8', name: '', vis: $('#cpub') ? $('#cpub').checked : true }).catch((err) => toast(err.message)); }
});
new ResizeObserver(() => drawSoon()).observe($('#felt'));
addEventListener('resize', schedule);
setInterval(() => { if (K.G && K.stage === 'play') schedule(); }, 1000);
dapp.on('table', schedule);
dapp.ready().then((info) => {
  const l = info.locale || 'en';
  lang = TXT[l] ? l : l.startsWith('zh') ? (/TW|HK|Hant/i.test(l) ? 'zh-TW' : 'zh-CN') : 'en';
  render();
});
