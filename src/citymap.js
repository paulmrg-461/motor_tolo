// ============================================================
//  BARRIO 3D — mapa interactivo de las 8 rutas como una ciudad
//  Inspirado en la idea de SiteWorld (un sitio web como ciudad 3D):
//  cada barrio/ruta es un distrito con torres deterministas,
//  calles, árboles, río, montañas, autos, vista aérea y a pie.
// ============================================================
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const ROUTE_ACCENTS = {
  mercayork: 0xff8a4c,
  palogrande: 0x2f9f55,
  elchochal: 0x9a5cff,
  pichinguillo: 0x38bdf8,
  popayork: 0xffe27a,
  caucanistan: 0x3c9a5f,
  guatarilla: 0xffad4b,
  tuquerres: 0x9fc6e8,
};

const SCENERY_PALETTES = {
  city: [0x8a5a44, 0xb07a55, 0x5a6780, 0xc98a5b, 0x6d4c41, 0x9a6b52],
  country: [0xc9b48a, 0xa8895b, 0xd9c7a3, 0x7f8b5a, 0xb59a6a],
  mountain: [0x7c8794, 0x5f6b78, 0x8f9aa3, 0x6b7f6a, 0x9aa6ad],
  river: [0x7f9aa5, 0xa8b8b5, 0x6f8b8f, 0x93a6a0],
  night: [0x2c3558, 0x3b2f5c, 0x24304d, 0x322a55, 0x27395c],
  festival: [0xf2c14e, 0xe86a5a, 0x4fb3a5, 0xf7e7c1, 0xd99a3a],
};

