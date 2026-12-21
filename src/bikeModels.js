// ============================================================
//  Motos 3D GLB (Poly Pizza / CC BY 4.0) con normalización,
//  pintura dinámica y puntos de agarre para las manos del piloto.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import sportRedGlb from '../assets/models/bikes/bike_sport_red.glb';
import sportFutureGlb from '../assets/models/bikes/bike_sport_futuristic.glb';
import nakedBlueGlb from '../assets/models/bikes/bike_naked_blue.glb';
import cruiserBlueGlb from '../assets/models/bikes/bike_cruiser_blue.glb';
import chopperYellowGlb from '../assets/models/bikes/bike_chopper_yellow.glb';

// Coordenadas normalizadas: metros, rueda tocando y=0, frente hacia -Z,
// centro horizontal (x=0) y longitudinal (z=0) en el centro de la caja.
const DEFS = {
  sport_red: {
    glb: sportRedGlb, rotY: 0, height: 1.28, tint: 'red',
    label: 'Deportiva roja',
    seat: { y: 0.82, z: 0.08 },
    grips: { x: 0.27, y: 0.96, z: -0.52 },
    head: { y: 0.64, z: -1.06 }, tail: { y: 0.78, z: 1.12 },
    exhaust: { x: 0.22, y: 0.45, z: 0.92 },
    wheelF: { y: 0.30, z: -0.86 }, wheelR: { y: 0.30, z: 0.82 },
  },
  sport_futuristic: {
    glb: sportFutureGlb, rotY: Math.PI / 2, height: 1.28,
    paint: ['039BE5'], accent: ['455A64'],
    label: 'Deportiva futurista',
    seat: { y: 0.78, z: 0.04 },
    grips: { x: 0.366, y: 1.03, z: -0.46 },
    head: { y: 0.64, z: -0.88 }, tail: { y: 0.78, z: 0.96 },
    exhaust: { x: 0.18, y: 0.36, z: 0.82 },
    wheelF: { y: 0.29, z: -0.70 }, wheelR: { y: 0.29, z: 0.70 },
  },
  naked_blue: {
    glb: nakedBlueGlb, rotY: Math.PI, height: 1.28,
    paint: ['Blue'], accent: ['Silver'],
    label: 'Naked SV650',
    seat: { y: 0.79, z: 0.05 },
    grips: { x: 0.43, y: 0.98, z: -0.43 },
    head: { y: 0.72, z: -0.98 }, tail: { y: 0.84, z: 1.04 },
    exhaust: { x: 0.22, y: 0.42, z: 0.86 },
    wheelF: { y: 0.29, z: -0.80 }, wheelR: { y: 0.29, z: 0.82 },
  },
  cruiser_blue: {
    glb: cruiserBlueGlb, rotY: Math.PI / 2, height: 1.28, tint: 'blue',
    label: 'Crucero clásico',
    seat: { y: 0.69, z: 0.26 },
    grips: { x: 0.425, y: 1.06, z: -0.28 },
    head: { y: 0.72, z: -0.94 }, tail: { y: 0.74, z: 0.95 },
    exhaust: { x: 0.24, y: 0.38, z: 0.82 },
    wheelF: { y: 0.29, z: -0.66 }, wheelR: { y: 0.29, z: 0.66 },
  },
  chopper_yellow: {
    glb: chopperYellowGlb, rotY: Math.PI, height: 1.28,
    paint: ['01___Default'], accent: ['21___Default'],
    label: 'Chopper del barrio',
    seat: { y: 0.67, z: 0.20 },
    grips: { x: 0.425, y: 1.25, z: -0.31 },
    head: { y: 0.94, z: -1.12 }, tail: { y: 0.70, z: 1.28 },
    exhaust: { x: 0.20, y: 0.42, z: 1.10 },
    wheelF: { y: 0.30, z: -1.01 }, wheelR: { y: 0.30, z: 0.94 },
  },
};

let TEMPLATES = null;
let loadPromise = null;

function toArrayBuffer(src) {
  if (typeof src === 'string') {
    const comma = src.indexOf(',');
    const b64 = comma >= 0 ? src.slice(comma + 1) : src;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  return src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength);
}

