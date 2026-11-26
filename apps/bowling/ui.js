/* ----- bowling UI ----- */
const TXT = {
  'zh-CN': {
    title: '保龄球', ten: '十瓶保龄球', hand: '第 {n} 局', frame: '第 {n}/10 格', spectating: '旁观中', auto: '托管', autoOn: '托管中 · 点击取消', rules: '规则',
    shuffle: '🔐 开局校验中…', audit: '🔍 全员核验中…', waitFor: '等待 {n} 出球', yourTurn: '轮到你了', ballOf: '第 {f} 格 · 第 {b} 球',
    ready: '准备', unready: '取消准备', sit: '坐下', nextHand: '准备下一局',
    noTable: '还没有加入房间', noTableSub: '在这里直接开一桌，或回游戏大厅浏览公开房间、输入邀请码。', create: '开一桌', public: '公开到游戏广场',
    lobby: '等待开局', lobbySub: '1–6 人。已入座的玩家全部准备后即开始，一个人也能打。房主可在右侧「房间」面板为空位加机器人，其他人可旁观聊天。', seatEmpty: '空位', isReady: '已准备', notReady: '未准备', bot: '机器人',
    result: '本局结果', delta: '本局', total: '房间积分', score: '总分', winner: '{n} 获胜', tie: '平局', solo: '个人成绩',
    verified: '✔ 核验通过：每一球的物理模拟都经全员客户端重算', verifying: '🔍 核验中…', partial: '⚠ 有玩家未提交核验密钥，本局结果只由房主记录', cheat: '✖ 发现违规：{n}（{w}），本局作废', voided: '本局作废（{w}）',
    agreed: '{a}/{b} 名玩家的客户端确认了这个结果', withBots: '含机器人 · 仅供娱乐', hostBad: '⚠ 收到房主的非法记录：{e}', away: '有玩家掉线，超过一分钟本局作废', rej: '操作被拒绝：{e}',
    pos: '站位', aim: '方向', hook: '弧线', roll: '按住蓄力 · 松开出球', wait: '请稍候…',
    hint: '拖动脚下的球选站位，点按球道瞄准，按住出球键（或空格）蓄力、松开出球',
    strike: '全中！', double: '两连全中！', turkey: '火鸡！三连全中', spare: '补中！', gutter: '洗沟球', miss: '一瓶未倒', split: '分瓶！', pins: '{n} 瓶',
    straight: '直球', left: '左弧 {n}', right: '右弧 {n}', power: '力度',
    r: '<b>1–6 人</b>，每人打 10 格，每格最多两球；第 10 格打出全中或补中可加球（最多 3 球）。<br><b>全中 X</b>：第一球击倒全部 10 瓶，本格 10 分 + 之后两球的瓶数。<b>补中 /</b>：两球击倒全部，10 分 + 下一球的瓶数。其余格得分为击倒的瓶数。满分 300。<br>轮流进行：1 号打完第 1 格轮到 2 号，依次类推。第一球后倒下的瓶被清走，没倒的瓶留在原地。<br><b>操作</b>：拖动脚下的球选站位，点按球道瞄准，用滑杆调弧线；按住出球键蓄力（力度条来回摆动），松开出球。球速越快弧线越小。前约 12 米球道有油，球走直线，过了油区才开始拐弯。右手打法：站右侧、略向外瞄、加左弧，打进 1–3 号瓶之间的「口袋」最容易全中。<br><b>结算</b>：按总分两两比较，每赢一人 +1、每输一人 −1。每一球都是确定性物理模拟，所有客户端各自重算，终局全员核验。',
  },
  en: {
    title: 'Bowling', ten: 'Ten-pin', hand: 'Game {n}', frame: 'Frame {n}/10', spectating: 'spectating', auto: 'Autoplay', autoOn: 'Autoplay on · tap to stop', rules: 'Rules',
    shuffle: '🔐 Setting up the game…', audit: '🔍 Everyone is auditing the game…', waitFor: 'Waiting for {n} to roll', yourTurn: 'Your turn', ballOf: 'Frame {f} · ball {b}',
    ready: 'Ready', unready: 'Not ready', sit: 'Sit', nextHand: 'Ready for next game',
    noTable: 'You are not in a room', noTableSub: 'Open a table here, or browse public rooms in the Game Hall.', create: 'Open a table', public: 'List in the game plaza',
    lobby: 'Waiting to start', lobbySub: 'For 1–6 players. Starts as soon as everyone seated is ready — one player is enough. The host can add bots in the Room panel; others can watch and chat.', seatEmpty: 'empty', isReady: 'ready', notReady: 'not ready', bot: 'bot',
    result: 'Result', delta: 'This game', total: 'Room score', score: 'Score', winner: '{n} wins', tie: 'Tie', solo: 'Solo game',
    verified: '✔ Audited: every roll’s physics was re-simulated by every player’s client', verifying: '🔍 Auditing…', partial: '⚠ Some players did not publish audit keys; only the host recorded this result', cheat: '✖ Rule breach by {n} ({w}); game void', voided: 'Game void ({w})',
    agreed: '{a}/{b} players’ clients confirmed this result', withBots: 'with bots · for fun only', hostBad: '⚠ Invalid record from the host: {e}', away: 'A player dropped; the game is void after one minute', rej: 'Move refused: {e}',
    pos: 'Position', aim: 'Aim', hook: 'Hook', roll: 'Hold for power · release', wait: 'Please wait…',
    hint: 'Drag the ball to choose your spot, tap the lane to aim, hold Roll (or Space) and release',
    strike: 'STRIKE!', double: 'DOUBLE!', turkey: 'TURKEY!', spare: 'SPARE!', gutter: 'Gutter ball', miss: 'Missed', split: 'Split!', pins: '{n} pins',
    straight: 'straight', left: '← {n}', right: '{n} →', power: 'Power',
    r: '<b>1–6 players</b>, 10 frames each, up to two balls per frame; a strike or spare in the 10th earns bonus balls (up to 3).<br><b>Strike X</b>: all 10 pins with the first ball — 10 + the next two balls. <b>Spare /</b>: all pins with two balls — 10 + the next ball. Otherwise the pins knocked down. A perfect game is 300.<br>Players take turns frame by frame. After the first ball the fallen pins are swept away; standing pins stay where they are.<br><b>Controls</b>: drag the ball at the foul line to choose where you stand, tap the lane to aim and set the hook with the slider; hold the Roll button (the power bar swings) and release to roll. Faster balls hook less. The first ~12 m are oiled, so the ball skids straight and only hooks after that. Right-handed line: stand right, aim slightly out and hook left into the 1–3 “pocket” for the best strike chance.<br><b>Score</b>: totals are compared pairwise — +1 for each player you beat, −1 for each who beats you. Every roll is a deterministic physics simulation re-run by every client and audited at the end.',
  },
};
TXT['zh-TW'] = (() => {
  const m = '龄齡瓶瓶规規则則开開局局验驗们們轮輪选選点點击擊准準备備间間进進让讓机機器器员員户戶终終盘盤软軟边邊离離线線过過厅廳览覽广廣场場观觀戏戲桌桌没沒还還请請码碼输輸赢贏获獲胜勝积積录錄只隻这這个個认認确確违違废廢视視为為与與仅僅娱娛乐樂经經复復钥鑰实實际際显顯难難数數该該应應换換满滿时時说說动動后後两兩号號连連弧弧调調杆桿蓄蓄约約米米油油区區拐拐弯彎侧側袋袋最最较較结結算算里裡浏瀏绩績拟擬记記发發现現钟鐘绝絕键鍵鸡雞补補沟溝余餘类類摆擺条條来來总總脚腳游遊';
  const map = new Map(); for (let i = 0; i < m.length; i += 2) map.set(m[i], m[i + 1]);
  const o = {}; for (const [k, v] of Object.entries(TXT['zh-CN'])) o[k] = v.replace(/./g, (c) => map.get(c) || c); return o;
})();
let lang = 'zh-CN';
const T = (k, v) => { const s = (TXT[lang] || TXT.en)[k] ?? TXT.en[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const C = BOWL.C, DY = 10000, AIMMAX = DY / 16;
const S = { names: {}, rules: false, toastT: 0, lastErr: '', x: 200, aim: 0, hook: -70, idleAt: 0, charge: 0, drag: '', q: [], anim: null, seen: 0, hand: -1, cam: 0, path: null, pathKey: '', html: {}, turnKey: '', turnAt: 0, lastFrame: 0 };
S.aim = BOWL.solveHook(S.x, 80, S.hook, 9.6);
const COLORS = ['#f6b93b', '#4ea3ff', '#3ecf8e', '#ef5b5b', '#a77bff', '#2ec8c8', '#f0883e', '#e86fb5'];
function toast(m) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.style.display = ''; clearTimeout(S.toastT); S.toastT = setTimeout(() => { el.style.display = 'none'; }, 2600); }

/* bots and autoplay wait until the roll before them has finished animating (while the tab is visible) */
function onChange() { syncAnims(); schedule(); }
const hold = (G, si) => (document.visibilityState !== 'visible' ? 0 : animating() ? 300 : K.seats[si] === K.me ? Math.max(0, S.idleAt + 700 - performance.now()) : 0);
const tk = TK.create({ engine: BOWL, onChange, turnMs: 60000, botDelay: 900, hold, names: S.names });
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
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const inHand = () => !!(K.G && K.tb && K.tb.play && K.tb.play === K.hand);
const myTurn = () => { const G = K.G, me = tk.mySeat(); return inHand() && K.stage === 'play' && me >= 0 && G.ph === 'play' && G.p === me; };
const animating = () => !!S.anim || S.q.length > 0;
const canAim = () => myTurn() && !animating();
const canRoll = () => canAim() && !K.unacked.size && !!K.tb.attached;

/* ----- roll animations: every roll is re-simulated from G.last with recording ----- */
function syncAnims() {
  const G = K.G; if (!G) return;
  if (K.hand !== S.hand) { S.hand = K.hand; S.q = []; S.anim = null; S.seen = G.nr > 1 ? G.nr : 0; }
  if (G.nr === S.seen) return;
  if (G.nr === S.seen + 1 && G.last && G.last.nr === G.nr) S.q.push(G.last);
  else { S.q = []; S.anim = null; }
  S.seen = G.nr;
  advance(performance.now());
}
function startAnim(L, now) {
  const frames = [];
  BOWL.sim(L.before, L.a, (b, P, ms) => frames.push({ ms, bx: b.x, bz: b.z, out: b.out, g: b.g, p: P.map((p) => [p.x, p.z, p.s, p.vx, p.vz]) }));
  const fast = S.q.length > 0, rate = fast ? 2.6 : 1.3, simDur = frames[frames.length - 1].ms / rate;
  const fx = L.before.map((_, i) => {
    const j = frames.findIndex((f) => f.p[i][2] > 0); if (j < 0) return null;
    const f = frames[Math.min(frames.length - 1, j + 2)].p[i], vx = f[3], vz = f[4], lat = Math.abs(vx) / (Math.abs(vx) + Math.abs(vz) + 1);
    return { at: frames[j].ms, dir: vx > 0 || (vx === 0 && i % 2) ? 1 : -1, lat };
  });
  S.anim = { L, frames, rate, t0: now, simEnd: now + simDur, end: now + simDur + (fast ? 600 : 1200), fx, msg: rollMsg(L), shown: false, color: colorOf(K.seats[L.p]) };
}
function advance(now) {
  let dirty = false;
  if (S.anim && !S.anim.shown && now >= S.anim.simEnd) { S.anim.shown = true; dirty = true; }
  if (S.anim && now >= S.anim.end) { S.anim = null; S.idleAt = now; dirty = true; }
  if (!S.anim && S.q.length) { startAnim(S.q.shift(), now); dirty = true; }
  if (dirty) { schedule(); kick(); }
}
function rollMsg(L) {
  const nb = L.before.length, k = L.k;
  if (nb === 10 && k === 10) {
    const marks = []; const frs = K.G.fr[L.p];
    for (let f = 0; f <= L.f; f++) marks.push(...BOWL.marks(f, frs[f].slice(0, f === L.f ? L.b + 1 : undefined)));
    let run = 0; for (let i = marks.length - 1; i >= 0 && marks[i] === 'X'; i--) run++;
    return { t: T(run >= 3 ? 'turkey' : run === 2 ? 'double' : 'strike'), c: '#ffd34d', big: true };
  }
  if (k === nb) return { t: T('spare'), c: '#6cc4ff', big: true };
  if (k === 0) return { t: T(L.g ? 'gutter' : 'miss'), c: '#d0d4dc' };
  if (nb === 10 && BOWL.isSplit(L.left)) return { t: T('split') + ' ' + T('pins', { n: k }), c: '#ff9a6b' };
  return { t: T('pins', { n: k }), c: '#ffffff' };
}
/* rolls not yet shown to the viewer are hidden from the scoreboard until their pins settle */
function shownFrames() {
  const fr = K.G.fr.map((p) => p.map((f) => f.slice()));
  const pend = (S.anim && !S.anim.shown ? [S.anim.L] : []).concat(S.q);
  for (let i = pend.length - 1; i >= 0; i--) { const L = pend[i], P = fr[L.p]; if (P[L.f]) { P[L.f].length = L.b; if (!P[L.f].length) P.length = L.f; } }
  return fr;
}
function upNow() {
  const G = K.G; if (!G) return null;
  if (S.anim) return { p: S.anim.L.p, f: S.anim.L.f, b: S.anim.L.b };
  if (G.ph !== 'play') return null;
  const frs = G.fr[G.p], n = frs.length, open = n && !BOWL.done(n - 1, frs[n - 1]);
  return { p: G.p, f: open ? n - 1 : n, b: open ? frs[n - 1].length : 0 };
}

function doRoll(v) {
  const a = { k: 'roll', x: S.x, dx: S.aim, dy: DY, v, h: S.hook };
  try { BOWL.check(a); } catch (e) { toast(T('rej', { e: e.message })); return; }
  tk.play(a);
  render();
}
const power = (now) => { const u = ((now - S.charge) % 2400) / 1200; return Math.max(1, Math.round(1 + 99 * (u <= 1 ? u : 2 - u))); };
function startCharge() { if (!canRoll() || S.charge) return; S.charge = performance.now(); kick(); }
function release() { if (!S.charge) return; const v = power(performance.now()); S.charge = 0; syncCtl(); if (canRoll()) doRoll(v); }

/* ----- DOM ----- */
function renderTop() {
  const t = K.tb, G = K.G, up = upNow();
  let h = `<b>🎳 ${esc(T('title'))} · ${esc(T('ten'))}</b>`;
  if (t && t.play) h += `<span class="tag">${esc(T('hand', { n: t.play }))}</span>`;
  if (inHand() && up) h += `<span class="tag ac">${esc(T('frame', { n: Math.min(10, up.f + 1) }))}</span>`;
  if (K.info && K.info.bots && t && t.play) h += `<span class="tag">${esc(T('withBots'))}</span>`;
  h += '<span class="grow"></span>';
  if (t && t.play && tk.mySeat() < 0) h += `<span class="tag">👀 ${esc(T('spectating'))}</span>`;
  if (G && inHand() && tk.mySeat() >= 0 && K.stage === 'play') h += `<button class="btn sm ${K.auto ? 'pri' : ''}" data-a="auto">🤖 ${esc(K.auto ? T('autoOn') : T('auto'))}</button>`;
  h += `<button class="btn sm" data-a="rules">❔ ${esc(T('rules'))}</button>`;
  put('#top', h);
}
function put(sel, h) { if (S.html[sel] !== h) { S.html[sel] = h; $(sel).innerHTML = h; } }
function boardHtml(final) {
  const G = K.G;
  if (!G || G.ph === 'deal' || !(final || inHand() || animating())) return '';
  const fr = final ? G.fr : shownFrames(), up = final ? null : upNow(), n = G.n;
  const key = (up ? up.p : -1) + ':' + K.log.length; if (key !== S.turnKey) { S.turnKey = key; S.turnAt = Date.now(); }
  let h = `<table class="sb${n >= 4 ? ' cpt' : ''}"><colgroup><col style="width:19%">${'<col>'.repeat(9)}<col style="width:11%"><col style="width:8%"></colgroup><tr><th></th>`;
  for (let f = 1; f <= 10; f++) h += `<th>${f}</th>`;
  h += '<th>Σ</th></tr>';
  for (let p = 0; p < n; p++) {
    const frs = fr[p], sc = BOWL.score(frs), id = K.seats[p], cur = up && up.p === p;
    const secs = cur && !S.anim && !TK.isBot(id) ? Math.floor((Date.now() - S.turnAt) / 1000) : -1;
    h += `<tr class="${cur ? 'cur' : ''}"><td class="pn">${avatar(id)}${esc(nm(id))}${secs >= 0 ? ` <span class="timer">⏱${secs}</span>` : ''}${K.tb.away.includes(id) ? ' 📴' : ''}</td>`;
    for (let f = 0; f < 10; f++) {
      const m = frs[f] ? BOWL.marks(f, frs[f]) : [];
      const boxes = f < 9 ? (m[0] === 'X' ? ['', 'X'] : [m[0] || '', m[1] || '']) : [m[0] || '', m[1] || '', m[2] || ''];
      h += `<td class="${cur && up.f === f ? 'cf' : ''}"><div class="mk">${boxes.map((x) => `<i class="${x === 'X' ? 'x' : x === '/' ? 's' : ''}">${x}</i>`).join('')}</div><div class="ft">${sc[f] ?? ''}</div></td>`;
    }
    h += `<td class="tt">${BOWL.total(frs)}</td></tr>`;
  }
  return h + '</table>';
}
function overlayHtml() {
  const t = K.tb;
  let h = '';
  if (!t) h = overlayNoTable();
  else if (!inHand()) { if (!animating()) h = overlayLobby(); }
  else if ((K.stage === 'audit' || K.stage === 'void') && !animating()) h = `<div class="ov"><div class="box" style="max-width:380px;text-align:center"><h3 style="margin:0">${esc(K.stage === 'void' ? T('voided', { w: K.bad }) : T('audit'))}</h3></div></div>`;
  return h + (S.rules ? overlayRules() : '');
}
function overlayNoTable() {
  return `<div class="ov"><div class="box"><h3>🎳 ${esc(T('noTable'))}</h3><div class="small muted" style="margin-bottom:10px">${esc(T('noTableSub'))}</div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin:10px 0"><input type="checkbox" id="cpub" checked> ${esc(T('public'))}</label>
    <div class="row" style="justify-content:flex-start"><button class="btn pri" data-a="create">${esc(T('create'))}</button></div></div></div>`;
}
function overlayLobby() {
  const t = K.tb, me = t.seats.indexOf(t.me);
  let h = '<div class="ov"><div class="box">';
  const last = t.rounds.length ? t.rounds[t.rounds.length - 1] : null;
  if (K.result && K.hand && last && last.n === K.hand && K.G) h += resultHtml(last);
  h += `<h3>${esc(T('ten'))} · ${esc(T('lobby'))}</h3><div class="small muted">${esc(T('lobbySub'))}</div><table>`;
  t.seats.forEach((id, i) => { h += `<tr><td>${i + 1}</td><td>${id ? avatar(id) + ' ' + esc(nm(id)) : `<span class="muted">${esc(T('seatEmpty'))}</span>`}</td><td>${id ? (TK.isBot(id) ? '🤖 ' + T('bot') : t.ready.includes(id) ? '✅ ' + T('isReady') : '⏳ ' + T('notReady')) : me < 0 ? `<button class="btn sm" data-a="sit" data-s="${i}">${esc(T('sit'))}</button>` : ''}</td><td class="num">${t.scores[id] ?? ''}</td></tr>`; });
  h += '</table>';
  if (me >= 0) h += `<div class="row">${t.ready.includes(t.me) ? `<button class="btn" data-a="ready" data-on="0">${esc(T('unready'))}</button>` : `<button class="btn pri" data-a="ready" data-on="1">${esc(K.result ? T('nextHand') : T('ready'))}</button>`}</div>`;
  return h + '</div></div>';
}
function resultHtml(round) {
  const G = K.G, r = K.result, t = K.tb, tot = r.tot || G.fr.map(BOWL.total), best = Math.max(...tot), win = tot.map((x, i) => (x === best ? i : -1)).filter((i) => i >= 0);
  const head = r.void ? T('voided', { w: String(r.sum || '').replace(/^void:/, '') }) : G.n === 1 ? T('solo') + ' · ' + best : win.length > 1 ? T('tie') + ' · ' + best : T('winner', { n: nm(K.seats[win[0]]) }) + ' · ' + best;
  let h = `<h3>🎳 ${esc(T('result'))} · ${esc(head)}</h3>`;
  const v = K.verified;
  const vt = r.void ? '' : v === true ? T('verified') : v === 'run' ? T('verifying') : v === false ? T('cheat', { n: K.cheat.who >= 0 ? nm(K.seats[K.cheat.who]) : '?', w: K.cheat.why }) : T('partial');
  if (vt) h += `<div class="small ${v === true ? 'pos' : v === false ? 'neg' : 'muted'}">${esc(vt)}</div>`;
  if (round) h += `<div class="small muted">${esc(T('agreed', { a: round.ok.length, b: round.players.filter((x) => !TK.isBot(x)).length }))}${round.bot ? ' · ' + esc(T('withBots')) : ''}</div>`;
  h += `<div style="overflow-x:auto;margin-top:8px">${boardHtml(true)}</div>`;
  h += `<table><tr><th></th><th class="num">${esc(T('score'))}</th><th class="num">${esc(T('delta'))}</th><th class="num">${esc(T('total'))}</th></tr>`;
  K.seats.forEach((id, s) => {
    const d = r.d[s] | 0;
    h += `<tr><td>${avatar(id)} ${esc(nm(id))}${G.n > 1 && win.length === 1 && win[0] === s ? ' 🏆' : ''}</td><td class="num big">${tot[s]}</td><td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td><td class="num">${t.scores[id] ?? 0}</td></tr>`;
  });
  return h + '</table><hr style="border:0;border-top:1px solid var(--line,#2a2e38);margin:12px 0">';
}
function overlayRules() { return `<div class="ov" data-a="rules"><div class="box"><h3>❔ ${esc(T('ten'))}</h3><div class="rules">${T('r')}</div><div class="row" style="margin-top:12px"><button class="btn" data-a="rules">OK</button></div></div></div>`; }

function buildCtl() {
  $('#ctl').innerHTML = `<label class="sl"><b>${esc(T('pos'))}<em id="vx"></em></b><input type="range" id="sx" min="-${C.XMAX}" max="${C.XMAX}" step="5"></label>
    <label class="sl"><b>${esc(T('aim'))}<em id="va"></em></b><input type="range" id="sa" min="-${AIMMAX}" max="${AIMMAX}" step="1"></label>
    <label class="sl"><b>${esc(T('hook'))}<em id="vh"></em></b><input type="range" id="sh" min="-100" max="100" step="1"></label>
    <button class="btn pri" id="roll"><i></i><span>🎳 ${esc(T('roll'))}</span></button>`;
  $('#sx').addEventListener('input', (e) => { S.x = +e.target.value; syncCtl(); kick(); });
  $('#sa').addEventListener('input', (e) => { S.aim = +e.target.value; syncCtl(); kick(); });
  $('#sh').addEventListener('input', (e) => { S.hook = +e.target.value; syncCtl(); kick(); });
  const rb = $('#roll');
  rb.addEventListener('pointerdown', (e) => { if (!canRoll()) return; e.preventDefault(); try { rb.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } startCharge(); });
  rb.addEventListener('pointerup', release);
  rb.addEventListener('pointercancel', () => { S.charge = 0; syncCtl(); });
  rb.addEventListener('contextmenu', (e) => e.preventDefault());
  S.html = {}; syncCtl();
}
function syncCtl() {
  const sx = $('#sx'); if (!sx) return;
  const set = (el, v) => { if (document.activeElement !== el || S.drag) el.value = v; };
  set(sx, S.x); set($('#sa'), S.aim); set($('#sh'), S.hook);
  $('#vx').textContent = (S.x > 0 ? '+' : '') + (S.x / 10).toFixed(1) + ' cm';
  $('#va').textContent = (S.aim > 0 ? '+' : '') + ((Math.atan(S.aim / DY) * 180) / Math.PI).toFixed(2) + '°';
  $('#vh').textContent = S.hook === 0 ? T('straight') : T(S.hook < 0 ? 'left' : 'right', { n: Math.abs(S.hook) });
  const on = canRoll();
  $('#roll').disabled = !on && !S.charge;
  for (const id of ['#sx', '#sa', '#sh']) $(id).disabled = !canAim();
  if (!S.charge) $('#roll i').style.width = '0';
}
function render() {
  try {
    renderTop();
    put('#board', boardHtml());
    put('#ov', overlayHtml());
    const showCtl = inHand() && tk.mySeat() >= 0 && K.stage === 'play';
    $('#ctl').classList.toggle('off', !showCtl);
    syncCtl();
    const up = upNow(), me = tk.mySeat();
    let hint = '';
    if (inHand() && K.stage === 'play') {
      if (myTurn()) hint = animating() || K.unacked.size ? T('wait') : `${T('yourTurn')} · ${T('ballOf', { f: up.f + 1, b: up.b + 1 })} — ${T('hint')}`;
      else if (up && !S.anim) hint = T('waitFor', { n: nm(K.seats[up.p]) });
      if (K.bad) hint += ' · ' + T('hostBad', { e: K.bad });
      if (K.tb.away.length) hint += ' · 📴 ' + T('away');
    }
    if (me < 0 && !inHand()) hint = '';
    put('#hint', esc(hint));
    $('#cv').classList.toggle('aim', canAim());
  } catch (e) { console.error(e); }
  if (K.lastErr && K.lastErr !== S.lastErr) { S.lastErr = K.lastErr; toast(T('rej', { e: K.lastErr })); setTimeout(() => { if (K.lastErr === S.lastErr) K.lastErr = ''; S.lastErr = ''; }, 3000); }
  loadNames(); kick();
}

/* ----- lane view: perspective from behind the foul line; the camera dollies after the ball ----- */
const cv = $('#cv'), ctx = cv.getContext('2d');
const V = { W: 1, H: 1, dpr: 1, S0: 1, Lr: 680, Hc: 1, hy: 0, cx: 0 };
const PIN_H = 38.1, PIN_W = 12.1, WALL = C.LW + C.GW;
function resize() {
  const r = $('#stage').getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  V.W = Math.max(1, r.width); V.H = Math.max(1, r.height); V.dpr = dpr;
  cv.width = Math.round(V.W * dpr); cv.height = Math.round(V.H * dpr);
  V.S0 = Math.min((0.9 * V.W) / (2 * WALL + 20), V.H / 70);
  const far = (V.S0 * V.Lr) / (V.Lr + C.PIT + 60);
  V.Hc = (0.7 * V.H) / (V.S0 - far); V.hy = V.H - V.Hc * V.S0; V.cx = V.W / 2;
  if (!S.sprite) S.sprite = pinSprite();
  kick();
}
const scl = (z) => (V.S0 * V.Lr) / Math.max(8, V.Lr + z - S.cam + 60);
const proj = (x, z) => { const s = scl(z); return [V.cx + x * s, V.hy + V.Hc * s, s]; };
function quad(x1, z1, x2, z2, fill) {
  const a = proj(x1, z1), b = proj(x2, z1), c = proj(x2, z2), d = proj(x1, z2);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function vgrad(z1, z2, stops) { const g = ctx.createLinearGradient(0, proj(0, z1)[1], 0, proj(0, z2)[1]); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
function pinSprite() {
  const h = 240, w = 80, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), k = h / PIN_H, cx = w / 2;
  const prof = [[0, 2.5], [1.5, 3.5], [4, 4.8], [7.5, 5.8], [11.4, 6.05], [15, 5.7], [18.5, 4.6], [21.5, 3.2], [24.5, 2.35], [27, 2.3], [29.5, 2.7], [32, 3.15], [34, 3.2], [35.8, 2.9], [37.2, 2.1], [38.1, 0.6]];
  const L = prof.map(([y, r]) => [cx - r * k, h - y * k]), R = prof.map(([y, r]) => [cx + r * k, h - y * k]).reverse();
  const path = () => {
    g.beginPath(); g.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < L.length - 1; i++) g.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2);
    g.quadraticCurveTo(cx, -2, R[0][0], R[0][1]);
    for (let i = 1; i < R.length - 1; i++) g.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i + 1][0]) / 2, (R[i][1] + R[i + 1][1]) / 2);
    g.lineTo(R[R.length - 1][0], R[R.length - 1][1]); g.closePath();
  };
  path();
  const gr = g.createLinearGradient(cx - 6.05 * k, 0, cx + 6.05 * k, 0);
  gr.addColorStop(0, '#c9ccd6'); gr.addColorStop(0.3, '#ffffff'); gr.addColorStop(0.62, '#eef0f5'); gr.addColorStop(1, '#9196a3');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  g.fillStyle = '#d3202c'; g.fillRect(0, h - 27.4 * k, w, 1.15 * k); g.fillRect(0, h - 29.5 * k, w, 1.15 * k);
  const sh = g.createLinearGradient(cx - 6.05 * k, 0, cx + 6.05 * k, 0); sh.addColorStop(0, 'rgba(0,0,0,.12)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.restore();
  path(); g.strokeStyle = 'rgba(40,40,50,.35)'; g.lineWidth = 2; g.stroke();
  return c;
}
const boardTone = []; for (let i = 0; i < 39; i++) boardTone.push(((i * 7919) % 13) / 13);