export function routeAccent(route) {
  return ROUTE_ACCENTS[route?.id] ?? 0xffd23f;
}

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------
//  Layout determinista: la misma ruta siempre arma la misma ciudad
// ------------------------------------------------------------
export function buildCityLayout(routes) {
  const COLS = 4;
  const STEP_X = 36, STEP_Z = 35;
  const buildings = [];
  const roofs = [];
  const glows = [];
  const trees = [];
  const districts = [];
  const beacons = [];

  const pushBuilding = (list, x, z, w, h, d, color, kind, districtId, baseY = 0.3) => {
    list.push({
      x: +x.toFixed(2), y: +(baseY + h / 2).toFixed(2), z: +z.toFixed(2),
      w: +w.toFixed(2), h: +h.toFixed(2), d: +d.toFixed(2),
      color, kind, districtId,
    });
  };

  routes.forEach((route, idx) => {
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const cx = (col - (COLS - 1) / 2) * STEP_X;
    const cz = (row - 0.5) * STEP_Z;
    const rng = mulberry32(hashStr(route.id + ':barrio3d'));
    const scenery = route.scenery || 'city';
    const palette = (route.cityPalette && route.cityPalette.length ? route.cityPalette : (SCENERY_PALETTES[scenery] || SCENERY_PALETTES.city)).slice();
    const accent = routeAccent(route);
    const importance = 0.6 + clamp((route.length - 40000) / 15000, 0, 1) * 0.6;
    const trafficF = (route.traffic || 10) / 12;
    const landmarkH = 14 + importance * 7 + trafficF * 3.5;
    const landmarkColor = palette[Math.floor(rng() * palette.length)];

    // Torre central del barrio (más alta = ruta más importante/larga)
    pushBuilding(buildings, cx, cz, 5.2, landmarkH, 5.2, landmarkColor, 'landmark', route.id);
    // Remate, aguja y franjas de neón
    pushBuilding(roofs, cx, cz, 4.3, 1.0, 4.3, palette[(palette.indexOf(landmarkColor) + 1) % palette.length], 'roof', route.id, 0.3 + landmarkH);
    pushBuilding(roofs, cx, cz, 0.42, 4.8, 0.42, accent, 'spire', route.id, 0.3 + landmarkH + 1.0);
    pushBuilding(glows, cx, cz + 2.63, 2.1, landmarkH * 0.46, 0.12, accent, 'neon', route.id, 0.3 + landmarkH * 0.34);
    pushBuilding(glows, cx + 2.63, cz, 0.12, landmarkH * 0.32, 1.5, accent, 'neon', route.id, 0.3 + landmarkH * 0.5);
    beacons.push({ x: cx, y: 0.3 + landmarkH + 1.0 + 4.8 + 0.5, z: cz, color: accent, districtId: route.id });

    // Edificios alrededor en una grilla de 6x6 (determinista)
    const density = scenery === 'city' ? 0.86 : scenery === 'night' ? 0.8 : scenery === 'river' ? 0.72
      : scenery === 'country' ? 0.64 : scenery === 'festival' ? 0.66 : 0.6;
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++) {
        const lx = (i - 2.5) * 4.2;
        const lz = (j - 2.5) * 4.2;
        const d0 = Math.hypot(lx, lz);
        if (d0 < 5.6) continue;
        if (rng() > density) continue;
        const jx = (rng() - 0.5) * 0.7;
        const jz = (rng() - 0.5) * 0.7;
        const w = 2.7 + rng() * 1.15;
        const d = 2.7 + rng() * 1.15;
        const core = Math.max(0.45, 1.35 - d0 / 16);
        let h = (3.4 + rng() * 5.2) * core * importance * (scenery === 'night' ? 1.25 : 1);
        if (rng() < 0.12) h *= 1.55;
        h = Math.max(2.4, Math.min(13, h));
        if (scenery === 'country' || scenery === 'festival') h = Math.min(h, 6.5);
        const color = palette[Math.floor(rng() * palette.length)];
        const bx = cx + lx + jx, bz = cz + lz + jz;
        pushBuilding(buildings, bx, bz, w, h, d, color, 'block', route.id);
        pushBuilding(roofs, bx, bz, w + 0.16, 0.28, d + 0.16, color, 'roof', route.id, 0.3 + h);
      }
    }

    // Árboles según el paisaje
    const treeCount = { country: 16, mountain: 13, river: 15, city: 4, night: 6, festival: 10 }[scenery] ?? 6;
    const treeKind = scenery === 'river' ? 'palm' : scenery === 'mountain' ? 'pine' : 'leaf';
    const leafColor = route.leafColor || (treeKind === 'pine' ? 0x1f4d2c : treeKind === 'palm' ? 0x2e8b57 : 0x2f8f4a);
    for (let i = 0; i < treeCount; i++) {
      const side = Math.floor(rng() * 4);
      let tx, tz;
      if (side < 2) {
        tx = cx + (side === 0 ? -1 : 1) * (13.4 + rng() * 0.7);
        tz = cz + (rng() * 26 - 13);
      } else {
        tz = cz + (side === 2 ? -1 : 1) * (13.3 + rng() * 0.7);
        tx = cx + (rng() * 26 - 13);
      }
      trees.push({ x: +tx.toFixed(2), z: +tz.toFixed(2), s: +(0.8 + rng() * 0.65).toFixed(2), kind: treeKind, color: leafColor, districtId: route.id });
    }

    // Banderines de feria para Guatarilla
    if (route.festival) {
      const flagCols = [0xf2c14e, 0xe86a5a, 0x4fb3a5, 0xf7e7c1, 0xff8a4c];
      for (let i = 0; i < 10; i++) {
        const fx = cx + (rng() * 25 - 12.5);
        const fz = cz + (i % 2 ? 1 : -1) * 14.1;
        pushBuilding(glows, fx, fz, 1.0, 0.85, 1.0, flagCols[i % flagCols.length], 'flag', route.id, 0.3);
      }
    }

    districts.push({
      id: route.id, name: route.name, index: idx, col, row,
      x: cx, z: cz, accent, landmarkHeight: +landmarkH.toFixed(2),
    });
  });

  const roads = [
    { x: -36, z: 0, w: 6, d: 70, axis: 'z' },
    { x: 0, z: 0, w: 6, d: 70, axis: 'z' },
    { x: 36, z: 0, w: 6, d: 70, axis: 'z' },
    { x: 0, z: 0, w: 146, d: 5, axis: 'x' },
  ];

  const water = [
    { x: 78.2, z: -3, w: 9.5, d: 122, color: 0x2a7fa6 },
  ];

  // Autitos que recorren las calles (solo decorativos)
  const carColors = [0xff5b42, 0xffd23f, 0x38e8ff, 0xffffff, 0x8df2aa, 0xff8a2a, 0xb48cff, 0xe86a9a];
  const cars = [];
  for (const vx of [-36, 0, 36]) {
    for (const dir of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        cars.push({
          axis: 'z', lane: vx + dir * 0.95, dir,
          pos: -34 + ((k * 34 + (vx + 36) * 0.37 + 40) % 68),
          speed: 5.5 + ((cars.length * 7) % 5) * 0.7,
          color: carColors[cars.length % carColors.length],
        });
      }
    }
  }
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      cars.push({
        axis: 'x', lane: dir * 0.95, dir,
        pos: -68 + ((k * 68 + 20) % 136),
        speed: 6.5 + k * 1.3,
        color: carColors[cars.length % carColors.length],
      });
    }
  }

  return {
    routes: routes.map((r) => r.id),
    districts, buildings, roofs, glows, trees, beacons, roads, water, cars,
    bounds: { minX: -74, maxX: 74, minZ: -40, maxZ: 40 },
  };
}

