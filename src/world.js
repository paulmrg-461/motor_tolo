// ============================================================
//  Mundo 3D de MOTOR TOLO 3D: carretera con curvas, paisajes,
//  vallas, avisos de patrocinadores, meta y clima.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPONSORS } from './const.js';

export function roadCenter(route, s) {
  const c = route.curve;
  return Math.sin(s * c.f1) * c.a1 + Math.sin(s * c.f2) * c.a2;
}

export function roadSlope(route, s) {
  const c = route.curve;
  return Math.cos(s * c.f1) * c.a1 * c.f1 + Math.cos(s * c.f2) * c.a2 * c.f2;
}

export function roadYaw(route, s) {
  return Math.atan2(-roadSlope(route, s), 1);
}

function ribbonGeometry(route, s0, s1, step, left, right, y, uvScale = 14, yLeft = null, yRight = null) {
  const P = [], U = [], I = [];
  let row = 0;
  for (let s = s0; s <= s1 + 0.001; s += step) {
    const c = roadCenter(route, s);
    const lx = c + left, rx = c + right;
    const ly = yLeft != null ? yLeft(s) : y;
    const ry = yRight != null ? yRight(s) : y;
    const v = s / uvScale;
    P.push(lx, ly, -s, rx, ry, -s);
    U.push(0, v, 1, v);
    if (row > 0) {
      const a = (row - 1) * 2, b = row * 2;
      I.push(a, a + 1, b, a + 1, b + 1, b);
    }
    row++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function wallGeometry(route, offset, y0, y1, step, s0, s1) {
  const P = [], U = [], I = [];
  let row = 0;
  for (let s = s0; s <= s1 + 0.001; s += step) {
    const x = roadCenter(route, s) + offset;
    P.push(x, y0, -s, x, y1, -s);
    U.push(s / 8, 0, s / 8, 1);
    if (row > 0) {
      const a = (row - 1) * 2, b = row * 2;
      I.push(a, b, a + 1, a + 1, b, b + 1);
    }
    row++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRoadTexture(route) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#30343d';
    ctx.fillRect(0, 0, w, h);
    // bandas de desgaste de las llantas por carril
    for (const u of [0.125, 0.375, 0.625, 0.875]) {
      const g = ctx.createLinearGradient((u - 0.065) * w, 0, (u + 0.065) * w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.13)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect((u - 0.07) * w, 0, 0.14 * w, h);
    }
    // ruido fino de asfalto
    for (let i = 0; i < 7000; i++) {
      const a = Math.random() * 0.075;
      ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a + 0.05})`;
      const r = 1 + Math.random() * 3;
      ctx.fillRect(Math.random() * w, Math.random() * h, r * 2.5, r);
    }
    // parches y manchas de aceite
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(10,12,16,${0.08 + Math.random() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(40 + Math.random() * (w - 80), Math.random() * h, 18 + Math.random() * 44, 8 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // grietas
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(10,11,14,${0.18 + Math.random() * 0.2})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (Math.random() - 0.5) * 55; y += (Math.random() - 0.5) * 55;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // bordes blancos
    ctx.fillStyle = 'rgba(245,247,252,0.95)';
    ctx.fillRect(w * 0.032, 0, 13, h);
    ctx.fillRect(w * 0.958, 0, 13, h);
    // doble línea amarilla central
    ctx.fillStyle = 'rgba(255,212,66,0.95)';
    ctx.fillRect(w * 0.482, 0, 7, h);
    ctx.fillRect(w * 0.507, 0, 7, h);
    // líneas blancas discontinuas de carril
    ctx.fillStyle = 'rgba(245,247,252,0.92)';
    for (const u of [0.255, 0.745]) {
      ctx.fillRect(w * u, h * 0.06, 11, h * 0.5);
    }
    // lluvia / humedad: brillos y charcos
    if (route.rain) {
      const grd = ctx.createLinearGradient(0, 0, w, 0);
      grd.addColorStop(0, 'rgba(70,120,155,0.18)');
      grd.addColorStop(0.5, 'rgba(120,170,205,0.07)');
      grd.addColorStop(1, 'rgba(70,120,155,0.18)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `rgba(180,220,245,${0.05 + Math.random() * 0.09})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 24, 2 + Math.random() * 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

function tileValueNoise(grid, seed) {
  let st = seed >>> 0;
  const rnd = () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; };
  const g = new Float32Array(grid * grid);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * grid;
    const y = (((v % 1) + 1) % 1) * grid;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const ix0 = x0 % grid, iy0 = y0 % grid;
    const ix1 = (x0 + 1) % grid, iy1 = (y0 + 1) % grid;
    const a = g[iy0 * grid + ix0], b = g[iy0 * grid + ix1];
    const c = g[iy1 * grid + ix0], d = g[iy1 * grid + ix1];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fractalTile(grids, seed) {
  const fns = grids.map((g, i) => tileValueNoise(g, seed + i * 137));
  return (u, v) => {
    let val = 0, amp = 1, tot = 0;
    for (const f of fns) { val += f(u, v) * amp; tot += amp; amp *= 0.56; }
    return val / tot;
  };
}

function makeRoadSurfaceMaps(route, lowQuality) {
  const S = lowQuality ? 128 : 256;
  const seed = route.id.split('').reduce((a, c) => a + c.charCodeAt(0), 17);
  const fine = fractalTile([8, 16, 32], seed);
  const lowN = tileValueNoise(4, seed + 91);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      h[y * S + x] = fine(x / S, y / S) * 0.68 + lowN(x / S, y / S) * 0.32;
    }
  }
  const cN = document.createElement('canvas'); cN.width = cN.height = S;
  const cR = document.createElement('canvas'); cR.width = cR.height = S;
  const nctx = cN.getContext('2d'), rctx = cR.getContext('2d');
  const imgN = nctx.createImageData(S, S), imgR = rctx.createImageData(S, S);
  const strength = route.rain ? 4.2 : 2.4;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const v = h[y * S + x];
      const l = h[y * S + ((x + S - 1) % S)], r = h[y * S + ((x + 1) % S)];
      const u = h[((y + S - 1) % S) * S + x], d = h[((y + 1) % S) * S + x];
      const dx = (r - l) * strength, dy = (d - u) * strength;
      const len = Math.hypot(dx, dy, 1);
      imgN.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      imgN.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      imgN.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      imgN.data[i + 3] = 255;
      let rough;
      if (route.rain) {
        const puddle = lowN(x / S, y / S);
        rough = puddle < 0.43 ? 0.08 + v * 0.15 : 0.38 + v * 0.5;
      } else {
        rough = 0.62 + v * 0.36;
      }
      const g = Math.min(255, Math.max(0, Math.round(rough * 255)));
      imgR.data[i] = g; imgR.data[i + 1] = g; imgR.data[i + 2] = g; imgR.data[i + 3] = 255;
    }
  }
  nctx.putImageData(imgN, 0, 0);
  rctx.putImageData(imgR, 0, 0);
  const normalMap = new THREE.CanvasTexture(cN);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = lowQuality ? 1 : 4;
  const roughnessMap = new THREE.CanvasTexture(cR);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = lowQuality ? 1 : 4;
  return { normalMap, roughnessMap };
}