function drawLane(now) {
  const W = V.W, H = V.H, zN = Math.max(-400, S.cam - 140), zM = C.PIT + 75, OUT = WALL + 12;
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0a0b12'); bg.addColorStop(0.5, '#141826'); bg.addColorStop(1, '#0c0e14');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  /* masking unit above the pit */
  const m0 = proj(-OUT - 30, zM), m1 = proj(OUT + 30, zM), mh = 100 * m0[2];
  const mg = ctx.createLinearGradient(0, m0[1] - mh, 0, m0[1]); mg.addColorStop(0, '#2a1d4f'); mg.addColorStop(0.6, '#3b2a6e'); mg.addColorStop(1, '#171126');
  ctx.fillStyle = mg; ctx.fillRect(m0[0], m0[1] - mh, m1[0] - m0[0], mh);
  ctx.fillStyle = 'rgba(255,214,90,.85)'; ctx.font = `700 ${Math.max(8, 26 * m0[2])}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🎳  D A N D E L I O N  🎳', V.cx, m0[1] - mh * 0.52);
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(m0[0], m0[1] - mh, m1[0] - m0[0], Math.max(1, 3 * m0[2]));
  /* floor beside the lane, pit */
  quad(-600, zN, -OUT, zM, '#11131a'); quad(OUT, zN, 600, zM, '#11131a');
  quad(-OUT, C.PIT, OUT, zM, '#040405');
  quad(-OUT, zN, -WALL, zM, '#262a33'); quad(WALL, zN, OUT, zM, '#262a33');
  /* gutters */
  for (const sg of [-1, 1]) {
    quad(sg * C.LW, zN, sg * WALL, C.PIT, '#3c414c');
    quad(sg * (C.LW + C.GW * 0.3), zN, sg * (C.LW + C.GW * 0.7), C.PIT, '#30343d');
  }
  /* approach + lane boards */
  if (zN < 0) quad(-C.LW, zN, C.LW, 0, '#c9a06a');
  const bw = (2 * C.LW) / 39;
  for (let i = 0; i < 39; i++) { const t = boardTone[i]; quad(-C.LW + i * bw, 0, -C.LW + (i + 1) * bw, C.PIT, `hsl(${30 + t * 6},${48 + t * 10}%,${56 + t * 8}%)`); }
  ctx.strokeStyle = 'rgba(90,55,20,.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); for (let i = 1; i < 39; i++) { const x = -C.LW + i * bw, a = proj(x, Math.max(0, zN)), b = proj(x, C.PIT); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke();
  quad(-C.LW, C.HEAD - 40, C.LW, C.PIT, 'rgba(255,236,200,.22)');
  quad(-C.LW, 0, C.LW, C.OIL, vgrad(0, C.OIL, [[0, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]));
  quad(-C.LW, Math.max(0, zN), C.LW, C.PIT, vgrad(C.PIT, Math.max(0, zN) + 300, [[0, 'rgba(10,8,20,.42)'], [1, 'rgba(10,8,20,0)']]));
  /* foul line, dots, arrows, pin spots */
  quad(-WALL, -1.2, WALL, 1.2, '#1b1b1f'); quad(-C.LW, -0.4, C.LW, 0.4, '#e03a3a');
  ctx.fillStyle = 'rgba(40,22,8,.75)';
  for (const b of [3, 5, 8, 11, 14]) for (const sg of [-1, 1]) { const p = proj(sg * (C.LW - (b - 0.5) * bw), 213); ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.4 * p[2], 0.6 * p[2], 0, 0, 7); ctx.fill(); }
  for (let b = 5; b <= 35; b += 5) {
    const x = C.LW - (b - 0.5) * bw, z = 488 - (Math.abs(b - 20) / 5) * 30.5, tip = proj(x, z + 14), l = proj(x - bw * 0.55, z), r = proj(x + bw * 0.55, z);
    ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(l[0], l[1]); ctx.lineTo(r[0], r[1]); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(70,40,15,.45)';
  for (const p0 of BOWL.RACK) { const p = proj(p0[1] / 10, p0[2] / 10); ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.2 * p[2], 0.9 * p[2], 0, 0, 7); ctx.fill(); }
  /* kickbacks beside the pin deck */
  for (const sg of [-1, 1]) {
    const z1 = C.HEAD - 70, a = proj(sg * WALL, z1), b = proj(sg * WALL, zM), hA = 70 * a[2], hB = 70 * b[2];
    const kg = ctx.createLinearGradient(a[0], 0, b[0], 0); kg.addColorStop(0, '#2c2f39'); kg.addColorStop(1, '#1b1d24');
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0], b[1] - hB); ctx.lineTo(a[0], a[1] - hA); ctx.closePath(); ctx.fillStyle = kg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.stroke();
  }
}
function aimPath() {
  const v = S.charge ? power(performance.now()) : 80, key = [S.x, S.aim, S.hook, v].join();
  if (key !== S.pathKey) {
    const pts = [];
    BOWL.sim([], { k: 'roll', x: S.x, dx: S.aim, dy: DY, v, h: S.hook }, (b) => { if (b.z < C.HEAD && !b.g) pts.push([b.x, b.z]); });
    S.path = pts; S.pathKey = key;
  }
  return S.path;
}
function drawAim() {
  const pts = aimPath(); if (!pts.length) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 4; i < pts.length; i += 4) {
    const a = proj(pts[i - 4][0], pts[i - 4][1]), b = proj(pts[i][0], pts[i][1]), f = 1 - i / pts.length;
    if ((i / 4) % 2) continue;
    ctx.strokeStyle = `rgba(255,220,90,${0.25 + 0.6 * f})`; ctx.lineWidth = Math.max(1.2, 2.2 * a[2]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  const end = pts[pts.length - 1], e = proj(end[0], end[1]);
  ctx.strokeStyle = 'rgba(255,220,90,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(e[0], e[1], C.BR * e[2], C.BR * e[2] * 0.4, 0, 0, 7); ctx.stroke();
  ctx.restore();
}
function drawPin(p, now) {
  const [X, Y, s] = proj(p.x, p.z), h = PIN_H * s, w = (h * S.sprite.width) / S.sprite.height;
  const a = p.fall || 0;
  ctx.save(); ctx.translate(X, Y);
  if (a < 0.05) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(1.5 * s, 0, PIN_W * 0.55 * s, 2.4 * s, 0, 0, 7); ctx.fill(); }
  if (a > 0) { ctx.globalAlpha = p.gone ? 0.75 : 1; ctx.rotate(p.dir * a * (0.35 + 0.65 * p.lat)); ctx.scale(1, 1 - 0.55 * (a / 1.45) * (1 - p.lat * 0.6)); }
  ctx.drawImage(S.sprite, -w / 2, -h, w, h);
  ctx.restore();
}
function drawBall(b, color) {
  const [X, Y, s] = proj(b.x, b.z), r = C.BR * s, cy = Y - r + (b.g ? 3 * s : 0);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(X + r * 0.15, Y, r * 1.05, r * 0.32, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(X - r * 0.35, cy - r * 0.4, r * 0.08, X, cy, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, color); g.addColorStop(0.75, shade(color, -0.45)); g.addColorStop(1, shade(color, -0.75));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, cy, r, 0, 7); ctx.fill();
  const ph = b.z / (2 * Math.PI * C.BR), sn = Math.sin(ph * 2 * Math.PI), cs = Math.cos(ph * 2 * Math.PI);
  if (sn > 0.1) {
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    for (const [ox, oy] of [[-0.22, 0], [0.22, 0], [0, 0.32]]) { ctx.beginPath(); ctx.ellipse(X + ox * r, cy + (oy - cs * 0.45) * r, 0.1 * r, 0.1 * r * sn, 0, 0, 7); ctx.fill(); }
  }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
/* the current picture: a frame of the running animation, or the rack waiting for the next ball */
function scene(now) {
  const A = S.anim;
  if (A) {
    const tm = clamp((now - A.t0) * A.rate, 0, A.frames[A.frames.length - 1].ms), f = A.frames[Math.min(A.frames.length - 1, Math.floor(tm / 16))];
    const pins = A.L.before.map((p0, i) => {
      const q = f.p[i], fx = A.fx[i], fall = fx && tm >= fx.at ? Math.min(1.45, (tm - fx.at) * 0.006) : 0;
      return { id: p0[0], x: q[0], z: q[1], s: q[2], fall, dir: fx ? fx.dir : 1, lat: fx ? fx.lat : 0, gone: q[2] === 2 };
    }).filter((p) => p.z < C.PIT + 4);
    return { pins, ball: f.out && f.bz > C.PIT ? null : { x: f.bx, z: f.bz, g: f.g }, color: A.color, tm, all: A.L.before.map((p, i) => [p[0], f.p[i][2] === 0]) };
  }
  const G = K.G, src = G && inHand() ? G.pins : BOWL.RACK;
  const pins = src.map((p) => ({ id: p[0], x: p[1] / 10, z: p[2] / 10, s: 0 }));
  const ball = canAim() ? { x: S.x / 10, z: 0, g: 0 } : null;
  return { pins, ball, color: colorOf(K.me), all: src.map((p) => [p[0], true]) };
}
function drawInset(sc) {
  const w = 86, h = 70, x0 = V.W - w - 8, y0 = 8, st = new Map(sc.all);
  ctx.fillStyle = 'rgba(8,10,16,.62)'; ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, 9) : ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  for (const [id, px, pz] of BOWL.RACK) {
    const X = x0 + w / 2 + px * 0.052, Y = y0 + h - 13 - (pz - 18290) * 0.052, up = st.get(id) === true;
    ctx.beginPath(); ctx.arc(X, Y, 6, 0, 7);
    if (up) { ctx.fillStyle = '#f4f5f8'; ctx.fill(); ctx.strokeStyle = '#d3202c'; ctx.lineWidth = 1.6; ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.fillStyle = up ? '#333' : 'rgba(255,255,255,.3)'; ctx.font = '600 7.5px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(id), X, Y + 0.5);
  }
}
function drawHud(sc, now) {
  const W = V.W, H = V.H, up = upNow();
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  if (up && inHand() && K.stage === 'play') {
    const id = K.seats[up.p];
    ctx.font = '700 13px system-ui,sans-serif'; ctx.fillStyle = 'rgba(0,0,0,.5)';
    const t1 = nm(id), t2 = T('ballOf', { f: up.f + 1, b: up.b + 1 }), tw = Math.max(ctx.measureText(t1).width, 90) + 34;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(8, 8, tw, 38, 9) : ctx.rect(8, 8, tw, 38); ctx.fill();
    ctx.fillStyle = colorOf(id); ctx.beginPath(); ctx.arc(20, 20, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(t1, 30, 13);
    ctx.font = '11px system-ui,sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(t2, 16, 30);
  }
  if (inHand() && (K.stage === 'p1' || K.stage === 'p2')) centerText(T('shuffle'), '#fff', 16);
  if (S.charge) {
    const p = power(now), bh = Math.min(220, H * 0.6), x = W - 30, y = (H - bh) / 2 + 20;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 3, y - 3, 18, bh + 6);
    const g = ctx.createLinearGradient(0, y + bh, 0, y); g.addColorStop(0, '#3ecf8e'); g.addColorStop(0.6, '#f6e03b'); g.addColorStop(1, '#ef5b5b');
    ctx.fillStyle = g; ctx.fillRect(x, y + bh * (1 - p / 100), 12, (bh * p) / 100);
    ctx.fillStyle = '#fff'; ctx.font = '700 12px system-ui,sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(BOWL.speedOf(p) * 0.036)} km/h`, x - 8, y + bh * (1 - p / 100));
    const rb = $('#roll i'); if (rb) rb.style.width = p + '%';
  }
  const A = S.anim;
  if (A && now >= A.simEnd) {
    const k = Math.min(1, (now - A.simEnd) / 220), sz = (A.msg.big ? Math.min(54, W / 9) : Math.min(30, W / 15)) * (0.6 + 0.4 * k);
    centerText(A.msg.t, A.msg.c, sz, A.msg.big);
  }
}
function centerText(t, color, size, glow) {
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${size}px system-ui,sans-serif`;
  const y = V.H * 0.42;
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineJoin = 'round'; ctx.strokeText(t, V.cx, y);
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = size / 2; }
  ctx.fillStyle = color; ctx.fillText(t, V.cx, y);
  ctx.restore();
}
let drawRaf = 0;
function kick() { if (!drawRaf) drawRaf = requestAnimationFrame(frame); }
function frame(now) {
  drawRaf = 0;
  advance(now);
  const sc = scene(now);
  const target = S.anim && sc.ball ? clamp(sc.ball.z - 330, 0, 1500) : S.anim ? S.cam : 0;
  const dt = Math.min(0.1, (now - (S.lastFrame || now)) / 1000); S.lastFrame = now;
  S.cam += (target - S.cam) * Math.min(1, dt * (S.anim ? 8 : 4));
  if (Math.abs(target - S.cam) < 0.5) S.cam = target;
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  drawLane(now);
  if (canAim()) drawAim();
  const objs = sc.pins.map((p) => ({ z: p.z, f: () => drawPin(p, now) }));
  if (sc.ball) objs.push({ z: sc.ball.z, f: () => drawBall(sc.ball, sc.color) });
  objs.sort((a, b) => b.z - a.z).forEach((o) => o.f());
  drawInset(sc); drawHud(sc, now);
  if (S.anim || S.charge || S.cam !== target) kick(); else S.lastFrame = 0;
}

/* ----- input: drag the ball to stand, tap/drag the lane to aim, hold Roll or Space for power ----- */
function local(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function dragTo(x, y) {
  if (S.drag === 'pos') S.x = clamp(Math.round(((x - V.cx) / scl(0)) * 2) * 5, -C.XMAX, C.XMAX);
  else {
    const s = (y - V.hy) / V.Hc; if (s <= 0) return;
    const z = (V.S0 * V.Lr) / s - V.Lr + S.cam - 60; if (z < 150) return;
    S.aim = clamp(Math.round((((x - V.cx) / s - S.x / 10) / z) * DY), -AIMMAX, AIMMAX);
  }
  syncCtl(); kick();
}
cv.addEventListener('pointerdown', (e) => {
  if (!canAim()) return;
  const [x, y] = local(e), b = proj(S.x / 10, 0), r = C.BR * b[2];
  S.drag = (Math.abs(x - b[0]) < Math.max(26, r * 1.6) && Math.abs(y - (b[1] - r)) < Math.max(30, r * 2)) || y > V.H - 24 ? 'pos' : 'aim';
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
  dragTo(x, y);
});
cv.addEventListener('pointermove', (e) => { if (S.drag) dragTo(...local(e)); });
for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { S.drag = ''; syncCtl(); });
document.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) startCharge(); return; }
  if (!canAim()) return;
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'ArrowRight') S.aim = clamp(S.aim + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 25 : 5), -AIMMAX, AIMMAX);
  else if (k === 'a' || k === 'A' || k === 'd' || k === 'D') S.x = clamp(S.x + (k.toLowerCase() === 'a' ? -10 : 10), -C.XMAX, C.XMAX);
  else if (k === 'ArrowUp' || k === 'ArrowDown') S.hook = clamp(S.hook + (k === 'ArrowUp' ? -5 : 5), -100, 100);
  else return;
  e.preventDefault(); syncCtl(); kick();
});
document.addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'auto') { tk.setAuto(!K.auto); return; }
  if (a === 'rules') { if (e.target.closest('.box') && b.classList.contains('ov')) return; S.rules = !S.rules; render(); return; }
  if (a === 'ready') { tk.ready(b.dataset.on === '1').catch((err) => toast(err.message)); return; }
  if (a === 'sit') { tk.sit(+b.dataset.s).catch((err) => toast(err.message)); return; }
  if (a === 'create') { dapp.table.create({ mode: 'ten', name: '', vis: $('#cpub') ? $('#cpub').checked : true }).catch((err) => toast(err.message)); }
});
new ResizeObserver(resize).observe($('#stage'));
addEventListener('resize', () => { resize(); schedule(); });
setInterval(() => { advance(performance.now()); if (K.G && K.stage === 'play') schedule(); }, 250);
dapp.on('table', schedule);
buildCtl(); resize();
dapp.ready().then((info) => {
  const l = info.locale || 'en';
  lang = TXT[l] ? l : l.startsWith('zh') ? (/TW|HK|Hant/i.test(l) ? 'zh-TW' : 'zh-CN') : 'en';
  buildCtl(); render();
});
