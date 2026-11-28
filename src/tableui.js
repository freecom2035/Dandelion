/* ---------- table panel: seats, spectators, scores, chat and voice for the current table (§17.11) ---------- */
const QUICK = ['quick1', 'quick2', 'quick3', 'quick4', 'quick5', 'quick6'];
Object.assign(UI, {
  tpOpen: false,
  tableName(id, tb) { return TB.BOT.test(id) ? (tb && tb.bots[id]) || '🤖' : nameOf(id); },
  tableAv(id, n) { return TB.BOT.test(id) ? `<span class="av botav" style="width:${n}px;height:${n}px">🤖</span>` : avatar(id, n); },
  /* the panel shows while the current app belongs to the table's owner */
  tableHere() { const r = Rooms.table(); return r && this.v.mode === 'app' && this.v.chain.includes(r.app) ? r : null; },
  renderTablePanel() {
    const el = $('#tablePanel'), wrap = $('#appWrap'); if (!el) return;
    const r = this.tableHere();
    wrap && wrap.classList.toggle('withtable', !!r);
    wrap && wrap.classList.toggle('tpopen', !!r && this.tpOpen);
    if (!r) { el._h = null; el.innerHTML = ''; el._room = null; return; }
    if (el._room !== r.id) {
      el._room = r.id; el._h = null;
      el.innerHTML = `<div id="tpTop" class="tptop scroll"></div><div class="tpchat"><div id="tpChat" class="scroll"></div>
        <div class="quick">${QUICK.map((q) => `<button data-act="tbQuick" data-q="${q}">${esc(t(q))}</button>`).join('')}</div>
        <form id="tpForm" class="tpin"><input id="tpIn" maxlength="${TB.CHAT_LEN}" placeholder="${t('chatPh')}" autocomplete="off"><button class="btn pri sm">${t('send')}</button></form></div>`;
      $('#tpForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#tpIn'); try { Rooms.chatSend(r, i.value); i.value = ''; } catch (x) { toast(errText(x), 'bad'); } });
      this.renderChat(r, true);
    }
    setHTML($('#tpTop'), this.tableTopHtml(r));
  },
  tableTopHtml(r) {
    const tb = r.tb, me = App.me.pk, host = r.mine, hostPk = r.mine ? me : r.hostPk, g = Apps.reg[tb.g], modes = modesOf(g), md = modes[tb.mode];
    const members = this.tableMembers(r), seated = new Set(tb.seats.filter(Boolean)), mySeat = tb.seats.indexOf(me);
    let h = `<div class="tph"><div class="grow" style="min-width:0"><div class="row" style="gap:6px"><b class="ell">${esc(tb.name || t('tableDefault'))}</b>${tb.lock ? `<span title="${t('tblPrivate')}">🔒</span>` : ''}${tb.vis ? '' : `<span class="tag" title="${t('tblHiddenTip')}">${t('tblHidden')}</span>`}</div>
      <div class="small muted ell">${esc((g && g.icon) || '🎲')} ${esc(g ? Apps.title(g) : t('tblNoGame'))}${md ? ' · ' + esc(locText(md.title, 30)) : ''}${tb.play ? ` · <span class="tag ac">${t('tblPlaying', { n: tb.play })}</span>` : ''}</div></div>
      <button class="ibtn" data-act="tbInvite" title="${t('tblInvite')}">🔗</button>${host ? `<button class="ibtn" data-act="tbOpts" title="${t('tblSettings')}">⚙</button>` : ''}<button class="ibtn" data-act="tbLeave" title="${t('tblLeave')}">⏻</button></div>`;
    if (!g) h += `<div class="warnbox small">${t('tblNeedGame')} ${Apps.builtins.has(tb.g) ? `<button class="btn sm pri" data-act="tbInstallGame">${t('install')}</button>` : !host && tb.gp ? `<button class="btn sm pri" data-act="tbFetchGame">⬇ ${t('tblGetGame')}</button>` : ''}</div>`;
    else if (!host && tb.gp && cmpVer(tb.gp.v, g.version) > 0) h += `<div class="warnbox small">${esc(t('tblHostVer', { v: tb.gp.v, x: g.version }))} <button class="btn sm" data-act="tbFetchGame">⬇ ${t('tblGetUpdate')}</button></div>`;
    if (host) h += `<div class="row small" style="margin:6px 0"><button class="btn sm" data-act="tbGame" ${tb.play ? 'disabled' : ''}>🎲 ${t('tblSwitch')}</button>${tb.play ? `<span class="muted">${t('tblLocked')}</span>` : ''}</div>`;
    h += `<div class="tpsec">${t('tblSeats')} <span class="muted">${seated.size}/${tb.seats.length}</span></div><div class="seats">`;
    tb.seats.forEach((id, i) => {
      if (!id) {
        h += `<div class="seat empty"><span class="sn">${i + 1}</span><span class="grow muted">${t('tblEmpty')}</span>
          ${!tb.play && mySeat !== i ? `<button class="btn sm" data-act="tbSit" data-s="${i}">${t('tblSit')}</button>` : ''}${host && !tb.play && md && md.bots ? `<button class="btn sm" data-act="tbBot" data-s="${i}" title="${t('tblAddBot')}">+🤖</button>` : ''}</div>`;
        return;
      }
      const bot = TB.BOT.test(id), away = tb.away.includes(id), rd = bot || tb.ready.includes(id);
      h += `<div class="seat ${id === me ? 'me' : ''}"><span class="sn">${i + 1}</span>${this.tableAv(id, 22)}<span class="grow ell">${esc(this.tableName(id, tb))}${id === hostPk ? ` <span class="tag">${t('tblHost')}</span>` : ''}${id === me ? ` <span class="tag">${t('you')}</span>` : ''}</span>
        ${away ? `<span class="tag bad">${t('tblAway')}</span>` : tb.play ? '' : rd ? `<span class="tag ok">${t('tblReady')}</span>` : `<span class="tag">${t('tblNotReady')}</span>`}
        ${tb.voice.includes(id) ? `<span class="vo ${Voice.speaking(id) ? 'on' : ''}" data-vo="${id}">${Voice.speaking(id) ? '🔊' : '🎙'}</span>` : ''}
        ${host && bot && !tb.play ? `<button class="ibtn sm" data-act="tbUnbot" data-s="${i}" title="${t('remove')}">✕</button>` : ''}${host && !bot && id !== me ? `<button class="ibtn sm" data-act="tbMember" data-pk="${id}">⋯</button>` : ''}</div>`;
    });
    h += '</div>';
    if (!tb.play) {
      if (mySeat >= 0) h += `<div class="row small" style="margin:6px 0">${tb.ready.includes(me) ? `<button class="btn sm" data-act="tbReady" data-on="0">${t('tblUnready')}</button>` : `<button class="btn pri sm" data-act="tbReady" data-on="1">✓ ${t('tblGetReady')}</button>`}<button class="btn ghost sm" data-act="tbStand">${t('tblStand')}</button></div>`;
      else h += `<div class="small muted" style="margin:6px 0">${t('tblSpectating')}</div>`;
    } else if (mySeat < 0) h += `<div class="small muted" style="margin:6px 0">👀 ${t('tblSpectating')}</div>`;
    const spect = members.filter((pk) => !seated.has(pk));
    if (spect.length) h += `<div class="tpsec">${t('tblSpectators')} <span class="muted">${spect.length}</span></div><div class="chips">${spect.map((pk) => `<span class="chip">${avatar(pk, 16)} ${esc(nameOf(pk))}${tb.voice.includes(pk) ? (Voice.speaking(pk) ? ' 🔊' : ' 🎙') : ''}${host && pk !== me ? `<button class="ibtn sm" data-act="tbMember" data-pk="${pk}">⋯</button>` : ''}</span>`).join('')}</div>`;
    h += this.voiceHtml(r);
    const sc = Object.entries(tb.scores).sort((a, b) => b[1] - a[1]);
    h += `<div class="tpsec">${t('tblScores')} <span class="muted">${t('tblRounds', { n: tb.rounds.length })}</span>${host && !tb.play && tb.rounds.length ? `<button class="ibtn sm" data-act="tbReset" title="${t('tblReset')}">↺</button>` : ''}</div>`;
    h += sc.length ? `<div class="scores">${sc.map(([id, v]) => `<div class="row small">${this.tableAv(id, 16)}<span class="grow ell">${esc(this.tableName(id, tb))}</span><b class="${v > 0 ? 'okc' : v < 0 ? 'badc' : ''}">${v > 0 ? '+' : ''}${v}</b></div>`).join('')}</div>` : `<div class="small muted">${t('tblNoScores')}</div>`;
    if (tb.rounds.length) {
      h += `<details class="small" style="margin-top:4px"><summary>${t('tblHistory')}</summary>${tb.rounds.slice().reverse().slice(0, 12).map((x) => {
        const gg = Apps.reg[x.g], m2 = modesOf(gg)[x.mode];
        const d = Object.entries(x.d).map(([id, v]) => `${esc(this.tableName(id, tb))} ${v > 0 ? '+' : ''}${v}`).join(' · ') || esc(x.sum || '—');
        const humans = x.players.filter((p) => !TB.BOT.test(p));
        return `<div class="round"><div class="row"><b>#${x.n}</b><span class="muted ell grow">${esc(gg ? gg.icon : '')} ${esc(m2 ? locText(m2.title, 20) : x.mode)}</span><span title="${t('tblAgreeTip')}">${x.ok.length >= humans.length ? '✅' : '⏳'} ${x.ok.length}/${humans.length}</span>${x.bot ? ' 🤖' : ''}</div><div class="muted">${d}</div></div>`;
      }).join('')}</details>`;
    }
    return h;
  },
  tableMembers(r) { return r.mine ? Rooms.memberList(r) : r.tb.members.length ? r.tb.members : r.members; },
  voiceHtml(r) {
    if (!Voice.supported()) return `<div class="tpsec">${t('voice')}</div><div class="small muted">${t('voiceUnsupported')}</div>`;
    if (!Voice.on || Voice.r !== r) return `<div class="tpsec">${t('voice')}</div><div class="row small"><button class="btn sm" data-act="vcJoin">🎧 ${t('voiceJoin')}</button><span class="muted">${t(Nos.ready() ? 'voiceHintNos' : 'voiceHint')}</span></div>`;
    const mic = !!Voice.mic, ptt = Voice.mode === 'ptt';
    return `<div class="tpsec">${t('voice')} <span class="muted">${mic ? (ptt ? t('voicePtt') : t('voiceOpen')) : t('voiceListening')}</span></div>
      <div class="row small wrap">${ptt ? `<button class="btn ${Voice.talk ? 'pri' : ''} sm" id="pttBtn" title="${t('voicePttTip')}">🎙 ${Voice.talk ? t('voiceTalking') : t('voiceHold')}</button>` : `<button class="btn sm ${mic ? 'pri' : ''}" data-act="vcMic">${mic ? '🎙 ' + t('voiceMicOn') : '🔇 ' + t('voiceMicOff')}</button>`}
        <button class="btn ghost sm" data-act="vcMode">${ptt ? t('voiceToOpen') : t('voiceToPtt')}</button><button class="btn ghost sm" data-act="vcLeave">${t('voiceLeave')}</button></div>
      ${!ptt ? `<div class="small muted">${t('voiceEcho')}</div>` : ''}`;
  },
  renderChat(r, all) {
    const box = $('#tpChat'); if (!box || !r) return;
    if (all) box.innerHTML = r.chat.length ? '' : `<div class="small muted" style="padding:8px">${t('chatEmpty')}</div>`;
    const line = (c) => { if (App.blocked.has(c.f)) return ''; return `<div class="cl ${c.f === App.me.pk ? 'me' : ''}"><span class="cn">${esc(nameOf(c.f))}</span><span class="cx">${esc(c.x)}</span></div>`; };
    if (all) box.insertAdjacentHTML('beforeend', r.chat.map(line).join(''));
    box.scrollTop = box.scrollHeight;
    return line;
  },
  tableChat(r, c) {
    const el = $('#tablePanel'); if (!el || el._room !== r.id) return;
    const box = $('#tpChat'); if (!box) return;
    if (r.chat.length === 1) box.innerHTML = '';
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    if (!App.blocked.has(c.f)) box.insertAdjacentHTML('beforeend', `<div class="cl ${c.f === App.me.pk ? 'me' : ''}"><span class="cn">${esc(nameOf(c.f))}</span><span class="cx">${esc(c.x)}</span></div>`);
    while (box.children.length > TB.CHAT) box.firstChild.remove();
    if (near || c.f === App.me.pk) box.scrollTop = box.scrollHeight;
    if (!this.tpOpen && c.f !== App.me.pk) { this.tpUnread = (this.tpUnread || 0) + 1; this.renderAppBar(); }
  },
  tableChanged(r, why) {
    if (!r && why && why !== 'left') toast(t('tblClosed_' + why) !== 'tblClosed_' + why ? t('tblClosed_' + why) : t('tblClosed'), why === 'kicked' ? 'bad' : '');
    if (this.v.mode !== 'app') return;
    clearTimeout(this._tpT); this._tpT = setTimeout(() => { this.renderTablePanel(); this.renderAppBar(); }, 30);
  },
  tableDetached(r) { if (this.v.mode !== 'app' || !this.v.chain.includes(r.app)) toast(t('tblDetached', { s: Math.round(TB.GRACE / 1000) })); },
  tableNeedsGame() { this.tableChanged(Rooms.table()); },
  voiceChanged() { this.tableChanged(Rooms.table()); },
  voiceTick() { if (this._vtT) return; this._vtT = setTimeout(() => { this._vtT = 0; const r = this.tableHere(); if (r) setHTML($('#tpTop'), this.tableTopHtml(r)); }, 250); },
  tableGameDialog(r) {
    const owner = Apps.reg[r.app], kids = Apps.children(r.app).filter((c) => tableOwner(c.key) === r.app);
    const opts = kids.flatMap((c) => Object.entries(modesOf(c)).map(([m, md]) => `<button class="card gm ${r.tb.g === c.key && r.tb.mode === m ? 'on' : ''}" data-g="${c.key}" data-m="${m}"><span class="appico">${esc(c.icon || '🎲')}</span><div class="grow" style="text-align:left"><b>${esc(locText(md.title, 30))}</b><div class="small muted">${esc(Apps.title(c))} · ${t('tblSeatsN', { n: md.min < md.seats ? md.min + '–' + md.seats : md.seats })}${md.bots ? ' · 🤖' : ''}</div>${md.desc ? `<div class="small muted">${esc(locText(md.desc, 200))}</div>` : ''}</div></button>`)).join('');
    const m = modal({ title: t('tblSwitch') + ' · ' + (owner ? Apps.title(owner) : ''), body: `<div class="small muted" style="margin-bottom:8px">${t('tblSwitchHint')}</div><div class="gmlist">${opts || t('tblNoGames')}</div>` });
    m.el.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
      try { Rooms.tCtl(r, App.me.pk, { a: 'game', g: b.dataset.g, mode: b.dataset.m }); m.close(true); } catch (e) { toast(errText(e), 'bad'); }
    }));
  },
  tableOptsDialog(r) {
    const tb = r.tb;
    const m = modal({
      title: t('tblSettings'),
      body: `<label class="f">${t('tblName')}</label><input class="inp" id="toN" maxlength="40" value="${esc(tb.name)}">
        <label class="row small" style="margin-top:10px"><input type="checkbox" id="toV" ${tb.vis ? 'checked' : ''}> ${t('tblVisible')}</label><div class="small muted">${t('tblVisibleHint')}</div>
        <label class="row small" style="margin-top:10px"><input type="checkbox" id="toL" ${tb.lock ? 'checked' : ''}> ${t('tblPrivate')}</label>
        <input class="inp" id="toP" maxlength="16" placeholder="${t('tblPassPh')}" value="${esc(r.pass || '')}">
        <label class="f">${t('tblMax')}</label><input class="inp" id="toM" type="number" min="${tb.seats.length}" max="${TB.MAX}" value="${tb.max}">`,
      foot: `<button class="btn ghost" data-x>${t('cancel')}</button><button class="btn pri" data-ok>${t('save')}</button>`,
    });
    m.el.querySelector('[data-ok]').onclick = () => {
      const lock = m.el.querySelector('#toL').checked, pass = m.el.querySelector('#toP').value.trim();
      if (lock && !TB.PASS.test(pass)) { toast(t('tblPassBad'), 'bad'); return; }
      try { Rooms.tCtl(r, App.me.pk, { a: 'opts', name: m.el.querySelector('#toN').value.trim(), vis: m.el.querySelector('#toV').checked, lock, pass, max: +m.el.querySelector('#toM').value || tb.max }); m.close(true); } catch (e) { toast(errText(e), 'bad'); }
    };
  },
  async tableAct(a, el) {
    const r = Rooms.table();
    const ctl = (c) => { if (!r) return; try { Rooms.tCtl(r, App.me.pk, c); } catch (e) { toast(errText(e), 'bad'); } };
    switch (a) {
      case 'tbPanel': this.tpOpen = !this.tpOpen; this.tpUnread = 0; this.renderTablePanel(); this.renderAppBar(); return true;
      case 'tbSit': ctl({ a: 'sit', s: +el.dataset.s }); return true;
      case 'tbStand': ctl({ a: 'stand' }); return true;
      case 'tbReady': ctl({ a: 'ready', on: el.dataset.on === '1' }); return true;
      case 'tbBot': { const tb = this.tableHere() && Rooms.table().tb; let n = 1; while (tb && tb.bots['bot' + n]) n++; ctl({ a: 'bot', s: +el.dataset.s, name: t('tblBotN', { n }) }); return true; }
      case 'tbUnbot': ctl({ a: 'unbot', s: +el.dataset.s }); return true;
      case 'tbReset': if (await ask(t('tblReset'), esc(t('tblResetQ')), t('tblReset'), true)) ctl({ a: 'reset' }); return true;
      case 'tbGame': if (r) this.tableGameDialog(r); return true;
      case 'tbOpts': if (r) this.tableOptsDialog(r); return true;
      case 'tbInvite': {
        if (!r) return true;
        const code = Rooms.code(r);
        modal({ title: t('tblInvite'), body: `<div class="small muted">${t(r.tb.lock ? 'tblInviteHintLock' : 'tblInviteHint')}</div><div class="codebox"><code>${esc(code)}</code><button class="btn sm" data-act="copy" data-copy="${esc(code)}">${t('copy')}</button></div>` });
        return true;
      }
      case 'tbLeave': if (r && (!r.tb.play || r.tb.seats.indexOf(App.me.pk) < 0 || (await ask(t('tblLeave'), esc(t('tblLeaveQ')), t('tblLeave'), true)))) { const owner = r.app; Rooms.close(r.id); location.hash = '#/a/' + Apps.chainOf(owner).join('/'); } return true;
      case 'tbMember': {
        if (!r) return true;
        const pk = el.dataset.pk, muted = r.tb.mute.includes(pk);
        popover(el, `<button data-v="mute">${muted ? t('tblUnmute') : t('tblMute')}</button><button data-v="kick" class="danger">${t('tblKick')}</button>`, (v) => ctl(v === 'kick' ? { a: 'kick', pk } : { a: 'mute', pk, on: !muted }));
        return true;
      }
      case 'tbQuick': if (r) { try { Rooms.chatSend(r, t(el.dataset.q)); } catch (e) { toast(errText(e), 'bad'); } } return true;
      case 'tbFetchGame': {
        const gp = r && !r.mine && r.tb.gp, want = r && r.tb.g; if (!gp) return true;
        el.disabled = true;
        try {
          const p = await Apps.parse(await Blobs.fetch(gp.h, gp.s, [r.host]));
          if (appKeyOf(p.name, p.pub) !== want) throw new Error('badPackage');
          if (await this.installPkg(p, 'room')) Rooms.follow(r);
        } catch (e) { toast(errText(e), 'bad'); } finally { el.disabled = false; }
        return true;
      }
      case 'tbInstallGame': { const p = r && Apps.builtins.get(r.tb.g); if (p && (await this.installPkg(p, 'builtin'))) Rooms.follow(r); return true; }
      case 'vcJoin': if (r) { try { await Voice.join(r); } catch (e) { toast(t(errMsg(e)) || errMsg(e), 'bad'); } } return true;
      case 'vcLeave': Voice.leave(); return true;
      case 'vcMode': {
        Voice.mode = Voice.mode === 'ptt' ? 'open' : 'ptt'; Voice.talk = false;
        if (Voice.mode === 'open' && !Voice.mic) { try { await Voice.micOn(); } catch (e) { toast(t('voiceMicErr', { e: errMsg(e) }), 'bad'); } }
        this.voiceChanged(); return true;
      }
      case 'vcMic': if (Voice.mic) Voice.micOff(); else { try { await Voice.micOn(); } catch (e) { toast(t('voiceMicErr', { e: errMsg(e) }), 'bad'); } } this.voiceChanged(); return true;
      default: return false;
    }
  },
  /* push-to-talk: press and hold; the microphone is opened on the first press and kept until voice is left */
  initPtt() {
    if (this._ptt) return; this._ptt = true;
    const down = async (e) => {
      const b = e.target.closest && e.target.closest('#pttBtn'); if (!b) return;
      e.preventDefault();
      try { if (!Voice.mic) await Voice.micOn(); Voice.setTalk(true); } catch (x) { toast(t('voiceMicErr', { e: errMsg(x) }), 'bad'); }
    };
    const up = () => { if (Voice.talk) Voice.setTalk(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    addEventListener('blur', up);
  },
});