function makeTerrainTexture(route, kind) {
  const base = kind === 'ground' ? route.ground : route.shoulder;
  const seed = route.id.split('').reduce((a, c) => a + c.charCodeAt(0), 23) + (kind === 'ground' ? 3 : 71);
  return canvasTexture(256, 256, (ctx, w, hgt) => {
    const col = new THREE.Color(base);
    const toCss = (mul) => `rgb(${Math.round(Math.min(255, col.r * 255 * mul))},${Math.round(Math.min(255, col.g * 255 * mul))},${Math.round(Math.min(255, col.b * 255 * mul))})`;
    ctx.fillStyle = toCss(1);
    ctx.fillRect(0, 0, w, hgt);
    let st = seed >>> 0;
    const rnd = () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; };
    // manchas grandes
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * hgt, r = 12 + rnd() * 36;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const m = rnd() < 0.5 ? 1.16 : 0.82;
      g.addColorStop(0, toCss(m).replace('rgb(', 'rgba(').replace(')', ',0.42)'));
      g.addColorStop(1, toCss(m).replace('rgb(', 'rgba(').replace(')', ',0)'));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // grano, piedritas o pasto según paisaje
    const green = route.scenery === 'river' || route.scenery === 'country';
    const mountain = route.scenery === 'mountain';
    if (green) {
      for (let i = 0; i < 900; i++) {
        ctx.strokeStyle = `rgba(${rnd() < 0.5 ? '170,230,140' : '40,75,35'},${0.12 + rnd() * 0.25})`;
        ctx.lineWidth = 1 + rnd();
        const x = rnd() * w, y = rnd() * hgt;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 5, y - 3 - rnd() * 6); ctx.stroke();
      }
    } else if (mountain) {
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = `rgba(${rnd() < 0.5 ? '160,175,165' : '20,28,25'},${0.16 + rnd() * 0.25})`;
        const r = 1 + rnd() * 4;
        ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * hgt, r * 1.4, r, rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 700; i++) {
        ctx.fillStyle = rnd() < 0.5 ? `rgba(255,240,220,${0.06 + rnd() * 0.13})` : `rgba(0,0,0,${0.08 + rnd() * 0.16})`;
        ctx.fillRect(rnd() * w, rnd() * hgt, 1 + rnd() * 3, 1 + rnd() * 2);
      }
    }
  });
}

