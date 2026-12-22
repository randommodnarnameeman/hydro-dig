// Procedural Web Audio sound engine for tactile Hydroneer feedback
// 9.7 Upgrade: Chill procedural pentatonic synth music loop + 6 distinct biome ambient soundscapes
// with independent Music Volume slider (localStorage: hydro_dig_music_v1) and seamless crossfades.

const BIOME_AMBIENCE = {
  riverbank: { type: 'bandpass', freq: 340, q: 0.55, lfoFreq: 0.14, lfoDepth: 95, gain: 0.032, drone: 0, noise: 'brown' },
  sunset_clay: { type: 'bandpass', freq: 480, q: 0.9, lfoFreq: 0.09, lfoDepth: 170, gain: 0.028, drone: 0, noise: 'pink' },
  emerald_canyon: { type: 'bandpass', freq: 620, q: 1.3, lfoFreq: 0.12, lfoDepth: 210, gain: 0.024, drone: 196.0, droneGain: 0.008, noise: 'pink' },
  volcanic_basalt: { type: 'lowpass', freq: 145, q: 1.2, lfoFreq: 0.08, lfoDepth: 55, gain: 0.052, drone: 55.0, droneGain: 0.022, noise: 'brown' },
  frost_glacier: { type: 'highpass', freq: 1150, q: 0.7, lfoFreq: 0.16, lfoDepth: 340, gain: 0.018, drone: 293.66, droneGain: 0.005, noise: 'pink' },
  aether_caldera: { type: 'bandpass', freq: 420, q: 2.2, lfoFreq: 0.07, lfoDepth: 150, gain: 0.022, drone: 110.0, droneGain: 0.016, noise: 'brown' },
};

