// ============================================================
//  Entrada: teclado, mando y botones táctiles
// ============================================================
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
    this.padConnected = false;
    this._prevPunchL = false;
    this._prevPunchR = false;
    this.touchDevice = detectTouch();
    this.padSteer = 0;
    this.anyKey = false;
    this._onFirstInput = null;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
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

  _pollPad() {
    let steer = 0;
    let accel = false, brake = false, boost = false, horn = false, pl = false, pr = false;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (const p of pads) {
        if (p && p.connected) { pad = p; break; }
      }
      if (!pad) return { present: false };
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
      return { present: true, steer, accel, brake, boost, punchL: eL, punchR: eR, horn: eH, plHeld: pl, prHeld: pr };
    } catch (e) {
      return { present: false, steer };
    }
  }

  // Devuelve controles del cuadro y limpia los "just pressed".
  poll() {
    const k = this.held;
    const has = (arr) => arr.some((c) => k.has(c));
    const wasJust = (arr) => arr.some((c) => this.just.has(c));
    let steer = 0;
    if (has(KEY_LEFT)) steer -= 1;
    if (has(KEY_RIGHT)) steer += 1;
    const pad = this._pollPad();
    if (pad.present) {
      if (Math.abs(pad.steer) > 0.08) steer = pad.steer;
    }
    const t = this.touchHeld;
    if (t.left) steer -= 1;
    if (t.right) steer += 1;
    const heldL = has(KEY_PUNCH_L) || !!t.punchL || !!pad.plHeld;
    const heldR = has(KEY_PUNCH_R) || !!t.punchR || !!pad.prHeld;
    const pressL = wasJust(KEY_PUNCH_L) || !!this.touchJust.punchL || !!pad.punchL || (heldL && !this._prevPunchL);
    const pressR = wasJust(KEY_PUNCH_R) || !!this.touchJust.punchR || !!pad.punchR || (heldR && !this._prevPunchR);
    this._prevPunchL = heldL;
    this._prevPunchR = heldR;
    const ctrl = {
      accel: has(KEY_ACCEL) || !!t.accel || !!pad.accel,
      brake: has(KEY_BRAKE) || !!t.brake || !!pad.brake,
      steer: Math.max(-1, Math.min(1, steer)),
      boost: has(KEY_BOOST) || !!t.boost || !!pad.boost,
      punchLeft: pressL,
      punchRight: pressR,
      punchLeftHeld: heldL,
      punchRightHeld: heldR,
      horn: wasJust(KEY_HORN) || !!this.touchJust.horn || !!pad.horn,
      pause: this.just.has('KeyP') || this.just.has('Escape'),
      mute: this.just.has('KeyM'),
      restart: this.just.has('KeyR'),
      confirm: this.just.has('Enter') || this.just.has('NumpadEnter') || this.just.has('Space'),
    };
    this.just.clear();
    this.touchJust = {};
    return ctrl;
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