function makeRailTexture(route) {
  const t = canvasTexture(512, 128, (ctx, w, hgt) => {
    ctx.fillStyle = route.night ? '#505b70' : '#aeb7c4';
    ctx.fillRect(0, 0, w, hgt);
    // brillo metálico
    const grd = ctx.createLinearGradient(0, 0, 0, hgt);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.06)');
    grd.addColorStop(0.6, 'rgba(0,0,0,0.16)');
    grd.addColorStop(0.85, 'rgba(255,255,255,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, hgt);
    // largueros horizontales
    ctx.fillStyle = 'rgba(40,46,58,0.42)';
    ctx.fillRect(0, 26, w, 5);
    ctx.fillRect(0, 88, w, 5);
    // tornillos y uniones cada 256 px (4 m)
    for (let x = 0; x < w; x += 256) {
      ctx.fillStyle = 'rgba(20,24,32,0.55)';
      ctx.fillRect(x + 2, 0, 5, hgt);
      ctx.fillStyle = 'rgba(235,240,250,0.65)';
      for (const y of [18, 40, 76, 104]) {
        ctx.beginPath(); ctx.arc(x + 24, y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 232, y, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      // reflectores rojos/blancos
      ctx.fillStyle = x % 512 === 0 ? '#ff5a48' : '#ffd23f';
      ctx.fillRect(x + 122, 55, 12, 15);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(x + 124, 57, 4, 5);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeCheckerTexture() {
  const t = canvasTexture(256, 64, (ctx, w, h) => {
    const n = 16;
    const cw = w / n;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#111317' : '#f4f6fb';
        ctx.fillRect(x * cw, y * h / 2, cw, h / 2);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeBannerTexture(title, sub, bg = '#111827', fg = '#ffd23f', accent = '#ff4b42') {
  return canvasTexture(768, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 15);
    ctx.fillRect(0, h - 15, w, 15);
    ctx.fillStyle = fg;
    ctx.font = '900 78px Arial Black, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, sub ? h * 0.43 : h * 0.52);
    if (sub) {
      ctx.font = '700 30px Arial, sans-serif';
      ctx.fillStyle = '#e8eefc';
      ctx.fillText(sub, w / 2, h * 0.82);
    }
  });
}

function makeBillboardTexture(sponsor, idx) {
  const palettes = [
    ['#3a0c0c', '#ffd23f', '#ff4b42'], ['#07213a', '#9fe7ff', '#38e8ff'],
    ['#1b2a0a', '#d7ff7a', '#2fa84f'], ['#2b1708', '#ffbe6b', '#ff8a2a'],
    ['#24102f', '#ffc0ec', '#ff5b8d'],
  ];
  const [bg, fg, accent] = palettes[idx % palettes.length];
  return makeBannerTexture(sponsor.name, sponsor.sub, bg, fg, accent);
}

function makeWindowTextures() {
  // Genera mapa de fachada y mapa emisivo con las mismas ventanas encendidas.
  const cMap = document.createElement('canvas');
  cMap.width = 256; cMap.height = 256;
  const cEmi = document.createElement('canvas');
  cEmi.width = 256; cEmi.height = 256;
  const ctx = cMap.getContext('2d');
  const em = cEmi.getContext('2d');
  ctx.fillStyle = '#d9d1c4';
  ctx.fillRect(0, 0, 256, 256);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, 256, 256);
  // ladrillo/paneles suaves
  for (let y = 0; y < 8; y++) {
    ctx.fillStyle = y % 2 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y * 32, 256, 3);
  }
  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 6; x++) {
      const wx = 10 + x * 41, wy = 9 + y * 32;
      ctx.fillStyle = '#3a4457';
      ctx.fillRect(wx - 2, wy - 2, 30, 24);
      const lit = rnd() < 0.48;
      ctx.fillStyle = lit ? (rnd() < 0.25 ? '#bfe8ff' : '#ffe7a2') : (rnd() < 0.5 ? '#1e2b42' : '#172338');
      ctx.fillRect(wx, wy, 26, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx, wy, 26, 3);
      if (lit) {
        em.fillStyle = rnd() < 0.2 ? '#a6dcff' : '#ffd583';
        em.fillRect(wx, wy, 26, 20);
      }
    }
  }
  const map = new THREE.CanvasTexture(cMap);
  const emissiveMap = new THREE.CanvasTexture(cEmi);
  for (const t of [map, emissiveMap]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return { map, emissiveMap };
}

function makeNeonTexture(text, color) {
  return canvasTexture(512, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8,10,18,0.92)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(8, 8, w - 16, h - 16, 18) : ctx.rect(8, 8, w - 16, h - 16);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.font = '900 72px Arial Black, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '900 34px Arial Black, Impact, sans-serif';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function makeSkyDome(route) {
  const geo = new THREE.SphereGeometry(900, 28, 16);
  const top = new THREE.Color(route.sky.top);
  const bottom = new THREE.Color(route.sky.bottom);
  const mid = bottom.clone().lerp(top, 0.5);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: top },
      midColor: { value: mid },
      bottomColor: { value: bottom },
      offset: { value: 25 },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      uniform float offset;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        float m = smoothstep(-0.05, 0.2, h);
        float t = smoothstep(0.16, 0.72, h);
        vec3 col = mix(bottomColor, midColor, m);
        col = mix(col, topColor, t);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function makeStars() {
  const N = 420;
  const P = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const elev = 0.18 + Math.random() * 0.78;
    const r = 700;
    P[i * 3] = Math.cos(a) * Math.cos(elev) * r;
    P[i * 3 + 1] = Math.sin(elev) * r;
    P[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const m = new THREE.PointsMaterial({ color: 0xdfe9ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false });
  return new THREE.Points(g, m);
}

function makeGlowTexture(core, halo, soft) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, core);
    g.addColorStop(0.22, halo);
    g.addColorStop(0.5, soft || 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeCloudTexture() {
  return canvasTexture(384, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let seed = 9127;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // base alargada y copos encimados
    for (let i = 0; i < 26; i++) {
      const x = 46 + rnd() * (w - 92);
      const y = 82 + (rnd() - 0.5) * 28 - Math.abs(x - w / 2) * 0.08;
      const rx = 28 + rnd() * 44;
      const ry = 13 + rnd() * 20;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.65, 0.72);
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
      g.addColorStop(0, 'rgba(255,255,255,0.36)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.15)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
      ctx.restore();
    }
  });
}

function makeSkyDecor(route, lowQuality) {
  const g = new THREE.Group();
  const night = !!route.night;
  const sunset = route.weather === 'sunset';
  const rain = !!route.rain;
  const glowTex = makeGlowTexture(
    'rgba(255,255,255,1)',
    night ? 'rgba(175,205,255,0.6)' : rain ? 'rgba(232,240,250,0.42)' : sunset ? 'rgba(255,165,80,0.72)' : 'rgba(255,236,175,0.65)',
    night ? 'rgba(120,150,255,0.12)' : rain ? 'rgba(220,232,248,0.08)' : sunset ? 'rgba(255,110,40,0.15)' : 'rgba(255,220,140,0.12)'
  );
  const cloudTex = makeCloudTexture();
  const cloudColor = new THREE.Color(night ? 0x3d4c78 : sunset ? 0xffc09b : route.rain ? 0xd8e5ee : 0xffffff);
  const cloudOpacity = night ? 0.3 : route.rain ? 0.58 : 0.46;
  const count = lowQuality ? 4 : route.rain ? 14 : 10;
  // Sol/luna + nubes + estrellas (en rutas nocturnas) comparten un solo Points
  // (aKind: 0 nube, 1 sol/luna, 2 estrella de tamaño fijo en píxeles).
  const starCount = night ? 420 : 0;
  const total = count + 1 + starCount;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 4);
  const sizes = new Float32Array(total);
  const kinds = new Float32Array(total);
  const cloudPolar = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + i * 0.65;
    const rad = 455 + ((i * 37) % 115);
    const y = 125 + ((i * 53) % 100);
    cloudPolar[i * 3] = a; cloudPolar[i * 3 + 1] = rad; cloudPolar[i * 3 + 2] = y;
    positions[i * 3] = Math.cos(a) * rad;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * rad;
    colors[i * 4] = cloudColor.r; colors[i * 4 + 1] = cloudColor.g; colors[i * 4 + 2] = cloudColor.b; colors[i * 4 + 3] = cloudOpacity;
    sizes[i] = 160 + ((i * 71) % 130);
    kinds[i] = 0;
  }
  const sunScale = night ? 150 : rain ? 115 : sunset ? 285 : 190;
  const sunPos = night ? [-260, 265, -560] : rain ? [210, 330, -560] : sunset ? [-285, 82, -625] : [235, 325, -560];
  const si = count;
  positions[si * 3] = sunPos[0]; positions[si * 3 + 1] = sunPos[1]; positions[si * 3 + 2] = sunPos[2];
  colors[si * 4] = 1; colors[si * 4 + 1] = 1; colors[si * 4 + 2] = 1; colors[si * 4 + 3] = rain ? 0.46 : 0.98;
  sizes[si] = sunScale;
  kinds[si] = 1;
  const starCol = new THREE.Color(0xdfe9ff);
  for (let i = 0; i < starCount; i++) {
    const k = count + 1 + i;
    const a = Math.random() * Math.PI * 2;
    const elev = 0.18 + Math.random() * 0.78;
    const r = 700;
    positions[k * 3] = Math.cos(a) * Math.cos(elev) * r;
    positions[k * 3 + 1] = Math.sin(elev) * r;
    positions[k * 3 + 2] = Math.sin(a) * Math.cos(elev) * r;
    colors[k * 4] = starCol.r; colors[k * 4 + 1] = starCol.g; colors[k * 4 + 2] = starCol.b; colors[k * 4 + 3] = 0.95;
    sizes[k] = 2.2;
    kinds[k] = 2;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geo.setAttribute('aPointSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
  const mat = new THREE.PointsMaterial({
    map: glowTex, color: 0xffffff, size: 1, transparent: true, opacity: 1,
    depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: false,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCloudMap = { value: cloudTex };
    shader.vertexShader = 'attribute float aPointSize;\nattribute float aKind;\nvarying float vKind;\n' + shader.vertexShader
      .replace(
        'gl_PointSize = size;',
        'gl_PointSize = aKind > 1.5 ? aPointSize * size : size * aPointSize * projectionMatrix[1][1] * ( scale / -mvPosition.z );'
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvKind = aKind;');
    shader.fragmentShader = 'uniform sampler2D uCloudMap;\nvarying float vKind;\n' + shader.fragmentShader.replace(
      '#include <map_particle_fragment>',
      `vec2 p = vec2( gl_PointCoord.x, 1.0 - gl_PointCoord.y );
      if ( vKind > 1.5 ) {
        float d = length( gl_PointCoord - vec2( 0.5 ) );
        if ( d > 0.5 ) discard;
        diffuseColor *= vec4( 1.0, 1.0, 1.0, smoothstep( 0.5, 0.15, d ) );
      } else if ( vKind > 0.5 ) {
        diffuseColor *= texture2D( map, p );
      } else {
        if ( p.y < 0.33 || p.y > 0.67 ) discard;
        p.y = ( p.y - 0.33 ) / 0.34;
        diffuseColor *= texture2D( uCloudMap, p );
      }`
    );
  };
  mat.customProgramCacheKey = () => 'toloSkySunClouds';
  const cloudGroup = new THREE.Group();
  const skyPoints = new THREE.Points(geo, mat);
  skyPoints.frustumCulled = false;
  cloudGroup.add(skyPoints);
  g.add(cloudGroup);
  g.userData.cloudGroup = cloudGroup;
  g.userData.updateClouds = (dt) => {
    let changed = false;
    for (let i = 0; i < count; i++) {
      cloudPolar[i * 3] += dt * 0.0045;
      const a = cloudPolar[i * 3], rad = cloudPolar[i * 3 + 1], y = cloudPolar[i * 3 + 2];
      positions[i * 3] = Math.cos(a) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * rad;
      changed = true;
    }
    if (changed) posAttr.needsUpdate = true;
  };
  return g;
}

// Empaqueta varios carteles/letreros en un solo atlas y una sola malla estática
// (las texturas individuales se dibujan al canvas del atlas y se remapean UV).
function addAtlasMesh(group, specs, opts = {}) {
  if (!specs || !specs.length) return null;
  const W = 2048;
  let x = 0, y = 0, rowH = 0;
  const placed = [];
  for (const sp of specs) {
    const img = sp.tex?.image;
    if (!img) continue;
    const w = img.width || 256, h = img.height || 128;
    if (x + w > W && x > 0) { x = 0; y += rowH; rowH = 0; }
    placed.push({ sp, img, x, y, w, h });
    x += w;
    if (h > rowH) rowH = h;
  }
  if (!placed.length) return null;
  const Hraw = Math.max(1, y + rowH);
  let H = 1;
  while (H < Hraw) H <<= 1;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (const p of placed) ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    transparent: !!opts.transparent,
    toneMapped: opts.toneMapped !== false,
    depthWrite: opts.depthWrite !== false,
  });
  const geos = [];
  const dummy = new THREE.Object3D();
  const uPad = 0.35 / W, vPad = 0.35 / H;
  for (const p of placed) {
    const g = new THREE.PlaneGeometry(p.sp.w, p.sp.h);
    const uv = g.attributes.uv;
    const u0 = p.x / W + uPad, u1 = (p.x + p.w) / W - uPad;
    const v0 = 1 - (p.y + p.h) / H + vPad, v1 = 1 - p.y / H - vPad;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
    }
    dummy.position.set(p.sp.x, p.sp.y, p.sp.z);
    dummy.rotation.set(0, p.sp.ry || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    geos.push(g);
  }
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) return null;
  for (const g of geos) if (g !== merged) g.dispose();
  const mesh = new THREE.Mesh(merged, mat);
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
}

function addBillboard(group, route, s, side, sponsor, idx, low, atlas = null) {
  const tex = makeBillboardTexture(sponsor, idx);
  const worldS = s;
  const c = roadCenter(route, worldS);
  const x = c + side * (route.roadHalf + 5.2);
  let board = null;
  if (atlas) {
    atlas.push({ tex, x, y: 4.2, z: -worldS, ry: side * -0.32, w: 8.4, h: 2.4 });
  } else {
    board = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 2.4),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true })
    );
    board.position.set(x, 4.2, -worldS);
    board.rotation.y = side * -0.32;
    group.add(board);
  }
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.6, metalness: 0.5 });
  const poleGeo = new THREE.BoxGeometry(0.16, 4.4, 0.16);
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(poleGeo, frameMat);
    pole.position.set(x + sx * 3.0, 2.2, -worldS + 0.12);
    group.add(pole);
  }
  if (!low) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.12, 0.18), frameMat);
    frame.position.set(x, 5.42, -worldS + 0.05);
    frame.rotation.y = side * -0.32;
    group.add(frame);
  }
  return board;
}

