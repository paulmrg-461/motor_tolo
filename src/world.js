// ============================================================
//  Mundo 3D de MOTOR TOLO 3D: carretera con curvas, paisajes,
//  vallas, avisos de patrocinadores, meta y clima.
// ============================================================
import * as THREE from 'three';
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
  return canvasTexture(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let seed = 9127;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 16; i++) {
      const x = 34 + rnd() * 188;
      const y = 52 + rnd() * 34;
      const r = 22 + rnd() * 32;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.5)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

function makeSkyDecor(route, lowQuality) {
  const g = new THREE.Group();
  const night = !!route.night;
  const sunset = route.weather === 'sunset';
  const glowTex = makeGlowTexture(
    'rgba(255,255,255,1)',
    night ? 'rgba(175,205,255,0.6)' : sunset ? 'rgba(255,165,80,0.72)' : 'rgba(255,236,175,0.65)',
    night ? 'rgba(120,150,255,0.12)' : sunset ? 'rgba(255,110,40,0.15)' : 'rgba(255,220,140,0.12)'
  );
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, opacity: 0.98, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  }));
  sun.scale.setScalar(night ? 150 : sunset ? 285 : 190);
  if (night) sun.position.set(-260, 265, -560);
  else if (sunset) sun.position.set(-285, 82, -625);
  else sun.position.set(235, 325, -560);
  g.add(sun);
  if (night) g.add(makeStars());

  const cloudTex = makeCloudTexture();
  const cloudMat = new THREE.SpriteMaterial({
    map: cloudTex,
    color: night ? 0x3d4c78 : sunset ? 0xffc09b : route.rain ? 0xd8e5ee : 0xffffff,
    transparent: true,
    opacity: night ? 0.3 : route.rain ? 0.42 : 0.46,
    depthWrite: false,
    fog: false,
  });
  const count = lowQuality ? 4 : 10;
  for (let i = 0; i < count; i++) {
    const sp = new THREE.Sprite(cloudMat);
    const a = (i / count) * Math.PI * 2 + i * 0.65;
    const rad = 455 + ((i * 37) % 115);
    const y = 125 + ((i * 53) % 100);
    sp.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    const sc = 160 + ((i * 71) % 130);
    sp.scale.set(sc, sc * 0.34, 1);
    g.add(sp);
  }
  return g;
}

function addBillboard(group, route, s, side, sponsor, idx, low) {
  const tex = makeBillboardTexture(sponsor, idx);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.4),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true })
  );
  const worldS = s;
  const c = roadCenter(route, worldS);
  const x = c + side * (route.roadHalf + 5.2);
  board.position.set(x, 4.2, -worldS);
  board.rotation.y = side * -0.32;
  group.add(board);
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

function addGantry(group, route, s, title, sub, low) {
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
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.35),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  banner.position.set(0, 4.85, 0.34);
  g.add(banner);
  if (!low) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.5, 0.16), dark);
    back.position.set(0, 4.85, 0.24);
    g.add(back);
  }
  group.add(g);
}

function addDistanceSign(group, route, s, remaining) {
  const c = roadCenter(route, s);
  const side = 1;
  const tex = makeBannerTexture(`${remaining} m`, 'PARA LA META', '#10241a', '#b6ff9e', '#2fa84f');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  const x = c + side * (route.roadHalf + 3.4);
  sign.position.set(x, 2.2, -s);
  sign.rotation.y = -0.2;
  group.add(sign);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.0, 6), new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.6, metalness: 0.4 }));
  pole.position.set(x, 1.0, -s + 0.05);
  group.add(pole);
}

