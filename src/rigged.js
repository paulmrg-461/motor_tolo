// ============================================================
//  Personajes 3D realistas con esqueleto y animaciones (GLB)
//  Assets: Quaternius — Universal Base Characters + Universal Animation Library (CC0)
//  Se cargan embebidos en el bundle para funcionar offline y desde file://
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import maleGlb from '../assets/models/player_male.glb';
import femaleGlb from '../assets/models/player_female.glb';
import animGlb from '../assets/models/player_anims.glb';

const LOOP_CLIPS = [
  'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
  'Crouch_Idle_Loop', 'Idle_Talking_Loop', 'Dance_Loop', 'Push_Loop',
];
const ONCE_CLIPS = [
  'Hit_Chest', 'Hit_Head', 'Death01', 'Punch_Cross', 'Punch_Jab',
  'Roll', 'Jump_Start', 'Jump_Loop', 'Jump_Land',
];

const ALL_HAIR = [
  'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard', 'Hair_Long',
  'Hair_Buns', 'Hair_BuzzedFemale',
];

const KIT_REGIONS = {
  jersey: (x, y, z) => y >= 1.02 && y <= 1.54 && (Math.abs(x) <= 0.27 || (y >= 1.28 && Math.abs(x) <= 0.50)),
  // Camisilla: solo torso, sin mangas; deja hombros y brazos al aire.
  sleeveless: (x, y, z) => y >= 1.02 && y <= 1.50 && Math.abs(x) <= 0.245,
  shorts: (x, y, z) => y >= 0.66 && y <= 1.06,
  socks: (x, y, z) => y >= 0.10 && y <= 0.38,
  boots: (x, y, z) => y <= 0.12,
};
const KIT_OFFSETS = { jersey: 0.010, sleeveless: 0.010, shorts: 0.012, socks: 0.008, boots: 0.014 };

let ASSETS = null;
let loadPromise = null;

const AXIS_X = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();