function addGantry(group, route, s, title, sub, low, atlas = null) {
  const c = roadCenter(route, s);
  const yaw = roadYaw(route, s);
  const g = new THREE.Group();
  g.position.set(c, 0, -s);
  g.rotation.y = yaw;
  const dark = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.55, metalness: 0.6 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45, metalness: 0.25 });
  const w = route.roadHalf + 1.2;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.4, 0.55), dark);
    pillar.position.set(sx * w, 3.2, 0);
    pillar.castShadow = true;
    g.add(pillar);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), new THREE.MeshBasicMaterial({ color: 0xfff1a8 }));
    light.position.set(sx * w, 6.6, 0.4);
    g.add(light);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.55, 0.62), dark);
  beam.position.y = 6.2;
  g.add(beam);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.13, 0.7), yellow);
  stripe.position.y = 5.9;
  g.add(stripe);
  const tex = makeBannerTexture(title, sub, '#0d1018', '#ffd23f', '#ff4b42');
  if (atlas) {
    atlas.push({ tex, x: c + 0.34 * Math.sin(yaw), y: 4.85, z: -s + 0.34 * Math.cos(yaw), ry: yaw, w: 11.5, h: 2.35 });
  } else {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.35),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    banner.position.set(0, 4.85, 0.34);
    g.add(banner);
  }
  if (!low) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.5, 0.16), dark);
    back.position.set(0, 4.85, 0.24);
    g.add(back);
  }
  group.add(g);
}

function addDistanceSign(group, route, s, remaining, atlas = null) {
  const c = roadCenter(route, s);
  const side = 1;
  const tex = makeBannerTexture(`${remaining} m`, 'PARA LA META', '#10241a', '#b6ff9e', '#2fa84f');
  const x = c + side * (route.roadHalf + 3.4);
  if (atlas) {
    atlas.push({ tex, x, y: 2.2, z: -s, ry: -0.2, w: 3.4, h: 1.1 });
  } else {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    sign.position.set(x, 2.2, -s);
    sign.rotation.y = -0.2;
    group.add(sign);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.0, 6), new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.6, metalness: 0.4 }));
  pole.position.set(x, 1.0, -s + 0.05);
  group.add(pole);
}

function addFestivalFlags(group, route, lowQuality, rng) {
  const cols = [0xff4b42, 0xffd23f, 0x28d7ff, 0xff77c8, 0x66f58d, 0xff8a2a, 0xffffff];
  const sets = lowQuality
    ? Math.max(3, Math.min(14, Math.round(route.length / 1700)))
    : Math.max(6, Math.min(28, Math.round(route.length / 700)));
  const per = 8;
  const total = sets * per;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.56, 0], 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.45 });
  const flags = new THREE.InstancedMesh(geo, mat, total);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.85 });
  let fi = 0;
  const len = route.length, half = route.roadHalf;
  const ropeGeos = [];
  for (let si = 0; si < sets; si++) {
    const s = 230 + si * ((len - 430) / Math.max(1, sets - 1));
    const c = roadCenter(route, s);
    const yaw = roadYaw(route, s);
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const x = c + (t * 2 - 1) * (half + 0.15);
      const y = 5.4 - 0.95 * Math.sin(Math.PI * t);
      pts.push(new THREE.Vector3(x, y, -s));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    ropeGeos.push(new THREE.TubeGeometry(curve, 12, 0.022, 5, false));
    for (let j = 0; j < per; j++) {
      const t = (j + 0.65) / (per + 0.3);
      const p = curve.getPoint(t);
      dummy.position.set(p.x, p.y - 0.03, p.z);
      dummy.rotation.set(0, yaw + (rng() - 0.5) * 0.25, 0);
      const sc = 0.86 + rng() * 0.28;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      flags.setMatrixAt(fi, dummy.matrix);
      col.set(cols[(fi + si) % cols.length]);
      flags.setColorAt(fi, col);
      fi++;
    }
  }
  flags.count = fi;
  flags.castShadow = !lowQuality;
  group.add(flags);
  if (ropeGeos.length) {
    const mergedRope = ropeGeos.length === 1 ? ropeGeos[0] : mergeGeometries(ropeGeos, false);
    if (mergedRope) {
      for (let i = 0; i < ropeGeos.length; i++) if (ropeGeos[i] !== mergedRope) ropeGeos[i].dispose();
      mergedRope.computeBoundingSphere();
      group.add(new THREE.Mesh(mergedRope, ropeMat));
    } else {
      for (let i = 0; i < ropeGeos.length; i++) group.add(new THREE.Mesh(ropeGeos[i], ropeMat));
    }
  }
}