function parseGlb(src) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    try {
      loader.parse(toArrayBuffer(src), '', resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

function tuneMaterial(m) {
  if (!m || !m.isMeshStandardMaterial) return;
  m.envMapIntensity = 1.0;
  if (m.map) {
    m.roughness = 0.52;
    m.metalness = 0.18;
    m.envMapIntensity = 0.95;
    if (m.map.anisotropy !== undefined) m.map.anisotropy = 4;
    return;
  }
  const c = m.color;
  const sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  if (lum > 0.4 && sat < 0.14) {
    m.roughness = 0.22;
    m.metalness = 0.82;
    m.envMapIntensity = 1.35;
  } else if (lum < 0.09) {
    m.roughness = 0.52;
    m.metalness = 0.28;
    m.envMapIntensity = 0.85;
  } else {
    m.roughness = 0.3;
    m.metalness = 0.3;
    m.envMapIntensity = 1.2;
  }
}

// Fusiona las piezas opacas sin textura que no se pintan dinámicamente en
// pocas mallas con colores por vértice (agrupadas por rugosidad/metalness).
// Así una moto GLB pasa de ~15-20 draws a 2-5 manteniendo pintura y brillos.
function mergeBikeOpaque(scene, mats, def) {
  if (def.tint) return;
  const keep = new Set();
  const keepNames = new Set([...(def.paint || []), ...(def.accent || [])]);
  if (keepNames.size) for (const m of mats.keys()) if (keepNames.has(m.name)) keep.add(m);
  scene.updateMatrixWorld(true);
  const inv = scene.matrixWorld.clone().invert();
  const buckets = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const m = o.material;
    if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return;
    if (m.transparent || m.map || m.alphaTest > 0 || m.opacity < 1 || keep.has(m)) return;
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.001) return;
    const geo = o.geometry;
    if (!geo?.attributes?.position) return;
    if (geo.morphAttributes && Object.keys(geo.morphAttributes).length) return;
    const r = Math.round((m.roughness ?? 0.52) * 4) / 4;
    const mt = Math.round((m.metalness ?? 0.18) * 4) / 4;
    const e = Math.round((m.envMapIntensity ?? 1) *4) / 4;
    const key = `${r}|${mt}|${e}|${m.side}|${m.flatShading ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { r, mt, e, side: m.side, flat: !!m.flatShading, list: [] });
    b.list.push(o);
  });
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    for (const o of b.list) {
      const src = o.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      const mat4 = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(mat4);
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = o.material.color || new THREE.Color(0xffffff);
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
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: b.r, metalness: b.mt,
      envMapIntensity: b.e, side: b.side ?? THREE.FrontSide, flatShading: b.flat,
    });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'BikeOpaque';
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const o of b.list) o.parent?.remove(o);
    scene.add(mesh);
  }

  // Piezas que comparten material dinámico (pintura, acento o texturas):
  // se fusionan por material conservándolo para que paintBike siga aplicando.
  const shared = new Map();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    if (!o.material || !o.geometry?.attributes?.position) return;
    if (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) return;
    const key = o.material.uuid + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
    let b = shared.get(key);
    if (!b) shared.set(key, b = { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, list: [] });
    b.list.push(o);
  });
  for (const b of shared.values()) {
    if (b.list.length < 2) continue;
    const inv2 = scene.matrixWorld.clone().invert();
    const geos = [];
    for (const o of b.list) {
      const src = o.geometry;
      const needUv = !!b.mat.map || !!src.attributes.uv;
      const g = src.index ? src.toNonIndexed() : src.clone();
      const mat4 = new THREE.Matrix4().multiplyMatrices(inv2, o.matrixWorld);
      g.applyMatrix4(mat4);
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (needUv && !g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      g.morphAttributes = {};
      geos.push(g);
    }
    const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (!merged) { for (const g of geos) g.dispose(); continue; }
    for (const g of geos) if (g !== merged) g.dispose();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.name = 'BikeShared';
    mesh.frustumCulled = false;
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    for (const o of b.list) o.parent?.remove(o);
    scene.add(mesh);
  }
}

async function loadOne(id, def) {
  const gltf = await parseGlb(def.glb);
  const scene = gltf.scene;
  scene.rotation.y = def.rotY;
  scene.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(scene);
  let size = box.getSize(new THREE.Vector3());
  const s = def.height / (size.y || 1);
  scene.scale.multiplyScalar(s);
  scene.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(scene);
  size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  scene.position.set(-c.x, -box.min.y, -c.z);
  scene.updateMatrixWorld(true);

  const mats = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    o.receiveShadow = true;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if (!m) continue;
      if (!mats.has(m)) {
        tuneMaterial(m);
        mats.set(m, m.name || 'mat');
      }
    }
  });
  mergeBikeOpaque(scene, mats, def);
  return { id, def, scene, mats };
}

export function loadBikeModels() {
  if (TEMPLATES) return Promise.resolve(TEMPLATES);
  if (!loadPromise) {
    loadPromise = (async () => {
      const out = {};
      const ids = Object.keys(DEFS);
      const results = await Promise.allSettled(ids.map((id) => loadOne(id, DEFS[id])));
      for (const r of results) {
        if (r.status === 'fulfilled') out[r.value.id] = r.value;
        else console.warn('No se pudo cargar moto GLB:', r.reason);
      }
      TEMPLATES = out;
      return TEMPLATES;
    })();
  }
  return loadPromise;
}

export function bikeModelsReady() {
  return !!TEMPLATES && Object.keys(TEMPLATES).length > 0;
}

function bikeSeed(cfg) {
  const str = String(cfg.id || cfg.full || cfg.name || 'barrio');
  let h = 7;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973;
  return h;
}

export function pickBikeModelId(cfg, opts = {}) {
  if (opts.cop) return 'naked_blue';
  if (cfg.bikeModel && DEFS[cfg.bikeModel]) return cfg.bikeModel;
  const style = cfg.bikeStyle || 'sport';
  const n = bikeSeed(cfg);
  if (style === 'cruiser') return n % 2 === 0 ? 'cruiser_blue' : 'chopper_yellow';
  if (style === 'touring') return n % 2 === 0 ? 'cruiser_blue' : 'naked_blue';
  const k = (n + 2) % 3;
  return k === 0 ? 'sport_red' : k === 1 ? 'sport_futuristic' : 'naked_blue';
}

function makeTintedMaterial(orig, mode, color) {
  const m = orig.clone();
  m.userData.tintUniform = { value: new THREE.Color(color) };
  m.color.set(color);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBikeTint = m.userData.tintUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBikeTint;')
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        #ifdef USE_MAP
          ${mode === 'red'
            ? 'bool _isPaint = sampledDiffuseColor.r > sampledDiffuseColor.g * 2.0 && sampledDiffuseColor.r > sampledDiffuseColor.b * 2.5 && sampledDiffuseColor.r > 0.12;'
            : 'bool _isPaint = sampledDiffuseColor.b > sampledDiffuseColor.r * 1.5 + 0.008 && sampledDiffuseColor.b > sampledDiffuseColor.g * 1.12 + 0.006 && sampledDiffuseColor.b > 0.025;'}
          if (_isPaint) {
            float _bl = max(max(sampledDiffuseColor.r, sampledDiffuseColor.g), sampledDiffuseColor.b);
            diffuseColor.rgb = uBikeTint * (0.62 + _bl * 1.9);
          } else {
            diffuseColor.rgb = sampledDiffuseColor.rgb;
          }
        #endif
      `);
  };
  m.customProgramCacheKey = () => 'toloBikeTint_' + mode;
  return m;
}