// ------------------------------------------------------------
//  Texturas procedurales (sin assets externos, 100% offline)
// ------------------------------------------------------------
function makeFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ededed';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 1.5);
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x = 9 + gx * 30, y = 5 + gy * 16;
      const lit = (gx * 7 + gy * 13 + gx * gy) % 5 !== 0;
      ctx.fillStyle = lit ? '#d9e2ee' : '#263044';
      ctx.fillRect(x, y, 15, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeWindowEmissiveTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x = 9 + gx * 30, y = 5 + gy * 16;
      const lit = (gx * 7 + gy * 13 + gx * gy) % 5 !== 0;
      ctx.fillStyle = lit ? ((gx + gy) % 4 === 0 ? '#ffe6a8' : '#ffc46a') : '#000';
      ctx.fillRect(x, y, 15, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHaloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabelSprite(name, accent, km) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  const accentCss = '#' + (accent >>> 0).toString(16).padStart(6, '0').slice(-6);
  // fondo tipo letrero
  ctx.fillStyle = 'rgba(6,10,22,0.78)';
  const r = 22;
  ctx.beginPath();
  ctx.moveTo(18 + r, 14);
  ctx.lineTo(494 - r, 14);
  ctx.quadraticCurveTo(494, 14, 494, 14 + r);
  ctx.lineTo(494, 114 - r);
  ctx.quadraticCurveTo(494, 114, 494 - r, 114);
  ctx.lineTo(18 + r, 114);
  ctx.quadraticCurveTo(18, 114, 18, 114 - r);
  ctx.lineTo(18, 14 + r);
  ctx.quadraticCurveTo(18, 14, 18 + r, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 46px "Arial Black", Impact, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const label = name.length > 12 ? name.slice(0, 12) : name;
  ctx.strokeText(label, 256, 52);
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(label, 256, 52);
  ctx.font = '900 22px Arial, sans-serif';
  ctx.fillStyle = accentCss;
  ctx.fillText(`${km.toFixed(1)} KM`, 256, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(13.2, 3.3, 1);
  sp.renderOrder = 20;
  return sp;
}

// ------------------------------------------------------------
//  Ciudad 3D interactiva
// ------------------------------------------------------------
export class BarrioCity {
  constructor({ canvas, routes, lowQuality = false, onSelect = null, onHover = null, onModeChange = null }) {
    this.canvas = canvas;
    this.routes = routes;
    this.lowQuality = lowQuality;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.onModeChange = onModeChange;

    this.layout = buildCityLayout(routes);
    this.districtById = new Map(this.layout.districts.map((d) => [d.id, d]));
    this.selectedId = routes[0]?.id || null;
    this.hoverId = null;
    this.mode = 'orbit';
    this.visible = false;
    this.time = 0;
    this._raf = 0;
    this._lastT = 0;
    this._hoverTimer = 0;
    this._hoverNdc = null;
    this.keys = new Set();
    this.walk = { x: 0, z: 30, yaw: 0, pitch: -0.02, bob: 0 };
    this.orbit = { theta: 0.62, elev: 0.78, dist: 128, target: new THREE.Vector3(0, 8, 0), idle: 0 };
    this.drag = { active: false, id: null, sx: 0, sy: 0, lx: 0, ly: 0, moved: 0 };
    this.raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._initRenderer();
    this._buildScene();
    this._bindEvents();
    this._applyCameraFov();
    this._syncCamera(0);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: !this.lowQuality, alpha: true, powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowQuality ? 1 : 1.5));

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x141d3a, 150, 340);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
    this.camera.rotation.order = 'YXZ';

    const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x372b46, 1.25);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffd7a8, 1.9);
    sun.position.set(70, 130, 80);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x6f8cff, 0.55);
    rim.position.set(-80, 40, -70);
    this.scene.add(rim);
  }

  _buildScene() {
    const L = this.layout;
    const scene = this.scene;

    // Suelo urbano
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshStandardMaterial({ color: 0x182233, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    scene.add(ground);

    // Calles
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b3345, roughness: 0.92 });
    for (const r of L.roads) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(r.x, 0.01, r.z);
      scene.add(m);
    }
    // Líneas amarillas discontinuas
    const dashPos = [];
    for (const r of L.roads) {
      if (r.axis === 'z') {
        for (let z = -r.d / 2 + 2; z < r.d / 2 - 1; z += 3.4) dashPos.push([r.x, z, 0.14, 1.4, 0]);
      } else {
        for (let x = -r.w / 2 + 2; x < r.w / 2 - 1; x += 3.4) dashPos.push([x, r.z, 1.4, 0.14, 1]);
      }
    }
    const dashMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffcf5a }),
      dashPos.length,
    );
    const dummy = new THREE.Object3D();
    dashPos.forEach((d, i) => {
      dummy.position.set(d[0], 0.05, d[1]);
      dummy.scale.set(d[2], 0.03, d[3]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dashMesh.setMatrixAt(i, dummy.matrix);
    });
    dashMesh.instanceMatrix.needsUpdate = true;
    scene.add(dashMesh);

    // Río a un costado
    this._waterMats = [];
    for (const w of L.water) {
      const mat = new THREE.MeshStandardMaterial({
        color: w.color, roughness: 0.18, metalness: 0.55, emissive: 0x0c3348, emissiveIntensity: 0.55,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(w.x, 0.02, w.z);
      scene.add(m);
      this._waterMats.push({ mat, base: w.color });
      // orillas
      const bankMat = new THREE.MeshStandardMaterial({ color: 0x4a5a4a, roughness: 1 });
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, w.d), bankMat);
        bank.position.set(w.x + side * (w.w / 2 + 0.4), 0.09, w.z);
        scene.add(bank);
      }
    }

    // Montañas lejanas
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x1a2740, roughness: 1, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xd7e6f5, roughness: 0.85, flatShading: true });
    const mtnGeo = new THREE.ConeGeometry(1, 1, 7);
    const snowGeo = new THREE.ConeGeometry(1, 1, 7);
    const mtnRng = mulberry32(90210);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + (mtnRng() - 0.5) * 0.12;
      const rad = 195 + mtnRng() * 50;
      const h = 34 + mtnRng() * 44;
      const w = 38 + mtnRng() * 34;
      const m = new THREE.Mesh(mtnGeo, mtnMat);
      m.position.set(Math.cos(a) * rad, h / 2 - 2, Math.sin(a) * rad);
      m.scale.set(w, h, w);
      m.rotation.y = mtnRng() * Math.PI;
      scene.add(m);
      if (i % 3 === 0) {
        const cap = new THREE.Mesh(snowGeo, snowMat);
        cap.position.set(m.position.x, h - 2 - h * 0.18, m.position.z);
        cap.scale.set(w * 0.28, h * 0.34, w * 0.28);
        cap.rotation.y = m.rotation.y;
        scene.add(cap);
      }
    }

    // Placas base de cada distrito
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    const plateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plateMat, L.districts.length);
    L.districts.forEach((d, i) => {
      dummy.position.set(d.x, 0.17, d.z);
      dummy.scale.set(30, 0.34, 30);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      plateMesh.setMatrixAt(i, dummy.matrix);
      const route = this.routes.find((r) => r.id === d.id);
      plateMesh.setColorAt(i, new THREE.Color(route?.ground ?? 0x4b4038));
    });
    plateMesh.instanceMatrix.needsUpdate = true;
    if (plateMesh.instanceColor) plateMesh.instanceColor.needsUpdate = true;
    scene.add(plateMesh);

    // Edificios (InstancedMesh con color por instancia)
    const facadeMat = new THREE.MeshStandardMaterial({
      map: makeFacadeTexture(),
      emissiveMap: makeWindowEmissiveTexture(),
      emissive: 0xffc46a,
      emissiveIntensity: 0.62,
      roughness: 0.86,
      metalness: 0.05,
    });
    const bMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), facadeMat, L.buildings.length);
    L.buildings.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
      bMesh.setColorAt(i, new THREE.Color(b.color));
    });
    bMesh.instanceMatrix.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    scene.add(bMesh);

    // Techos y remates (sin textura de ventanas)
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const rMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofMat, L.roofs.length);
    L.roofs.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      rMesh.setMatrixAt(i, dummy.matrix);
      const c = new THREE.Color(b.color).multiplyScalar(b.kind === 'spire' ? 1.1 : 0.56);
      rMesh.setColorAt(i, c);
    });
    rMesh.instanceMatrix.needsUpdate = true;
    if (rMesh.instanceColor) rMesh.instanceColor.needsUpdate = true;
    scene.add(rMesh);

    // Neón, banderines y detalles luminosos
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const gMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glowMat, L.glows.length);
    L.glows.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      gMesh.setMatrixAt(i, dummy.matrix);
      gMesh.setColorAt(i, new THREE.Color(b.color));
    });
    gMesh.instanceMatrix.needsUpdate = true;
    if (gMesh.instanceColor) gMesh.instanceColor.needsUpdate = true;
    scene.add(gMesh);

    // Árboles (troncos + copas cónicas/redondas)
    if (L.trees.length) {
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 1 });
      const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 1, 6), trunkMat, L.trees.length);
      const pineTrees = L.trees.filter((t) => t.kind === 'pine');
      const roundTrees = L.trees.filter((t) => t.kind !== 'pine');
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
      const roundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const pineMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), coneMat, Math.max(1, pineTrees.length));
      const roundMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), roundMat, Math.max(1, roundTrees.length));
      pineMesh.count = pineTrees.length;
      roundMesh.count = roundTrees.length;
      let pi = 0, ri = 0;
      L.trees.forEach((t, i) => {
        const tall = t.kind === 'palm';
        const trunkH = (tall ? 2.5 : 1.35) * t.s;
        dummy.position.set(t.x, 0.3 + trunkH / 2, t.z);
        dummy.scale.set(1, trunkH, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        const col = new THREE.Color(t.color);
        if (t.kind === 'pine') {
          dummy.position.set(t.x, 0.3 + trunkH + 1.0 * t.s, t.z);
          dummy.scale.set(1.05 * t.s, 2.5 * t.s, 1.05 * t.s);
          dummy.updateMatrix();
          pineMesh.setMatrixAt(pi, dummy.matrix);
          pineMesh.setColorAt(pi, col);
          pi++;
        } else if (tall) {
          dummy.position.set(t.x, 0.3 + trunkH + 0.15 * t.s, t.z);
          dummy.scale.set(2.0 * t.s, 0.5 * t.s, 2.0 * t.s);
          dummy.updateMatrix();
          roundMesh.setMatrixAt(ri, dummy.matrix);
          roundMesh.setColorAt(ri, col);
          ri++;
        } else {
          dummy.position.set(t.x, 0.3 + trunkH + 0.72 * t.s, t.z);
          dummy.scale.set(1.15 * t.s, 1.05 * t.s, 1.15 * t.s);
          dummy.updateMatrix();
          roundMesh.setMatrixAt(ri, dummy.matrix);
          roundMesh.setColorAt(ri, col.clone().offsetHSL(0, 0, (i % 3) * 0.03 - 0.03));
          ri++;
        }
      });
      trunks.instanceMatrix.needsUpdate = true;
      for (const m of [pineMesh, roundMesh]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      scene.add(trunks, pineMesh, roundMesh);
    }

    // Faroles/balizas con halo en cada torre central
    this._beacons = [];
    const halo = makeHaloTexture();
    const beaconGeo = new THREE.SphereGeometry(0.55, 12, 10);
    for (const b of L.beacons) {
      const mat = new THREE.MeshBasicMaterial({ color: b.color });
      const mesh = new THREE.Mesh(beaconGeo, mat);
      mesh.position.set(b.x, b.y, b.z);
      scene.add(mesh);
      const sm = new THREE.SpriteMaterial({ map: halo, color: b.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const haloSp = new THREE.Sprite(sm);
      haloSp.position.set(b.x, b.y, b.z);
      haloSp.scale.set(6, 6, 1);
      scene.add(haloSp);
      this._beacons.push({ mesh, haloSp, color: b.color, districtId: b.districtId });
    }

    // Etiquetas flotantes de los barrios
    this._labels = new Map();
    for (const d of L.districts) {
      const route = this.routes.find((r) => r.id === d.id);
      const sp = makeLabelSprite(d.name, d.accent, (route?.length || 40000) / 1000);
      sp.position.set(d.x, d.landmarkHeight + 7.4, d.z);
      scene.add(sp);
      this._labels.set(d.id, sp);
    }

    // Anillos de selección y hover
    const ringGeo = new THREE.TorusGeometry(14.8, 0.38, 8, 56);
    ringGeo.rotateX(Math.PI / 2);
    this._selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
    this._selRing.position.y = 0.55;
    scene.add(this._selRing);
    const hoverGeo = new THREE.TorusGeometry(14.2, 0.24, 8, 56);
    hoverGeo.rotateX(Math.PI / 2);
    this._hoverRing = new THREE.Mesh(hoverGeo, new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.6 }));
    this._hoverRing.position.y = 0.62;
    this._hoverRing.visible = false;
    scene.add(this._hoverRing);

    // Autos circulando
    this._carMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.3 }),
      L.cars.length,
    );
    L.cars.forEach((c, i) => this._carMesh.setColorAt(i, new THREE.Color(c.color)));
    if (this._carMesh.instanceColor) this._carMesh.instanceColor.needsUpdate = true;
    this._carMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this._carMesh);
    this._updateCars(0);

    // Objetos para raycast: instancia -> distrito
    this._pickTargets = [
      { mesh: bMesh, ids: L.buildings.map((b) => b.districtId), plates: false },
      { mesh: rMesh, ids: L.roofs.map((b) => b.districtId), plates: false },
      { mesh: plateMesh, ids: L.districts.map((d) => d.id), plates: true },
    ];
    // Colisionadores para caminar (edificios y torres)
    this._colliders = L.buildings
      .filter((b) => b.kind === 'block' || b.kind === 'landmark')
      .filter((b) => b.y - b.h / 2 < 1.9)
      .map((b) => ({ x: b.x, z: b.z, hw: b.w / 2 + 0.35, hd: b.d / 2 + 0.35 }));

    this._setRingFor(this.selectedId);
    this._updateLabelStyles();
  }

  _updateCars(dt) {
    const L = this.layout;
    const dummy = this._tmpDummy || (this._tmpDummy = new THREE.Object3D());
    L.cars.forEach((c, i) => {
      const range = c.axis === 'z' ? 68 : 136;
      c.pos += c.dir * c.speed * dt;
      if (c.pos > range / 2) c.pos = -range / 2;
      if (c.pos < -range / 2) c.pos = range / 2;
      if (c.axis === 'z') {
        dummy.position.set(c.lane, 0.42, c.pos);
        dummy.scale.set(0.85, 0.52, 1.65);
      } else {
        dummy.position.set(c.pos, 0.42, c.lane);
        dummy.scale.set(1.65, 0.52, 0.85);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this._carMesh.setMatrixAt(i, dummy.matrix);
    });
    this._carMesh.instanceMatrix.needsUpdate = true;
  }

  _bindEvents() {
    const cv = this.canvas;
    const getNdc = (e) => {
      const rect = cv.getBoundingClientRect();
      this._ndc.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
      );
      return this._ndc;
    };
    this._getNdc = getNdc;

    cv.addEventListener('pointerdown', (e) => {
      if (!this.visible) return;
      e.preventDefault();
      cv.focus?.();
      try { cv.setPointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
      this.drag.active = true;
      this.drag.id = e.pointerId;
      this.drag.sx = this.drag.lx = e.clientX;
      this.drag.sy = this.drag.ly = e.clientY;
      this.drag.moved = 0;
      this.orbit.idle = 0;
      cv.style.cursor = 'grabbing';
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.visible) return;
      if (this.drag.active && e.pointerId === this.drag.id) {
        const dx = e.clientX - this.drag.lx;
        const dy = e.clientY - this.drag.ly;
        this.drag.lx = e.clientX;
        this.drag.ly = e.clientY;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        if (this.mode === 'orbit') {
          this.orbit.theta -= dx * 0.006;
          this.orbit.elev = clamp(this.orbit.elev + dy * 0.004, 0.22, 1.32);
        } else {
          this.walk.yaw -= dx * 0.004;
          this.walk.pitch = clamp(this.walk.pitch - dy * 0.003, -0.9, 0.85);
        }
        this.orbit.idle = 0;
        return;
      }
      if (this.mode === 'orbit' && e.pointerType !== 'touch') {
        getNdc(e);
        this._hoverNdc = { x: this._ndc.x, y: this._ndc.y };
        this._hoverTimer = 0.05;
      }
    });
    const endDrag = (e) => {
      if (!this.drag.active || (e.pointerId != null && e.pointerId !== this.drag.id)) return;
      const wasClick = this.drag.moved < 7 && e.type === 'pointerup';
      this.drag.active = false;
      this.drag.id = null;
      this.orbit.idle = 0;
      cv.style.cursor = this.mode === 'orbit' ? 'grab' : 'default';
      try { cv.releasePointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
      if (wasClick && this.visible) {
        const id = this._pickAtClient(e.clientX, e.clientY, this.mode === 'orbit');
        if (id) this.pick(id);
      }
    };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('pointerleave', () => {
      if (!this.drag.active && this.hoverId) {
        this.hoverId = null;
        this._updateLabelStyles();
        this.onHover?.(null);
      }
    });
    cv.addEventListener('wheel', (e) => {
      if (!this.visible || this.mode !== 'orbit') return;
      e.preventDefault();
      this.orbit.dist = clamp(this.orbit.dist * (1 + e.deltaY * 0.0012), 58, 220);
      this.orbit.idle = 0;
    }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    this._onKeyDown = (e) => {
      if (!this.visible || this.mode !== 'walk') return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault();
        this.keys.add(e.code);
      }
    };
    this._onKeyUp = (e) => { this.keys.delete(e.code); };
    this._onBlur = () => { this.keys.clear(); };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  _pickAtClient(clientX, clientY, includePlates) {
    const ndc = this._getNdc({ clientX, clientY });
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = includePlates
      ? this._pickTargets
      : this._pickTargets.filter((t) => !t.plates);
    const hits = this.raycaster.intersectObjects(targets.map((t) => t.mesh), false);
    if (!hits.length) return null;
    const hit = hits[0];
    const target = this._pickTargets.find((t) => t.mesh === hit.object);
    if (!target || hit.instanceId == null) return null;
    return target.ids[hit.instanceId] || null;
  }

  _clampOrbit() {
    const o = this.orbit;
    o.dist = clamp(o.dist, 58, 220);
    o.elev = clamp(o.elev, 0.22, 1.32);
  }

  _syncCamera(dt) {
    if (this.mode === 'orbit') {
      this._clampOrbit();
      const o = this.orbit;
      const ce = Math.cos(o.elev), se = Math.sin(o.elev);
      this.camera.position.set(
        o.target.x + Math.sin(o.theta) * ce * o.dist,
        o.target.y + se * o.dist,
        o.target.z + Math.cos(o.theta) * ce * o.dist,
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(o.target);
    } else {
      const w = this.walk;
      this.camera.position.set(w.x, 1.72 + w.bob, w.z);
      this.camera.rotation.set(w.pitch, w.yaw, 0);
    }
  }

  _applyCameraFov() {
    this.camera.fov = this.mode === 'walk' ? 68 : 50;
    this.camera.updateProjectionMatrix();
  }

  _syncCameraFov() { this._applyCameraFov(); }

  _walkStep(dt) {
    const w = this.walk, keys = this.keys;
    const B = this.layout.bounds;
    const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const strafe = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const moving = fwd !== 0 || strafe !== 0;
    if (moving) {
      const speed = running ? 17 : 10.5;
      const sy = Math.sin(w.yaw), cy = Math.cos(w.yaw);
      let vx = (-sy * fwd + cy * strafe);
      let vz = (-cy * fwd - sy * strafe);
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed;
      vz = (vz / len) * speed;
      const nx = clamp(w.x + vx * dt, B.minX + 2, B.maxX - 2);
      const nz = clamp(w.z + vz * dt, B.minZ + 2, B.maxZ - 2);
      if (!this._collides(nx, w.z)) w.x = nx;
      if (!this._collides(w.x, nz)) w.z = nz;
      w.bob += dt * (running ? 12 : 8);
      w.bobY = Math.sin(w.bob) * 0.045;
    } else {
      w.bobY = 0;
    }
    this.camera.position.set(w.x, 1.72 + (w.bobY || 0), w.z);
    this.camera.rotation.set(w.pitch, w.yaw, 0);
    // los autos también circulan cuando caminás
    this._updateCars(dt);
  }

  _collides(x, z) {
    for (const c of this._colliders) {
      if (Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd) return true;
    }
    return false;
  }

  _setRingFor(id) {
    const d = this.districtById.get(id);
    if (!d || !this._selRing) return;
    this._selRing.position.set(d.x, 0.55, d.z);
  }

  _updateLabelStyles() {
    for (const [id, sp] of this._labels) {
      if (id === this.selectedId) sp.material.color.set(0xffffff);
      else if (id === this.hoverId) sp.material.color.set(0xb8f2ff);
      else sp.material.color.set(0xa8b6d6);
      const s = id === this.selectedId ? 1.12 : id === this.hoverId ? 1.06 : 1;
      sp.userData.baseScale = sp.userData.baseScale || sp.scale.clone();
      sp.scale.copy(sp.userData.baseScale).multiplyScalar(s);
      sp.visible = this.mode === 'orbit' || id === this.selectedId;
    }
  }

  // ------------------------------------------------------------
  //  API pública
  // ------------------------------------------------------------
  getDistrict(id) {
    return this.districtById.get(id) || null;
  }

  setRecords(records) {
    this.records = records || {};
  }

  setSelected(id) {
    if (!this.districtById.has(id)) return;
    this.selectedId = id;
    this._setRingFor(id);
    this._updateLabelStyles();
  }

  pick(id) {
    if (!this.districtById.has(id)) return false;
    this.setSelected(id);
    this.onSelect?.(id);
    return true;
  }

  setHover(id) {
    if (this.hoverId === id) return;
    this.hoverId = id;
    const d = id ? this.districtById.get(id) : null;
    this._hoverRing.visible = !!d && id !== this.selectedId;
    if (d) this._hoverRing.position.set(d.x, 0.62, d.z);
    this._updateLabelStyles();
    this.onHover?.(id);
  }

  setMode(mode) {
    if (mode !== 'orbit' && mode !== 'walk') return;
    if (this.mode === mode) return;
    this.mode = mode;
    this.drag.active = false;
    this.keys.clear();
    this.setHover(null);
    if (mode === 'walk') {
      const d = this.districtById.get(this.selectedId);
      this.walk.x = 0;
      this.walk.z = 30;
      this.walk.bob = 0;
      this.walk.bobY = 0;
      this.walk.pitch = -0.02;
      if (d) {
        const dx = d.x - this.walk.x, dz = d.z - this.walk.z;
        this.walk.yaw = Math.atan2(-dx, -dz);
      } else {
        this.walk.yaw = 0;
      }
      this.canvas.style.cursor = 'default';
    } else {
      this.canvas.style.cursor = 'grab';
    }
    this._applyCameraFov();
    this._updateLabelStyles();
    this._syncCamera(0);
    this.onModeChange?.(mode);
  }

  setVirtualKey(code, down) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || 640);
    const h = Math.max(1, this.canvas.clientHeight || 360);
    if (this._w !== w || this._h !== h) {
      this._w = w;
      this._h = h;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.lowQuality ? 1 : 1.5));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  update(dt = 1 / 60) {
    dt = clamp(dt, 0.001, 0.06);
    this.time += dt;
    if (this.mode === 'orbit') {
      if (!this.drag.active) {
        this.orbit.idle += dt;
        if (this.orbit.idle > 0.4) this.orbit.theta += dt * 0.055;
      }
      // hover con raycast suave
      if (this._hoverNdc) {
        this._hoverTimer -= dt;
        if (this._hoverTimer <= 0) {
          this._hoverTimer = 0.07;
          const ndc = new THREE.Vector2(this._hoverNdc.x, this._hoverNdc.y);
          const saved = this._ndc.clone();
          this._ndc.copy(ndc);
          this.raycaster.setFromCamera(this._ndc, this.camera);
          const hits = this.raycaster.intersectObjects(this._pickTargets.map((t) => t.mesh), false);
          this._ndc.copy(saved);
          let id = null;
          if (hits.length) {
            const hit = hits[0];
            const target = this._pickTargets.find((t) => t.mesh === hit.object);
            if (target && hit.instanceId != null) id = target.ids[hit.instanceId] || null;
          }
          this.setHover(id);
          this.canvas.style.cursor = id ? 'pointer' : 'grab';
        }
      }
      this._syncCamera(dt);
      this._updateCars(dt);
    } else {
      this._walkStep(dt);
    }

    // animaciones: anillos, balizas, agua
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.6);
    if (this._selRing) {
      const s = 1 + Math.sin(this.time * 2.3) * 0.012;
      this._selRing.scale.set(s, 1, s);
      this._selRing.material.opacity = 0.75 + pulse * 0.25;
    }
    if (this._hoverRing && this._hoverRing.visible) {
      this._hoverRing.material.opacity = 0.45 + pulse * 0.35;
    }
    for (const b of this._beacons || []) {
      const s = 0.92 + pulse * 0.3;
      b.mesh.scale.setScalar(s);
      const sel = b.districtId === this.selectedId;
      b.haloSp.scale.setScalar(sel ? 7.5 + pulse * 2.4 : 4.6 + pulse * 1.5);
      b.haloSp.material.opacity = sel ? 0.95 : 0.6;
    }
    for (const w of this._waterMats || []) {
      w.mat.emissiveIntensity = 0.45 + Math.sin(this.time * 1.4) * 0.14;
    }
    // etiquetas un poco más grandes según zoom/selected
    if (this._labels) {
      for (const [id, sp] of this._labels) {
        const base = sp.userData.baseScale;
        if (!base) continue;
        const sel = id === this.selectedId;
        const hover = id === this.hoverId;
        const s = sel ? 1.14 + pulse * 0.02 : hover ? 1.07 : 1;
        sp.scale.set(base.x * s, base.y * s, 1);
      }
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  open() {
    if (this.visible) return;
    this.visible = true;
    this.resize();
    this._lastT = performance.now();
    const loop = (now) => {
      if (!this.visible) return;
      const dt = clamp((now - this._lastT) / 1000, 0.001, 0.05);
      this._lastT = now;
      this.resize();
      this.update(dt);
      this.render();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  close() {
    this.visible = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    this.drag.active = false;
    this.keys.clear();
  }
}