// Fusiona mallas estáticas sin texturas que comparten el mismo material
// (postes de carteles, marcos, vigas de pórtico, etc.) para bajar draw calls.
function mergeWorldStatic(root, exclude) {
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map();
  const visit = (obj, blocked) => {
    if (exclude && exclude.has(obj)) blocked = true;
    if (!blocked && obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !Array.isArray(obj.material) &&
        obj.material && !obj.userData?.noMerge) {
      const m = obj.material;
      const hasMap = m.map || m.alphaMap || m.normalMap || m.roughnessMap || m.emissiveMap || m.metalnessMap || m.bumpMap;
      if (!hasMap && !m.transparent && !m.vertexColors) {
        const sig = [m.type, m.color ? m.color.getHex() : -1, m.roughness ?? -1, m.metalness ?? -1,
          m.emissive ? m.emissive.getHex() : -1, m.emissiveIntensity ?? -1, m.side ?? -1,
          m.vertexColors ? 1 : 0, m.flatShading ? 1 : 0, m.envMapIntensity ?? -1, m.fog === false ? 0 : 1].join('|');
        let b = buckets.get(sig);
        if (!b) buckets.set(sig, b = { material: m, list: [] });
        b.list.push(obj);
      } else if (hasMap && !m.transparent && !m.vertexColors && m.map && !m.alphaMap && m.depthWrite !== false && m.polygonOffset !== true) {
        // Mismo material con textura (misma UV): se puede fusionar la geometría.
        const sig = 'map|' + m.uuid;
        let b = buckets.get(sig);
        if (!b) buckets.set(sig, b = { material: m, list: [] });
        b.list.push(obj);
      }
    }
    for (let i = 0; i < obj.children.length; i++) visit(obj.children[i], blocked);
  };
  visit(root, false);
  const extras = [];
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    let cast = false, recv = false;
    for (const mesh of b.list) {
      mesh.updateWorldMatrix(true, false);
      rel.multiplyMatrices(inv, mesh.matrixWorld);
      const src = mesh.geometry;
      const geo = src.index ? src.toNonIndexed() : src.clone();
      geo.applyMatrix4(rel);
      for (const k of Object.keys(geo.attributes)) {
        if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
      }
      if (!geo.attributes.normal) geo.computeVertexNormals();
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.morphAttributes = {};
      geos.push(geo);
      cast = cast || !!mesh.castShadow;
      recv = recv || !!mesh.receiveShadow;
    }
    let merged = mergeGeometries(geos, false);
    if (!merged) {
      for (const g of geos) g.dispose();
      continue;
    }
    for (const g of geos) g.dispose();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    for (const old of b.list) {
      if (old.material && old.material !== b.material && !old.material.userData?.cachedMat) extras.push(old.material);
      old.parent?.remove(old);
    }
    root.add(mesh);
  }
  return extras;
}

// Fusiona mallas opacas sin textura de distinto color en pocos lotes con
// color por vértice (mismo perfil de sombreado), bajando draws del mundo.
function mergeWorldOpaqueVertexColor(root, exclude) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map();
  const visit = (obj, blocked) => {
    if (exclude && exclude.has(obj)) blocked = true;
    if (!blocked && obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !Array.isArray(obj.material) &&
        obj.visible !== false && obj.material && !obj.userData?.noMerge) {
      const m = obj.material;
      const geo = obj.geometry;
      if (geo?.attributes?.position && !(geo.morphAttributes && Object.keys(geo.morphAttributes).length)) {
        const hasMap = m.map || m.alphaMap || m.normalMap || m.roughnessMap || m.emissiveMap || m.metalnessMap || m.bumpMap;
        const noEm = !m.emissive || (m.emissive.r + m.emissive.g + m.emissive.b) <= 0.001;
        let kind = null, key = null, params = null;
        if (m.isMeshBasicMaterial && !hasMap && !m.transparent && m.opacity === 1 && !m.vertexColors &&
            m.depthWrite !== false && m.alphaTest === 0 && m.side === THREE.FrontSide &&
            m.blending === THREE.NormalBlending && !m.polygonOffset) {
          kind = 'basic';
          key = `basic|${m.fog === false ? 0 : 1}|${m.toneMapped === false ? 0 : 1}`;
          params = { fog: m.fog, toneMapped: m.toneMapped };
        } else if (m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !hasMap && !m.transparent &&
            m.opacity === 1 && !m.vertexColors && m.alphaTest === 0 && noEm &&
            m.blending === THREE.NormalBlending && !m.polygonOffset) {
          const r = Math.round((m.roughness ?? 0.65) * 2) / 2;
          const mt = Math.round((m.metalness ?? 0) * 2) / 2;
          const e = Math.round((m.envMapIntensity ?? 1) * 2) / 2;
          kind = 'std';
          key = `std|${r}|${mt}|${e}|${m.side}|${m.flatShading ? 1 : 0}`;
          params = { roughness: r, metalness: mt, envMapIntensity: e, side: m.side, flatShading: !!m.flatShading };
        }
        if (kind) {
          let b = buckets.get(key);
          if (!b) buckets.set(key, b = { kind, params, cast: false, recv: false, list: [] });
          b.cast = b.cast || !!obj.castShadow;
          b.recv = b.recv || !!obj.receiveShadow;
          b.list.push(obj);
        }
      }
    }
    for (let i = 0; i < obj.children.length; i++) visit(obj.children[i], blocked);
  };
  visit(root, false);
  const extras = [];
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    for (const mesh of b.list) {
      const src = mesh.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      mesh.updateWorldMatrix(true, false);
      rel.multiplyMatrices(inv, mesh.matrixWorld);
      g.applyMatrix4(rel);
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = mesh.material.color || new THREE.Color(0xffffff);
      for (let i = 0; i < n; i++) {
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.morphAttributes = {};
      geos.push(g);
    }
    const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (!merged) { for (const g of geos) g.dispose(); continue; }
    for (const g of geos) if (g !== merged) g.dispose();
    merged.computeBoundingSphere();
    const mat = b.kind === 'basic'
      ? new THREE.MeshBasicMaterial({ vertexColors: true, ...b.params })
      : new THREE.MeshStandardMaterial({ vertexColors: true, ...b.params });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.recv;
    mesh.userData.noMerge = true;
    for (const old of b.list) {
      if (old.material && !old.material.userData?.cachedMat) extras.push(old.material);
      old.parent?.remove(old);
    }
    root.add(mesh);
  }
  return extras;
}

