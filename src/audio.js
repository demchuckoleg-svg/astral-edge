// Synthesized Web Audio SFX Engine (Zero external assets, crisp anime swordplay foley)
const AE = (window.AE = window.AE || {});

AE.Audio = {
  ctx: null,
  muted: false,
  noiseBuf: null,

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Pre-build 0.6s white noise buffer for blade whooshes & lightning crackles
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  },

  slash(pitch = 1.0, heavy = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Air slice filtered noise
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime((heavy ? 1400 : 2100) * pitch, t);
    filt.frequency.exponentialRampToValueAtTime((heavy ? 280 : 480) * pitch, t + (heavy ? 0.18 : 0.11));
    filt.Q.value = heavy ? 1.8 : 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(heavy ? 0.22 : 0.14, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.19 : 0.12));

    src.connect(filt).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.22);

    // Metallic blade glint harmonic
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((heavy ? 760 : 1120) * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, t + 0.09);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(heavy ? 0.09 : 0.05, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  },

  hit(crit = false, pitch = 1.0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Punch body thump
    const osc = this.ctx.createOscillator();
    osc.type = crit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((crit ? 260 : 190) * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(crit ? 0.18 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);

    // Crisp katana steel ping
    const ping = this.ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime((crit ? 1950 : 1420) * pitch, t);
    ping.frequency.exponentialRampToValueAtTime((crit ? 1100 : 780) * pitch, t + 0.08);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(crit ? 0.11 : 0.055, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    ping.connect(pg).connect(this.ctx.destination);
    ping.start(t);
    ping.stop(t + 0.1);
  },

  dash() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(1200, t);
    filt.frequency.exponentialRampToValueAtTime(3400, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(filt).connect(g).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.13);
  },

  lightning(big = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(big ? 1600 : 1200, t);
    osc.frequency.exponentialRampToValueAtTime(big ? 90 : 180, t + (big ? 0.26 : 0.14));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.16 : 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.28 : 0.16));
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = big ? 2800 : 3400;
    bp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(big ? 0.2 : 0.12, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.22 : 0.13));
    src.connect(bp).connect(ng).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.25);
  },

  ultCutIn() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Deep sub bass drop + shimmering blade unsheathe
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.42);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.28, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.46);

    [1318, 1760, 2637].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + i * 0.025);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, t + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + i * 0.05);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.025);
      o.stop(t + 0.45);
    });
  },

  ultShatter() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.55);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.6);

    // Dimensional glass-starlight chimes
    [2093, 2489, 3136, 3951].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t + i * 0.015);
      o.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.42);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.075, t + i * 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.015);
      o.stop(t + 0.46);
    });
  },

  perfectDodge() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [880, 1320, 1760].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.03);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.03);
      o.stop(t + 0.36);
    });
  },

  bossSlam() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(26, t + 0.38);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    o.connect(lp).connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.44);
  },

  telegraph() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(780, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.17);
  },

  breakGuard() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046, 1568].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.035);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.035);
      o.stop(t + 0.48);
    });
  },
};
