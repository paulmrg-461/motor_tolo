// ============================================================
//  Efectos: chispas, humo de derrape y números de daño
// ============================================================
import * as THREE from 'three';

const MAX = 420;
const MAX_SMOKE = 120;
// Posición temporal para chispas internas (los métodos copian x/y/z en el acto).
const _tmpPos = { x: 0, y: 0, z: 0 };
const _tmpColor = new THREE.Color();

function makeSoftParticle(kind = 'spark') {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === 'spark') {
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    // Pool fijo de partículas: `items` contiene sólo las activas y se llena
    // con referencias reutilizadas (sin crear objetos por chispa/humo).
    this._sparkPool = [];
    this._sparkFree = [];
    for (let i = MAX - 1; i >= 0; i--) {
      const p = {
        _slot: i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, r: 1, g: 1, b: 1,
      };
      this._sparkPool.push(p);
      this._sparkFree.push(i);
    }
    this.items = [];
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(MAX * 3);
    this.colors = new Float32Array(MAX * 3);
    for (let i = 0; i < MAX; i++) this.positions[i * 3 + 1] = -999;
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.3, map: makeSoftParticle('spark'), vertexColors: true, transparent: true, opacity: 0.96,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);

    // humo suave / polvo (otro sistema con blending normal)
    this._smokePool = [];
    this._smokeFree = [];
    for (let i = MAX_SMOKE - 1; i >= 0; i--) {
      const p = { _slot: i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 };
      this._smokePool.push(p);
      this._smokeFree.push(i);
    }
    this.smokeItems = [];
    const sgeo = new THREE.BufferGeometry();
    this.smokePos = new Float32Array(MAX_SMOKE * 3);
    for (let i = 0; i < MAX_SMOKE; i++) this.smokePos[i * 3 + 1] = -999;
    sgeo.setAttribute('position', new THREE.BufferAttribute(this.smokePos, 3));
    const smat = new THREE.PointsMaterial({
      color: 0xcfd9e2, map: makeSoftParticle('smoke'), size: 0.85, transparent: true, opacity: 0.34,
      depthWrite: false, sizeAttenuation: true,
    });
    this.smoke = new THREE.Points(sgeo, smat);
    this.smoke.frustumCulled = false;
    this.smoke.visible = false;
    scene.add(this.smoke);

    // números de daño en pantalla
    this.nums = [];
    this.layer = null;
    this._v = new THREE.Vector3();
    this._sparkDrawn = 0;
    this._smokeDrawn = 0;
  }

  _spawn(x, y, z, vx, vy, vz, life, color) {
    let p;
    if (this._sparkFree.length) {
      p = this._sparkPool[this._sparkFree.pop()];
      this.items.push(p);
    } else {
      // Pool lleno: reciclar la partícula más vieja sin crear objetos.
      p = this.items[0];
    }
    const col = _tmpColor.set(color);
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life;
    p.r = col.r; p.g = col.g; p.b = col.b;
    this.points.visible = true;
  }

  _addSmoke(x, y, z, vx, vy, vz, life, maxLife) {
    let p;
    if (this._smokeFree.length) {
      p = this._smokePool[this._smokeFree.pop()];
      this.smokeItems.push(p);
    } else {
      p = this.smokeItems[0];
    }
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = maxLife;
    this.smoke.visible = true;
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

  hit(pos, side = 0, power = 0) {
    const pw = Math.max(0, Math.min(2, Number(power) || 0));
    this.sparks(pos, 0xffe08a, 13 + Math.round(pw * 10), 7.5 + pw * 4);
    this.sparks(pos, 0xffd23f, 7 + Math.round(pw * 6), 6 + pw * 3);
    if (side) {
      _tmpPos.x = pos.x + side * 0.4; _tmpPos.y = pos.y + 0.18; _tmpPos.z = pos.z;
      this.sparks(_tmpPos, 0xff5b42, 7 + Math.round(pw * 5), 5 + pw * 3);
      _tmpPos.x = pos.x - side * 0.22; _tmpPos.y = pos.y + 0.34; _tmpPos.z = pos.z + 0.15;
      this.sparks(_tmpPos, 0xffffff, 3 + Math.round(pw * 3), 4 + pw * 2);
    }
    // Polvillo/impacto breve alrededor del punto de contacto.
    const dust = 3 + Math.round(pw * 4);
    for (let i = 0; i < dust; i++) {
      this._addSmoke(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + 0.35 + (Math.random() - 0.5) * 0.35,
        pos.z + (Math.random() - 0.5) * 0.45,
        (Math.random() - 0.5) * 2.2 + (side || 0) * 0.8,
        0.5 + Math.random() * 1.1,
        (Math.random() - 0.5) * 1.4,
        0.16 + Math.random() * 0.16, 0.32
      );
    }
  }

  crash(pos) {
    this.sparks(pos, 0xff8a2a, 30, 13);
    this.sparks(pos, 0xffe27a, 16, 10);
  }

  guardrail(pos, side) {
    _tmpPos.x = pos.x + side * 0.55; _tmpPos.y = pos.y + 0.3; _tmpPos.z = pos.z;
    this.sparks(_tmpPos, 0xffc24a, 7, 6);
  }

  boost(pos) {
    this._spawn(
      pos.x + (Math.random() - 0.5) * 0.2, pos.y + 0.45, pos.z + 0.9 + Math.random() * 0.4,
      (Math.random() - 0.5) * 1.5, 0.5 + Math.random(), 5 + Math.random() * 5,
      0.34, Math.random() < 0.5 ? 0x66d9ff : 0xffb347
    );
  }

  skidSmoke(pos, color = 0xcfd9e2) {
    this._addSmoke(
      pos.x + (Math.random() - 0.5) * 0.45,
      pos.y + 0.08 + Math.random() * 0.16,
      pos.z + (Math.random() - 0.5) * 0.3,
      (Math.random() - 0.5) * 1.5,
      0.8 + Math.random() * 1.2,
      1.2 + Math.random() * 1.8,
      0.45 + Math.random() * 0.35, 0.8
    );
  }

  spray(pos, count = 2, power = 1) {
    for (let i = 0; i < count; i++) {
      this._spawn(
        pos.x + (Math.random() - 0.5) * 0.38,
        pos.y + Math.random() * 0.22,
        pos.z + (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 2.4 - 0.8,
        1.4 + Math.random() * 2.0 + power * 0.02,
        1.4 + Math.random() * 2.4,
        0.24 + Math.random() * 0.22,
        Math.random() < 0.35 ? 0xffffff : 0xbfe7ff
      );
    }
  }

  pickup(pos) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      this._spawn(pos.x + Math.cos(a) * 0.35, pos.y + 0.7 + Math.random() * 0.4, pos.z + Math.sin(a) * 0.35,
        Math.cos(a) * 2.2, 2.5 + Math.random() * 2.2, Math.sin(a) * 2.2, 0.45, 0xffd23f);
    }
  }

  update(dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const p = items[i];
      p.life -= dt;
      if (p.life <= 0) {
        const last = items.length - 1;
        if (i !== last) items[i] = items[last];
        items.pop();
        this._sparkFree.push(p._slot);
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.04) { p.y = 0.04; p.vy *= -0.32; p.vx *= 0.72; p.vz *= 0.72; }
    }
    const pos = this.positions, col = this.colors;
    const n = items.length;
    const clearTo = Math.max(n, this._sparkDrawn | 0);
    for (let i = 0; i < n; i++) {
      const p = items[i];
      const j = i * 3;
      pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = p.z;
      const f = Math.min(1, p.life / p.maxLife);
      col[j] = p.r * f; col[j + 1] = p.g * f; col[j + 2] = p.b * f;
    }
    for (let i = n; i < clearTo; i++) {
      const j = i * 3;
      pos[j] = 0; pos[j + 1] = -999; pos[j + 2] = 0;
      col[j] = 0; col[j + 1] = 0; col[j + 2] = 0;
    }
    if (n > 0 || clearTo > 0) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
    this._sparkDrawn = n;
    this.points.visible = n > 0;

    // humo
    const smokes = this.smokeItems;
    for (let i = smokes.length - 1; i >= 0; i--) {
      const p = smokes[i];
      p.life -= dt;
      if (p.life <= 0) {
        const last = smokes.length - 1;
        if (i !== last) smokes[i] = smokes[last];
        smokes.pop();
        this._smokeFree.push(p._slot);
        continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy *= 0.985;
    }
    const sp = this.smokePos;
    const sn = smokes.length;
    const smokeClearTo = Math.max(sn, this._smokeDrawn | 0);
    for (let i = 0; i < sn; i++) {
      const p = smokes[i];
      const j = i * 3;
      sp[j] = p.x; sp[j + 1] = p.y; sp[j + 2] = p.z;
    }
    for (let i = sn; i < smokeClearTo; i++) {
      const j = i * 3;
      sp[j] = 0; sp[j + 1] = -999; sp[j + 2] = 0;
    }
    if (sn > 0 || smokeClearTo > 0) this.smoke.geometry.attributes.position.needsUpdate = true;
    this._smokeDrawn = sn;
    this.smoke.visible = sn > 0;
  }

  number(worldPos, text, color = '#ffd23f') {
    if (!this.layer) this.layer = document.getElementById('dmgLayer');
    if (!this.layer) return;
    let el = null;
    const nums = this.nums;
    for (let i = 0; i < nums.length; i++) {
      if (!nums[i].active) { el = nums[i]; break; }
    }
    if (!el) {
      if (nums.length >= 14) return;
      const div = document.createElement('div');
      div.className = 'dmg-num';
      this.layer.appendChild(div);
      el = { el: div, active: false, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0 };
      nums.push(el);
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
    const nums = this.nums;
    if (!nums.length) return;
    for (let i = 0; i < nums.length; i++) {
      const n = nums[i];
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
