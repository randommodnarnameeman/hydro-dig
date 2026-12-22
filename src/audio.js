// Procedural Web Audio sound engine for tactile Hydroneer feedback

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this._sharedNoise = null;
    this.muted = false;
    this.lastPlay = {};
  }

  unlock() {
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.12;

        this.masterGain.connect(this.compressor).connect(this.ctx.destination);
        this._sharedNoise = null;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio initialization failures on restricted environments
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
    }
    return this.muted;
  }

  _out() {
    return this.masterGain || this.ctx.destination;
  }

  _canPlay(key, cooldownMs = 55) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (this.lastPlay[key] !== undefined && now - this.lastPlay[key] < cooldownMs) return false;
    this.lastPlay[key] = now;
    return true;
  }

  _getNoiseBuffer() {
    if (this._sharedNoise) return this._sharedNoise;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * 1.0));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._sharedNoise = buffer;
    return buffer;
  }

  _createNoiseSlice(duration = 0.15) {
    const buffer = this._getNoiseBuffer();
    const safeDur = Math.max(0.01, Math.min(buffer.duration, duration));
    const maxOffset = Math.max(0, buffer.duration - safeDur);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    return { src, offset: Math.random() * maxOffset, duration: safeDur };
  }

  _cleanupOnEnd(source, ...nodes) {
    source.onended = () => {
      try { source.disconnect(); } catch {}
      for (const node of nodes) {
        if (node) {
          try { node.disconnect(); } catch {}
        }
      }
    };
  }

  playDig() {
    if (!this._canPlay('dig', 90)) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    // crunch noise
    const { src, offset, duration } = this._createNoiseSlice(0.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520 + Math.random() * 200, t);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(gain).connect(out);
    this._cleanupOnEnd(src, filter, gain);
    src.start(t, offset, duration);
    src.stop(t + duration);

    // low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.22, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g2).connect(out);
    this._cleanupOnEnd(osc, g2);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playPickaxe() {
    if (!this._canPlay('pick', 110)) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    // filtered strike body
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1120 + Math.random() * 180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.085);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(750, t + 0.085);
    filter.Q.value = 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(filter).connect(gain).connect(out);
    this._cleanupOnEnd(osc, filter, gain);
    osc.start(t);
    osc.stop(t + 0.12);

    // metallic ring overtone
    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2280 + Math.random() * 240, t);
    ring.frequency.exponentialRampToValueAtTime(1920, t + 0.11);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.055, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    ring.connect(rg).connect(out);
    this._cleanupOnEnd(ring, rg);
    ring.start(t);
    ring.stop(t + 0.13);
  }

  playSplash() {
    if (!this._canPlay('splash', 110)) return;
    const t = this.ctx.currentTime;
    const { src, offset, duration } = this._createNoiseSlice(0.26);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.25);
    filter.Q.value = 1.0;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(gain).connect(this._out());
    this._cleanupOnEnd(src, filter, gain);
    src.start(t, offset, duration);
    src.stop(t + duration);
  }

  playClink(high = false) {
    const key = high ? 'clink_hi' : 'clink_lo';
    if (!this._canPlay(key, 75)) return;
    const t = this.ctx.currentTime;
    const base = high ? 1750 : 1120;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base + Math.random() * 260, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playGem() {
    if (!this._canPlay('gem', 100)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [880, 1318, 1760].forEach((f, idx) => {
      const start = t + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  playSell() {
    if (!this._canPlay('sell', 80)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [784, 987, 1175, 1568].forEach((f, idx) => {
      const start = t + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  playSmelt() {
    if (!this._canPlay('smelt', 110)) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    // steam sizzle
    const { src, offset, duration } = this._createNoiseSlice(0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(out);
    this._cleanupOnEnd(src, filter, g);
    src.start(t, offset, duration);
    src.stop(t + duration);

    // low furnace whoosh
    const whoosh = this._createNoiseSlice(0.26);
    const wf = this.ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(220, t);
    wf.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    wf.Q.value = 1.1;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.14, t);
    wg.gain.exponentialRampToValueAtTime(0.001, t + whoosh.duration);
    whoosh.src.connect(wf).connect(wg).connect(out);
    this._cleanupOnEnd(whoosh.src, wf, wg);
    whoosh.src.start(t, whoosh.offset, whoosh.duration);
    whoosh.src.stop(t + whoosh.duration);

    // molten ingot chime
    const ping = this.ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(660, t + 0.04);
    ping.frequency.exponentialRampToValueAtTime(495, t + 0.2);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.07, t + 0.04);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    ping.connect(pg).connect(out);
    this._cleanupOnEnd(ping, pg);
    ping.start(t + 0.04);
    ping.stop(t + 0.24);
  }

  playPlace() {
    if (!this._canPlay('place', 80)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playRepair() {
    if (!this._canPlay('repair', 120)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [540, 720].forEach((f, i) => {
      const start = t + i * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, start);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = f * 2;
      filter.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.06);
      osc.connect(filter).connect(g).connect(out);
      this._cleanupOnEnd(osc, filter, g);
      osc.start(start);
      osc.stop(start + 0.07);
    });
  }

  playBuy() {
    if (!this._canPlay('buy', 70)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [523, 659, 784, 1046].forEach((f, i) => {
      const start = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  playDrillThump(volume = 0.08) {
    if (!this._canPlay('drill', 180)) return;
    const t = this.ctx.currentTime;
    const safeVol = Number.isFinite(volume) ? Math.max(0.001, Math.min(0.12, volume)) : 0.08;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(88, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(safeVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  playError() {
    if (!this._canPlay('err', 150)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [185, 138].forEach((f, i) => {
      const start = t + i * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.linearRampToValueAtTime(f * 0.85, start + 0.06);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.065);
      osc.connect(filter).connect(g).connect(out);
      this._cleanupOnEnd(osc, filter, g);
      osc.start(start);
      osc.stop(start + 0.075);
    });
  }
}
