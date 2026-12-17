// Synthesized Web Audio SFX Engine (Zero external assets, anime katana & lightning foley)
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.65);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  slash(pitch = 1.0, heavy = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime((heavy ? 1500 : 2300) * pitch, t);
    filt.frequency.exponentialRampToValueAtTime((heavy ? 240 : 460) * pitch, t + (heavy ? 0.2 : 0.12));
    filt.Q.value = heavy ? 1.6 : 2.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(heavy ? 0.22 : 0.14, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.21 : 0.13));
    src.connect(filt).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.24);

    // Katana steel ring harmonic
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((heavy ? 880 : 1280) * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(260 * pitch, t + 0.1);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(heavy ? 0.095 : 0.055, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  hit(crit = false, pitch = 1.0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = crit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((crit ? 280 : 195) * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.095);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(crit ? 0.18 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);

    const ping = this.ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime((crit ? 2150 : 1480) * pitch, t);
    ping.frequency.exponentialRampToValueAtTime((crit ? 1180 : 820) * pitch, t + 0.085);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(crit ? 0.11 : 0.055, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    ping.connect(pg).connect(this.ctx.destination);
    ping.start(t);
    ping.stop(t + 0.1);
  }

  dash() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(1400, t);
    filt.frequency.exponentialRampToValueAtTime(3800, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(filt).connect(g).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.14);
  }

  lightning(big = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(big ? 1750 : 1280, t);
    osc.frequency.exponentialRampToValueAtTime(big ? 85 : 170, t + (big ? 0.28 : 0.15));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.16 : 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.3 : 0.17));
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = big ? 3000 : 3600;
    bp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(big ? 0.2 : 0.12, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.22 : 0.13));
    src.connect(bp).connect(ng).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.25);
  }

  ultCutIn() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.45);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.28, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.5);

    [1318, 1760, 2637, 3520].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + i * 0.022);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, t + i * 0.022);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36 + i * 0.05);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.022);
      o.stop(t + 0.48);
    });
  }

  ultShatter() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 0.56);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + 0.62);

    [2093, 2489, 3136, 3951, 4698].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t + i * 0.016);
      o.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.44);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.075, t + i * 0.016);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.016);
      o.stop(t + 0.48);
    });
  }

  perfectDodge() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [880, 1320, 1760, 2640].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.025);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.1, t + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.025);
      o.stop(t + 0.36);
    });
  }

  bossSlam() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(98, t);
    o.frequency.exponentialRampToValueAtTime(24, t + 0.4);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 270;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    o.connect(lp).connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.46);
  }

  telegraph() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(540, t);
    o.frequency.exponentialRampToValueAtTime(840, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.17);
  }

  breakGuard() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046, 1568].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.032);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t + i * 0.032);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.032);
      o.stop(t + 0.48);
    });
  }
}

export const audio = new AudioEngine();