function matList(tpl, names) {
  if (!names || !names.length) return [];
  const found = [];
  for (const orig of tpl.mats.keys()) {
    if (names.includes(orig.name) && !found.includes(orig)) found.push(orig);
  }
  return found;
}

function guessPaint(tpl, def) {
  // Respaldo por color si el exportador renombró los materiales.
  const all = [...tpl.mats.keys()];
  const style = tpl.id;
  if (style === 'naked_blue') return all.filter((m) => m.color && m.color.b > m.color.r * 1.5 && m.color.b > m.color.g * 1.3);
  if (style === 'chopper_yellow') return all.filter((m) => m.color && m.color.r > 0.45 && m.color.g > 0.15 && m.color.b < 0.12);
  if (style === 'sport_futuristic') return all.filter((m) => m.color && m.color.b > m.color.r * 2 && m.color.g > 0.15);
  return [];
}

export function createBikeInstance(modelId, color = 0xe8352f, accent = 0xffd23f) {
  if (!TEMPLATES) return null;
  const tpl = TEMPLATES[modelId] || TEMPLATES[pickBikeModelId({ bikeStyle: 'sport', id: 'fallback' })];
  if (!tpl) return null;
  const def = tpl.def;
  const root = tpl.scene.clone(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    o.receiveShadow = true;
  });

  const paintOrigs = matList(tpl, def.paint);
  const accentOrigs = matList(tpl, def.accent);
  const fallbackPaint = paintOrigs.length ? [] : guessPaint(tpl, def);
  const allPaintOrigs = paintOrigs.length ? paintOrigs : fallbackPaint;
  const remap = new Map();
  const paintMats = [];
  const accentMats = [];

  if (def.tint) {
    for (const orig of tpl.mats.keys()) {
      const m = makeTintedMaterial(orig, def.tint, color);
      remap.set(orig, m);
      paintMats.push(m);
    }
  } else {
    for (const orig of allPaintOrigs) {
      const m = orig.clone();
      m.color.set(color);
      remap.set(orig, m);
      paintMats.push(m);
    }
    for (const orig of accentOrigs) {
      if (remap.has(orig)) continue;
      const m = orig.clone();
      m.color.set(accent);
      remap.set(orig, m);
      accentMats.push(m);
    }
  }

  root.traverse((o) => {
    if (!o.isMesh) return;
    const apply = (m) => remap.get(m) || m;
    if (Array.isArray(o.material)) o.material = o.material.map(apply);
    else if (o.material) o.material = apply(o.material);
  });

  let bodyMat = paintMats[0] || null;
  if (!bodyMat) {
    bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.3 });
    paintMats.push(bodyMat);
  }
  let accentMat = accentMats[0] || null;
  if (!accentMat) {
    accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.34, metalness: 0.4 });
    accentMats.push(accentMat);
  }

  const gx = def.grips.x, gy = def.grips.y, gz = def.grips.z;
  const fit = {
    seatY: def.seat.y,
    seatZ: def.seat.z,
    grips: {
      left: new THREE.Vector3(-gx, gy, gz),
      right: new THREE.Vector3(gx, gy, gz),
    },
  };

  return {
    root, modelId: tpl.id, def,
    paintMats, accentMats, bodyMat, accentMat, fit,
  };
}