// Warm C-major / D-dorian chill pentatonic chord voicings (MIDI -> Hz)
const CHORD_PROGRESSIONS = [
  [261.63, 329.63, 392.00, 493.88], // Cmaj7
  [220.00, 261.63, 329.63, 392.00], // Am7
  [174.61, 220.00, 261.63, 329.63], // Fmaj7
  [196.00, 246.94, 293.66, 392.00], // G6
];
const PLUCK_NOTES = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.ambientLfo = null;
    this.ambientLfoGain = null;
    this.ambientDrone = null;
    this.ambientDroneGain = null;
    this._ambientStarted = false;
    this._currentBiome = 'riverbank';

    this.musicBus = null;
    this.musicFilter = null;
    this._musicTimer = null;
    this._musicStep = 0;
    this._musicStarted = false;
    this.musicVolume = 0.38;
    try {
      const savedMusic = Number(localStorage.getItem('hydro_dig_music_v1'));
      if (Number.isFinite(savedMusic) && savedMusic >= 0 && savedMusic <= 1) {
        this.musicVolume = savedMusic;
      }
    } catch {}

    this._sharedNoise = null;
    this._brownNoise = null;
    this._pinkNoise = null;
    this.muted = false;
    this.volume = 0.95;
    try {
      const savedVol = Number(localStorage.getItem('hydro_dig_vol_v1'));
      if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
        this.volume = savedVol;
      }
    } catch {}
    this.lastPlay = {};
    this._pendingQueue = [];
    this._unlockBound = false;
    this._resuming = false;
    this.installGlobalUnlock();
  }

  installGlobalUnlock() {
    if (this._unlockBound || typeof window === 'undefined') return;
    this._unlockBound = true;
    const kick = () => {
      if (!this.muted) this.unlock();
    };
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) {
      window.addEventListener(ev, kick, { passive: true, capture: true });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.muted && this.ctx && this.ctx.state === 'suspended') {
          this.unlock();
        }
      });
    }
  }

  _initGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.12;

    this.masterGain.connect(this.compressor).connect(this.ctx.destination);

    // Dedicated warm lowpass bus for chill procedural background music
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 1400;
    this.musicFilter.Q.value = 0.7;

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.muted ? 0 : this.musicVolume;
    this.musicFilter.connect(this.musicBus).connect(this.masterGain);

    this._sharedNoise = null;
    this._brownNoise = null;
    this._pinkNoise = null;
    this._ambientStarted = false;
    this._musicStarted = false;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.ambientLfo = null;
    this.ambientLfoGain = null;
    this.ambientDrone = null;
    this.ambientDroneGain = null;
    return true;
  }

  _buildAmbientNoiseBuffers() {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * 2.5));
    const brownBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const bData = brownBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.035 * w) / 1.035;
      bData[i] = last * 2.8;
    }
    this._brownNoise = brownBuf;

    const pinkBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const pData = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      pData[i] = (b0 + b1 + b2 + w * 0.015) * 1.9;
    }
    this._pinkNoise = pinkBuf;
  }

  _startRiverAmbience() {
    if (this._ambientStarted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      this._ambientStarted = true;
      this._buildAmbientNoiseBuffers();
      const preset = BIOME_AMBIENCE[this._currentBiome] || BIOME_AMBIENCE.riverbank;

      const src = this.ctx.createBufferSource();
      src.buffer = preset.noise === 'pink' ? this._pinkNoise : this._brownNoise;
      src.loop = true;
      this._ambientNoiseSrc = src;

      const filter = this.ctx.createBiquadFilter();
      filter.type = preset.type;
      filter.frequency.value = preset.freq;
      filter.Q.value = preset.q;
      this.ambientFilter = filter;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = preset.lfoFreq;
      this.ambientLfo = lfo;

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = preset.lfoDepth;
      this.ambientLfoGain = lfoGain;
      lfo.connect(lfoGain).connect(filter.frequency);

      const g = this.ctx.createGain();
      g.gain.value = this.muted ? 0 : preset.gain;
      this.ambientGain = g;

      // Subtle tonal drone oscillator for canyon/volcano/glacier/aether biomes
      const drone = this.ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = preset.drone || 110;
      const dg = this.ctx.createGain();
      dg.gain.value = !this.muted && preset.drone ? preset.droneGain : 0;
      drone.connect(dg).connect(this._out());
      this.ambientDrone = drone;
      this.ambientDroneGain = dg;

      src.connect(filter).connect(g).connect(this._out());
      src.start();
      lfo.start();
      drone.start();
    } catch {
      this._ambientStarted = false;
    }
  }

  // Seamless crossfade between the 6 dig site soundscapes
  setBiome(siteId) {
    const id = BIOME_AMBIENCE[siteId] ? siteId : 'riverbank';
    if (id === this._currentBiome) return;
    this._currentBiome = id;
    if (!this.ctx || !this._ambientStarted || this.ctx.state !== 'running') return;

    const p = BIOME_AMBIENCE[id];
    const now = this.ctx.currentTime;
    const fade = 1.1;

    try {
      if (this.ambientFilter) {
        this.ambientFilter.type = p.type;
        this.ambientFilter.frequency.cancelScheduledValues(now);
        this.ambientFilter.frequency.setValueAtTime(Math.max(40, this.ambientFilter.frequency.value), now);
        this.ambientFilter.frequency.exponentialRampToValueAtTime(Math.max(40, p.freq), now + fade);
        this.ambientFilter.Q.setTargetAtTime(p.q, now, 0.35);
      }
      if (this.ambientLfo) {
        this.ambientLfo.frequency.setTargetAtTime(p.lfoFreq, now, 0.35);
      }
      if (this.ambientLfoGain) {
        this.ambientLfoGain.gain.setTargetAtTime(p.lfoDepth, now, 0.35);
      }
      if (this.ambientGain) {
        this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : p.gain, now, 0.4);
      }
      if (this.ambientDrone && this.ambientDroneGain) {
        if (p.drone) {
          this.ambientDrone.frequency.setTargetAtTime(p.drone, now, 0.45);
          this.ambientDroneGain.gain.setTargetAtTime(this.muted ? 0 : (p.droneGain || 0.01), now, 0.5);
        } else {
          this.ambientDroneGain.gain.setTargetAtTime(0, now, 0.45);
        }
      }
      if (this.musicFilter) {
        const musicCutoff = id === 'aether_caldera' ? 1850 : id === 'frost_glacier' ? 2100 : id === 'volcanic_basalt' ? 980 : 1400;
        this.musicFilter.frequency.setTargetAtTime(musicCutoff, now, 0.6);
      }
    } catch {}
  }

  // Chill procedural pentatonic synth music loop (gentle warm chords + rare crystal plucks)
  _startMusicLoop() {
    if (this._musicStarted || !this.ctx || !this.musicFilter) return;
    this._musicStarted = true;
    const playBar = () => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.005) return;
      const t = this.ctx.currentTime;
      const chordIdx = this._musicStep % CHORD_PROGRESSIONS.length;
      const transpose = this._currentBiome === 'aether_caldera' ? 1.06
        : this._currentBiome === 'volcanic_basalt' ? 0.89
        : this._currentBiome === 'frost_glacier' ? 1.12
        : 1.0;
      const chord = CHORD_PROGRESSIONS[chordIdx];

      // Soft breathing pad chord (4.4s duration, ultra-smooth attack/release)
      for (let i = 0; i < chord.length; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(chord[i] * transpose * 0.5, t);
        // Gentle chorus detune
        osc.detune.setValueAtTime((i - 1.5) * 3.5, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.048 : 0.028, t + 1.1);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.036 : 0.020, t + 2.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);
        osc.connect(g).connect(this.musicFilter);
        this._cleanupOnEnd(osc, g);
        osc.start(t);
        osc.stop(t + 4.5);
      }

      // Occasional delicate crystal pluck notes
      const pluckCount = Math.random() < 0.35 ? 2 : 1;
      for (let p = 0; p < pluckCount; p++) {
        if (Math.random() < 0.25 && p === 0) continue; // breathing room
        const note = PLUCK_NOTES[Math.floor(Math.random() * PLUCK_NOTES.length)] * transpose;
        const start = t + 0.65 + p * (1.25 + Math.random() * 0.7);
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note, start);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.035, start + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 1.45);
        osc.connect(g).connect(this.musicFilter);
        this._cleanupOnEnd(osc, g);
        osc.start(start);
        osc.stop(start + 1.5);
      }

      this._musicStep += 1;
    };

    // Start gently after a tiny breath so SFX come first
    playBar();
    this._musicTimer = setInterval(playBar, 4200);
  }

  setMusicVolume(vol01) {
    const v = Math.max(0, Math.min(1, Number(vol01)));
    if (!Number.isFinite(v)) return;
    this.musicVolume = v;
    try { localStorage.setItem('hydro_dig_music_v1', String(v)); } catch {}
    if (this.musicBus && this.ctx && this.ctx.state !== 'closed') {
      this.musicBus.gain.setTargetAtTime(this.muted ? 0 : v, this.ctx.currentTime, 0.08);
    }
    if (v > 0 && !this.muted) {
      this.unlock();
    }
  }

  _flushQueue() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = performance.now();
    const queue = this._pendingQueue.splice(0, this._pendingQueue.length);
    for (const item of queue) {
      if (now - item.at <= 2500) {
        try { item.fn(); } catch {}
      }
    }
  }

  unlock() {
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        if (!this._initGraph()) return;
      }
      if (this.ctx.state === 'suspended' && !this._resuming) {
        this._resuming = true;
        this.ctx.resume().then(() => {
          this._resuming = false;
          if (!this.muted && this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
          }
          if (this.musicBus && this.ctx) {
            this.musicBus.gain.setValueAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime);
          }
          this._startRiverAmbience();
          this._startMusicLoop();
          this._flushQueue();
        }).catch(() => {
          this._resuming = false;
        });
      } else if (this.ctx.state === 'running') {
        if (!this.muted && this.masterGain) {
          this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        }
        if (this.musicBus) {
          this.musicBus.gain.setValueAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime);
        }
        this._startRiverAmbience();
        this._startMusicLoop();
        this._flushQueue();
      }
    } catch {
      // Ignore audio initialization failures on restricted environments
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      this.unlock();
    }
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    }
    const p = BIOME_AMBIENCE[this._currentBiome] || BIOME_AMBIENCE.riverbank;
    if (this.ambientGain && this.ctx && this.ctx.state !== 'closed') {
      this.ambientGain.gain.setValueAtTime(this.muted ? 0 : p.gain, this.ctx.currentTime);
    }
    if (this.ambientDroneGain && this.ctx && this.ctx.state !== 'closed') {
      this.ambientDroneGain.gain.setValueAtTime(!this.muted && p.drone ? (p.droneGain || 0.01) : 0, this.ctx.currentTime);
    }
    if (this.musicBus && this.ctx && this.ctx.state !== 'closed') {
      this.musicBus.gain.setValueAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime);
    }
    if (!this.muted) {
      this.playClink(true);
    }
    return this.muted;
  }

  setVolume(vol01) {
    const v = Math.max(0, Math.min(1, Number(vol01)));
    if (!Number.isFinite(v)) return;
    this.volume = v;
    try { localStorage.setItem('hydro_dig_vol_v1', String(v)); } catch {}
    if (this.muted && v > 0) this.muted = false;
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : v, this.ctx.currentTime);
    }
    const p = BIOME_AMBIENCE[this._currentBiome] || BIOME_AMBIENCE.riverbank;
    if (this.ambientGain && this.ctx && this.ctx.state !== 'closed') {
      this.ambientGain.gain.setValueAtTime(this.muted ? 0 : p.gain, this.ctx.currentTime);
    }
    if (this.musicBus && this.ctx && this.ctx.state !== 'closed') {
      this.musicBus.gain.setValueAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime);
    }
  }

  _out() {
    return this.masterGain || this.ctx.destination;
  }

  _canPlay(key, cooldownMs = 55, retryFn = null) {
    if (this.muted) return false;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.unlock();
      if (retryFn) {
        this._enqueue(key, retryFn);
      }
      return false;
    }
    if (this.ctx.state !== 'running') {
      this.unlock();
      if (retryFn) {
        this._enqueue(key, retryFn);
      }
      return false;
    }
    const now = performance.now();
    if (this.lastPlay[key] !== undefined && now - this.lastPlay[key] < cooldownMs) return false;
    this.lastPlay[key] = now;
    return true;
  }

  _enqueue(key, fn) {
    const now = performance.now();
    this._pendingQueue = this._pendingQueue.filter((q) => q.key !== key && now - q.at <= 2500);
    if (this._pendingQueue.length >= 4) this._pendingQueue.shift();
    this._pendingQueue.push({ key, fn, at: now });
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
    if (!this._canPlay('dig', 90, () => this.playDig())) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    // crunch noise
    const { src, offset, duration } = this._createNoiseSlice(0.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520 + Math.random() * 220, t);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(gain).connect(out);
    this._cleanupOnEnd(src, filter, gain);
    src.start(t, offset, duration);
    src.stop(t + duration);

    // low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.26, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g2).connect(out);
    this._cleanupOnEnd(osc, g2);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playPickaxe() {
    if (!this._canPlay('pick', 105, () => this.playPickaxe())) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1120 + Math.random() * 200, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.085);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, t);
    filter.frequency.exponentialRampToValueAtTime(750, t + 0.085);
    filter.Q.value = 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(filter).connect(gain).connect(out);
    this._cleanupOnEnd(osc, filter, gain);
    osc.start(t);
    osc.stop(t + 0.12);

    const ring = this.ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(2280 + Math.random() * 260, t);
    ring.frequency.exponentialRampToValueAtTime(1920, t + 0.13);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.075, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    ring.connect(rg).connect(out);
    this._cleanupOnEnd(ring, rg);
    ring.start(t);
    ring.stop(t + 0.15);
  }

  playSplash() {
    if (!this._canPlay('splash', 110, () => this.playSplash())) return;
    const t = this.ctx.currentTime;
    const { src, offset, duration } = this._createNoiseSlice(0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.27);
    filter.Q.value = 1.0;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(gain).connect(this._out());
    this._cleanupOnEnd(src, filter, gain);
    src.start(t, offset, duration);
    src.stop(t + duration);
  }

  playClink(high = false) {
    const key = high ? 'clink_hi' : 'clink_lo';
    if (!this._canPlay(key, 75, () => this.playClink(high))) return;
    const t = this.ctx.currentTime;
    const base = high ? 1760 : 1120;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base + Math.random() * 260, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playGem() {
    if (!this._canPlay('gem', 100, () => this.playGem())) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [880, 1318, 1760, 2217].forEach((f, idx) => {
      const start = t + idx * 0.042;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 3 ? 0.08 : 0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.29);
    });
  }

  playPing() {
    if (!this._canPlay('ping', 180)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [784, 1175].forEach((f, idx) => {
      const start = t + idx * 0.065;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playFrenzy() {
    if (!this._canPlay('frenzy', 400)) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const start = t + idx * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  playSell() {
    if (!this._canPlay('sell', 80, () => this.playSell())) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [784, 987, 1175, 1568, 1976].forEach((f, idx) => {
      const start = t + idx * 0.042;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 4 ? 0.1 : 0.13, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  playSmelt() {
    if (!this._canPlay('smelt', 110, () => this.playSmelt())) return;
    const t = this.ctx.currentTime;
    const out = this._out();

    const { src, offset, duration } = this._createNoiseSlice(0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(out);
    this._cleanupOnEnd(src, filter, g);
    src.start(t, offset, duration);
    src.stop(t + duration);

    const whoosh = this._createNoiseSlice(0.26);
    const wf = this.ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(220, t);
    wf.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    wf.Q.value = 1.1;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.16, t);
    wg.gain.exponentialRampToValueAtTime(0.001, t + whoosh.duration);
    whoosh.src.connect(wf).connect(wg).connect(out);
    this._cleanupOnEnd(whoosh.src, wf, wg);
    whoosh.src.start(t, whoosh.offset, whoosh.duration);
    whoosh.src.stop(t + whoosh.duration);

    const ping = this.ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(660, t + 0.04);
    ping.frequency.exponentialRampToValueAtTime(495, t + 0.2);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.09, t + 0.04);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    ping.connect(pg).connect(out);
    this._cleanupOnEnd(ping, pg);
    ping.start(t + 0.04);
    ping.stop(t + 0.24);
  }

  playPlace() {
    if (!this._canPlay('place', 80, () => this.playPlace())) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playRepair() {
    if (!this._canPlay('repair', 120, () => this.playRepair())) return;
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
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.06);
      osc.connect(filter).connect(g).connect(out);
      this._cleanupOnEnd(osc, filter, g);
      osc.start(start);
      osc.stop(start + 0.07);
    });
  }

  playBuy() {
    if (!this._canPlay('buy', 70, () => this.playBuy())) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      const start = t + i * 0.05;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(g).connect(out);
      this._cleanupOnEnd(osc, g);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  playTravel() {
    if (!this._canPlay('travel', 180, () => this.playTravel())) return;
    const t = this.ctx.currentTime;
    const out = this._out();
    const { src, offset, duration } = this._createNoiseSlice(0.32);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(280, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.28);
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(f).connect(g).connect(out);
    this._cleanupOnEnd(src, f, g);
    src.start(t, offset, duration);
    src.stop(t + duration);

    [440, 660, 880].forEach((freq, i) => {
      const start = t + 0.08 + i * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.1, start);
      og.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
      osc.connect(og).connect(out);
      this._cleanupOnEnd(osc, og);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }

  playDrillThump(volume = 0.09) {
    if (!this._canPlay('drill', 180)) return;
    const t = this.ctx.currentTime;
    const safeVol = Number.isFinite(volume) ? Math.max(0.001, Math.min(0.14, volume)) : 0.09;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.13);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(safeVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this._out());
    this._cleanupOnEnd(osc, g);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playError() {
    if (!this._canPlay('err', 150, () => this.playError())) return;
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
      g.gain.setValueAtTime(0.1, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.065);
      osc.connect(filter).connect(g).connect(out);
      this._cleanupOnEnd(osc, filter, g);
      osc.start(start);
      osc.stop(start + 0.075);
    });
  }
}