export function buildWorld(route, lowQuality = false, scene = null) {
  const group = new THREE.Group();
  group.name = 'world';
  const len = route.length;
  const half = route.roadHalf;
  const sMin = -75;
  const sMax = len + 150;
  // Rutas largas (41-55 km): pasos proporcionales para no multiplicar la malla
  const longStep = Math.min(2.5, Math.max(1, len / 2600));

  // cielo y decoración (sigue a la cámara para que nunca se acabe el horizonte)
  const skyGroup = new THREE.Group();
  const sky = makeSkyDome(route);
  skyGroup.add(sky);
  const skyDecor = makeSkyDecor(route, lowQuality);
  skyGroup.add(skyDecor);
  group.add(skyGroup);

  // terreno base con textura procedural de pasto/tierra/asfalto
  const groundTex = makeTerrainTexture(route, 'ground');
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.anisotropy = lowQuality ? 1 : 4;
  groundTex.repeat.set(24, Math.max(24, Math.round((len + 520) / 28)));
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.01, envMapIntensity: 0.35 });
  const groundGeo = new THREE.PlaneGeometry(700, len + 520, 1, 1);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.12, -(len / 2));
  ground.receiveShadow = true;
  group.add(ground);

  // arcenes de tierra/ripio a cada lado
  const shoulderTex = makeTerrainTexture(route, 'shoulder');
  shoulderTex.wrapS = shoulderTex.wrapT = THREE.RepeatWrapping;
  shoulderTex.anisotropy = lowQuality ? 1 : 4;
  shoulderTex.repeat.set(2, 1);
  const shoulderMat = new THREE.MeshStandardMaterial({ map: shoulderTex, roughness: 0.95, envMapIntensity: 0.3 });
  for (const side of [-1, 1]) {
    const left = side < 0 ? -half - 4.4 : half;
    const right = side < 0 ? -half : half + 4.4;
    const g = ribbonGeometry(route, sMin, sMax, 10 * longStep, left, right, -0.045, 22);
    const m = new THREE.Mesh(g, shoulderMat);
    m.receiveShadow = true;
    group.add(m);
  }

  // carretera: textura de asfalto + mapa normal y de rugosidad (charquitos/charcos)
  const roadTex = makeRoadTexture(route);
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.anisotropy = lowQuality ? 1 : 4;
  const roadMaps = makeRoadSurfaceMaps(route, lowQuality);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    normalMap: roadMaps.normalMap,
    normalScale: new THREE.Vector2(route.rain ? 0.28 : 0.42, route.rain ? 0.28 : 0.42),
    roughnessMap: roadMaps.roughnessMap,
    roughness: route.rain ? 1.0 : 0.92,
    metalness: route.rain ? 0.16 : 0.04,
    envMapIntensity: route.rain ? 1.35 : 0.55,
    emissive: route.night ? 0xffffff : 0x000000,
    emissiveMap: route.night ? roadTex : null,
    emissiveIntensity: route.night ? 0.18 : 0,
  });
  const road = new THREE.Mesh(ribbonGeometry(route, sMin, sMax, 7 * longStep, -half, half, 0, 15), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // barreras laterales metálicas con remaches y reflectores
  const railTex = makeRailTexture(route);
  railTex.anisotropy = lowQuality ? 1 : 4;
  const railMat = new THREE.MeshStandardMaterial({
    map: railTex, color: 0xffffff, roughness: route.night ? 0.5 : 0.42,
    metalness: 0.62, envMapIntensity: 1.15, side: THREE.DoubleSide,
  });
  const railLow = new THREE.MeshStandardMaterial({ color: route.night ? 0x4a5362 : 0xb9c2cf, roughness: 0.32, metalness: 0.8, envMapIntensity: 1.2, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const off = side * (half + 0.58);
    const wall = new THREE.Mesh(wallGeometry(route, off, 0, 0.72, 9 * longStep, sMin, sMax), railMat);
    wall.receiveShadow = true;
    group.add(wall);
    const top = new THREE.Mesh(ribbonGeometry(route, sMin, sMax, 9 * longStep, off - 0.16, off + 0.16, 0.73, 12), railLow);
    group.add(top);
  }

  // postes reflectores y luces de la carretera (todas las rutas)
  {
    const d = new THREE.Object3D();
    const reflStep = lowQuality ? 64 : 36;
    const maxPosts = Math.ceil((sMax - sMin) / reflStep) * 2 + 4;
    const postGeo = new THREE.BoxGeometry(0.12, 0.82, 0.12).toNonIndexed();
    postGeo.translate(0, 0.41, 0);
    const postCol = new THREE.Color(route.night ? 0xd9e1ef : 0xf2f4f8);
    const reflCol = new THREE.Color(0xffdf6e);
    const markerGeo = new THREE.BoxGeometry(0.19, 0.17, 0.09).toNonIndexed();
    markerGeo.translate(0, 0.74, 0);
    const addCol = (geo, color) => {
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'color') geo.deleteAttribute(k);
    };
    addCol(postGeo, postCol);
    addCol(markerGeo, reflCol);
    const postMergedGeo = mergeGeometries([postGeo, markerGeo], false);
    postGeo.dispose(); markerGeo.dispose();
    const postMatMerged = new THREE.MeshBasicMaterial({ vertexColors: true });
    const posts = new THREE.InstancedMesh(postMergedGeo || postGeo, postMatMerged, maxPosts);
    let ri = 0;
    for (let s = sMin; s < sMax && ri < maxPosts; s += reflStep) {
      for (const side of [-1, 1]) {
        if (ri >= maxPosts) break;
        const c = roadCenter(route, s);
        d.position.set(c + side * (half + 0.78), 0, -s);
        d.rotation.set(0, roadYaw(route, s), 0);
        d.updateMatrix();
        posts.setMatrixAt(ri, d.matrix);
        ri++;
      }
    }
    posts.count = ri;
    group.add(posts);

    const lampSpacing = lowQuality ? 95 : 58;
    const lampCount = Math.max(lowQuality ? 20 : 44, Math.min(lowQuality ? 520 : 720, Math.round((sMax - sMin) / lampSpacing)));
    const spacing = (sMax - sMin) / Math.max(1, lampCount);
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.12, 6.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: route.night ? 0x3a4250 : 0x4b525e, roughness: 0.55, metalness: 0.5 });
    const poleCol = poleMat.color;
    const bulbCol = new THREE.Color(route.night ? 0xffe5a0 : 0xe7f1ff);
    const armGeo = new THREE.BoxGeometry(2.1, 0.075, 0.09);
    armGeo.translate(1.025, 3.18, 0);
    const bulbGeo = new THREE.SphereGeometry(0.24, 8, 6);
    bulbGeo.translate(2.05, 3.1, 0);
    const addLampCol = (geo, color) => {
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'color') geo.deleteAttribute(k);
      return geo;
    };
    addLampCol(poleGeo, poleCol);
    addLampCol(armGeo, poleCol);
    addLampCol(bulbGeo, bulbCol);
    const poleArmGeo = mergeGeometries([poleGeo, armGeo, bulbGeo], false);
    armGeo.dispose(); bulbGeo.dispose();
    const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const poles = new THREE.InstancedMesh(poleArmGeo || poleGeo, lampMat, lampCount);
    const glowPositions = [];
    for (let i = 0; i < lampCount; i++) {
      const s = sMin + spacing * i + 6;
      const side = i % 2 ? 1 : -1;
      const c = roadCenter(route, s);
      const px = c + side * (half + 1.25);
      const bx = c + side * (half - 0.8);
      d.rotation.set(0, side === 1 ? Math.PI : 0, 0);
      d.scale.set(1, 1, 1);
      d.position.set(px, 3.2, -s);
      d.updateMatrix();
      poles.setMatrixAt(i, d.matrix);
      glowPositions.push(bx, 6.25, -s);
    }
    group.add(poles);
    const glowTex = makeGlowTexture(
      'rgba(255,246,214,1)',
      route.night ? 'rgba(255,218,145,0.58)' : 'rgba(255,244,214,0.34)',
      'rgba(255,220,150,0.07)'
    );
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(glowPositions, 3));
    const glowMat = new THREE.PointsMaterial({
      map: glowTex,
      color: route.night ? 0xffe4ad : 0xfff2d4,
      size: route.night ? 9 : 5.5,
      transparent: true,
      opacity: route.night ? 0.72 : 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const glows = new THREE.Points(gg, glowMat);
    glows.frustumCulled = false;
    group.add(glows);
  }

  // línea de meta a cuadros
  const checkerTex = makeCheckerTexture();
  checkerTex.repeat.set(1, 1);
  const chkMat = new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide });
  const chkGeo = ribbonGeometry(route, len - 1.4, len + 1.4, 2.8, -half, half, 0.03, 2.8);
  // ajustar UV para que el tablero se vea a lo ancho
  const chkMesh = new THREE.Mesh(chkGeo, chkMat);
  group.add(chkMesh);

  // salida y meta
  const gantryAtlas = [];
  addGantry(group, route, -28, 'SALIDA', 'MOTOR TOLO 3D', lowQuality, gantryAtlas);
  addGantry(group, route, len, 'META', 'MOTOR TOLO 3D · DEVPAL', lowQuality, gantryAtlas);
  addAtlasMesh(group, gantryAtlas, {});

  // carteles de distancia (atlas compartido)
  const signStep = Math.max(500, (len - 600) / 10);
  const signAtlas = [];
  for (let s = 400; s < len - 250; s += signStep) addDistanceSign(group, route, s, len - s, signAtlas);
  addAtlasMesh(group, signAtlas, {});

  // vallas de patrocinadores (los mismos del barrio, atlas compartido)
  const billboardCount = lowQuality ? 3 : 5;
  const billboardAtlas = [];
  for (let i = 0; i < billboardCount; i++) {
    const s = 170 + i * ((len - 420) / Math.max(1, billboardCount - 1));
    const side = i % 2 ? 1 : -1;
    addBillboard(group, route, s, side, SPONSORS[i % SPONSORS.length], i, lowQuality, billboardAtlas);
  }
  addAtlasMesh(group, billboardAtlas, { transparent: true });

  // letreros neón en rutas urbanas / nocturnas
  if (route.scenery === 'city' || route.night) {
    const neonWords = [
      ['MERCA YORK', '#ff5b4a'], ['MOTOR TOLO', '#ffd23f'], ['BARRIO', '#38e8ff'],
      ['SABOR', '#ff77c8'], ['TOLO', '#9bff5a'], ['RUMBA', '#ff9a3c'],
    ];
    const neonCount = lowQuality ? 3 : 6;
    const neonAtlas = [];
    for (let i = 0; i < neonCount; i++) {
      const [word, color] = neonWords[i % neonWords.length];
      const tex = makeNeonTexture(word, color);
      const s = 280 + i * ((len - 560) / Math.max(1, neonCount - 1));
      const side = i % 2 ? 1 : -1;
      const c = roadCenter(route, s);
      neonAtlas.push({ tex, x: c + side * (half + 7.8), y: 7.2 + (i % 3) * 2.4, z: -s, ry: side * -0.42, w: 5.4, h: 2.02 });
    }
    addAtlasMesh(group, neonAtlas, { transparent: true, toneMapped: false });
  }

  // ---------------------------------------------------------
  //  Paisaje según ruta
  // ---------------------------------------------------------
  const rng = (seed => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  })(route.id.split('').reduce((a, c) => a + c.charCodeAt(0), 17));

  if (route.festival) addFestivalFlags(group, route, lowQuality, rng);

  if (route.scenery === 'city') {
    // edificios instanciados con ventanas encendidas
    const winTex = makeWindowTextures();
    const bMat = new THREE.MeshStandardMaterial({
      map: winTex.map,
      emissiveMap: winTex.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: route.night ? 0.8 : route.weather === 'sunset' ? 0.42 : 0.18,
      roughness: 0.7,
      metalness: 0.05,
      envMapIntensity: 0.42,
      color: 0xffffff,
    });
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    bGeo.translate(0, 0.5, 0);
    const count = lowQuality
      ? Math.max(70, Math.min(1600, Math.round(len / 32)))
      : Math.max(150, Math.min(3200, Math.round(len / 14)));
    const inst = new THREE.InstancedMesh(bGeo, bMat, count);
    const palette = route.cityPalette || [0xd8b9a6, 0xb8c7d9, 0xcdb49b, 0xa8bcc9, 0xdcb7a3, 0xaebfd8, 0xc8a6a0];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let n = 0;
    const perSideCity = Math.max(1, Math.floor(count / 2));
    const citySpan = sMax - sMin;
    for (let side of [-1, 1]) {
      for (let bi = 0; bi < perSideCity && n < count; bi++) {
        const s = sMin + (bi / Math.max(1, perSideCity - 1)) * citySpan + (rng() - 0.5) * 10;
        if (n >= count - 1) break;
        const c = roadCenter(route, s + (rng() * 12));
        const off = half + 8 + rng() * 18;
        const h = 7 + rng() * 28 + (rng() < 0.18 ? 15 : 0);
        const w = 6 + rng() * 7;
        const d = 7 + rng() * 8;
        dummy.position.set(c + side * off + (rng() - 0.5) * 3, 0, -(s + (rng() - 0.5) * 9));
        dummy.rotation.set(0, -roadYaw(route, s) + (rng() - 0.5) * 0.25, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        inst.setMatrixAt(n, dummy.matrix);
        col.set(palette[(rng() * palette.length) | 0]);
        inst.setColorAt(n, col);
        n++;
        if (rng() < 0.28 && n < count) {
          // segundo bloque pegado
          dummy.position.x += side * (w * 0.7 + 2);
          dummy.scale.set(w * 0.7, h * (0.55 + rng() * 0.5), d * 1.1);
          dummy.updateMatrix();
          inst.setMatrixAt(n, dummy.matrix);
          col.set(palette[(rng() * palette.length) | 0]);
          inst.setColorAt(n, col);
          n++;
        }
      }
    }
    inst.count = n;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);

    // skyline lejano para dar profundidad a la ciudad
    const skyMat = new THREE.MeshStandardMaterial({
      color: route.night ? 0x1b2946 : route.weather === 'sunset' ? 0x6d4b66 : 0x7d94b0,
      roughness: 0.95,
    });
    const skyGeo = new THREE.BoxGeometry(1, 1, 1);
    skyGeo.translate(0, 0.5, 0);
    const skyCount = lowQuality
      ? Math.max(26, Math.min(520, Math.round(len / 90)))
      : Math.max(56, Math.min(1100, Math.round(len / 48)));
    const skyline = new THREE.InstancedMesh(skyGeo, skyMat, skyCount);
    let si = 0;
    const perSideSky = Math.max(1, Math.ceil(skyCount / 2));
    const skySpan = sMax - sMin;
    for (const side of [-1, 1]) {
      for (let ki = 0; ki < perSideSky && si < skyCount; ki++) {
        const s = sMin + (ki / Math.max(1, perSideSky - 1)) * skySpan + (rng() - 0.5) * 16;
        const c = roadCenter(route, s);
        const off = half + 58 + rng() * 85;
        const h = 22 + rng() * 58;
        dummy.position.set(c + side * off, 0, -(s + (rng() - 0.5) * 22));
        dummy.rotation.set(0, -roadYaw(route, s), 0);
        dummy.scale.set(12 + rng() * 16, h, 12 + rng() * 14);
        dummy.updateMatrix();
        skyline.setMatrixAt(si, dummy.matrix);
        si++;
      }
    }
    skyline.count = si;
    group.add(skyline);
  } else {
    // árboles / palmas instanciados
    const palm = route.scenery === 'river';
    const trunkGeo = new THREE.CylinderGeometry(palm ? 0.16 : 0.22, palm ? 0.28 : 0.34, palm ? 7 : 3.2, 6);
    trunkGeo.translate(0, palm ? 3.5 : 1.6, 0);
    const leafGeo = palm ? new THREE.ConeGeometry(1.5, 1.4, 8) : new THREE.ConeGeometry(2.1, 5.2, 7);
    if (palm) leafGeo.translate(0, 0.6, 0);
    const trunkCol = new THREE.Color(palm ? 0x80603d : 0x5d4228);
    const leafCol = new THREE.Color(route.leafColor ?? (route.scenery === 'mountain' ? 0x1d3b2d : palm ? 0x2f8f4e : 0x356b33));
    const treeTint = (geo, color) => {
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    leafGeo.translate(0, palm ? 6.5 : 4.4, 0);
    const treeGeo = mergeGeometries([treeTint(trunkGeo, trunkCol), treeTint(leafGeo, leafCol)], false);
    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
    const count = lowQuality
      ? Math.max(90, Math.min(1700, Math.round(len / 26)))
      : Math.max(190, Math.min(3200, Math.round(len / 10)));
    const trees = new THREE.InstancedMesh(treeGeo || trunkGeo, treeMat, count);
    const dummy = new THREE.Object3D();
    let ti = 0;
    const perSideTrees = Math.ceil(count / 2);
    const treeSpan = sMax - sMin;
    for (let side of [-1, 1]) {
      for (let ki = 0; ki < perSideTrees && ti < count; ki++) {
        const s = sMin + ((ki + rng()) / Math.max(1, perSideTrees)) * treeSpan;
        if (rng() < 0.16) continue;
        const off = half + 4.5 + rng() * (lowQuality ? 22 : 32);
        const c = roadCenter(route, s) + side * off;
        const z = -s + (rng() - 0.5) * 8;
        const sc = 0.75 + rng() * 0.75;
        dummy.position.set(c, 0, z);
        dummy.rotation.set(0, rng() * 6.28, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trees.setMatrixAt(ti, dummy.matrix);
        ti++;
      }
    }
    trees.count = ti;
    trees.castShadow = true;
    group.add(trees);

    // montañas de fondo (con nieve en la cima si la ruta lo pide)
    const mMat = new THREE.MeshStandardMaterial({
      color: route.mountainColor ?? (route.night ? 0x101a25 : route.scenery === 'mountain' ? 0x345348 : 0x4e7f6a),
      roughness: 1,
    });
    const snowMat = route.snowCaps ? new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.82, envMapIntensity: 0.5 }) : null;
    const mCount = lowQuality ? 18 : 36;
    const mountGeos = [];
    const capGeos = [];
    for (let i = 0; i < mCount; i++) {
      const ms = sMin + (i / mCount) * (sMax - sMin);
      const side = i % 2 ? 1 : -1;
      const h = 60 + rng() * 95;
      const rad = 65 + rng() * 75;
      const px = roadCenter(route, ms) + side * (170 + rng() * 140);
      const py = h * 0.48 - 4;
      const pz = -ms;
      const yaw = rng() * 3;
      const g = new THREE.ConeGeometry(rad, h, 7);
      g.rotateY(yaw);
      g.translate(px, py, pz);
      mountGeos.push(g);
      if (route.snowCaps && snowMat) {
        const cg = new THREE.ConeGeometry(rad * 0.34, h * 0.27, 7);
        cg.rotateY(yaw);
        cg.translate(px, py + h * 0.365, pz);
        capGeos.push(cg);
      }
    }
    // Un solo draw por material para todas las montañas (y sus cumbres nevadas).
    if (mountGeos.length) {
      const mergedM = mountGeos.length === 1 ? mountGeos[0] : mergeGeometries(mountGeos, false);
      if (mergedM) {
        for (let i = 0; i < mountGeos.length; i++) if (mountGeos[i] !== mergedM) mountGeos[i].dispose();
        mergedM.computeBoundingSphere();
        group.add(new THREE.Mesh(mergedM, mMat));
      } else {
        for (let i = 0; i < mountGeos.length; i++) group.add(new THREE.Mesh(mountGeos[i], mMat));
      }
    }
    if (capGeos.length && snowMat) {
      const mergedC = capGeos.length === 1 ? capGeos[0] : mergeGeometries(capGeos, false);
      if (mergedC) {
        for (let i = 0; i < capGeos.length; i++) if (capGeos[i] !== mergedC) capGeos[i].dispose();
        mergedC.computeBoundingSphere();
        group.add(new THREE.Mesh(mergedC, snowMat));
      } else {
        for (let i = 0; i < capGeos.length; i++) group.add(new THREE.Mesh(capGeos[i], snowMat));
      }
    }

    // agua a un lado en Pichinguillo
    if (route.scenery === 'river') {
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a6f8a, roughness: 0.25, metalness: 0.4, transparent: true, opacity: 0.88 });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(140, len + 420), waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.set(155, -0.06, -(len / 2));
      group.add(water);
    }
  }

  // lluvia en líneas inclinadas (más realista que puntos)
  let rain = null;
  if (route.rain && !lowQuality) {
    const N = 420;
    const pos = new Float32Array(N * 6);
    const spread = 42;
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * spread * 2;
      const y = Math.random() * 18;
      const z = (Math.random() - 0.5) * spread * 2;
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x + 0.16; pos[i * 6 + 4] = y - 0.82; pos[i * 6 + 5] = z + 0.22;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.36, depthWrite: false });
    rain = new THREE.LineSegments(g, m);
    rain.frustumCulled = false;
    group.add(rain);
  }

  // luces
  const hemi = new THREE.HemisphereLight(
    route.night ? 0x7895dc : route.rain ? 0xcbdbe8 : 0xd9edff,
    route.ground,
    route.night ? 0.78 : route.rain ? 0.95 : 1.08
  );
  group.add(hemi);
  const sun = new THREE.DirectionalLight(
    route.night ? 0x8ea7ff : route.weather === 'sunset' ? 0xffb27a : route.rain ? 0xdfe9ff : 0xfff7e8,
    route.night ? 0.8 : route.weather === 'sunset' ? 1.45 : route.rain ? 0.95 : 1.45
  );
  sun.position.set(-35, 66, 25);
  group.add(sun);

  const mergedExtras = mergeWorldStatic(group, new Set([skyGroup, rain]));
  const opaqueExtras = mergeWorldOpaqueVertexColor(group, new Set([skyGroup, rain]));
  for (let i = 0; i < opaqueExtras.length; i++) mergedExtras.push(opaqueExtras[i]);
  // Materiales transparentes a doble cara: un solo pase en vez de dos.
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material) return;
    const m = o.material;
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
  });
  if (scene) scene.add(group);
  else group.userData.detached = true;

  const raycaster = null;
  const update = (dt, focusS = 0, camPos = null, time = 0) => {
    const cx = camPos ? camPos.x : roadCenter(route, focusS);
    const cz = camPos ? camPos.z : -focusS;
    skyGroup.position.set(cx, 0, cz);
    skyDecor.userData?.updateClouds?.(dt);
    if (rain) {
      const attr = rain.geometry.attributes.position;
      const arr = attr.array;
      const n = attr.count / 2;
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        let x = arr[o] - dt * 4.2;
        let y = arr[o + 1] - dt * 31;
        let z = arr[o + 2] + dt * 9.2;
        if (y < 0) {
          y = 14 + Math.random() * 6;
          x = cx + (Math.random() - 0.5) * 68;
          z = cz + (Math.random() - 0.5) * 60;
        }
        arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
        arr[o + 3] = x + 0.16; arr[o + 4] = y - 0.82; arr[o + 5] = z + 0.22;
      }
      attr.needsUpdate = true;
    }
  };

  return {
    group, update, route, road, sky, sun, hemi, rain,
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose?.();
        if (o.material) {
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of list) {
            for (const key of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap', 'metalnessMap', 'bumpMap']) {
              if (m[key]?.dispose) m[key].dispose();
            }
            m.dispose?.();
          }
        }
      });
      for (let i = 0; i < mergedExtras.length; i++) mergedExtras[i].dispose?.();
      group.parent?.remove(group);
    },
  };
}