export function buildWorld(route, lowQuality = false, scene = null) {
  const group = new THREE.Group();
  group.name = 'world';
  const len = route.length;
  const half = route.roadHalf;
  const sMin = -75;
  const sMax = len + 150;

  // cielo y decoración (sigue a la cámara para que nunca se acabe el horizonte)
  const skyGroup = new THREE.Group();
  const sky = makeSkyDome(route);
  skyGroup.add(sky);
  skyGroup.add(makeSkyDecor(route, lowQuality));
  group.add(skyGroup);

  // terreno base
  const groundMat = new THREE.MeshStandardMaterial({ color: route.ground, roughness: 0.98 });
  const groundGeo = new THREE.PlaneGeometry(700, len + 520, 1, 1);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.12, -(len / 2));
  ground.receiveShadow = true;
  group.add(ground);

  // arcenes de tierra a cada lado
  const shoulderMat = new THREE.MeshStandardMaterial({ color: route.shoulder, roughness: 0.97 });
  for (const side of [-1, 1]) {
    const left = side < 0 ? -half - 4.4 : half;
    const right = side < 0 ? -half : half + 4.4;
    const g = ribbonGeometry(route, sMin, sMax, 10, left, right, -0.045, 22);
    const m = new THREE.Mesh(g, shoulderMat);
    m.receiveShadow = true;
    group.add(m);
  }

  // carretera
  const roadTex = makeRoadTexture(route);
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.anisotropy = lowQuality ? 1 : 4;
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: route.rain ? 0.24 : route.night ? 0.58 : 0.68,
    metalness: route.rain ? 0.14 : 0.04,
    envMapIntensity: route.rain ? 1.15 : 0.5,
    emissive: route.night ? 0xffffff : 0x000000,
    emissiveMap: route.night ? roadTex : null,
    emissiveIntensity: route.night ? 0.2 : 0,
  });
  const road = new THREE.Mesh(ribbonGeometry(route, sMin, sMax, 7, -half, half, 0, 15), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // barreras laterales
  const railMat = new THREE.MeshStandardMaterial({ color: route.night ? 0x5a6270 : 0x9ea7b4, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide });
  const railLow = new THREE.MeshStandardMaterial({ color: route.night ? 0x353b45 : 0x6d7682, roughness: 0.7, metalness: 0.25, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const off = side * (half + 0.58);
    const wall = new THREE.Mesh(wallGeometry(route, off, 0, 0.72, 9, sMin, sMax), railMat);
    wall.receiveShadow = true;
    group.add(wall);
    const top = new THREE.Mesh(ribbonGeometry(route, sMin, sMax, 9, off - 0.16, off + 0.16, 0.73, 12), railLow);
    group.add(top);
  }

  // postes reflectores y luces de la carretera (todas las rutas)
  {
    const d = new THREE.Object3D();
    const reflStep = lowQuality ? 48 : 26;
    const maxPosts = Math.ceil((sMax - sMin) / reflStep) * 2 + 4;
    const postGeo = new THREE.BoxGeometry(0.12, 0.82, 0.12);
    postGeo.translate(0, 0.41, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: route.night ? 0xd9e1ef : 0xf2f4f8, roughness: 0.55, metalness: 0.15 });
    const reflMat = new THREE.MeshBasicMaterial({ color: 0xffdf6e });
    const posts = new THREE.InstancedMesh(postGeo, postMat, maxPosts);
    const markers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.17, 0.09), reflMat, maxPosts);
    let ri = 0;
    for (let s = sMin; s < sMax && ri < maxPosts; s += reflStep) {
      for (const side of [-1, 1]) {
        if (ri >= maxPosts) break;
        const c = roadCenter(route, s);
        d.position.set(c + side * (half + 0.78), 0, -s);
        d.rotation.set(0, roadYaw(route, s), 0);
        d.updateMatrix();
        posts.setMatrixAt(ri, d.matrix);
        d.position.y = 0.74;
        d.updateMatrix();
        markers.setMatrixAt(ri, d.matrix);
        d.position.y = 0;
        ri++;
      }
    }
    posts.count = ri; markers.count = ri;
    group.add(posts, markers);

    const lampCount = lowQuality ? 20 : 44;
    const spacing = (sMax - sMin) / Math.max(1, lampCount);
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.12, 6.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: route.night ? 0x3a4250 : 0x4b525e, roughness: 0.55, metalness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: route.night ? 0xffe5a0 : 0xe7f1ff });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
    const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.075, 0.09), poleMat, lampCount);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), bulbMat, lampCount);
    const glowPositions = [];
    for (let i = 0; i < lampCount; i++) {
      const s = sMin + spacing * i + 6;
      const side = i % 2 ? 1 : -1;
      const c = roadCenter(route, s);
      const px = c + side * (half + 1.25);
      const bx = c + side * (half - 0.8);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
      d.position.set(px, 3.2, -s);
      d.updateMatrix();
      poles.setMatrixAt(i, d.matrix);
      d.position.set((px + bx) / 2, 6.38, -s);
      d.updateMatrix();
      arms.setMatrixAt(i, d.matrix);
      d.position.set(bx, 6.3, -s);
      d.updateMatrix();
      bulbs.setMatrixAt(i, d.matrix);
      glowPositions.push(bx, 6.25, -s);
    }
    group.add(poles, arms, bulbs);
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
  addGantry(group, route, -28, 'SALIDA', 'MOTOR TOLO 3D', lowQuality);
  addGantry(group, route, len, 'META', 'MOTOR TOLO 3D · DEVPAL', lowQuality);

  // carteles de distancia
  for (let s = 400; s < len; s += 500) addDistanceSign(group, route, s, len - s);

  // vallas de patrocinadores (los mismos del barrio)
  const billboardCount = lowQuality ? 3 : 5;
  for (let i = 0; i < billboardCount; i++) {
    const s = 170 + i * ((len - 420) / Math.max(1, billboardCount - 1));
    const side = i % 2 ? 1 : -1;
    addBillboard(group, route, s, side, SPONSORS[i % SPONSORS.length], i, lowQuality);
  }

  // letreros neón en rutas urbanas / nocturnas
  if (route.scenery === 'city' || route.night) {
    const neonWords = [
      ['MERCA YORK', '#ff5b4a'], ['MOTOR TOLO', '#ffd23f'], ['BARRIO', '#38e8ff'],
      ['SABOR', '#ff77c8'], ['TOLO', '#9bff5a'], ['RUMBA', '#ff9a3c'],
    ];
    const neonCount = lowQuality ? 3 : 6;
    for (let i = 0; i < neonCount; i++) {
      const [word, color] = neonWords[i % neonWords.length];
      const tex = makeNeonTexture(word, color);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.02), mat);
      const s = 280 + i * ((len - 560) / Math.max(1, neonCount - 1));
      const side = i % 2 ? 1 : -1;
      const c = roadCenter(route, s);
      plane.position.set(c + side * (half + 7.8), 7.2 + (i % 3) * 2.4, -s);
      plane.rotation.y = side * -0.42;
      group.add(plane);
    }
  }

  // ---------------------------------------------------------
  //  Paisaje según ruta
  // ---------------------------------------------------------
  const rng = (seed => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  })(route.id.split('').reduce((a, c) => a + c.charCodeAt(0), 17));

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
    const count = lowQuality ? 70 : 150;
    const inst = new THREE.InstancedMesh(bGeo, bMat, count);
    const palette = [0xd8b9a6, 0xb8c7d9, 0xcdb49b, 0xa8bcc9, 0xdcb7a3, 0xaebfd8, 0xc8a6a0];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let n = 0;
    for (let side of [-1, 1]) {
      for (let s = sMin; s < sMax && n < count; s += lowQuality ? 38 : 25) {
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
    const skyCount = lowQuality ? 26 : 56;
    const skyline = new THREE.InstancedMesh(skyGeo, skyMat, skyCount);
    let si = 0;
    for (const side of [-1, 1]) {
      for (let s = sMin; s < sMax && si < skyCount; s += lowQuality ? 95 : 48) {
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
    const trunkMat = new THREE.MeshStandardMaterial({ color: palm ? 0x80603d : 0x5d4228, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: route.scenery === 'mountain' ? 0x1d3b2d : palm ? 0x2f8f4e : 0x356b33, roughness: 0.92 });
    const count = lowQuality ? 90 : 190;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, count);
    const dummy = new THREE.Object3D();
    let ti = 0;
    for (let s = sMin; s < sMax && ti < count; s += lowQuality ? 25 : 14) {
      for (const side of [-1, 1]) {
        if (rng() < 0.2) continue;
        const off = half + 4.5 + rng() * (lowQuality ? 22 : 32);
        const c = roadCenter(route, s) + side * off;
        const z = -s + (rng() - 0.5) * 8;
        const sc = 0.75 + rng() * 0.75;
        dummy.position.set(c, 0, z);
        dummy.rotation.set(0, rng() * 6.28, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(ti, dummy.matrix);
        dummy.position.set(c, (palm ? 6.5 : 4.4) * sc, z);
        dummy.scale.set(sc * (palm ? 1 : 1), sc, sc);
        dummy.updateMatrix();
        leaves.setMatrixAt(ti, dummy.matrix);
        ti++;
        if (ti >= count) break;
      }
    }
    trunks.count = ti; leaves.count = ti;
    trunks.castShadow = true; leaves.castShadow = true;
    group.add(trunks, leaves);

    // montañas de fondo
    const mMat = new THREE.MeshStandardMaterial({ color: route.night ? 0x101a25 : route.scenery === 'mountain' ? 0x345348 : 0x4e7f6a, roughness: 1 });
    const mCount = lowQuality ? 10 : 18;
    for (let i = 0; i < mCount; i++) {
      const s = sMin + (i / mCount) * (sMax - sMin);
      const side = i % 2 ? 1 : -1;
      const h = 60 + rng() * 95;
      const mount = new THREE.Mesh(new THREE.ConeGeometry(65 + rng() * 75, h, 7), mMat);
      mount.position.set(roadCenter(route, s) + side * (170 + rng() * 140), h * 0.48 - 4, -s);
      mount.rotation.y = rng() * 3;
      group.add(mount);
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

  // lluvia
  let rain = null;
  if (route.rain && !lowQuality) {
    const N = 520;
    const pos = new Float32Array(N * 3);
    const spread = 42;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread * 2;
      pos[i * 3 + 1] = Math.random() * 18;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.12, transparent: true, opacity: 0.55, depthWrite: false });
    rain = new THREE.Points(g, m);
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

  if (scene) scene.add(group);
  else group.userData.detached = true;

  const raycaster = null;
  const update = (dt, focusS = 0, camPos = null, time = 0) => {
    const cx = camPos ? camPos.x : roadCenter(route, focusS);
    const cz = camPos ? camPos.z : -focusS;
    skyGroup.position.set(cx, 0, cz);
    if (rain) {
      const p = rain.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - dt * 32;
        let x = p.getX(i) - dt * 4;
        let z = p.getZ(i) + dt * 9;
        if (y < 0) { y = 15 + Math.random() * 5; x = cx + (Math.random() - 0.5) * 60; z = cz + (Math.random() - 0.5) * 60; }
        p.setXYZ(i, x, y, z);
      }
      p.needsUpdate = true;
    }
  };

  return {
    group, update, route, road, sky, sun, hemi, rain,
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose?.();
        if (o.material) {
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of list) { if (m.map) m.map.dispose?.(); m.dispose?.(); }
        }
      });
      group.parent?.remove(group);
    },
  };
}
