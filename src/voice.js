/* ---------- table voice over NKN (§17.11) ----------
   Opus (WebCodecs) frames batched every ~200 ms and relayed by the table host, so nobody's IP address
   is exposed. Push-to-talk by default; open mic uses a simple level gate. Everything (microphone,
   encoder, decoders, audio context) is torn down when voice is left or the table goes away. */
const Voice = {
  r: null, on: false, ctx: null, mic: null, src: null, node: null, enc: null, flushT: 0,
  mode: 'ptt', talk: false, q: 0, ts: 0, buf: [], gate: 0, level: 0,
  peers: new Map(), speak: new Map(), muted: new Set(),
  supported() {
    return typeof AudioEncoder === 'function' && typeof AudioDecoder === 'function' && typeof AudioData === 'function' &&
      typeof (window.AudioContext || window.webkitAudioContext) === 'function' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  },
  async join(r) {
    if (!this.supported()) throw new Error('voiceUnsupported');
    if (this.r && this.r !== r) this.leave();
    this.r = r; this.on = true;
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC({ sampleRate: 48000 }); }
    try { await this.ctx.resume(); } catch { /* resumes on next gesture */ }
    Rooms.tCtl(r, App.me.pk, { a: 'voice', on: true });
    UI.voiceChanged && UI.voiceChanged();
  },
  leave(silent) {
    this.micOff();
    for (const p of this.peers.values()) try { p.dec.close(); } catch { /* closed */ }
    this.peers.clear(); this.speak.clear();
    if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; }
    const r = this.r; this.r = null; this.on = false;
    if (r && !silent && Rooms.alive(r)) Rooms.tCtl(r, App.me.pk, { a: 'voice', on: false });
    UI.voiceChanged && UI.voiceChanged();
  },
  async micOn() {
    if (!this.on || !this.ctx) throw new Error('voiceOff');
    if (this.mic) return;
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (!this.on || !this.ctx) { s.getTracks().forEach((t) => t.stop()); return; }
    this.mic = s;
    const enc = new AudioEncoder({ output: (ch) => this.onChunk(ch), error: (e) => { log('voice enc', e); this.micOff(); UI.voiceChanged && UI.voiceChanged(); } });
    enc.configure({ codec: 'opus', sampleRate: this.ctx.sampleRate, numberOfChannels: 1, bitrate: 20000 });
    this.enc = enc;
    this.src = this.ctx.createMediaStreamSource(s);
    this.node = this.ctx.createScriptProcessor(2048, 1, 1);
    this.node.onaudioprocess = (e) => this.onPcm(e.inputBuffer.getChannelData(0));
    this.src.connect(this.node); this.node.connect(this.ctx.destination);
    this.flushT = setInterval(() => this.flush(), 200);
    UI.voiceChanged && UI.voiceChanged();
  },
  micOff() {
    clearInterval(this.flushT); this.flushT = 0;
    if (this.node) { this.node.onaudioprocess = null; try { this.node.disconnect(); } catch { /* gone */ } this.node = null; }
    if (this.src) { try { this.src.disconnect(); } catch { /* gone */ } this.src = null; }
    if (this.mic) { this.mic.getTracks().forEach((t) => t.stop()); this.mic = null; }
    if (this.enc) { try { this.enc.close(); } catch { /* closed */ } this.enc = null; }
    this.buf = []; this.talk = false; this.level = 0;
  },
  setTalk(on) { this.talk = !!on; if (!on) this.flush(); UI.voiceTick && UI.voiceTick(); },
  onPcm(f32) {
    let s = 0; for (let i = 0; i < f32.length; i++) s += f32[i] * f32[i];
    const rms = Math.sqrt(s / f32.length), now = performance.now(); this.level = rms;
    const send = this.mode === 'ptt' ? this.talk : rms > 0.012 ? ((this.gate = now + 600), true) : now < this.gate;
    if (!send || !this.enc || this.enc.state !== 'configured') return;
    const data = new Float32Array(f32);
    const ad = new AudioData({ format: 'f32-planar', sampleRate: this.ctx.sampleRate, numberOfFrames: data.length, numberOfChannels: 1, timestamp: this.ts, data });
    this.ts += Math.round((data.length / this.ctx.sampleRate) * 1e6);
    try { this.enc.encode(ad); } finally { ad.close(); }
    this.speak.set(App.me.pk, Date.now());
  },
  onChunk(ch) {
    const b = new Uint8Array(ch.byteLength); ch.copyTo(b);
    if (b.length <= 400) this.buf.push(b64(b));
    if (this.buf.length >= 15) this.flush();
  },
  flush() {
    if (!this.buf.length || !this.r) return;
    Rooms.voSend(this.r, ++this.q, this.buf.splice(0));
    UI.voiceTick && UI.voiceTick();
  },
  onFrames(r, from, q, f) {
    if (!this.on || r !== this.r || !this.ctx || from === App.me.pk || this.muted.has(from) || App.blocked.has(from)) return;
    let p = this.peers.get(from);
    if (!p) {
      if (this.peers.size >= TB.MAX) return;
      p = { at: 0, q: 0, ts: 0, dec: null };
      p.dec = new AudioDecoder({ output: (ad) => this.play(p, ad), error: (e) => { log('voice dec', e); this.peers.delete(from); } });
      p.dec.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1 });
      this.peers.set(from, p);
    }
    if (q && q <= p.q) return; p.q = q;
    if (p.dec.decodeQueueSize > 60) return;
    for (const s of f) {
      let b; try { b = unb64(s); } catch { continue; }
      if (!b.length || b.length > 400) continue;
      try { p.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: p.ts, data: b })); } catch { continue; }
      p.ts += 20000;
    }
    this.speak.set(from, Date.now());
    UI.voiceTick && UI.voiceTick();
  },
  play(p, ad) {
    try {
      if (!this.ctx) return;
      const n = ad.numberOfFrames, ch = new Float32Array(n);
      ad.copyTo(ch, { planeIndex: 0, format: 'f32-planar' });
      const buf = this.ctx.createBuffer(1, n, ad.sampleRate); buf.copyToChannel(ch, 0);
      const now = this.ctx.currentTime;
      if (p.at < now + 0.04 || p.at > now + 1.5) p.at = now + 0.18;
      const s = this.ctx.createBufferSource(); s.buffer = buf; s.connect(this.ctx.destination); s.start(p.at); p.at += n / ad.sampleRate;
    } catch (e) { log('voice play', e); } finally { ad.close(); }
  },
  speaking(pk) { return Date.now() - (this.speak.get(pk) || 0) < 500; },
};
