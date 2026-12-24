// ============================================================
//  Audio 100% procedural (WebAudio, sin archivos externos)
//  Inspirado en audio-design: buses separados + variación de SFX
// ============================================================
import { clamp, damp, rand } from './utils.js';
import { Commentator } from './voice.js';

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.crowdBus = null;
    this.muted = false;
    this.ready = false;
    this.excitement = 0;
    this.targetExcitement = 0;
    this.musicOn = false;
    this._step = 0;
    this._nextNote = 0;
    this._noiseBuf = null;
    this.lastHitAt = 0;
    this.lastFartAt = 0;
    this.lastDogYelpAt = 0;
    this.venueId = 'mercayork';
    this._venueTimer = 1.2;
    this.volMusic = 0.7;
    this.volSfx = 0.85;
    this.volVoice = 0.95;
    this._ducked = false;
    this.voice = new Commentator();
    this._engineOsc = null;
    this._engineOsc2 = null;
    this._engineFilter = null;
    this._engineGain = null;
  }

  // Motor continuo de la moto del jugador (WebAudio procedural).
  _initEngine() {
    if (!this.ctx || this._engineOsc) return;
    const ctx = this.ctx;
    this._engineOsc = ctx.createOscillator();
    this._engineOsc.type = 'sawtooth';
    this._engineOsc.frequency.value = 58;
    this._engineOsc2 = ctx.createOscillator();
    this._engineOsc2.type = 'square';
    this._engineOsc2.frequency.value = 87;
    this._engineFilter = ctx.createBiquadFilter();
    this._engineFilter.type = 'lowpass';
    this._engineFilter.frequency.value = 560;
    this._engineFilter.Q.value = 2.2;
    this._engineGain = ctx.createGain();
    this._engineGain.gain.value = 0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.36;
    this._engineOsc.connect(this._engineFilter);
    this._engineOsc2.connect(g2);
    g2.connect(this._engineFilter);
    this._engineFilter.connect(this._engineGain);
    this._engineGain.connect(this.sfxBus);
    this._engineOsc.start();
    this._engineOsc2.start();
  }

  setEngine(ratio = 0, throttle = false, active = true) {
    if (!this.ready || !this.ctx || !this._engineGain) return;
    const r = clamp(ratio, 0, 1.5);
    const on = active && !this.muted;
    const volKey = Math.round(this.volSfx * 100);
    // Los parametros WebAudio ya interpolan solos: si el objetivo casi no
    // cambio evitamos reprogramar 4 automatizaciones por frame.
    if (this._engOn === on && this._engThr === throttle && this._engVol === volKey &&
        this._engR !== undefined && Math.abs(this._engR - r) < 0.003) return;
    this._engOn = on; this._engThr = throttle; this._engVol = volKey; this._engR = r;
    const now = this.ctx.currentTime;
    const target = on ? (0.022 + r * 0.038 + (throttle ? 0.014 : 0)) * (0.45 + this.volSfx * 0.55) : 0;
    this._engineGain.gain.setTargetAtTime(target, now, 0.06);
    const f = 46 + r * 170 + (throttle ? 17 : 0);
    this._engineOsc.frequency.setTargetAtTime(f, now, 0.055);
    this._engineOsc2.frequency.setTargetAtTime(f * 1.503, now, 0.055);
    this._engineFilter.frequency.setTargetAtTime(330 + r * 1650 + (throttle ? 340 : 0), now, 0.07);
  }

  boost() {
    if (!this.ready) return;
    this._noise(0.5, { gain: 0.2, freq: 900, q: 0.65, filter: 'bandpass', sweep: 2.7, attack: 0.025 });
    this._tone(190, 0.45, { type: 'sawtooth', gain: 0.085, slide: 1.75 });
    this._tone(380, 0.32, { type: 'square', gain: 0.04, slide: 1.5, delay: 0.05 });
  }

  crash() {
    if (!this.ready) return;
    this._noise(0.55, { gain: 0.24, freq: 520, q: 0.55, filter: 'lowpass', sweep: 0.4, attack: 0.004 });
    this._noise(0.32, { gain: 0.16, freq: 2300, q: 1.2, filter: 'bandpass', sweep: 0.6 });
    this._tone(72, 0.42, { type: 'square', gain: 0.13, slide: 0.35 });
    this._tone(180, 0.22, { type: 'triangle', gain: 0.07, slide: 0.45, delay: 0.08 });
  }

  charge(level = 0) {
    if (!this.ready) return;
    this._tone(280 + level * 520, 0.055, { type: 'square', gain: 0.022 + level * 0.018, slide: 1.05 });
    if (level >= 0.99) this._tone(990, 0.09, { type: 'triangle', gain: 0.035 });
  }

  skid() {
    if (!this.ready) return;
    const now = performance.now();
    if (now - (this._lastSkidAt || 0) < 220) return;
    this._lastSkidAt = now;
    this._noise(0.22, { gain: 0.1, freq: 1900, q: 1.6, filter: 'bandpass', sweep: 0.8 });
    this._tone(480, 0.16, { type: 'sawtooth', gain: 0.025, slide: 0.8 });
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9 * this.volSfx;
    this.sfxBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.32 * this.volMusic;
    this.musicBus.connect(this.master);

    this.crowdBus = ctx.createGain();
    this.crowdBus.gain.value = 0.0;
    this.crowdBus.connect(this.master);

    // buffer de ruido reutilizable
    const len = Math.floor(ctx.sampleRate * 2);
    this._noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.ready = true;
    this.voice.prime();
    this._initEngine();
    this._startCrowd();
    this.startMusic();
    // En Linux/Wayland el contexto puede nacer suspendido: forzar resume.
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    ctx.onstatechange = () => {
      if (ctx.state === 'running' && this.musicOn) this._nextNote = ctx.currentTime + 0.1;
    };
  }

  setVolumes(music, sfx, voice) {
    this.volMusic = clamp(Number(music) || 0, 0, 1);
    this.volSfx = clamp(Number(sfx) || 0, 0, 1);
    this.volVoice = clamp(Number(voice) || 0, 0, 1);
    if (this.sfxBus) this.sfxBus.gain.value = 0.9 * this.volSfx;
    if (this.musicBus) this.musicBus.gain.value = (this._ducked ? 0.17 : 0.32) * this.volMusic;
    if (this.voice && this.voice.setVolume) this.voice.setVolume(this.volVoice);
  }

  setMuted(m) {
    this.muted = m;
    if (this.voice) this.voice.setMuted(m);
    if (this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startMusic() {
    if (!this.ready) return;
    this.musicOn = true;
    this._nextNote = this.ctx.currentTime + 0.1;
  }

  stopMusic() {
    this.musicOn = false;
  }

  // ---------------------------------------------------------
  _tone(freq, dur, opts = {}) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const {
      type = 'sine', gain = 0.15, slide = 0, delay = 0,
      attack = 0.004, dest = this.sfxBus, detune = 0,
    } = opts;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.detune.value = detune;
    if (slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest);
    osc.onended = () => {
      try { osc.disconnect(); g.disconnect(); } catch (e) { /* noop */ }
    };
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, opts = {}) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const {
      gain = 0.15, delay = 0, filter = 'bandpass', freq = 900,
      q = 0.8, sweep = 0, dest = this.sfxBus, attack = 0.002,
    } = opts;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.onended = () => {
      try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) { /* noop */ }
    };
    src.start(t0, rand(0, 1.5));
    src.stop(t0 + dur + 0.05);
  }

  _startCrowd() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 780;
    f.Q.value = 0.4;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'highpass';
    f2.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0.0;
    src.connect(f);
    f.connect(f2);
    f2.connect(g);
    g.connect(this.crowdBus);
    src.start(0);
    this._crowdGain = g;
    // murmullo lejano
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.18;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start(0);
    this.crowdBus.gain.value = 0.5;
  }

  // ---------------------------------------------------------
  ui() { this._tone(520, 0.07, { type: 'square', gain: 0.05, slide: 1.4 }); }

  kick(power = 1) {
    const p = clamp(power, 0.25, 1.4);
    this._tone(120, 0.14, { type: 'sine', gain: 0.25 * p, slide: 0.35 });
    this._noise(0.07, { gain: 0.1 * p, freq: 1700, q: 1.2, filter: 'bandpass' });
    this._tone(70, 0.1, { type: 'triangle', gain: 0.12 * p, slide: 0.6, delay: 0.01 });
  }

  pass() {
    this._tone(330, 0.08, { type: 'triangle', gain: 0.09, slide: 1.5 });
  }

  whoosh(power = 0.4) {
    this._noise(0.22, {
      gain: 0.07 + power * 0.06, freq: 420, q: 0.7, filter: 'bandpass',
      sweep: 2.2, attack: 0.03,
    });
  }

  bounce(v = 0.4) {
    this._tone(260 + 120 * v, 0.05, { type: 'sine', gain: 0.035 * (0.4 + v), slide: 0.7 });
  }

  post() {
    this._tone(1180, 0.45, { type: 'square', gain: 0.07, slide: 0.985 });
    this._tone(1790, 0.35, { type: 'sine', gain: 0.05, slide: 0.99, delay: 0.005 });
    this._noise(0.12, { gain: 0.05, freq: 2600, q: 3, filter: 'bandpass' });
  }

  whistle(long = false) {
    const d = long ? 0.75 : 0.32;
    this._tone(2380, d, { type: 'sine', gain: 0.07, slide: 1.02 });
    this._tone(2520, d, { type: 'sine', gain: 0.05, slide: 1.015, delay: 0.01 });
    this._noise(d, { gain: 0.02, freq: 3000, q: 6, filter: 'bandpass' });
  }

  clockTick(sec = 10) {
    if (sec <= 0) return;
    const urgent = sec <= 5;
    this._tone(urgent ? 980 : 640, 0.055, { type: 'square', gain: urgent ? 0.075 : 0.045, slide: 1.015 });
    if (urgent) this._tone(1240, 0.045, { type: 'sine', gain: 0.045, delay: 0.065 });
  }

  horn() {
    this._tone(110, 0.95, { type: 'sawtooth', gain: 0.075, attack: 0.06 });
    this._tone(165, 0.95, { type: 'sawtooth', gain: 0.055, attack: 0.06, delay: 0.02 });
    this._tone(220, 0.85, { type: 'triangle', gain: 0.04, attack: 0.06, delay: 0.04 });
  }

  countdown(n) {
    if (n <= 0) {
      this._tone(880, 0.25, { type: 'square', gain: 0.09 });
      this._tone(1320, 0.35, { type: 'square', gain: 0.06, delay: 0.06 });
      this.whistle(true);
    } else {
      this._tone(440 + n * 60, 0.16, { type: 'square', gain: 0.07 });
    }
  }

  goal() {
    this.whistle(true);
    this._tone(196, 1.15, { type: 'sawtooth', gain: 0.08 });
    this._tone(246.9, 1.15, { type: 'sawtooth', gain: 0.07, delay: 0.02 });
    this._tone(293.7, 1.2, { type: 'sawtooth', gain: 0.07, delay: 0.04 });
    this._tone(392, 0.5, { type: 'square', gain: 0.05, delay: 0.05 });
    this.crowdSwell(1);
    this._noise(1.6, { gain: 0.18, freq: 900, q: 0.5, filter: 'bandpass', attack: 0.12 });
    this._noise(0.5, { gain: 0.06, freq: 200, q: 0.6, filter: 'lowpass', delay: 0.1 });
  }

  save() {
    this._noise(0.22, { gain: 0.12, freq: 500, q: 0.7, filter: 'bandpass' });
    this._tone(160, 0.18, { type: 'sine', gain: 0.1, slide: 0.5 });
  }

  crowdChant() {
    if (!this.ready) return;
    const n = 3 + Math.floor(Math.random() * 3);
    const base = 420 + Math.random() * 260;
    for (let i = 0; i < n; i++) {
      this._noise(0.12, {
        gain: 0.045, delay: i * 0.16, filter: 'bandpass',
        freq: base + Math.random() * 220, q: 2.2, dest: this.crowdBus,
      });
      this._tone(150 + Math.random() * 80, 0.09, {
        type: 'sawtooth', gain: 0.018, delay: i * 0.16, slide: 1.3, dest: this.crowdBus,
      });
    }
  }

  crowdSwell(amount = 0.7) {
    this.targetExcitement = clamp(this.targetExcitement + amount, 0, 1);
  }

  pickup() {
    this._tone(660, 0.08, { type: 'square', gain: 0.05, slide: 1.5 });
    this._tone(990, 0.1, { type: 'square', gain: 0.04, slide: 1.3, delay: 0.06 });
    this._noise(0.08, { gain: 0.03, freq: 4000, q: 2, filter: 'bandpass' });
  }

  hit(type, power = 0) {
    const now = performance.now();
    if (now - this.lastHitAt < 35) return;
    this.lastHitAt = now;
    const pw = Math.max(0, Math.min(2, Number(power) || 0));
    switch (type) {
      case 'hammer':
        this._tone(150, 0.28, { type: 'square', gain: 0.09, slide: 0.45 });
        this._noise(0.18, { gain: 0.16, freq: 420, q: 0.7, filter: 'lowpass' });
        this._tone(720, 0.22, { type: 'triangle', gain: 0.05, slide: 0.7 });
        break;
      case 'stick':
        this._noise(0.1, { gain: 0.14, freq: 1400, q: 1.2, filter: 'bandpass' });
        this._tone(210, 0.1, { type: 'triangle', gain: 0.1, slide: 0.7 });
        break;
      case 'chair':
        this._noise(0.42, { gain: 0.18, freq: 900, q: 0.5, filter: 'bandpass', sweep: 0.4 });
        this._tone(95, 0.3, { type: 'square', gain: 0.1, slide: 0.4 });
        this._noise(0.12, { gain: 0.1, freq: 2600, q: 2, delay: 0.05 });
        break;
      case 'chain':
        this._noise(0.26, { gain: 0.13, freq: 2200, q: 1.1, filter: 'bandpass', sweep: 0.7 });
        this._tone(310, 0.12, { type: 'square', gain: 0.04, slide: 0.6 });
        break;
      case 'spray':
        this._noise(0.85, { gain: 0.2, freq: 1800, q: 0.4, filter: 'highpass', attack: 0.02, sweep: 0.6 });
        break;
      case 'helmet':
        this._tone(520, 0.22, { type: 'square', gain: 0.08, slide: 0.5 });
        this._noise(0.15, { gain: 0.1, freq: 1200, q: 2, filter: 'bandpass' });
        break;
      case 'zap':
        this._noise(0.35, { gain: 0.16, freq: 3200, q: 0.8, filter: 'bandpass', sweep: 0.15 });
        this._tone(1100, 0.24, { type: 'sawtooth', gain: 0.09, slide: 0.08 });
        this._tone(180, 0.3, { type: 'square', gain: 0.06, slide: 0.5, delay: 0.1 });
        break;
      case 'slap':
        this._noise(0.08, { gain: 0.16, freq: 2400, q: 1.8, filter: 'bandpass' });
        this._tone(420, 0.1, { type: 'square', gain: 0.06, slide: 0.45 });
        break;
      case 'brick':
        this._tone(72, 0.35, { type: 'square', gain: 0.12, slide: 0.35 });
        this._noise(0.2, { gain: 0.18, freq: 520, q: 0.7, filter: 'lowpass' });
        this._tone(340, 0.18, { type: 'triangle', gain: 0.06, slide: 0.5 });
        break;
      case 'wrench':
        this._tone(1240, 0.24, { type: 'triangle', gain: 0.09, slide: 0.5 });
        this._tone(240, 0.2, { type: 'square', gain: 0.08, slide: 0.45 });
        this._noise(0.13, { gain: 0.13, freq: 2600, q: 2, filter: 'bandpass' });
        break;
      case 'pan':
        this._tone(880, 0.4, { type: 'triangle', gain: 0.08, slide: 0.35 });
        this._tone(1320, 0.3, { type: 'sine', gain: 0.05, slide: 0.3 });
        this._noise(0.28, { gain: 0.1, freq: 2800, q: 1.2, filter: 'bandpass' });
        break;
      case 'fish':
        this._noise(0.18, { gain: 0.12, freq: 900, q: 1.4, filter: 'lowpass' });
        this._tone(150, 0.22, { type: 'sine', gain: 0.08, slide: 0.8 });
        break;
      case 'hose':
        this._noise(0.5, { gain: 0.14, freq: 1600, q: 0.4, filter: 'highpass', attack: 0.02, sweep: 0.5 });
        break;
      case 'rake':
        this._noise(0.3, { gain: 0.12, freq: 2600, q: 1.8, filter: 'bandpass', sweep: 0.4 });
        this._tone(240, 0.12, { type: 'triangle', gain: 0.05, slide: 0.6 });
        break;
      case 'baton':
        this._tone(180, 0.18, { type: 'triangle', gain: 0.1, slide: 0.5 });
        this._noise(0.14, { gain: 0.14, freq: 900, q: 1.1, filter: 'bandpass', sweep: 0.6 });
        break;
      case 'pepino':
        this._noise(0.16, { gain: 0.13, freq: 700, q: 1.0, filter: 'lowpass', sweep: 0.5 });
        this._tone(140, 0.2, { type: 'triangle', gain: 0.08, slide: 0.6 });
        break;
      case 'splash':
        this._noise(0.38, { gain: 0.16, freq: 1200, q: 0.7, filter: 'bandpass', sweep: 2.4, attack: 0.02 });
        this._tone(320, 0.16, { type: 'sine', gain: 0.07, slide: 1.9 });
        break;
      case 'smoke':
        this._noise(0.55, { gain: 0.18, freq: 420, q: 0.5, filter: 'lowpass', sweep: 0.35, attack: 0.05 });
        this._tone(88, 0.25, { type: 'triangle', gain: 0.09, slide: 0.45 });
        break;
      case 'horn':
        this._tone(196, 0.36, { type: 'sawtooth', gain: 0.11, slide: 1.12 });
        this._tone(294, 0.36, { type: 'square', gain: 0.06, slide: 1.12 });
        this._tone(392, 0.22, { type: 'triangle', gain: 0.05, delay: 0.06, slide: 1.18 });
        this._noise(0.32, { gain: 0.08, freq: 900, q: 0.8, filter: 'bandpass', sweep: 1.4 });
        break;
      default:
        this._noise(0.15, { gain: 0.15, freq: 720, q: 0.75, filter: 'lowpass' });
        this._tone(94, 0.16, { type: 'sine', gain: 0.09, slide: 0.52 });
        this._tone(188, 0.085, { type: 'triangle', gain: 0.06, slide: 0.45, delay: 0.015 });
    }
    // Capa corporal común: golpe seco/sordo que crece con la carga o la fuerza del impacto.
    if (pw > 0.15) {
      this._tone(84 + pw * 22, 0.12 + pw * 0.035, { type: 'sine', gain: 0.045 + pw * 0.022, slide: 0.55, delay: 0.008 });
      this._noise(0.1, { gain: 0.04 + pw * 0.026, freq: 380 + pw * 140, q: 0.7, filter: 'lowpass', delay: 0.008, sweep: 0.65 });
    }
  }

  stun() {
    this._tone(420, 0.35, { type: 'triangle', gain: 0.06, slide: 0.3 });
    this._noise(0.2, { gain: 0.05, freq: 900, q: 1, filter: 'bandpass', sweep: 0.5 });
  }

  thunder(delay = 0, power = 1) {
    if (!this.ready) return;
    const p = clamp(power, 0.3, 1.5);
    // chispazo e impacto del rayo
    this._noise(0.16, { gain: 0.22 * p, freq: 2400, q: 0.6, filter: 'highpass', attack: 0.001, delay, sweep: 0.4 });
    this._noise(0.34, { gain: 0.19 * p, freq: 950, q: 0.7, filter: 'bandpass', attack: 0.003, delay: delay + 0.01, sweep: 0.25 });
    // trueno grave retumbando
    this._tone(42, 1.9, { type: 'sine', gain: 0.28 * p, slide: 0.42, delay: delay + 0.04 });
    this._tone(63, 1.25, { type: 'triangle', gain: 0.13 * p, slide: 0.5, delay: delay + 0.08 });
    this._noise(2.15, { gain: 0.34 * p, freq: 72, q: 0.5, filter: 'lowpass', attack: 0.035, delay: delay + 0.05, sweep: 0.35 });
    this._noise(1.45, { gain: 0.13 * p, freq: 165, q: 0.4, filter: 'lowpass', attack: 0.12, delay: delay + 0.18, sweep: 0.5 });
  }

  fart() {
    if (!this.ready) return;
    const now = performance.now();
    if (now - this.lastFartAt < 280) return;
    this.lastFartAt = now;
    this._tone(92, 0.8, { type: 'sawtooth', gain: 0.09, slide: 0.42 });
    this._tone(64, 0.65, { type: 'square', gain: 0.06, slide: 0.55, delay: 0.08 });
    this._noise(0.72, { gain: 0.07, freq: 170, q: 0.8, filter: 'lowpass', sweep: 0.42 });
    for (let i = 0; i < 5; i++) {
      this._noise(0.07, {
        gain: 0.045, freq: 110 + rand(0, 90), q: 1.4, filter: 'bandpass',
        delay: 0.04 + i * 0.13, sweep: 0.7,
      });
    }
  }

  siren() {
    if (!this.ready) return;
    this._tone(680, 0.2, { type: 'square', gain: 0.042, slide: 1.12 });
    this._tone(880, 0.2, { type: 'square', gain: 0.04, slide: 0.92, delay: 0.19 });
  }

  commentCop(now) {
    return this.voice ? this.voice.cop(now) : false;
  }

  commentCopDown(now) {
    return this.voice ? this.voice.copDown(now) : false;
  }

  commentCopHit(now, item = 'objeto', attacker = null) {
    return this.voice ? this.voice.copHit(now, item, attacker) : false;
  }

  commentDraft(now) {
    return this.voice ? this.voice.draft(now) : false;
  }

  commentFart(line) {
    return this.voice ? this.voice.fart(line) : false;
  }

  commentDog(line) {
    return this.voice ? this.voice.dog(line) : false;
  }

  dog() {
    this._tone(340, 0.08, { type: 'square', gain: 0.06, slide: 0.7 });
    this._tone(280, 0.1, { type: 'square', gain: 0.05, slide: 0.6, delay: 0.12 });
  }

  // Chillido de perro estilo remix (100% sintetizado con WebAudio,
  // sin archivos externos): chillido agudo, stutter y cola de quejido.
  dogYelp(power = 1) {
    if (!this.ready) return;
    const now = performance.now();
    if (now - this.lastDogYelpAt < 110) return;
    this.lastDogYelpAt = now;
    const p = clamp(power, 0.6, 1.4);
    const base = 900 + rand(-70, 70);
    this._tone(base, 0.13, { type: 'sawtooth', gain: 0.11 * p, slide: 1.8, attack: 0.012 });
    this._tone(base * 1.5, 0.12, { type: 'triangle', gain: 0.09 * p, slide: 1.5, delay: 0.018, attack: 0.008 });
    this._tone(base * 2.05, 0.15, { type: 'sine', gain: 0.075 * p, slide: 0.5, delay: 0.075 });
    this._tone(base * 1.15, 0.17, { type: 'sawtooth', gain: 0.085 * p, slide: 0.48, delay: 0.34 });
    this._tone(base * 1.7, 0.12, { type: 'triangle', gain: 0.06 * p, slide: 0.65, delay: 0.39 });
    for (let i = 0; i < 3; i++) {
      this._tone(base * (1.55 - i * 0.13), 0.055, {
        type: 'square', gain: 0.05 * p, slide: 0.55, delay: 0.16 + i * 0.072,
      });
    }
    this._noise(0.11, { gain: 0.07 * p, freq: 2300, q: 2.2, filter: 'bandpass', delay: 0.015, sweep: 0.5 });
    this._noise(0.2, { gain: 0.055 * p, freq: 1300, q: 1.5, filter: 'bandpass', delay: 0.05, sweep: 0.35 });
    this._noise(0.18, { gain: 0.04 * p, freq: 1800, q: 1.8, filter: 'bandpass', delay: 0.35, sweep: 0.45 });
  }

  // ---------------------------------------------------------
  // ---------------------------------------------------------
  // Comentarista en español
  // ---------------------------------------------------------
  commentSponsor(line) {
    return this.voice ? this.voice.sponsor(line) : false;
  }

  commentPossession(name, now) {
    return this.voice ? this.voice.possession(name, now) : false;
  }

  commentHit(now, itemType = null, name = null, attacker = null) {
    return this.voice ? this.voice.hit(now, itemType, name, attacker) : false;
  }

  commentLowHealth(name, now) {
    return this.voice ? this.voice.lowHealth(name, now) : false;
  }

  commentLightning(name, now) {
    return this.voice ? this.voice.lightning(name, now) : false;
  }

  commentDribble(small, now) {
    return this.voice ? this.voice.dribble(small, now) : false;
  }

  commentPickup(name, item, now, type = null) {
    return this.voice ? this.voice.pickup(name, item, now, type) : false;
  }

  commentKill(victim, killer, now) {
    return this.voice ? this.voice.kill(victim, killer, now) : false;
  }

  commentSave(name, now) {
    return this.voice ? this.voice.save(name, now) : false;
  }

  commentStreaker(now, kind = 'pelado') {
    return this.voice ? this.voice.streaker(now, kind) : false;
  }

  commentBird(now) {
    return this.voice ? this.voice.bird(now) : false;
  }

  commentNurse(now) {
    return this.voice ? this.voice.nurse(now) : null;
  }

  commentGoal(name, own, now, taunt = null) {
    return this.voice ? this.voice.goal(name, own, now, taunt) : false;
  }

  commentMood(kind, now) {
    return this.voice ? this.voice.mood(kind, now) : false;
  }

  commentMomentum(team, now) {
    return this.voice ? this.voice.momentum(team, now) : false;
  }

  commentPared(now) {
    return this.voice ? this.voice.pared(now) : false;
  }

  commentCounter(now) {
    return this.voice ? this.voice.counter(now) : false;
  }

  commentCarryWing(now) {
    return this.voice ? this.voice.carryWing(now) : false;
  }

  commentCarryGoal(now) {
    return this.voice ? this.voice.carryGoal(now) : false;
  }

  commentFatPossession(now) {
    return this.voice ? this.voice.fatPossession(now) : false;
  }

  commentStart() {
    if (this.voice) {
      this.voice.say('¡A jugar!', { priority: 2, rate: 1.16, pitch: 0.86 });
    }
  }

  commentRaceStart(now) {
    return this.voice ? this.voice.raceStart(now) : false;
  }

  commentRaceFinish(name, place, now) {
    return this.voice ? this.voice.raceFinish(name, place, now) : false;
  }

  commentReset() {
    if (this.voice) this.voice.reset();
  }

  update(dt, active) {
    if (!this.ready) return;
    // Bajar un poco la música mientras habla el comentarista.
    const duck = !!(this.voice && this.voice.speaking && !this.muted);
    if (duck !== this._ducked) {
      this._ducked = duck;
      if (this.musicBus) {
        this.musicBus.gain.setTargetAtTime((duck ? 0.17 : 0.32) * this.volMusic, this.ctx.currentTime, 0.08);
      }
    }
    this.excitement = damp(this.excitement, this.targetExcitement, 1.8, dt);
    this.targetExcitement = Math.max(0, this.targetExcitement - dt * 0.22);
    if (this._crowdGain) {
      const target = active ? 0.008 + this.excitement * 0.06 : 0.004;
      if (this._crowdTarget === undefined || Math.abs(target - this._crowdTarget) > 0.0004) {
        this._crowdTarget = target;
        this._crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
      }
    }
    if (active && this.ctx.state === 'running') {
      this._venueTimer -= dt;
      if (this._venueTimer <= 0) {
        this._venueOneShot();
        this._venueTimer = rand(2.2, 5.0);
      }
    }
    if (this.musicOn && this.ctx.state === 'running') {
      this._scheduleMusic();
    }
  }

  setVenueAmbience(id) {
    this.venueId = id || 'mercayork';
    this._venueTimer = 0.8;
    if (this.ready && this.ctx && this.ctx.state === 'running') {
      this._venueOneShot();
    }
  }

  // Sonidos de ambiente propios de cada estadio (WebAudio procedural)
  _venueOneShot() {
    if (!this.ready || this.muted) return;
    const d = this.sfxBus;
    switch (this.venueId) {
      case 'mercayork':
        this._tone(392, 0.2, { type: 'square', gain: 0.022, slide: 1.02, dest: d });
        this._tone(523, 0.26, { type: 'square', gain: 0.018, slide: 0.98, delay: 0.12, dest: d });
        this._noise(1.1, { gain: 0.028, freq: 170, q: 0.5, filter: 'lowpass', sweep: 1.6, dest: d });
        break;
      case 'popayork':
        this._tone(660, 1.5, { type: 'sine', gain: 0.04, slide: 0.985, dest: d });
        this._tone(1320, 1.1, { type: 'sine', gain: 0.016, delay: 0.02, slide: 0.99, dest: d });
        this._tone(880, 1.2, { type: 'triangle', gain: 0.014, delay: 0.25, slide: 0.99, dest: d });
        break;
      case 'caucanistan':
        this._noise(1.6, { gain: 0.04, freq: 420, q: 0.55, filter: 'bandpass', sweep: 0.6, dest: d });
        this._tone(1450, 0.11, { type: 'sine', gain: 0.025, slide: 1.45, delay: 0.35, dest: d });
        this._tone(1700, 0.09, { type: 'sine', gain: 0.02, slide: 1.3, delay: 0.55, dest: d });
        break;
      case 'guatarilla':
        for (let i = 0; i < 4; i++) {
          this._noise(0.09, { gain: 0.055, freq: 175, q: 0.9, filter: 'bandpass', delay: i * 0.15, dest: d });
        }
        this._tone(330, 0.38, { type: 'sawtooth', gain: 0.026, slide: 1.25, delay: 0.1, dest: d });
        this._tone(495, 0.3, { type: 'square', gain: 0.018, slide: 1.18, delay: 0.22, dest: d });
        break;
      case 'tuquerres':
        this._noise(1.8, { gain: 0.036, freq: 720, q: 0.45, filter: 'bandpass', sweep: 0.5, dest: d });
        this._tone(880, 1.15, { type: 'sine', gain: 0.022, slide: 0.99, delay: 0.35, dest: d });
        break;
      case 'pichinguillo':
        this._noise(2.0, { gain: 0.045, freq: 640, q: 0.5, filter: 'bandpass', sweep: 1.5, dest: d });
        this._tone(1800, 0.09, { type: 'sine', gain: 0.03, slide: 1.5, delay: 0.2, dest: d });
        this._tone(2200, 0.08, { type: 'sine', gain: 0.022, slide: 1.3, delay: 0.38, dest: d });
        break;
      case 'elchochal':
        this._tone(120, 0.7, { type: 'sawtooth', gain: 0.035, slide: 0.72, dest: d });
        this._tone(700, 0.12, { type: 'square', gain: 0.022, slide: 1.4, dest: d });
        this._tone(920, 0.18, { type: 'square', gain: 0.02, slide: 0.8, delay: 0.15, dest: d });
        this._noise(0.22, { gain: 0.02, freq: 3300, q: 2, filter: 'bandpass', delay: 0.4, dest: d });
        break;
      default:
        this._noise(0.8, { gain: 0.02, freq: 400, q: 0.6, filter: 'lowpass', dest: d });
    }
  }

  _scheduleMusic() {
    const ctx = this.ctx;
    const stepDur = 0.15; // 100 BPM, semicorcheas
    if (this._nextNote < ctx.currentTime - 0.5) this._nextNote = ctx.currentTime + 0.05;
    while (this._nextNote < ctx.currentTime + 0.18) {
      const s = this._step % 16;
      const t = this._nextNote - ctx.currentTime;
      const bar = Math.floor(this._step / 16) % 4;
      // bombo
      if (s === 0 || s === 4 || s === 8 || s === 12) {
        this._tone(92, 0.14, { type: 'sine', gain: 0.05, slide: 0.45, delay: t, dest: this.musicBus });
      }
      // charles
      if (s % 2 === 1) {
        this._noise(0.035, { gain: 0.012, freq: 7000, q: 1.2, filter: 'highpass', delay: t, dest: this.musicBus });
      }
      // caja
      if (s === 4 || s === 12) {
        this._noise(0.09, { gain: 0.022, freq: 1600, q: 1.2, filter: 'bandpass', delay: t, dest: this.musicBus });
      }
      // bajo
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
        const notes = [55, 55, 65.4, 49, 55, 73.4];
        const f = notes[(s + bar * 2) % notes.length];
        this._tone(f, 0.19, { type: 'triangle', gain: 0.045, delay: t, dest: this.musicBus });
      }
      // acorde suave cada 2 compases
      if (s === 0 && bar % 2 === 0) {
        this._tone(220, 0.8, { type: 'sine', gain: 0.012, delay: t, dest: this.musicBus });
        this._tone(277.2, 0.8, { type: 'sine', gain: 0.01, delay: t + 0.02, dest: this.musicBus });
      }
      this._nextNote += stepDur;
      this._step++;
    }
  }
}
