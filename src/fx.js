// ============================================================
//  Efectos: chispas, humo de derrape y números de daño
// ============================================================
import * as THREE from 'three';

const MAX = 420;

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(MAX * 3);
    this.colors = new Float32Array(MAX * 3);
    for (let i = 0; i < MAX; i++) this.positions[i * 3 + 1] = -999;
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.24, vertexColors: true, transparent: true, opacity: 0.96,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._tmpColor = new THREE.Color();

    // números de daño en pantalla
    this.nums = [];
    this.layer = null;
    this._v = new THREE.Vector3();
  }

  _spawn(x, y, z, vx, vy, vz, life, color, size) {
    if (this.items.length >= MAX) this.items.shift();
    const col = this._tmpColor.set(color);
    this.items.push({
      x, y, z, vx, vy, vz, life, maxLife: life,
      r: col.r, g: col.g, b: col.b,
    });
  }

  sparks(pos, color = 0xffd23f, count = 12, power = 9) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.35 + Math.random() * 0.8);
      this._spawn(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + Math.random() * 0.45,
        pos.z + (Math.random() - 0.5) * 0.6,
        Math.cos(a) * sp, 2 + Math.random() * power * 0.8, Math.sin(a) * sp,
        0.25 + Math.random() * 0.35, Math.random() < 0.35 ? 0xffffff : color
      );
    }
  }

  hit(pos, side = 0) {
    this.sparks(pos, 0xffd23f, 16, 8);
    if (side) this.sparks({ x: pos.x + side * 0.4, y: pos.y + 0.2, z: pos.z }, 0xff5b42, 7, 5);
  }

  crash(pos) {
    this.sparks(pos, 0xff8a2a, 30, 13);
    this.sparks(pos, 0xffe27a, 16, 10);
  }

  guardrail(pos, side) {
    this.sparks({ x: pos.x + side * 0.55, y: pos.y + 0.3, z: pos.z }, 0xffc24a, 7, 6);
  }

  boost(pos) {
    this._spawn(
      pos.x + (Math.random() - 0.5) * 0.2, pos.y + 0.45, pos.z + 0.9 + Math.random() * 0.4,
      (Math.random() - 0.5) * 1.5, 0.5 + Math.random(), 5 + Math.random() * 5,
      0.34, Math.random() < 0.5 ? 0x66d9ff : 0xffb347
    );
  }

  pickup(pos) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      this._spawn(pos.x + Math.cos(a) * 0.35, pos.y + 0.7 + Math.random() * 0.4, pos.z + Math.sin(a) * 0.35,
        Math.cos(a) * 2.2, 2.5 + Math.random() * 2.2, Math.sin(a) * 2.2, 0.45, 0xffd23f);
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) { this.items.splice(i, 1); continue; }
      p.vy -= 12 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.04) { p.y = 0.04; p.vy *= -0.32; p.vx *= 0.72; p.vz *= 0.72; }
    }
    const pos = this.positions, col = this.colors;
    for (let i = 0; i < MAX; i++) {
      if (i < this.items.length) {
        const p = this.items[i];
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const f = Math.min(1, p.life / p.maxLife);
        col[i * 3] = p.r * f; col[i * 3 + 1] = p.g * f; col[i * 3 + 2] = p.b * f;
      } else {
        pos[i * 3 + 1] = -999;
        col[i * 3] = 0; col[i * 3 + 1] = 0; col[i * 3 + 2] = 0;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  number(worldPos, text, color = '#ffd23f') {
    if (!this.layer) this.layer = document.getElementById('dmgLayer');
    if (!this.layer) return;
    let el = this.nums.find((n) => !n.active);
    if (!el) {
      if (this.nums.length >= 14) return;
      const div = document.createElement('div');
      div.className = 'dmg-num';
      this.layer.appendChild(div);
      el = { el: div, active: false, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0 };
      this.nums.push(el);
    }
    el.active = true;
    el.life = 0.85;
    el.x = worldPos.x; el.y = worldPos.y; el.z = worldPos.z;
    el.vx = (Math.random() - 0.5) * 1.5;
    el.vy = 1.8;
    el.el.textContent = text;
    el.el.style.color = color;
    el.el.style.opacity = '1';
  }

  updateNumbers(dt, camera) {
    if (!this.nums.length) return;
    for (const n of this.nums) {
      if (!n.active) continue;
      n.life -= dt;
      if (n.life <= 0) {
        n.active = false;
        n.el.style.opacity = '0';
        continue;
      }
      n.y += dt * n.vy;
      n.x += dt * n.vx;
      this._v.set(n.x, n.y, n.z).project(camera);
      const visible = this._v.z > -1 && this._v.z < 1;
      const sx = (this._v.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-this._v.y * 0.5 + 0.5) * window.innerHeight;
      n.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${(0.85 + Math.min(1, n.life) * 0.3).toFixed(2)})`;
      n.el.style.opacity = visible ? String(Math.min(1, n.life * 2.4)) : '0';
    }
  }
}