// Los clips GLB traen rotación+traslación+escala de todos los huesos (195
// pistas, incluidas 30 de dedos). Sólo necesitamos rotaciones de huesos
// principales y la traslación de la pelvis: recortar el resto baja ~9x el
// costo de AnimationMixer y memoria de bindings sin cambiar el movimiento.
const _FINGER_TRACK_RE = /^(index|middle|pinky|ring|thumb)_/;
function optimizeRigClip(clip) {
  const tracks = [];
  for (let i = 0; i < clip.tracks.length; i++) {
    const track = clip.tracks[i];
    const dot = track.name.lastIndexOf('.');
    const prop = dot >= 0 ? track.name.slice(dot + 1) : '';
    const node = dot >= 0 ? track.name.slice(0, dot) : track.name;
    if (prop === 'quaternion') {
      if (_FINGER_TRACK_RE.test(node)) continue;
      tracks.push(track);
    } else if (prop === 'position') {
      if (node === 'pelvis' || node === 'root') tracks.push(track);
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function toArrayBuffer(src) {
  // Compatible con navegadores viejos, WebView de Android y Electron:
  // decodificamos la data URL base64 sin depender de Uint8Array.fromBase64.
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

function parseGlb(u8) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    try {
      loader.parse(toArrayBuffer(u8), '', resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

function buildKitGeometry(body, predicate, offset) {
  const g = body.geometry;
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const uv = g.attributes.uv;
  const si = g.attributes.skinIndex;
  const sw = g.attributes.skinWeight;
  const idx = g.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const P = [], N = [], U = [], SI = [], SW = [];
  for (let t = 0; t < triCount; t++) {
    const ia = idx ? idx.getX(t * 3) : t * 3;
    const ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    if (!predicate(pos.getX(ia), pos.getY(ia), pos.getZ(ia)) ||
        !predicate(pos.getX(ib), pos.getY(ib), pos.getZ(ib)) ||
        !predicate(pos.getX(ic), pos.getY(ic), pos.getZ(ic))) continue;
    const verts = [ia, ib, ic];
    for (const vi of verts) {
      P.push(pos.getX(vi) + norm.getX(vi) * offset, pos.getY(vi) + norm.getY(vi) * offset, pos.getZ(vi) + norm.getZ(vi) * offset);
      N.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
      if (uv) U.push(uv.getX(vi), uv.getY(vi));
      if (si) SI.push(si.getX(vi), si.getY(vi), si.getZ(vi), si.getW(vi));
      if (sw) SW.push(sw.getX(vi), sw.getY(vi), sw.getZ(vi), sw.getW(vi));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (U.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  if (SI.length) {
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  }
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

function chestBounds(jerseyGeo) {
  const pos = jerseyGeo.attributes.position;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > 1.12 && y < 1.44 && Math.abs(x) < 0.16) {
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  return { front: maxZ + 0.008, back: minZ - 0.008 };
}

function smoothRange(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function morphPoint(x, y, z, f) {
  if (!f) return [x, y, z];
  let nx = x, ny = y, nz = z;
  const ax = Math.abs(x);
  // torso / cintura / panza / brazos
  if (y >= 0.78 && y <= 1.58) {
    if (y > 1.24 && ax > 0.27) {
      const e = smoothRange(0.27, 0.36, ax) * (1 - smoothRange(0.78, 0.92, ax));
      const k = 1 + f * 0.14 * e;
      ny = 1.4 + (y - 1.4) * k;
      nz = z * k;
    } else {
      const env = smoothRange(0.78, 0.92, y) * (1 - smoothRange(1.46, 1.58, y));
      const k = 1 + f * 0.18 * env;
      nx = x * k;
      nz = z * k;
      if (f > 0 && z > -0.04) {
        const bulge = Math.exp(-Math.pow((y - 1.08) / 0.24, 2)) * smoothRange(-0.04, 0.07, z);
        nz += f * 0.085 * bulge;
      }
    }
  }
  // piernas (pantalón corto, muslos, pantorrillas y botines)
  if (y < 0.78) {
    const legEnv = 1 - smoothRange(0.66, 0.78, y);
    if (legEnv > 0) {
      const cx = x >= 0 ? 0.102 : -0.102;
      const k = 1 + f * 0.14 * legEnv;
      nx = cx + (x - cx) * k;
      nz = z * k;
    }
  }
  return [nx, ny, nz];
}

function morphedGeometry(src, f) {
  if (!f) return src;
  const geo = src.clone();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = morphPoint(pos.getX(i), pos.getY(i), pos.getZ(i), f);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  if (geo.index) geo.computeVertexNormals();
  else geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

function makeCustomHairGeo(body, style) {
  const headIdx = body.skeleton.bones.findIndex((b) => b.name === 'Head');
  if (headIdx < 0) return null;
  let blobs;
  if (style === 'receding') {
    // entradas: pelo a los costados y atrás, frente y corona despejadas
    blobs = [
      [-0.102, 1.745, -0.01, 0.055, 0.078, 0.082],
      [0.102, 1.745, -0.01, 0.055, 0.078, 0.082],
      [0, 1.725, -0.075, 0.105, 0.082, 0.062],
      [-0.062, 1.755, -0.05, 0.06, 0.062, 0.055],
      [0.062, 1.755, -0.05, 0.06, 0.062, 0.055],
    ];
  } else {
    // afro grande y redondo
    blobs = [
      [0, 1.845, -0.015, 0.15, 0.145, 0.135],
      [-0.108, 1.78, -0.005, 0.092, 0.102, 0.096],
      [0.108, 1.78, -0.005, 0.092, 0.102, 0.096],
      [-0.063, 1.905, 0.005, 0.086, 0.08, 0.08],
      [0.063, 1.905, 0.005, 0.086, 0.08, 0.08],
      [0, 1.77, -0.088, 0.125, 0.11, 0.08],
      [0, 1.9, 0.062, 0.095, 0.058, 0.052],
      [-0.088, 1.695, -0.025, 0.078, 0.075, 0.075],
      [0.088, 1.695, -0.025, 0.078, 0.075, 0.075],
      [0, 1.895, -0.06, 0.095, 0.08, 0.08],
    ];
  }
  const P = [], N = [], SI = [], SW = [];
  const base = new THREE.IcosahedronGeometry(1, 2);
  const bp = base.attributes.position, bn = base.attributes.normal;
  for (const [cx, cy, cz, sx, sy, sz] of blobs) {
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      P.push(cx + x * sx, cy + y * sy, cz + z * sz);
      const nx = bn.getX(i) / sx, ny = bn.getY(i) / sy, nz = bn.getZ(i) / sz;
      const l = Math.hypot(nx, ny, nz) || 1;
      N.push(nx / l, ny / l, nz / l);
      SI.push(headIdx, 0, 0, 0);
      SW.push(1, 0, 0, 0);
    }
  }
  base.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.computeBoundingSphere();
  return geo;
}

function buildCustomHair(body, style, material) {
  const geo = makeCustomHairGeo(body, style);
  if (!geo) return null;
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.name = `CustomHair_${style}`;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.bind(body.skeleton, body.bindMatrix);
  mesh.bindMode = body.bindMode || 'attached';
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  (body.userData?.armParent || body.parent).add(mesh);
  return mesh;
}

function buildCustomTeeth(body) {
  const headIdx = body.skeleton.bones.findIndex((b) => b.name === 'Head');
  if (headIdx < 0) return null;
  const makeBlobs = (blobs, material, name) => {
    const P = [], N = [], SI = [], SW = [];
    const base = new THREE.IcosahedronGeometry(1, 2);
    const bp = base.attributes.position, bn = base.attributes.normal;
    for (const [cx, cy, cz, sx, sy, sz] of blobs) {
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
        P.push(cx + x * sx, cy + y * sy, cz + z * sz);
        const nx = bn.getX(i) / sx, ny = bn.getY(i) / sy, nz = bn.getZ(i) / sz;
        const l = Math.hypot(nx, ny, nz) || 1;
        N.push(nx / l, ny / l, nz / l);
        SI.push(headIdx, 0, 0, 0);
        SW.push(1, 0, 0, 0);
      }
    }
    base.dispose();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    geo.computeBoundingSphere();
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.bind(body.skeleton, body.bindMatrix);
    mesh.bindMode = body.bindMode || 'attached';
    mesh.position.copy(body.position);
    mesh.quaternion.copy(body.quaternion);
    mesh.scale.copy(body.scale);
    (body.userData?.armParent || body.parent).add(mesh);
    return mesh;
  };
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x23080b, roughness: 0.8, metalness: 0 });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.28, metalness: 0, envMapIntensity: 0.7,
    emissive: 0x3a3a34, emissiveIntensity: 0.55,
  });
  // Boca abierta y muelones gigantes (dos filas de dientes redondos)
  const mouth = makeBlobs([[0, 1.585, 0.09, 0.064, 0.04, 0.016]], mouthMat, 'CustomTeeth_mouth');
  const upper = [], lower = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.042 + i * 0.028;
    upper.push([x, 1.604, 0.108 - Math.abs(x) * 0.2, 0.014, 0.022, 0.015]);
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.026 + i * 0.026;
    lower.push([x, 1.565, 0.104 - Math.abs(x) * 0.2, 0.012, 0.014, 0.013]);
  }
  const up = makeBlobs(upper, teethMat, 'CustomTeeth_upper');
  const lo = makeBlobs(lower, teethMat, 'CustomTeeth_lower');
  return [mouth, up, lo];
}

export async function loadRiggedAssets() {
  if (ASSETS) return ASSETS;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const [male, female, anim] = await Promise.all([
      parseGlb(maleGlb), parseGlb(femaleGlb), parseGlb(animGlb),
    ]);
    const clips = {};
    for (const clip of anim.animations) clips[clip.name] = optimizeRigClip(clip);
    const templates = { male: male.scene, female: female.scene };
    const morphs = {};
    for (const gender of ['male', 'female']) {
      const root = templates[gender];
      let body = null;
      root.traverse((o) => {
        if (o.isSkinnedMesh && o.material && /Superhero/i.test(o.material.name || '')) body = o;
      });
      if (!body) throw new Error(`No se encontró el cuerpo ${gender} en los modelos 3D`);
      const baseKits = {};
      for (const key of Object.keys(KIT_REGIONS)) {
        baseKits[key] = buildKitGeometry(body, KIT_REGIONS[key], KIT_OFFSETS[key]);
      }
      const variants = {};
      for (const [bodyType, f] of [['normal', 0], ['thin', -1], ['fat', 1]]) {
        const kitGeos = {};
        for (const key of Object.keys(baseKits)) kitGeos[key] = morphedGeometry(baseKits[key], f);
        variants[bodyType] = {
          bodyGeo: morphedGeometry(body.geometry, f),
          kitGeos,
          bounds: chestBounds(kitGeos.jersey),
        };
      }
      morphs[gender] = variants;
    }
    ASSETS = { templates, clips, morphs };
    return ASSETS;
  })();
  try {
    return await loadPromise;
  } catch (e) {
    loadPromise = null;
    throw e;
  }
}

export function hasRiggedAssets() {
  return !!ASSETS;
}

function hexCss(hex) {
  return '#' + ((hex >>> 0) & 0xffffff).toString(16).padStart(6, '0');
}

function skinTint(skin) {
  if (skin === undefined || skin === null) return new THREE.Color(1, 1, 1);
  const r = ((skin >> 16) & 255) / 255;
  const g = ((skin >> 8) & 255) / 255;
  const b = (skin & 255) / 255;
  return new THREE.Color(
    Math.min(1.5, Math.max(0.28, r / 0.78)),
    Math.min(1.5, Math.max(0.28, g / 0.58)),
    Math.min(1.5, Math.max(0.28, b / 0.43)),
  );
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function nameTexture(name, color) {
  return canvasTexture(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.font = '900 34px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = String(name || '').toUpperCase();
    const size = Math.min(34, Math.floor(2000 / Math.max(6, text.length)));
    ctx.font = `900 ${size}px Arial Black, Arial, sans-serif`;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.strokeText(text, w / 2, h / 2 + 2);
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function crestTexture(color) {
  return canvasTexture(64, 64, (ctx) => {
    ctx.clearRect(0, 0, 64, 64);
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(32, 18); ctx.lineTo(37, 28); ctx.lineTo(48, 29); ctx.lineTo(40, 37);
    ctx.lineTo(42, 48); ctx.lineTo(32, 42); ctx.lineTo(22, 48); ctx.lineTo(24, 37);
    ctx.lineTo(16, 29); ctx.lineTo(27, 28); ctx.closePath(); ctx.fill();
  });
}

function skinnedPlaneGeometry(cx, cy, w, h, z, front, spineIdx, uvRect = null) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  let P, U;
  if (front) {
    P = [x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z];
    U = [0, 0, 1, 0, 1, 1, 0, 1];
  } else {
    P = [x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z];
    U = [0, 0, 1, 0, 1, 1, 0, 1];
  }
  if (uvRect) {
    const u0 = uvRect[0], v0 = uvRect[1], u1 = uvRect[2], v1 = uvRect[3];
    for (let i = 0; i < U.length; i += 2) {
      U[i] = u0 + U[i] * (u1 - u0);
      U[i + 1] = v0 + U[i + 1] * (v1 - v0);
    }
  }
  const SI = [];
  const SW = [];
  for (let i = 0; i < 4; i++) {
    SI.push(spineIdx, 0, 0, 0);
    SW.push(1, 0, 0, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

function buildDecalData(body, gender, bodyType, cfg, team) {
  const spineIdx = body.skeleton.bones.findIndex((b) => b.name === 'spine_03');
  if (spineIdx < 0) return null;
  const b = ASSETS.morphs[gender]?.[bodyType]?.bounds || { front: 0.15, back: -0.16 };
  const accentCss = hexCss(team.accent);
  // Atlas 512x128: nombre (256x64) + escudo (64x64) (sin números).
  const W = 512, H = 128;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = W; atlasCanvas.height = H;
  const actx = atlasCanvas.getContext('2d');
  const uvFor = (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
  const specs = [];
  const nameTex = nameTexture(cfg.name, '#ffffff');
  actx.drawImage(nameTex.image, 0, 0);
  nameTex.dispose();
  specs.push({ cx: 0, cy: 1.335, w: 0.38, h: 0.075, z: b.back, front: false, uv: uvFor(0, 0, 256, 64) });
  const crestTex = crestTexture(accentCss);
  actx.drawImage(crestTex.image, 256, 0);
  crestTex.dispose();
  specs.push({ cx: -0.085, cy: 1.325, w: 0.065, h: 0.065, z: b.front, front: true, uv: uvFor(256, 0, 64, 64) });
  const atlasTex = new THREE.CanvasTexture(atlasCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = 4;
  atlasTex.needsUpdate = true;
  return { spineIdx, tex: atlasTex, specs };
}

function decalGeometrySpecs(data, atlas, shirtColor, forMerge) {
  const geos = [];
  const sc = forMerge ? new THREE.Color(shirtColor ?? 0xe8352f) : null;
  for (let i = 0; i < data.specs.length; i++) {
    const sp = data.specs[i];
    const g = skinnedPlaneGeometry(sp.cx, sp.cy, sp.w, sp.h, sp.z, sp.front, data.spineIdx, sp.uv);
    g.translate(0, 0, sp.front ? 0.004 : -0.004);
    if (forMerge) {
      const n = g.attributes.position.count;
      const uv = g.attributes.uv;
      const decalUv = new Float32Array(n * 2);
      for (let k = 0; k < n; k++) {
        decalUv[k * 2] = uv.getX(k);
        decalUv[k * 2 + 1] = uv.getY(k);
        uv.setXY(k, atlas.whiteU, atlas.whiteV);
      }
      g.setAttribute('aDecalUv', new THREE.BufferAttribute(decalUv, 2));
      const col = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) {
        col[k * 4] = sc.r; col[k * 4 + 1] = sc.g; col[k * 4 + 2] = sc.b; col[k * 4 + 3] = 1;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    }
    geos.push(g);
  }
  return geos;
}

function attachDecals(parent, body, data) {
  if (!data) return [];
  const geos = decalGeometrySpecs(data, null, null, false);
  const merged = mergeGeometries(geos, false);
  for (let i = 0; i < geos.length; i++) geos[i].dispose();
  if (!merged) return [];
  const mat = new THREE.MeshBasicMaterial({
    map: data.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  mat.forceSinglePass = true;
  const mesh = new THREE.SkinnedMesh(merged, mat);
  mesh.name = 'Decals_all';
  mesh.frustumCulled = false;
  mesh.bind(body.skeleton, body.bindMatrix);
  mesh.bindMode = body.bindMode || 'attached';
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  (parent || body.parent).add(mesh);
  return [mesh];
}

function makeTagSprite(text, color) {
  const tex = canvasTexture(256, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = 18;
    ctx.fillStyle = 'rgba(8,10,16,0.72)';
    ctx.beginPath();
    ctx.moveTo(10 + r, 16);
    ctx.arcTo(w - 10, 16, w - 10, h - 16, r);
    ctx.arcTo(w - 10, h - 16, 10, h - 16, r);
    ctx.arcTo(10, h - 16, 10, 16, r);
    ctx.arcTo(10, 16, w - 10, 16, r);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '900 40px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, depthTest: false,
  }));
  sprite.scale.set(1.5, 0.56, 1);
  return sprite;
}

function rigPlay(rig, name, { loop = true, fade = 0.14, timeScale = 1, force = false } = {}) {
  const act = rig.actions[name];
  if (!act) return false;
  if (!force && loop && rig.currentName === name && rig.currentAction === act) {
    act.setEffectiveTimeScale(timeScale);
    return true;
  }
  const prev = rig.currentAction;
  act.reset();
  act.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  act.clampWhenFinished = !loop;
  act.enabled = true;
  act.setEffectiveTimeScale(timeScale);
  act.setEffectiveWeight(1);
  if (fade > 0) act.fadeIn(fade);
  act.play();
  if (prev && prev !== act) {
    if (fade > 0) prev.fadeOut(fade);
    else prev.stop();
  }
  rig.currentAction = act;
  rig.currentName = name;
  return true;
}

const _kitMergeCache = new Map();
const _hairMergeCache = new Map();

function mergedKitGeometry(kitGeos, cfg, sleeveless, extra = null) {
  const shirt = cfg.shirt ?? 0xe8352f;
  const shorts = cfg.shorts ?? 0x1b2436;
  const socks = cfg.socks ?? 0xf4f4f4;
  const boots = cfg.shoe ?? 0x252a33;
  const keys = Object.keys(kitGeos).filter((k) => k !== 'sleeveless');
  if (!keys.length) return null;
  const jerseyGeo = sleeveless && kitGeos.sleeveless ? kitGeos.sleeveless : kitGeos.jersey;
  const cacheKey = `${shirt}|${shorts}|${socks}|${boots}|${sleeveless ? 1 : 0}|${jerseyGeo?.uuid || ''}|${kitGeos.shorts?.uuid || ''}|${kitGeos.socks?.uuid || ''}|${kitGeos.boots?.uuid || ''}|${extra?.key || ''}`;
  if (_kitMergeCache.has(cacheKey)) return _kitMergeCache.get(cacheKey);
  const colors = {
    jersey: new THREE.Color(shirt),
    shorts: new THREE.Color(shorts),
    socks: new THREE.Color(socks),
    boots: new THREE.Color(boots),
  };
  const parts = [];
  for (const key of keys) {
    const src = key === 'jersey' ? jerseyGeo : kitGeos[key];
    if (!src?.attributes?.position || !src.attributes.normal || !src.attributes.skinIndex || !src.attributes.skinWeight) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', src.attributes.position);
    geo.setAttribute('normal', src.attributes.normal);
    if (src.attributes.uv) geo.setAttribute('uv', src.attributes.uv);
    else geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    geo.setAttribute('skinIndex', src.attributes.skinIndex);
    geo.setAttribute('skinWeight', src.attributes.skinWeight);
    const n = src.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = colors[key] || colors.jersey;
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(geo);
  }
  if (extra?.geo) {
    const src = extra.geo;
    if (src.attributes.position && src.attributes.normal && src.attributes.skinIndex && src.attributes.skinWeight) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', src.attributes.position);
      geo.setAttribute('normal', src.attributes.normal);
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
      geo.setAttribute('skinIndex', src.attributes.skinIndex);
      geo.setAttribute('skinWeight', src.attributes.skinWeight);
      const n = src.attributes.position.count;
      const col = new Float32Array(n * 3);
      const c = new THREE.Color(extra.color ?? 0x1b1410);
      for (let i = 0; i < n; i++) {
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(geo);
    }
  }
  const merged = mergeGeometries(parts, false);
  if (!merged) return null;
  if (!merged.index) {
    const vc = merged.attributes.position.count;
    const idx = vc > 65535 ? new Uint32Array(vc) : new Uint16Array(vc);
    for (let i = 0; i < vc; i++) idx[i] = i;
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  merged.userData.sharedKitMerge = true;
  _kitMergeCache.set(cacheKey, merged);
  return merged;
}

function mergedHairGeometry(parts) {
  if (!parts || !parts.length) return null;
  const key = parts.map((p) => p.name + ':' + p.geometry.uuid).join('|');
  if (_hairMergeCache.has(key)) return _hairMergeCache.get(key);
  const geos = [];
  for (let i = 0; i < parts.length; i++) {
    const src = parts[i].geometry;
    const at = src && src.attributes;
    if (!at || !at.position || !at.normal || !at.uv || !at.skinIndex || !at.skinWeight || !src.index) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', at.position);
    g.setAttribute('normal', at.normal);
    g.setAttribute('uv', at.uv);
    g.setAttribute('skinIndex', at.skinIndex);
    g.setAttribute('skinWeight', at.skinWeight);
    const n = at.position.count;
    const col = new Float32Array(n * 4);
    if (at.color) {
      const srcCol = at.color;
      const div = srcCol.normalized && srcCol.array instanceof Uint8Array ? 255 : (srcCol.normalized && srcCol.array instanceof Uint16Array ? 65535 : 1);
      for (let k = 0; k < n; k++) {
        col[k * 4] = srcCol.getX(k) / div;
        col[k * 4 + 1] = srcCol.getY(k) / div;
        col[k * 4 + 2] = srcCol.getZ(k) / div;
        col[k * 4 + 3] = srcCol.itemSize > 3 ? srcCol.getW(k) / div : 1;
      }
    } else {
      for (let k = 0; k < n; k++) { col[k * 4] = 1; col[k * 4 + 1] = 1; col[k * 4 + 2] = 1; col[k * 4 + 3] = 1; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    g.setIndex(src.index);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  if (!merged) return null;
  merged.userData.sharedHairMerge = true;
  _hairMergeCache.set(key, merged);
  return merged;
}


const _faceAtlasCache = new Map();
let _faceWhite = null;

function getFaceAtlas(skinMap, hairMap, eyeMap, hairMaxU) {
  const key = `${skinMap.uuid}|${hairMap.uuid}|${eyeMap.uuid}|${Math.round(hairMaxU * 100)}`;
  const hit = _faceAtlasCache.get(key);
  if (hit) return hit;
  const skinImg = skinMap.image, hairImg = hairMap.image, eyeImg = eyeMap.image;
  if (!skinImg || !hairImg || !eyeImg || !skinImg.width || !hairImg.width || !eyeImg.width || typeof document === 'undefined') return null;
  const W = skinImg.width, H = skinImg.height;
  if (hairImg.width !== W || hairImg.height !== H) return null;
  const eyeAspect = eyeImg.height / eyeImg.width;
  const pad = Math.max(4, Math.round(W / 128));
  const aw = W * 2;
  const compactTile = Math.min(Math.round(W / 8), Math.round(H / 6));
  let ah = H, ex0 = 0, ey0 = 0, tileW = 0, tileH = 0, compact = false;
  const localX = W - compactTile * 2 - pad;
  if (hairMaxU * W <= localX - pad && compactTile >= 16) {
    tileW = compactTile;
    tileH = Math.round(tileW * eyeAspect);
    if (tileH <= H - pad * 2) { ex0 = W + localX; ey0 = pad; compact = true; }
    else tileW = 0;
  }
  if (!tileW) {
    tileW = Math.min(Math.round(W / 4), Math.round(H / 2 / eyeAspect));
    if (tileW < 16) return null;
    tileH = Math.round(tileW * eyeAspect);
    ah = H * 2;
    ex0 = pad;
    ey0 = H + pad;
  }
  let wx, wy, ww, wh, whiteOk = false;
  if (compact) {
    wx = W + Math.floor(W * 0.72); wy = Math.floor(H * 0.74);
    ww = Math.floor(W * 0.24); wh = Math.floor(H * 0.24);
    whiteOk = hairMaxU * W <= wx - pad && wy >= ey0 + tileH + pad && wx + ww <= aw && wy + wh <= H;
  } else {
    wx = W + pad; wy = H + pad; ww = W - pad * 2; wh = H - pad * 2;
    whiteOk = true;
  }
  const canvas = document.createElement('canvas');
  canvas.width = aw; canvas.height = ah;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(skinImg, 0, 0, W, H);
  ctx.drawImage(hairImg, W, 0, W, H);
  ctx.drawImage(eyeImg, ex0, ey0, tileW, tileH);
  ctx.drawImage(eyeImg, ex0 + tileW, ey0, tileW, tileH);
  if (whiteOk) { ctx.fillStyle = '#ffffff'; ctx.fillRect(wx, wy, ww, wh); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = hairMap.colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = hairMap.magFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = Math.max(hairMap.anisotropy || 1, eyeMap.anisotropy || 1, skinMap.anisotropy || 1);
  tex.userData.sharedAtlas = true;
  tex.needsUpdate = true;
  const layout = { tex, aw, ah, W, H, ex0, ey0, tileW, tileH, whiteU: whiteOk ? (wx + ww * 0.5) / aw : -1, whiteV: whiteOk ? (wy + wh * 0.5) / ah : -1 };
  _faceAtlasCache.set(key, layout);
  return layout;
}

function packSkinnedPart(mesh, uvRemap, plainColor = false) {
  const src = mesh.geometry;
  const at = src && src.attributes;
  if (!at || !at.position || !at.normal || !at.uv || !at.skinIndex || !at.skinWeight || !src.index) return null;
  const n = at.position.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', at.position);
  g.setAttribute('normal', at.normal);
  if (uvRemap) {
    const uvs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const r = uvRemap(at.uv.getX(i), at.uv.getY(i));
      uvs[i * 2] = r[0]; uvs[i * 2 + 1] = r[1];
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  } else {
    g.setAttribute('uv', at.uv);
  }
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const srcSi = at.skinIndex, srcSw = at.skinWeight;
  for (let i = 0; i < n; i++) {
    si[i * 4] = srcSi.getX(i); si[i * 4 + 1] = srcSi.getY(i); si[i * 4 + 2] = srcSi.getZ(i); si[i * 4 + 3] = srcSi.getW(i);
    sw[i * 4] = srcSw.getX(i); sw[i * 4 + 1] = srcSw.getY(i); sw[i * 4 + 2] = srcSw.getZ(i); sw[i * 4 + 3] = srcSw.getW(i);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const col = new Float32Array(n * 4);
  const mc = mesh.material?.color || (_faceWhite || (_faceWhite = new THREE.Color(0xffffff)));
  const sc = at.color;
  const div = sc ? (sc.normalized && sc.array instanceof Uint8Array ? 255 : (sc.normalized && sc.array instanceof Uint16Array ? 65535 : 1)) : 1;
  for (let i = 0; i < n; i++) {
    if (sc && !plainColor) {
      col[i * 4] = (sc.getX(i) / div) * mc.r;
      col[i * 4 + 1] = (sc.getY(i) / div) * mc.g;
      col[i * 4 + 2] = (sc.getZ(i) / div) * mc.b;
      col[i * 4 + 3] = (sc.itemSize > 3 ? (sc.getW(i) / div) : 1) * (mc.a ?? 1);
    } else {
      col[i * 4] = mc.r; col[i * 4 + 1] = mc.g; col[i * 4 + 2] = mc.b; col[i * 4 + 3] = 1;
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(src.index);
  return g;
}

// Cuerpo + ojos + cejas/pelo/barba en una sola SkinnedMesh con atlas piel+pelo+ojos
// (piel y pelo ocupan mitades de la textura; los ojos van en el margen libre).
function mergedFaceGeometry(bodyMesh, hairMesh, eyeMesh, kitMesh = null, decalData = null, shirtColor = null) {
  const skinGeo = bodyMesh.geometry, hairGeo = hairMesh.geometry, eyeGeo = eyeMesh.geometry;
  const skinMap = bodyMesh.material?.map, hairMap = hairMesh.material?.map, eyeMap = eyeMesh.material?.map;
  if (!skinMap || !hairMap || !eyeMap || !skinGeo?.index || !hairGeo?.index || !eyeGeo?.index) return null;
  const uvBounds = (attr) => {
    let minU = 9, maxU = -9, minV = 9, maxV = -9;
    for (let i = 0; i < attr.count; i++) {
      const u = attr.getX(i), v = attr.getY(i);
      if (u < minU) minU = u; if (u > maxU) maxU = u;
      if (v < minV) minV = v; if (v > maxV) maxV = v;
    }
    return [minU, maxU, minV, maxV];
  };
  const skinUv = skinGeo.attributes.uv, hairUv = hairGeo.attributes.uv, eyeUv = eyeGeo.attributes.uv;
  if (!skinUv || !hairUv || !eyeUv) return null;
  const sb = uvBounds(skinUv), hb = uvBounds(hairUv), eb = uvBounds(eyeUv);
  if (sb[0] < -0.01 || sb[1] > 1.01 || sb[2] < -0.01 || sb[3] > 1.01) return null;
  if (hb[0] < -0.01 || hb[1] > 1.01 || hb[2] < -0.01 || hb[3] > 1.01) return null;
  if (eb[0] < -0.01 || eb[1] > 2.02 || eb[2] < -0.01 || eb[3] > 1.01) return null;
  const atlas = getFaceAtlas(skinMap, hairMap, eyeMap, hb[1]);
  if (!atlas) return null;
  const skinPart = packSkinnedPart(bodyMesh, (u, v) => [u * atlas.W / atlas.aw, v * atlas.H / atlas.ah], true);
  const hairPart = packSkinnedPart(hairMesh, (u, v) => [(atlas.W + u * atlas.W) / atlas.aw, v * atlas.H / atlas.ah]);
  const eyePart = packSkinnedPart(eyeMesh, (u, v) => [
    (atlas.ex0 + u * atlas.tileW) / atlas.aw,
    (atlas.ey0 + v * atlas.tileH) / atlas.ah,
  ]);
  if (!skinPart || !hairPart || !eyePart) {
    skinPart?.dispose?.(); hairPart?.dispose?.(); eyePart?.dispose?.();
    return null;
  }
  const parts = [skinPart, hairPart, eyePart];
  let kitIncluded = false;
  if (kitMesh && atlas.whiteU >= 0 && kitMesh.geometry?.attributes?.position && kitMesh.geometry.index) {
    const kitPart = packSkinnedPart(kitMesh, () => [atlas.whiteU, atlas.whiteV]);
    if (kitPart) { parts.push(kitPart); kitIncluded = true; }
  }
  let decalIncluded = false;
  if (decalData && kitIncluded && atlas.whiteU >= 0 && atlas.whiteV >= 0) {
    for (const part of parts) {
      const n = part.attributes.position.count;
      const a = new Float32Array(n * 2);
      a.fill(-1);
      part.setAttribute('aDecalUv', new THREE.BufferAttribute(a, 2));
    }
    const dgeos = decalGeometrySpecs(decalData, atlas, shirtColor, true);
    if (dgeos.length) {
      for (const g of dgeos) parts.push(g);
      decalIncluded = true;
    }
  }
  const merged = mergeGeometries(parts, false);
  if (!merged) return null;
  merged.computeBoundingSphere();
  return { geo: merged, atlas, kitIncluded, decalIncluded };
}

export function makeRiggedCharacter(cfg, teamId, opts = {}) {
  if (!ASSETS) return null;
  try {
    const team = { accent: cfg.accent ?? 0xffd23f, color: cfg.shirt ?? 0xff4b42, dark: cfg.shorts ?? 0x1b2436 };
    const isGK = !!cfg.gk;
    const gender = (cfg.gender === 'female' || cfg.female === true) ? 'female' : 'male';
    const bodyType = ['thin', 'fat'].includes(cfg.bodyType) ? cfg.bodyType : 'normal';
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const root = skeletonClone(ASSETS.templates[gender]);
    root.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = false;
    });
    bodyGroup.add(root);

    let body = null;
    const matCache = new Map();
    const hairColor = new THREE.Color(cfg.hair ?? 0x2a1a12);
    const tint = skinTint(cfg.skin);
    root.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const orig = o.material;
      if (!orig) return;
      let m = matCache.get(orig);
      if (!m) {
        m = orig.clone();
        const name = orig.name || '';
        if (/Superhero/i.test(name)) {
          m.color.copy(tint);
          m.roughness = 0.55;
          m.metalness = 0;
          m.envMapIntensity = 0.65;
        } else if (/Hair/i.test(name)) {
          m.color.copy(hairColor);
          m.roughness = 0.78;
          m.metalness = 0;
          m.envMapIntensity = 0.4;
        } else if (/Eye/i.test(name)) {
          m.color.set(0xffffff);
          m.roughness = 0.28;
          m.envMapIntensity = 0.8;
        }
        m.needsUpdate = true;
        matCache.set(orig, m);
      }
      o.material = m;
      if (o.isSkinnedMesh && /Superhero/i.test(orig.name || '')) body = o;
    });
    if (!body) return null;

    // complexión: flaco, normal o gordo (geometría adaptada)
    const morph = ASSETS.morphs[gender]?.[bodyType] || ASSETS.morphs[gender].normal;
    body.geometry = morph.bodyGeo;

    // peinado y barba según el jugador
    const style = cfg.hairStyle || (gender === 'female' ? 'long' : 'short');
    const customHairStyle = (style === 'afro' || style === 'curly' || style === 'dreads')
      ? 'afro'
      : (style === 'receding' ? 'receding' : null);
    let chosenHair = null;
    if (style === 'bald' || customHairStyle) {
      chosenHair = null;
    } else if (style === 'long') {
      chosenHair = 'Hair_Long';
    } else if (style === 'straight') {
      chosenHair = gender === 'female' ? 'Hair_Long' : 'Hair_SimpleParted';
    } else if (style === 'bun') {
      chosenHair = 'Hair_Buns';
    } else if (style === 'short') {
      const seedStr = String(cfg.id || cfg.full || cfg.name || 'barrio');
      const hairSeed = seedStr.split('').reduce((a, ch) => (a + ch.charCodeAt(0)) % 997, 7);
      chosenHair = gender === 'female' ? 'Hair_BuzzedFemale' : (hairSeed % 2 === 1 ? 'Hair_Buzzed' : 'Hair_SimpleParted');
    } else {
      chosenHair = gender === 'female' ? 'Hair_Long' : 'Hair_SimpleParted';
    }
    const showBeard = gender === 'male' && (!!cfg.beard || !!cfg.mustache);
    const hairMeshes = [];
    root.traverse((o) => {
      if ((o.isMesh || o.isSkinnedMesh) && (o.name === 'Eyebrows' || /^Hair_/.test(o.name))) hairMeshes.push(o);
    });
    const keptHair = [];
    const eyebrowMesh = hairMeshes.find((o) => o.name === 'Eyebrows' && o.isSkinnedMesh);
    if (eyebrowMesh) keptHair.push(eyebrowMesh);
    const chosenMesh = chosenHair ? hairMeshes.find((o) => o.name === chosenHair && o.isSkinnedMesh) : null;
    if (chosenMesh) keptHair.push(chosenMesh);
    const beardMesh = showBeard ? hairMeshes.find((o) => o.name === 'Hair_Beard' && o.isSkinnedMesh) : null;
    if (beardMesh) keptHair.push(beardMesh);
    let finalHairMesh = null;
    if (keptHair.length > 1) {
      const mergedHair = mergedHairGeometry(keptHair);
      if (mergedHair && eyebrowMesh) {
        const hairBase = keptHair[0];
        const parent = hairBase.parent;
        const mesh = new THREE.SkinnedMesh(mergedHair, eyebrowMesh.material);
        mesh.name = 'Hair_all';
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        mesh.bind(body.skeleton, body.bindMatrix);
        mesh.bindMode = body.bindMode || 'attached';
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
        mesh.scale.copy(body.scale);
        for (const o of hairMeshes) o.parent?.remove(o);
        parent.add(mesh);
        finalHairMesh = mesh;
      } else {
        for (const o of hairMeshes) {
          if (o.name === 'Hair_Beard') o.visible = showBeard;
          else if (o.name === 'Eyebrows') o.visible = true;
          else o.visible = o.name === chosenHair;
        }
        finalHairMesh = keptHair.find((o) => o.visible) || null;
      }
    } else {
      if (keptHair.length === 1) { keptHair[0].visible = true; finalHairMesh = keptHair[0]; }
      for (const o of hairMeshes) {
        if (keptHair.includes(o)) continue;
        o.parent?.remove(o);
      }
    }
    const bodyParent = body.parent;
    const eyeMesh = root.getObjectByName('Eyes');
    let customHairGeo = null, customHairExtra = null;
    if (customHairStyle) {
      customHairGeo = makeCustomHairGeo(body, customHairStyle);
      const headIdx = body.skeleton.bones.findIndex((b) => b.name === 'Head');
      if (customHairGeo && headIdx >= 0) {
        const hairCol = cfg.hair ?? 0x1b1410;
        customHairExtra = { geo: customHairGeo, color: hairCol, key: `${customHairStyle}:${headIdx}:${hairCol}` };
      } else {
        customHairGeo = null;
      }
    }
    if (cfg.bigTeeth || cfg.teeth) buildCustomTeeth(body);

    // ropa: una sola SkinnedMesh con colores por vértice
    // (incluye el pelo custom afro/receding para ahorrar otra malla skinned)
    const kitGeos = morph.kitGeos;
    const sleeveless = !!(cfg.camisilla || cfg.sleeveless);
    const kitMeshes = {};
    const mergedKit = mergedKitGeometry(kitGeos, cfg, sleeveless, customHairExtra);
    if (customHairStyle && !mergedKit) {
      const customMat = new THREE.MeshStandardMaterial({
        color: cfg.hair ?? 0x1b1410, roughness: 0.9, metalness: 0,
      });
      buildCustomHair(body, customHairStyle, customMat);
    }
    // cuerpo + ojos + pelo/cejas (+ ropa y decals en la celda blanca del atlas)
    // en una sola SkinnedMesh; si no, BodyFace_all + Kit_all separadas.
    let combinedKit = false;
    let decalMerged = false;
    const decalData = buildDecalData(body, gender, bodyType, cfg, team);
    if (finalHairMesh && eyeMesh && eyeMesh.isSkinnedMesh && finalHairMesh.isSkinnedMesh) {
      const kitProxy = mergedKit ? { geometry: mergedKit, material: { color: { r: 1, g: 1, b: 1, a: 1 } } } : null;
      const face = mergedFaceGeometry(body, finalHairMesh, eyeMesh, kitProxy, decalData, cfg.shirt ?? 0xe8352f);
      if (face) {
        const faceMat = new THREE.MeshStandardMaterial({
          map: face.atlas.tex, vertexColors: true, color: 0xffffff,
          roughness: face.kitIncluded ? 0.70 : 0.66, metalness: 0.01,
          side: body.material?.side ?? finalHairMesh.material?.side ?? THREE.DoubleSide,
        });
        if (face.decalIncluded) {
          const decalTex = decalData.tex;
          faceMat.onBeforeCompile = (shader) => {
            shader.uniforms.uDecalMap = { value: decalTex };
            shader.vertexShader = 'attribute vec2 aDecalUv;\nvarying vec2 vDecalUv;\n' + shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n\tvDecalUv = aDecalUv;'
            );
            shader.fragmentShader = 'uniform sampler2D uDecalMap;\nvarying vec2 vDecalUv;\n' + shader.fragmentShader.replace(
              '#include <color_fragment>',
              '#include <color_fragment>\n\tif ( vDecalUv.x >= 0.0 ) {\n\t\tvec4 dec = texture2D( uDecalMap, vDecalUv );\n\t\tif ( dec.a < 0.12 ) discard;\n\t\tdiffuseColor.rgb = mix( diffuseColor.rgb, dec.rgb, dec.a );\n\t}'
            );
          };
          faceMat.customProgramCacheKey = () => 'toloKitDecal';
        }
        const faceMesh = new THREE.SkinnedMesh(face.geo, faceMat);
        faceMesh.name = face.kitIncluded ? 'Kit_all' : 'BodyFace_all';
        if (face.kitIncluded) {
          faceMesh.userData.camisilla = sleeveless;
          faceMesh.userData.shirt = cfg.shirt;
          if (customHairExtra) faceMesh.userData.customHair = customHairStyle;
        }
        faceMesh.castShadow = true;
        faceMesh.receiveShadow = false;
        faceMesh.frustumCulled = false;
        faceMesh.bind(body.skeleton, body.bindMatrix);
        faceMesh.bindMode = body.bindMode || 'attached';
        faceMesh.position.copy(body.position);
        faceMesh.quaternion.copy(body.quaternion);
        faceMesh.scale.copy(body.scale);
        const faceParent = finalHairMesh.parent || bodyParent;
        finalHairMesh.parent?.remove(finalHairMesh);
        eyeMesh.parent?.remove(eyeMesh);
        body.userData = body.userData || {};
        body.userData.armParent = bodyParent;
        bodyParent?.remove(body);
        faceParent.add(faceMesh);
        if (face.kitIncluded) { kitMeshes.jersey = faceMesh; combinedKit = true; }
        if (face.decalIncluded) {
          decalMerged = true;
          // Marcador oculto del lote de decals fusionado en Kit_all.
          const marker = new THREE.SkinnedMesh(
            new THREE.BufferGeometry(),
            new THREE.MeshBasicMaterial({ map: decalData.tex, transparent: true, depthWrite: false })
          );
          marker.name = 'Decals_all';
          marker.visible = false;
          marker.frustumCulled = false;
          marker.bind(body.skeleton, body.bindMatrix);
          marker.bindMode = body.bindMode || 'attached';
          marker.position.copy(body.position);
          marker.quaternion.copy(body.quaternion);
          marker.scale.copy(body.scale);
          faceParent.add(marker);
        }
      }
    }
    if (mergedKit && !combinedKit) {
      const kitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.02, envMapIntensity: 0.55 });
      const mesh = new THREE.SkinnedMesh(mergedKit, kitMat);
      mesh.name = 'Kit_all';
      mesh.userData.camisilla = sleeveless;
      if (customHairExtra) mesh.userData.customHair = customHairStyle;
      mesh.userData.shirt = cfg.shirt;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.bind(body.skeleton, body.bindMatrix);
      mesh.bindMode = body.bindMode || 'attached';
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
      mesh.scale.copy(body.scale);
      (bodyParent || body.parent).add(mesh);
      kitMeshes.jersey = mesh;
    } else if (!mergedKit) {
      const kitMats = {
        jersey: new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: sleeveless ? 0.82 : 0.66, metalness: 0.02, envMapIntensity: sleeveless ? 0.4 : 0.55 }),
        shorts: new THREE.MeshStandardMaterial({ color: cfg.shorts, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.5 }),
        socks: new THREE.MeshStandardMaterial({ color: cfg.socks ?? 0xf4f4f4, roughness: 0.82, metalness: 0, envMapIntensity: 0.4 }),
        boots: new THREE.MeshStandardMaterial({ color: cfg.shoe ?? 0x252a33, roughness: 0.42, metalness: 0.15, envMapIntensity: 0.8 }),
      };
      for (const key of Object.keys(kitGeos)) {
        if (key === 'sleeveless') continue;
        const geo = key === 'jersey' && sleeveless && kitGeos.sleeveless ? kitGeos.sleeveless : kitGeos[key];
        const mesh = new THREE.SkinnedMesh(geo, kitMats[key]);
        mesh.name = `Kit_${key}`;
        mesh.userData.camisilla = key === 'jersey' && sleeveless;
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        mesh.bind(body.skeleton, body.bindMatrix);
        mesh.bindMode = body.bindMode || 'attached';
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
        mesh.scale.copy(body.scale);
        (bodyParent || body.parent).add(mesh);
        kitMeshes[key] = mesh;
      }
    }

    // nombre y escudo pegados al torso (respaldo si no se fusionaron)
    if (!decalMerged && decalData) attachDecals(body.userData?.armParent || body.parent || bodyParent, body, decalData);

    // animaciones
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    const clipNames = [];
    for (const name of [...LOOP_CLIPS, ...ONCE_CLIPS]) {
      const clip = ASSETS.clips[name];
      if (!clip) continue;
      const act = mixer.clipAction(clip);
      act.enabled = true;
      actions[name] = act;
      clipNames.push(name);
    }
    const rig = {
      gender,
      mixer,
      actions,
      clipNames,
      currentAction: null,
      currentName: null,
      oneShotName: null,
      oneShotTimer: 0,
      replayAction: null,
      deadPlayed: false,
      stunPlayed: false,
      hitActive: false,
      swingActive: false,
      lastHitFlash: 0,
      bones: {
        thighR: root.getObjectByName('thigh_r') || null,
        calfR: root.getObjectByName('calf_r') || null,
        footR: root.getObjectByName('foot_r') || null,
        spine: root.getObjectByName('spine_03') || null,
      },
      playLoop(name, fade = 0.14, timeScale = 1) {
        return rigPlay(this, name, { loop: true, fade, timeScale });
      },
      playOnce(name, fade = 0.07, timeScale = 1) {
        if (!actions[name]) return false;
        rigPlay(this, name, { loop: false, fade, timeScale, force: true });
        this.oneShotName = name;
        this.oneShotTimer = actions[name].getClip().duration / Math.max(0.1, timeScale);
        return true;
      },
      playDead(immediate = false, timeScale = 0.9) {
        const act = actions['Death01'];
        if (!act) return false;
        if (this.currentName === 'Death01' && this.currentAction === act) return true;
        rigPlay(this, 'Death01', { loop: false, fade: immediate ? 0 : 0.08, timeScale, force: true });
        this.oneShotName = 'Death01';
        this.oneShotTimer = act.getClip().duration / Math.max(0.1, timeScale);
        if (immediate) {
          act.time = act.getClip().duration;
          act.paused = true;
          this.mixer.update(0);
        }
        return true;
      },
      reset() {
        this.mixer.stopAllAction();
        this.currentAction = null;
        this.currentName = null;
        this.oneShotName = null;
        this.oneShotTimer = 0;
        this.replayAction = null;
        this.deadPlayed = false;
        this.stunPlayed = false;
        this.hitActive = false;
        this.swingActive = false;
        this.lastHitFlash = 0;
        rigPlay(this, 'Idle_Loop', { loop: true, fade: 0, timeScale: 1 });
      },
    };
    rig.reset();

    // sombra de contacto, anillo, estrellas, etiqueta y carga
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.47, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    group.add(shadow);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.59, 24),
      new THREE.MeshBasicMaterial({ color: team.accent, transparent: true, opacity: 0, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.018;
    group.add(ring);

    const stars = new THREE.Group();
    stars.position.y = 1.96;
    stars.visible = false;
    const starMat = new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xffaa00, emissiveIntensity: 2, roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), starMat);
      st.castShadow = false;
      stars.add(st);
    }
    group.add(stars);

    const chargeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    chargeMat.forceSinglePass = true;
    const chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.77, 28, 1, 0, 0.01), chargeMat);
    chargeRing.rotation.x = -Math.PI / 2;
    chargeRing.position.y = 0.025;
    chargeRing.visible = false;
    group.add(chargeRing);

    const tag = makeTagSprite(opts.tag || cfg.name, team.accent === 0xffd23f ? '#ffd23f' : '#38e8ff');
    tag.position.y = 2.36;
    tag.visible = !!opts.showTag;
    group.add(tag);

    const hand = root.getObjectByName('hand_r');
    const itemAnchor = new THREE.Group();
    itemAnchor.name = 'ItemAnchor';
    if (hand) {
      hand.add(itemAnchor);
      itemAnchor.position.set(0, 0.075, 0.02);
    } else {
      bodyGroup.add(itemAnchor);
      itemAnchor.position.set(0.33, 1.05, 0.18);
    }

    const dummyA = new THREE.Object3D();
    const dummyB = new THREE.Object3D();
    group.userData.parts = {
      bodyGroup,
      torso: kitMeshes.jersey,
      head: root.getObjectByName('Head') || dummyA,
      skull: null,
      leftLeg: dummyA, rightLeg: dummyB,
      leftThigh: dummyA, rightThigh: dummyB,
      leftShin: dummyA, rightShin: dummyB,
      leftArm: dummyA, rightArm: dummyB,
      leftUpperArm: dummyA, rightUpperArm: dummyB,
      leftForearm: dummyA, rightForearm: dummyB,
      itemAnchor, shadow, ring, stars, chargeRing, tag,
      rig,
    };
    group.userData.rig = rig;
    group.userData.rigged = true;
    group.userData.team = teamId;
    group.userData.isGK = isGK;
    group.userData.cfg = cfg;
    group.userData.runPhase = Math.random() * Math.PI * 2;
    // Recursos propios del jugador (geometrías únicas, materiales clonados y
    // texturas de decals/tag). Las geometrías base y texturas del GLB son
    // compartidas y NO se deben disponer al reconstruir jugadores.
    const sharedGeos = new Set();
    const sharedTexs = new Set();
    const template = ASSETS.templates[gender];
    if (template) {
      template.traverse((o) => {
        if (o.geometry) sharedGeos.add(o.geometry);
        const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const m of list) if (m.map) sharedTexs.add(m.map);
      });
    }
    const morphSet = ASSETS.morphs[gender]?.[bodyType];
    if (morphSet) {
      if (morphSet.bodyGeo) sharedGeos.add(morphSet.bodyGeo);
      for (const kg of Object.values(morphSet.kitGeos || {})) sharedGeos.add(kg);
    }
    const geos = new Set(), mats = new Set(), texs = new Set();
    group.traverse((o) => {
      if (o.geometry && !sharedGeos.has(o.geometry) && !o.geometry.userData?.sharedKitMerge && !o.geometry.userData?.sharedHairMerge) geos.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of list) {
        mats.add(m);
        if (m.map && !sharedTexs.has(m.map)) texs.add(m.map);
      }
    });
    group.userData.owned = { geometries: [...geos], materials: [...mats], textures: [...texs] };
    return group;
  } catch (e) {
    console.warn('No se pudo construir el personaje 3D:', e);
    return null;
  }
}

export function applyRigKick(rig, kickAnim) {
  if (!rig || kickAnim <= 0) return;
  const t = 1 - kickAnim / 0.26;
  const k = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
  const { thighR, calfR, footR } = rig.bones;
  if (thighR) thighR.quaternion.multiply(_q.setFromAxisAngle(AXIS_X, -1.15 * k));
  if (calfR) calfR.quaternion.multiply(_q.setFromAxisAngle(AXIS_X, 0.65 * k));
  if (footR) footR.quaternion.multiply(_q.setFromAxisAngle(AXIS_X, 0.28 * k));
}