export function getBikeDef(id) {
  return DEFS[id] || null;
}


export const BIKE_MODEL_INFO = [
  { id: 'auto', label: 'AUTO', sub: 'Según el piloto', icon: '🎲', bonus: 'STATS NEUTRAS', mods: null,
    desc: 'Usa el modelo del piloto con estadísticas neutras.' },
  { id: 'sport_red', label: 'DEPORTIVA', sub: 'Deportiva roja clásica', icon: '🏎️', bonus: '+5% VEL · +2% ACEL · -2% GIRO',
    mods: { speed: 1.05, accel: 1.02, steer: 0.98 },
    desc: 'Más punta y aceleración, algo menos de giro.' },
  { id: 'sport_futuristic', label: 'FUTURISTA', sub: 'Deportiva negra y celeste', icon: '🤖', bonus: '+20% NITRO · -2% VEL',
    mods: { nitroRegen: 1.2, speed: 0.98 },
    desc: 'Recarga el nitro mucho más rápido, cede un poco de punta.' },
  { id: 'naked_blue', label: 'SV650', sub: 'Naked azul ágil', icon: '🏍️', bonus: '+12% GIRO · +8% ACEL · -4% VEL',
    mods: { steer: 1.12, accel: 1.08, speed: 0.96 },
    desc: 'Ágil y rapidísima para doblar y salir, con menos punta.' },
  { id: 'cruiser_blue', label: 'CRUCERO', sub: 'Crucero clásico cromado', icon: '🛵', bonus: '+18 VIDA · +10% AGUANTE · -5% VEL',
    mods: { hp: 18, stability: 1.1, speed: 0.95 },
    desc: 'Aguanta más golpes y se mantiene firme, algo más lento.' },
  { id: 'chopper_yellow', label: 'CHOPPER', sub: 'Chopper de horquilla larga', icon: '⚙️', bonus: '+9% PUNTA · -10% GIRO',
    mods: { speed: 1.09, steer: 0.9 },
    desc: 'La mayor punta del garaje, pero gira más pesado.' },
];
