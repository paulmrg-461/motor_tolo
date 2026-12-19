// ============================================================
//  Entrada: teclado, mando y botones táctiles
// ============================================================
import { LOCAL_KEYS } from './splitscreen.js';

export function detectTouch() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.get('touch') === '1') return true;
    if (params.get('touch') === '0') return false;
    if (window.__MOTOR_FORCE_TOUCH__ === true) return true;
    if (/Android/i.test(navigator.userAgent || '')) return true;
    return window.matchMedia('(pointer: coarse)').matches && (navigator.maxTouchPoints || 0) > 0;
  } catch (e) {
    return false;
  }
}

const KEY_ACCEL = ['KeyW', 'ArrowUp'];
const KEY_BRAKE = ['KeyS', 'ArrowDown'];
const KEY_LEFT = ['KeyA', 'ArrowLeft'];
const KEY_RIGHT = ['KeyD', 'ArrowRight'];
const KEY_BOOST = ['Space', 'ShiftLeft', 'ShiftRight'];
const KEY_PUNCH_L = ['KeyQ', 'KeyJ'];
const KEY_PUNCH_R = ['KeyE', 'KeyK'];
const KEY_HORN = ['KeyF', 'KeyH'];

export class InputManager {
  constructor() {
    this.held = new Set();
    this.just = new Set();
    this.touchHeld = {};
    this.touchJust = {};
    this.padPrev = [];
    this.padPrevById = [];
    this._localPrev = [];
    this.padConnected = false;
    this._prevPunchL = false;
    this._prevPunchR = false;
    this._padOut = { present: false, steer: 0, accel: false, brake: false, boost: false, punchL: false, punchR: false, horn: false, plHeld: false, prHeld: false };
    this._padForOut = { steer: 0, accel: false, brake: false, boost: false, punchL: false, punchR: false, horn: false, plHeld: false, prHeld: false, pause: false };
    this.touchJust = { accel: false, boost: false, brake: false, horn: false, left: false, punchL: false, punchR: false, right: false };
    this.touchDevice = detectTouch();
    this.padSteer = 0;
    this.anyKey = false;
    this._onFirstInput = null;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)) e.preventDefault();
      if (!this.anyKey) { this.anyKey = true; this._onFirstInput?.(); }
      this.held.add(e.code);
      this.just.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => { this.held.clear(); this.touchHeld = {}; });
    this._bindTouchButtons();
    window.addEventListener('gamepadconnected', () => { this.padConnected = true; });
    window.addEventListener('gamepaddisconnected', () => { this.padConnected = false; });
  }

  onFirstInput(fn) { this._onFirstInput = fn; }

  _bindTouchButtons() {
    const els = document.querySelectorAll('[data-touch]');
    els.forEach((el) => {
      const action = el.dataset.touch;
      const down = (e) => {
        e.preventDefault();
        if (!this.anyKey) { this.anyKey = true; this._onFirstInput?.(); }
        el.classList.add('active');
        this.touchHeld[action] = true;
        this.touchJust[action] = true;
        try { el.setPointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
      };
      const up = (e) => {
        e.preventDefault?.();
        el.classList.remove('active');
        this.touchHeld[action] = false;
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', (e) => {
        if (e.buttons) { el.classList.remove('active'); this.touchHeld[action] = false; }
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  _hasAny(arr) {
    const k = this.held;
    for (let i = 0; i < arr.length; i++) if (k.has(arr[i])) return true;
    return false;
  }

  _wasJustAny(arr) {
    const k = this.just;
    for (let i = 0; i < arr.length; i++) if (k.has(arr[i])) return true;
    return false;
  }

  _resetTouchJust() {
    const t = this.touchJust;
    t.accel = false; t.boost = false; t.brake = false; t.horn = false;
    t.left = false; t.punchL = false; t.punchR = false; t.right = false;
  }

  _pollPad() {
    let steer = 0;
    let accel = false, brake = false, boost = false, horn = false, pl = false, pr = false;
    const out = this._padOut;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (const p of pads) {
        if (p && p.connected) { pad = p; break; }
      }
      if (!pad) { out.present = false; return out; }
      this.padConnected = true;
      const ax = pad.axes?.[0] || 0;
      const dead = Math.abs(ax) < 0.18 ? 0 : ax;
      steer = Math.max(-1, Math.min(1, dead));
      accel = (pad.buttons?.[7]?.value || 0) > 0.15 || (pad.buttons?.[0]?.pressed && false);
      brake = (pad.buttons?.[6]?.value || 0) > 0.15;
      boost = !!(pad.buttons?.[0]?.pressed || pad.buttons?.[5]?.pressed);
      pl = !!pad.buttons?.[2]?.pressed;
      pr = !!pad.buttons?.[1]?.pressed;
      horn = !!pad.buttons?.[3]?.pressed;
      const eL = pl && !this.padPrev[2];
      const eR = pr && !this.padPrev[1];
      const eH = horn && !this.padPrev[3];
      this.padPrev = pad.buttons.map((b) => b.pressed);
      out.present = true; out.steer = steer; out.accel = accel; out.brake = brake; out.boost = boost;
      out.punchL = eL; out.punchR = eR; out.horn = eH; out.plHeld = pl; out.prHeld = pr;
      return out;
    } catch (e) {
      out.present = false; out.steer = steer;
      return out;
    }
  }

  // Devuelve controles del cuadro y limpia los "just pressed".
  poll() {
    let steer = 0;
    if (this._hasAny(KEY_LEFT)) steer -= 1;
    if (this._hasAny(KEY_RIGHT)) steer += 1;
    const pad = this._pollPad();
    if (pad.present) {
      if (Math.abs(pad.steer) > 0.08) steer = pad.steer;
    }
    const t = this.touchHeld;
    if (t.left) steer -= 1;
    if (t.right) steer += 1;
    const heldL = this._hasAny(KEY_PUNCH_L) || !!t.punchL || !!pad.plHeld;
    const heldR = this._hasAny(KEY_PUNCH_R) || !!t.punchR || !!pad.prHeld;
    const pressL = this._wasJustAny(KEY_PUNCH_L) || !!this.touchJust.punchL || !!pad.punchL || (heldL && !this._prevPunchL);
    const pressR = this._wasJustAny(KEY_PUNCH_R) || !!this.touchJust.punchR || !!pad.punchR || (heldR && !this._prevPunchR);
    this._prevPunchL = heldL;
    this._prevPunchR = heldR;
    const ctrl = {
      accel: this._hasAny(KEY_ACCEL) || !!t.accel || !!pad.accel,
      brake: this._hasAny(KEY_BRAKE) || !!t.brake || !!pad.brake,
      steer: Math.max(-1, Math.min(1, steer)),
      boost: this._hasAny(KEY_BOOST) || !!t.boost || !!pad.boost,
      punchLeft: pressL,
      punchRight: pressR,
      punchLeftHeld: heldL,
      punchRightHeld: heldR,
      horn: this._wasJustAny(KEY_HORN) || !!this.touchJust.horn || !!pad.horn,
      pause: this.just.has('KeyP') || this.just.has('Escape'),
      mute: this.just.has('KeyM'),
      restart: this.just.has('KeyR'),
      confirm: this.just.has('Enter') || this.just.has('NumpadEnter') || this.just.has('Space'),
    };
    this.just.clear();
    this._resetTouchJust();
    return ctrl;
  }

  _readPadFor(pad, idx) {
    const prev = this.padPrevById[idx] || (this.padPrevById[idx] = []);
    const ax = pad.axes?.[0] || 0;
    const dead = Math.abs(ax) < 0.18 ? 0 : ax;
    const steer = Math.max(-1, Math.min(1, dead));
    const accel = (pad.buttons?.[7]?.value || 0) > 0.15;
    const brake = (pad.buttons?.[6]?.value || 0) > 0.15;
    const boost = !!(pad.buttons?.[0]?.pressed || pad.buttons?.[5]?.pressed);
    const pl = !!pad.buttons?.[2]?.pressed;
    const pr = !!pad.buttons?.[1]?.pressed;
    const horn = !!pad.buttons?.[3]?.pressed;
    const pauseBtn = !!pad.buttons?.[9]?.pressed;
    const eL = pl && !prev[2];
    const eR = pr && !prev[1];
    const eH = horn && !prev[3];
    const eP = pauseBtn && !prev[9];
    const btns = pad.buttons;
    if (btns) {
      if (prev.length !== btns.length) prev.length = btns.length;
      for (let b = 0; b < btns.length; b++) prev[b] = !!btns[b].pressed;
    } else prev.length = 0;
    const out = this._padForOut;
    out.steer = steer; out.accel = accel; out.brake = brake; out.boost = boost;
    out.punchL = eL; out.punchR = eR; out.horn = eH; out.plHeld = pl; out.prHeld = pr; out.pause = eP;
    return out;
  }

  // Multijugador local: devuelve un control por jugador (hasta 4).
  // Combina teclado por jugador + un mando conectado por jugador.
  pollLocal(count = 2) {
    const n = Math.max(1, Math.min(4, Math.floor(Number(count) || 1)));
    const ctrls = [];
    for (let i = 0; i < n; i++) {
      const sch = LOCAL_KEYS[i];
      let steer = 0;
      if (this._hasAny(sch.left)) steer -= 1;
      if (this._hasAny(sch.right)) steer += 1;
      const heldL = this._hasAny(sch.punchL);
      const heldR = this._hasAny(sch.punchR);
      const prev = this._localPrev[i] || (this._localPrev[i] = { l: false, r: false });
      const pressL = this._wasJustAny(sch.punchL) || (heldL && !prev.l);
      const pressR = this._wasJustAny(sch.punchR) || (heldR && !prev.r);
      prev.l = heldL; prev.r = heldR;
      ctrls.push({
        accel: this._hasAny(sch.accel), brake: this._hasAny(sch.brake), steer: Math.max(-1, Math.min(1, steer)),
        boost: this._hasAny(sch.boost),
        punchLeft: pressL, punchRight: pressR,
        punchLeftHeld: heldL, punchRightHeld: heldR,
        horn: this._wasJustAny(sch.horn),
        pause: this.just.has('KeyP') || this.just.has('Escape'),
        mute: i === 0 && this.just.has('KeyM'),
        restart: i === 0 && this.just.has('KeyR'),
        confirm: false,
      });
    }
    // táctil solo para P1 (en Android no hay pantalla dividida)
    if (this.touchDevice) {
      const t = this.touchHeld, c = ctrls[0];
      if (t.left) c.steer -= 1;
      if (t.right) c.steer += 1;
      c.steer = Math.max(-1, Math.min(1, c.steer));
      if (t.accel) c.accel = true;
      if (t.brake) c.brake = true;
      if (t.boost) c.boost = true;
      if (t.punchL) { c.punchLeft = true; c.punchLeftHeld = true; }
      if (t.punchR) { c.punchRight = true; c.punchRightHeld = true; }
      if (t.horn) c.horn = true;
    }
    // Un mando conectado por jugador (en orden): 1° -> P1, 2° -> P2, etc.
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let slot = 0;
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        if (slot >= n) break;
        const pc = this._readPadFor(pad, slot);
        const c = ctrls[slot];
        if (pc.accel) c.accel = true;
        if (pc.brake) c.brake = true;
        if (pc.boost) c.boost = true;
        if (Math.abs(pc.steer) > 0.08) c.steer = pc.steer;
        if (pc.punchL) c.punchLeft = true;
        if (pc.punchR) c.punchRight = true;
        if (pc.plHeld) c.punchLeftHeld = true;
        if (pc.prHeld) c.punchRightHeld = true;
        if (pc.horn) c.horn = true;
        if (pc.pause) c.pause = true;
        slot++;
      }
    } catch (e) { /* noop */ }
    this.just.clear();
    this._resetTouchJust();
    return ctrls;
  }

  // Para pruebas: mantener teclas virtuales
  press(action, down = true) {
    const map = {
      accel: 'KeyW', brake: 'KeyS', left: 'KeyA', right: 'KeyD', boost: 'Space',
      punchLeft: 'KeyQ', punchRight: 'KeyE', horn: 'KeyF', pause: 'KeyP', mute: 'KeyM',
    };
    const code = map[action];
    if (!code) return;
    if (down) { this.held.add(code); this.just.add(code); } else this.held.delete(code);
  }

  tap(code) { this.held.add(code); this.just.add(code); setTimeout(() => this.held.delete(code), 40); }
}
