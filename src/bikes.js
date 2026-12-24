// ============================================================
//  MOTOS 3D, armas y accesorios procedurales
//  Todo construido con geometrías Three.js: cero texturas externas.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBikeInstance, pickBikeModelId } from './bikeModels.js';

const matCache = new Map();

let _shadowMat = null;
function getShadowMat() {
  if (_shadowMat) return _shadowMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.48, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  _shadowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 });
  return _shadowMat;
}

let _glowWarm = null, _glowRed = null, _glowBlue = null, _lightPoolTex = null;
function getGlowMat(kind) {
  const make = (core, mid) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, core);
    g.addColorStop(0.28, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  };
  if (kind === 'red') return (_glowRed ||= make('rgba(255,235,225,1)', 'rgba(255,50,40,0.65)'));
  if (kind === 'blue') return (_glowBlue ||= make('rgba(235,245,255,1)', 'rgba(70,140,255,0.65)'));
  return (_glowWarm ||= make('rgba(255,250,225,1)', 'rgba(255,226,150,0.55)'));
}

function getLightPoolMat() {
  if (!_lightPoolTex) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 48, 2, 64, 110, 128);
    g.addColorStop(0, 'rgba(255,244,205,0.62)');
    g.addColorStop(0.45, 'rgba(255,228,160,0.24)');
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    _lightPoolTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.MeshBasicMaterial({
    map: _lightPoolTex, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  m.forceSinglePass = true;
  return m;
}
function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (opts.unique) return new THREE.MeshStandardMaterial({ color, ...opts });
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, ...opts });
  matCache.set(key, m);
  return m;
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

function tube(points, radius, material, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 10, radius, radial, false), material);
}

function makeWheel(radius = 0.34, width = 0.14, accent = 0xffd23f) {
  const g = new THREE.Group();
  const tireMat = mat(0x111318, { roughness: 0.9 });
  const rimMat = mat(0xc7ccd6, { roughness: 0.2, metalness: 0.9, envMapIntensity: 1.25 });
  const accentMat = mat(accent, { roughness: 0.36, metalness: 0.28, envMapIntensity: 1.0 });
  const tire = mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  g.add(tire);
  const rim = mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width * 1.05, 16), rimMat);
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  const hub = mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width * 1.2, 10), accentMat);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  for (let i = 0; i < 5; i++) {
    const spoke = mesh(new THREE.BoxGeometry(width * 0.8, radius * 1.05, 0.035), rimMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    g.add(spoke);
  }
  // dibujo del caucho
  const tread = mesh(new THREE.TorusGeometry(radius, width * 0.5, 6, 20), tireMat);
  tread.rotation.y = Math.PI / 2;
  g.add(tread);
  return g;
}

function makeProceduralBike(cfg, opts = {}) {
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);

  const style = cfg.bikeStyle || 'sport';
  const bodyColor = opts.color ?? cfg.bikeColor ?? 0xe8352f;
  const accent = opts.accent ?? cfg.bikeAccent ?? 0xffd23f;
  // Pintura automotriz con barniz (clearcoat) y cromados con reflejos del entorno
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor, roughness: 0.26, metalness: 0.32,
    clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.25,
  });
  const accentMat = mat(accent, { roughness: 0.32, metalness: 0.42, envMapIntensity: 1.25, unique: true });
  const darkMat = mat(0x1c2028, { roughness: 0.62, metalness: 0.5, envMapIntensity: 0.8 });
  const metalMat = mat(0xc5ccd6, { roughness: 0.18, metalness: 0.94, envMapIntensity: 1.45 });
  const engineMat = mat(0x3d424d, { roughness: 0.46, metalness: 0.68, envMapIntensity: 0.95 });
  const seatMat = mat(0x14151a, { roughness: 0.82, envMapIntensity: 0.35 });
  const glassMat = mat(0x8fd6ff, { roughness: 0.06, transparent: true, opacity: 0.32, metalness: 0.15, envMapIntensity: 1.2 });

  const long = style === 'cruiser' ? 1.12 : style === 'touring' ? 1.08 : 1.0;
  const wheelR = style === 'cruiser' ? 0.33 : 0.34;
  const wheelRR = makeWheel(wheelR, 0.16, accent);
  wheelRR.position.set(0, wheelR, 0.74 * long);
  lean.add(wheelRR);
  const wheelF = makeWheel(0.34, 0.13, accent);
  wheelF.position.set(0, 0.34, -0.76 * long);
  lean.add(wheelF);

  // chasis y motor
  const engine = mesh(new THREE.BoxGeometry(0.36, 0.38, 0.46), engineMat, 0, 0.53, 0.02);
  lean.add(engine);
  for (let i = 0; i < 4; i++) {
    lean.add(mesh(new THREE.BoxGeometry(0.4, 0.032, 0.36), metalMat, 0, 0.43 + i * 0.075, 0.02));
  }
  const spine = mesh(new THREE.BoxGeometry(0.12, 0.11, 1.25 * long), darkMat, 0, 0.68, 0);
  lean.add(spine);

  // tanque
  const tank = mesh(new THREE.SphereGeometry(0.3, 16, 12), bodyMat, 0, 0.88, -0.12 * long);
  tank.scale.set(0.85, 0.62, 1.34 * (style === 'cruiser' ? 1.05 : 1));
  lean.add(tank);
  const tankCap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), metalMat, 0.12, 1.06, -0.16);
  lean.add(tankCap);

  // asiento
  const seat = mesh(new THREE.BoxGeometry(0.32, 0.1, 0.62), seatMat, 0, 0.925, 0.36 * long);
  seat.geometry.translate(0, 0, 0);
  lean.add(seat);
  const tail = mesh(new THREE.SphereGeometry(0.18, 12, 8), bodyMat, 0, 0.88, 0.68 * long);
  tail.scale.set(0.9, 0.55, 1.25);
  lean.add(tail);

  // carenado delantero / farol
  if (style === 'sport' || style === 'touring') {
    const fair = mesh(new THREE.SphereGeometry(0.29, 14, 10), bodyMat, 0, 0.86, -0.56 * long);
    fair.scale.set(0.95, 0.82, 1.25);
    lean.add(fair);
    const screen = mesh(new THREE.BoxGeometry(0.32, style === 'touring' ? 0.34 : 0.2, 0.03), glassMat, 0, style === 'touring' ? 1.18 : 1.1, -0.66 * long);
    screen.rotation.x = -0.55;
    lean.add(screen);
    const headlight = mesh(new THREE.BoxGeometry(0.24, 0.12, 0.05), mat(0xfff1bb, { emissive: 0xffe28a, emissiveIntensity: 2.4, roughness: 0.2 }), 0, 0.86, -0.78 * long);
    lean.add(headlight);
  } else {
    // cruiser: farol redondo y horquilla larga
    const headlight = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 16), metalMat, 0, 0.88, -0.78 * long);
    headlight.rotation.x = Math.PI / 2;
    lean.add(headlight);
    const lens = mesh(new THREE.CircleGeometry(0.125, 16), mat(0xfff3c4, { emissive: 0xffe08a, emissiveIntensity: 2.5, roughness: 0.2 }), 0, 0.88, -0.866 * long);
    lens.rotation.y = Math.PI;
    lean.add(lens);
  }

  // horquilla delantera y manubrio
  for (const sx of [-1, 1]) {
    const fork = mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.9, 8), metalMat, sx * 0.13, 0.68, -0.68 * long);
    fork.rotation.x = 0.3;
    lean.add(fork);
    const bar = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8), darkMat, sx * 0.31, 1.09, -0.51 * long);
    bar.rotation.z = Math.PI / 2;
    bar.rotation.y = sx * -0.22;
    lean.add(bar);
    const grip = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), seatMat, sx * 0.44, 1.1, -0.46 * long);
    grip.rotation.z = Math.PI / 2;
    lean.add(grip);
    const mirrorStem = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), metalMat, sx * 0.38, 1.2, -0.54 * long);
    mirrorStem.rotation.z = sx * -0.35;
    lean.add(mirrorStem);
    const mirror = mesh(new THREE.BoxGeometry(0.13, 0.075, 0.025), darkMat, sx * 0.45, 1.3, -0.55 * long);
    mirror.rotation.y = sx * 0.25;
    lean.add(mirror);
  }
  const crossbar = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.58, 8), darkMat, 0, 1.09, -0.52 * long);
  crossbar.rotation.z = Math.PI / 2;
  lean.add(crossbar);

  // escape cromado + llama de nitro
  const exhaust = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.95, 10), metalMat, 0.25, 0.46, 0.45 * long);
  exhaust.rotation.x = Math.PI / 2;
  lean.add(exhaust);
  const tip = mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.14, 10), darkMat, 0.25, 0.46, 0.95 * long);
  tip.rotation.x = Math.PI / 2;
  lean.add(tip);
  const flame = mesh(new THREE.ConeGeometry(0.1, 0.7, 8), new THREE.MeshBasicMaterial({
    color: 0x66d9ff, transparent: true, opacity: 0.86, depthWrite: false, blending: THREE.AdditiveBlending,
  }), 0.25, 0.46, 1.33 * long);
  flame.rotation.x = Math.PI / 2;
  flame.visible = false;
  lean.add(flame);

  // guardabarros y luces traseras
  const rearFender = mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 14, Math.PI * 0.8), bodyMat, 0, wheelR, 0.74 * long);
  rearFender.rotation.y = Math.PI / 2;
  rearFender.rotation.z = 0.2;
  lean.add(rearFender);
  const tailLight = mesh(new THREE.BoxGeometry(0.16, 0.07, 0.04), mat(0xff2b2b, { emissive: 0xff1a1a, emissiveIntensity: 2.2, roughness: 0.3 }), 0, 0.86, 0.87 * long);
  lean.add(tailLight);

  // halos de farol y luz trasera
  const headGlow = new THREE.Sprite(getGlowMat('warm'));
  headGlow.position.set(0, 0.88, -0.9 * long);
  headGlow.scale.set(1.12, 1.12, 1);
  headGlow.visible = false;
  lean.add(headGlow);
  const tailGlow = new THREE.Sprite(getGlowMat('red'));
  tailGlow.position.set(0, 0.86, 0.98 * long);
  tailGlow.scale.set(0.58, 0.58, 1);
  tailGlow.visible = false;
  lean.add(tailGlow);

  // haz de luz delantero y charco de luz en el piso (ruta nocturna)
  const beam = mesh(
    new THREE.ConeGeometry(2.35, 9.5, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffeec2, transparent: true, opacity: 0.075, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    0, 0.78, -4.75 * long - 0.3
  );
  beam.rotation.x = Math.PI / 2;
  beam.visible = false;
  beam.material.forceSinglePass = true;
  lean.add(beam);
  const lightPool = mesh(new THREE.PlaneGeometry(5.2, 10.5), getLightPoolMat(), 0, 0.035, -4.6 * long);
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.visible = false;
  root.add(lightPool);

  // alforjas / estilo touring
  if (style === 'touring') {
    for (const sx of [-1, 1]) {
      const bag = mesh(new THREE.BoxGeometry(0.16, 0.34, 0.46), mat(0x2b2018, { roughness: 0.82, unique: true }), sx * 0.36, 0.63, 0.55 * long);
      lean.add(bag);
      const strap = mesh(new THREE.BoxGeometry(0.17, 0.035, 0.3), accentMat, sx * 0.36, 0.72, 0.55 * long);
      lean.add(strap);
    }
  } else if (style === 'cruiser') {
    // alforjas pequeñas de cuero y parabrisas bajo
    for (const sx of [-1, 1]) {
      const bag = mesh(new THREE.BoxGeometry(0.13, 0.24, 0.34), mat(0x3a281b, { roughness: 0.9, unique: true }), sx * 0.33, 0.61, 0.63 * long);
      lean.add(bag);
    }
  } else {
    // sport: quilla aerodinámica y número
    const belly = mesh(new THREE.BoxGeometry(0.28, 0.14, 0.62), accentMat, 0, 0.39, -0.1 * long);
    lean.add(belly);
  }

  // número lateral en el carenado
  for (const sx of [-1, 1]) {
    const plate = mesh(new THREE.CircleGeometry(0.13, 16), mat(0xf4f4f4, { roughness: 0.5 }), sx * 0.265, 0.86, -0.32 * long);
    plate.rotation.y = sx * Math.PI / 2;
    lean.add(plate);
  }

  // sombra suave de contacto (se dibuja en un lote instanciado global)
  const shadow = mesh(new THREE.PlaneGeometry(1.85, 2.85), getShadowMat(), 0, 0.016, 0.02);
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = false;
  root.add(shadow);

  // Luz neón bajo la moto (apagada salvo que el jugador elija un color)
  const underglow = mesh(getUnderglowGeo(), new THREE.MeshBasicMaterial({
    map: getUnderglowTex(), color: 0x38e8ff, transparent: true, opacity: 0.6, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }), 0, 0.03, 0.06);
  underglow.rotation.x = -Math.PI / 2;
  underglow.visible = false;
  root.add(underglow);

  root.userData.bike = {
    underglow,
    lean, wheelF, wheelR: wheelRR, flame, bodyMat, accentMat, style, shadow,
    long, headlight: null, headGlow, tailGlow, beam, lightPool,
    modelId: 'procedural',
    fit: {
      seatY: 0.92, seatZ: 0.25,
      grips: {
        left: new THREE.Vector3(-0.44, 1.1, -0.46),
        right: new THREE.Vector3(0.44, 1.1, -0.46),
      },
    },
  };
  return root;
}

// Moto con modelo GLB (Poly Pizza CC BY 4.0). Si los modelos aún no están
// cargados o fallaron, usa la moto procedural original como respaldo.
export function makeBike(cfg, opts = {}) {
  const color = opts.color ?? cfg.bikeColor ?? 0xe8352f;
  const accent = opts.accent ?? cfg.bikeAccent ?? 0xffd23f;
  const modelId = pickBikeModelId(cfg, opts);
  const inst = createBikeInstance(modelId, color, accent);
  if (!inst) return makeProceduralBike(cfg, opts);

  const style = cfg.bikeStyle || 'sport';
  const def = inst.def;
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);
  lean.add(inst.root);

  // Grupos de rueda (referencias para el giro/animación del juego)
  const wheelF = new THREE.Group();
  wheelF.position.set(0, def.wheelF.y, def.wheelF.z);
  lean.add(wheelF);
  const wheelR = new THREE.Group();
  wheelR.position.set(0, def.wheelR.y, def.wheelR.z);
  lean.add(wheelR);

  // Llama de nitro en el escape
  const flame = mesh(
    new THREE.ConeGeometry(0.085, 0.58, 8),
    new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.86, depthWrite: false, blending: THREE.AdditiveBlending }),
    def.exhaust.x, def.exhaust.y, def.exhaust.z + 0.18
  );
  flame.rotation.x = Math.PI / 2;
  flame.visible = false;
  lean.add(flame);

  // Halos de farol y luz trasera
  const headGlow = new THREE.Sprite(getGlowMat('warm'));
  headGlow.position.set(0, def.head.y, def.head.z);
  headGlow.scale.set(0.96, 0.96, 1);
  headGlow.visible = false;
  lean.add(headGlow);
  const tailGlow = new THREE.Sprite(getGlowMat('red'));
  tailGlow.position.set(0, def.tail.y, def.tail.z);
  tailGlow.scale.set(0.5, 0.5, 1);
  tailGlow.visible = false;
  lean.add(tailGlow);

  // Haz delantero nocturno y charco de luz
  const beam = mesh(
    new THREE.ConeGeometry(2.25, 9.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffeec2, transparent: true, opacity: 0.075, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    0, def.head.y - 0.04, def.head.z - 4.15
  );
  beam.rotation.x = Math.PI / 2;
  beam.visible = false;
  beam.material.forceSinglePass = true;
  lean.add(beam);
  const lightPool = mesh(new THREE.PlaneGeometry(5.0, 10.0), getLightPoolMat(), 0, 0.035, def.head.z - 3.85);
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.visible = false;
  root.add(lightPool);

  // Sombra suave de contacto (lote instanciado global)
  const shadow = mesh(new THREE.PlaneGeometry(1.55, 2.75), getShadowMat(), 0, 0.016, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = false;
  root.add(shadow);

  // Luz neón bajo la moto GLB (apagada salvo que el jugador elija un color)
  const underglow = mesh(getUnderglowGeo(), new THREE.MeshBasicMaterial({
    map: getUnderglowTex(), color: 0x38e8ff, transparent: true, opacity: 0.6, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }), 0, 0.03, 0.02);
  underglow.rotation.x = -Math.PI / 2;
  underglow.visible = false;
  root.add(underglow);

  root.userData.bike = {
    underglow,
    lean, wheelF, wheelR, flame,
    bodyMat: inst.bodyMat, accentMat: inst.accentMat,
    paintMats: inst.paintMats, accentMats: inst.accentMats, mergedMat: inst.mergedMat || null,
    style, shadow, long: 1, headlight: null, headGlow, tailGlow, beam, lightPool,
    modelId: inst.modelId, fit: inst.fit, topY: 1.32, rearZ: def.tail.z,
  };
  return root;
}

export function paintBike(bikeRoot, color, accent) {
  const b = bikeRoot?.userData?.bike;
  if (!b) return;
  const paints = b.paintMats || (b.bodyMat ? [b.bodyMat] : []);
  for (const m of paints) {
    if (!m) continue;
    if (m.userData?.tintUniform) m.userData.tintUniform.value.set(color);
    m.color.set(color);
  }
  const accents = b.accentMats || (b.accentMat ? [b.accentMat] : []);
  for (const m of accents) if (m) m.color.set(accent);
  if (b.bodyMat) b.bodyMat.color.set(color);
  if (b.accentMat) b.accentMat.color.set(accent);
  // Moto fusionada en una sola malla: pintura/acento por uniforms del shader.
  const bp = b.mergedMat?.userData?.bikePaint;
  if (bp) { bp.paint.set(color); bp.accent.set(accent); }
}

// ------------------------------------------------------------
//  Armas y objetos coleccionables (modelos 3D simples)
// ------------------------------------------------------------
// Fusiona las mallas directas de un grupo por material (deja intactas las
// piezas marcadas con skip, p. ej. balizas animadas).
function mergeDirectMeshesByMaterial(root, skipFn = null) {
  const buckets = new Map();
  let meshCount = 0;
  for (const ch of root.children) {
    if (!ch.isMesh || ch.isInstancedMesh || Array.isArray(ch.material) || !ch.geometry) continue;
    if (skipFn && skipFn(ch)) continue;
    if (ch.userData?.noMerge) continue;
    meshCount++;
    const key = ch.material.uuid + '|' + (ch.castShadow ? '1' : '0');
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { material: ch.material, castShadow: ch.castShadow, list: [] });
    b.list.push(ch);
  }
  if (meshCount <= buckets.size) return;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    let cast = false;
    for (const m of b.list) {
      m.updateMatrix();
      const src = m.geometry;
      const geo = src.index ? src.toNonIndexed() : src.clone();
      geo.applyMatrix4(m.matrix);
      for (const k of Object.keys(geo.attributes)) {
        if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
      }
      if (!geo.attributes.normal) geo.computeVertexNormals();
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.morphAttributes = {};
      geos.push(geo);
      cast = cast || !!m.castShadow;
    }
    let merged = mergeGeometries(geos, false);
    if (!merged) { for (const g of geos) g.dispose(); continue; }
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = cast;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
    for (const old of b.list) root.remove(old);
    root.add(mesh);
  }
}

let _weaponMatteMat = null, _weaponMetalMat = null, _weaponBasicMat = null;

// Fusiona todas las piezas MeshBasic sin textura (LEDs, brillos opacos) de un
// arma en 1 sola malla con color por vértice, compartida entre armas.
function mergeWeaponBasic(root) {
  const list = [];
  let cast = false;
  for (const ch of root.children) {
    if (!ch.isMesh || ch.isInstancedMesh || Array.isArray(ch.material) || !ch.geometry) continue;
    const m = ch.material;
    if (!m || !m.isMeshBasicMaterial) continue;
    if (m.map || m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.vertexColors) continue;
    if (m.polygonOffset || m.blending !== THREE.NormalBlending || m.side !== THREE.FrontSide) continue;
    if (ch.userData?.noMerge) continue;
    list.push(ch);
    cast = cast || !!m.castShadow;
  }
  if (list.length < 2) return;
  const geos = [];
  for (const m of list) {
    m.updateMatrix();
    const src = m.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = m.material.color || new THREE.Color(0xffffff);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.morphAttributes = {};
    geos.push(g);
  }
  const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
  if (!merged) { for (const g of geos) g.dispose(); return; }
  for (const g of geos) if (g !== merged) g.dispose();
  if (!_weaponBasicMat) _weaponBasicMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(merged, _weaponBasicMat);
  mesh.castShadow = cast;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  for (const old of list) root.remove(old);
  root.add(mesh);
}

// Fusiona todas las piezas opacas sin textura de un arma en 1 malla con
// colores por vértice (perfil dominante metal/mate), preservando texturas,
// transparencias y emisivos. Reduce pickups y armas en mano a 1 draw opaco.
function mergeWeaponOpaque(root) {
  const list = [];
  let metalVerts = 0, matteVerts = 0, cast = false;
  for (const ch of root.children) {
    if (!ch.isMesh || ch.isInstancedMesh || Array.isArray(ch.material) || !ch.geometry) continue;
    const m = ch.material;
    if (!m || m.map || m.transparent || m.isMeshBasicMaterial || m.isMeshPhysicalMaterial) continue;
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.001) continue;
    if (ch.userData?.noMerge) continue;
    const n = ch.geometry.attributes?.position?.count || 0;
    if ((m.metalness ?? 0) >= 0.45) metalVerts += n; else matteVerts += n;
    list.push(ch);
  }
  if (list.length < 2) return;
  const kind = metalVerts > matteVerts ? 'metal' : 'matte';
  const geos = [];
  for (const m of list) {
    m.updateMatrix();
    const src = m.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = m.material.color || new THREE.Color(0xffffff);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.morphAttributes = {};
    geos.push(g);
    cast = cast || !!m.castShadow;
  }
  const merged = mergeGeometries(geos, false);
  if (!merged) { for (const g of geos) g.dispose(); return; }
  for (const g of geos) g.dispose();
  if (kind === 'metal') {
    if (!_weaponMetalMat) _weaponMetalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.68, envMapIntensity: 1.1 });
  } else if (!_weaponMatteMat) {
    _weaponMatteMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.2, envMapIntensity: 0.7 });
  }
  const mesh = new THREE.Mesh(merged, kind === 'metal' ? _weaponMetalMat : _weaponMatteMat);
  mesh.castShadow = cast;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  for (const old of list) root.remove(old);
  root.add(mesh);
}

const _weaponTemplateCache = new Map();

export function makeWeaponModel(type) {
  const cached = _weaponTemplateCache.get(type);
  if (cached) return cached.clone(true);
  const g = new THREE.Group();
  const metal = mat(0xb9c1cc, { roughness: 0.32, metalness: 0.75 });
  const dark = mat(0x242830, { roughness: 0.7, metalness: 0.3 });
  const wood = mat(0x7a4a24, { roughness: 0.82 });
  const accent = mat(0xffd23f, { roughness: 0.45, metalness: 0.25 });
  switch (type) {
    case 'palo': {
      const stick = mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.15, 10), wood, 0, 0.55, 0);
      g.add(stick);
      g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), dark, 0, 0.08, 0));
      g.add(mesh(new THREE.TorusGeometry(0.064, 0.018, 6, 12), accent, 0, 0.95, 0));
      g.rotation.z = 0.12;
      break;
    }
    case 'cadena': {
      for (let i = 0; i < 5; i++) {
        const link = mesh(new THREE.TorusGeometry(0.095, 0.028, 6, 10), metal, 0, 0.14 + i * 0.15, 0);
        link.rotation.y = i % 2 ? Math.PI / 2 : 0;
        link.scale.y = 1.25;
        g.add(link);
      }
      g.rotation.z = -0.1;
      break;
    }
    case 'martillo': {
      g.add(mesh(new THREE.CylinderGeometry(0.038, 0.05, 0.95, 8), wood, 0, 0.4, 0));
      const head = mesh(new THREE.BoxGeometry(0.34, 0.16, 0.16), metal, 0, 0.88, 0);
      g.add(head);
      g.add(mesh(new THREE.BoxGeometry(0.06, 0.18, 0.18), accent, 0.18, 0.88, 0));
      g.rotation.z = -0.18;
      break;
    }
    case 'casco': {
      const dome = mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x4f8cff, { roughness: 0.35, metalness: 0.3 }), 0, 0.44, 0);
      g.add(dome);
      const rim = mesh(new THREE.TorusGeometry(0.205, 0.022, 6, 18), accent, 0, 0.44, 0);
      rim.rotation.x = Math.PI / 2;
      g.add(rim);
      const visor = mesh(new THREE.BoxGeometry(0.32, 0.091, 0.06), mat(0x10131a, { roughness: 0.2 }), 0, 0.45, -0.19);
      g.add(visor);
      const strap = mesh(new THREE.BoxGeometry(0.36, 0.03, 0.04), dark, 0, 0.42, 0.03);
      g.add(strap);
      break;
    }
    case 'chancla': {
      const sole = mesh(new THREE.BoxGeometry(0.16, 0.045, 0.4), mat(0xd9a45b, { roughness: 0.85 }), 0, 0.16, 0);
      g.add(sole);
      const strap = mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 12, Math.PI), mat(0xff5b6e, { roughness: 0.75 }), 0, 0.19, -0.06);
      strap.rotation.x = Math.PI / 2;
      strap.rotation.z = 0;
      g.add(strap);
      g.rotation.z = 0.25;
      break;
    }
    case 'pepino': {
      const cuke = mesh(new THREE.CapsuleGeometry(0.095, 0.36, 5, 10), mat(0x3f8f3a, { roughness: 0.55 }), 0, 0.42, 0);
      g.add(cuke);
      for (let i = 0; i < 6; i++) {
        const bump = mesh(new THREE.SphereGeometry(0.036, 6, 5), mat(0x65b85b, { roughness: 0.6 }), Math.sin(i * 1.7) * 0.085, 0.24 + i * 0.07, Math.cos(i * 1.7) * 0.085);
        g.add(bump);
      }
      g.add(mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.08, 6), mat(0x25401d), 0, 0.66, 0));
      g.rotation.z = 0.12;
      break;
    }
    case 'bocina': {
      const horn = mesh(new THREE.CylinderGeometry(0.075, 0.17, 0.36, 14, 1, true), mat(0xffd23f, { roughness: 0.35, metalness: 0.35 }), 0, 0.46, 0);
      horn.rotation.x = Math.PI / 2;
      g.add(horn);
      const bell = mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 18), accent, 0, 0.46, -0.17);
      g.add(bell);
      g.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(0xe8352f, { roughness: 0.4 }), 0, 0.46, 0.19));
      g.add(mesh(new THREE.BoxGeometry(0.08, 0.14, 0.09), dark, 0, 0.32, 0.12));
      break;
    }
    case 'pavo': {
      const meat = mesh(new THREE.SphereGeometry(0.2, 12, 9), mat(0xa85f2b, { roughness: 0.75 }), 0, 0.54, 0);
      meat.scale.set(1.1, 0.9, 0.72);
      g.add(meat);
      const bone = mesh(new THREE.CylinderGeometry(0.035, 0.048, 0.38, 8), mat(0xf1e2c8, { roughness: 0.6 }), 0.07, 0.31, 0);
      bone.rotation.z = -0.55;
      g.add(bone);
      g.add(mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0xf1e2c8), 0.17, 0.2, 0));
      g.rotation.z = 0.15;
      break;
    }
    case 'extintor': {
      const red = mat(0xd8342b, { roughness: 0.38, metalness: 0.35, envMapIntensity: 1.0 });
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.48, 14), red, 0, 0.34, 0));
      g.add(mesh(new THREE.SphereGeometry(0.12, 12, 8), red, 0, 0.58, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 8), metal, 0, 0.69, 0));
      const hose = mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 12, Math.PI * 1.3), dark, 0.12, 0.52, 0);
      hose.rotation.z = -0.5;
      g.add(hose);
      const gauge = mesh(new THREE.CircleGeometry(0.055, 12), accent, 0, 0.42, -0.132);
      gauge.rotation.y = Math.PI;
      g.add(gauge);
      g.add(mesh(new THREE.BoxGeometry(0.1, 0.035, 0.05), accent, 0, 0.74, 0));
      g.rotation.z = -0.12;
      break;
    }
    case 'silla': {
      const steel = mat(0xc7ccd6, { roughness: 0.25, metalness: 0.85 });
      const seatMat = mat(0x8b1e1e, { roughness: 0.7 });
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), seatMat, 0, 0.5, 0));
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.08), seatMat, 0, 0.78, 0.17));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 6), steel, sx * 0.17, 0.25, sz * 0.17);
        g.add(leg);
      }
      g.add(mesh(new THREE.BoxGeometry(0.36, 0.03, 0.36), steel, 0, 0.14, 0));
      g.rotation.z = 0.18;
      break;
    }
    case 'taser': {
      const body = mat(0xf4c21c, { roughness: 0.45, metalness: 0.2 });
      g.add(mesh(new THREE.BoxGeometry(0.16, 0.26, 0.18), body, 0, 0.35, 0));
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), dark, 0, 0.17, 0));
      g.add(mesh(new THREE.BoxGeometry(0.1, 0.06, 0.09), dark, 0, 0.37, -0.13));
      for (const sx of [-1, 1]) {
        const prong = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), metal, sx * 0.04, 0.38, -0.22);
        prong.rotation.x = Math.PI / 2;
        g.add(prong);
        g.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), new THREE.MeshBasicMaterial({ color: 0x66e5ff }), sx * 0.04, 0.38, -0.29));
      }
      g.rotation.z = -0.15;
      break;
    }
    case 'mortadela': {
      const ham = mat(0xd97889, { roughness: 0.55 });
      const body = mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.62, 14), ham, 0, 0.44, 0);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      for (const sz of [-0.33, 0.33]) {
        g.add(mesh(new THREE.TorusGeometry(0.085, 0.02, 6, 12), mat(0xf4e4d4, { roughness: 0.75 }), 0, 0.44, sz));
      }
      g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5), metal, 0, 0.25, 0.44));
      g.rotation.x = 0.2;
      break;
    }
    case 'ladrillo': {
      const brick = mat(0xa9432d, { roughness: 0.9 });
      g.add(mesh(new THREE.BoxGeometry(0.28, 0.18, 0.5), brick, 0, 0.42, 0));
      for (const sx of [-0.045, 0.045]) {
        g.add(mesh(new THREE.BoxGeometry(0.055, 0.2, 0.075), dark, sx, 0.42, -0.06));
        g.add(mesh(new THREE.BoxGeometry(0.055, 0.2, 0.075), dark, sx, 0.42, 0.14));
      }
      g.rotation.z = 0.25;
      break;
    }
    case 'pescado': {
      const fishMat = mat(0x7fa9c9, { roughness: 0.35, metalness: 0.25 });
      const body = mesh(new THREE.SphereGeometry(0.16, 12, 9), fishMat, 0, 0.46, 0);
      body.scale.set(0.8, 0.72, 1.9);
      g.add(body);
      const tail = mesh(new THREE.ConeGeometry(0.13, 0.24, 3), fishMat, 0, 0.46, 0.36);
      tail.rotation.x = Math.PI / 2;
      tail.rotation.y = Math.PI / 6;
      g.add(tail);
      g.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), dark, 0.09, 0.52, -0.16));
      const fin = mesh(new THREE.ConeGeometry(0.05, 0.14, 4), fishMat, 0, 0.62, -0.02);
      fin.rotation.z = 0.3;
      g.add(fin);
      g.rotation.x = -0.25;
      break;
    }
    case 'sarten': {
      const iron = mat(0x23262d, { roughness: 0.42, metalness: 0.7 });
      const pan = mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.065, 18), iron, 0, 0.46, -0.08);
      pan.rotation.x = 0.35;
      g.add(pan);
      const handle = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 8), wood, 0, 0.3, 0.55);
      handle.rotation.x = -0.55;
      g.add(handle);
      const eggWhite = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.018, 16), mat(0xf7f3e6, { roughness: 0.45 }), 0, 0.5, -0.08);
      eggWhite.rotation.x = 0.35;
      g.add(eggWhite);
      g.add(mesh(new THREE.SphereGeometry(0.065, 10, 7), mat(0xffc928, { roughness: 0.4 }), 0.02, 0.54, -0.12));
      g.rotation.z = 0.12;
      break;
    }
    case 'manguera': {
      const green = mat(0x2e8b57, { roughness: 0.6 });
      const coil = mesh(new THREE.TorusGeometry(0.23, 0.055, 7, 16, Math.PI * 1.45), green, 0, 0.38, 0);
      coil.rotation.y = Math.PI / 2;
      coil.rotation.z = 0.4;
      g.add(coil);
      const nozzle = mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.24, 8), metal, 0.02, 0.64, 0.28);
      nozzle.rotation.x = 0.9;
      g.add(nozzle);
      const nozzleRing = mesh(new THREE.TorusGeometry(0.06, 0.014, 5, 10), accent, 0.02, 0.72, 0.36);
      nozzleRing.rotation.x = 0.9;
      g.add(nozzleRing);
      break;
    }
    case 'rastrillo': {
      g.add(mesh(new THREE.CylinderGeometry(0.028, 0.036, 1.15, 8), wood, 0, 0.58, 0));
      const head = mesh(new THREE.BoxGeometry(0.46, 0.07, 0.09), metal, 0, 1.15, 0);
      g.add(head);
      for (let i = 0; i < 6; i++) {
        const tooth = mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.2, 5), metal, -0.2 + i * 0.08, 1.26, 0);
        g.add(tooth);
      }
      g.rotation.z = 0.16;
      break;
    }
    case 'bolillo': {
      const bread = mat(0xd7a354, { roughness: 0.85 });
      const loaf = mesh(new THREE.CapsuleGeometry(0.085, 0.62, 5, 10), bread, 0, 0.48, 0);
      loaf.scale.set(1, 1, 0.78);
      g.add(loaf);
      for (let i = 0; i < 3; i++) {
        const slash = mesh(new THREE.BoxGeometry(0.17, 0.018, 0.03), mat(0xf0cf8a, { roughness: 0.8 }), 0, 0.44 + i * 0.14, -0.07);
        slash.rotation.z = 0.35;
        g.add(slash);
      }
      g.rotation.z = -0.2;
      break;
    }
    case 'globo': {
      const balloon = mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshPhysicalMaterial({
        color: 0x3aa8ff, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.78,
        clearcoat: 1, clearcoatRoughness: 0.08,
      }), 0, 0.48, 0);
      balloon.scale.set(1.0, 1.12, 0.92);
      g.add(balloon);
      const knot = mesh(new THREE.ConeGeometry(0.06, 0.11, 6), mat(0x2c86d8, { roughness: 0.4 }), 0, 0.22, 0);
      knot.rotation.x = Math.PI;
      g.add(knot);
      g.rotation.z = 0.1;
      break;
    }
    case 'bomba': {
      g.add(mesh(new THREE.SphereGeometry(0.2, 14, 10), mat(0x20242c, { roughness: 0.38, metalness: 0.45 }), 0, 0.42, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 8), dark, 0, 0.64, 0));
      const fuse = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 5), mat(0xcdb07a, { roughness: 0.9 }), 0.04, 0.75, 0);
      fuse.rotation.z = -0.45;
      g.add(fuse);
      g.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0.1, 0.82, 0));
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.03, 0.03), accent, 0, 0.48, 0));
      break;
    }
    case 'platano': {
      const yellow = mat(0xffd23f, { roughness: 0.58 });
      const peel = mesh(new THREE.TorusGeometry(0.24, 0.055, 7, 14, Math.PI * 1.1), yellow, 0, 0.42, 0);
      peel.rotation.x = Math.PI / 2;
      peel.rotation.z = 0.5;
      g.add(peel);
      const stem = mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.12, 6), mat(0x5a4a22, { roughness: 0.8 }), 0.2, 0.46, 0.2);
      stem.rotation.z = -0.6;
      g.add(stem);
      g.rotation.z = 0.2;
      break;
    }
    case 'cruceta': {
      const steel = mat(0xb8c2d0, { roughness: 0.28, metalness: 0.88 });
      const steelDark = mat(0x4d5663, { roughness: 0.4, metalness: 0.78 });
      g.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 14), steelDark, 0, 0.46, 0));
      const vbar = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.82, 10), steel, 0, 0.46, 0);
      g.add(vbar);
      const hbar = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.82, 10), steel, 0, 0.46, 0);
      hbar.rotation.z = Math.PI / 2;
      g.add(hbar);
      const ends = [[0, 0.9, 0], [0, 0.02, 0], [0.44, 0.46, 0], [-0.44, 0.46, 0]];
      for (const [ex, ey] of ends) {
        const socket = mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.12, 12), steelDark, ex, ey, 0);
        if (ex !== 0) socket.rotation.z = Math.PI / 2;
        g.add(socket);
        const hole = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8), mat(0x171b22, { roughness: 0.55, metalness: 0.5 }), ex, ey, 0);
        if (ex !== 0) hole.rotation.z = Math.PI / 2;
        g.add(hole);
      }
      const hub = mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 16), accent, 0, 0.46, 0);
      g.add(hub);
      g.rotation.z = 0.22;
      break;
    }
    default: {
      const glove = mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xd9534f, { roughness: 0.8 }), 0, 0.4, 0);
      g.add(glove);
    }
  }
  mergeWeaponOpaque(g);
  mergeWeaponBasic(g);
  mergeDirectMeshesByMaterial(g);
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
  _weaponTemplateCache.set(type, g);
  return g.clone(true);
}

let _pickupFxGeo = null, _pickupFxMat = null;

function paintGeoVertexColor(geo, color, alpha) {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    col[i * 4] = color.r; col[i * 4 + 1] = color.g; col[i * 4 + 2] = color.b; col[i * 4 + 3] = alpha;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return geo;
}

function ensurePickupFxAssets() {
  if (_pickupFxGeo) return;
  // Anillo + haz fusionados en una sola geometría (transformaciones incluidas);
  // el color/alfa por vértice conserva el brillo del anillo y la transparencia del haz.
  const ring = new THREE.RingGeometry(0.55, 0.78, 22).toNonIndexed();
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, 0.04, 0);
  paintGeoVertexColor(ring, new THREE.Color(0xffd23f), 0.72);
  const beam = new THREE.CylinderGeometry(0.22, 0.55, 2.6, 12, 1, true).toNonIndexed();
  beam.translate(0, 1.35, 0);
  paintGeoVertexColor(beam, new THREE.Color(0xffe98a), 0.12);
  _pickupFxGeo = mergeGeometries([ring, beam], false);
  ring.dispose(); beam.dispose();
  _pickupFxMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false,
  });
  _pickupFxMat.forceSinglePass = true;
}

// Anillos y haces de todos los pickups en un solo lote instanciado (1 draw).
export function makePickupFxBatch(maxCount) {
  ensurePickupFxAssets();
  const root = new THREE.Group();
  root.name = 'pickupFx';
  const fx = new THREE.InstancedMesh(_pickupFxGeo, _pickupFxMat, Math.max(1, maxCount));
  fx.frustumCulled = false;
  fx.castShadow = false;
  fx.count = 0;
  fx.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(fx);
  root.userData.fx = fx;
  return root;
}

export function makePickupMesh(type) {
  const g = new THREE.Group();
  const model = makeWeaponModel(type);
  model.scale.setScalar(1.15);
  model.position.y = 0.1;
  // Los modelos individuales quedan en capa 2 (ancla/API); el render los
  // dibuja el lote BatchedMesh por material del juego.
  model.traverse((o) => { if (o.isMesh) o.layers.set(2); });
  g.add(model);
  g.userData.spin = model;
  return g;
}

// ------------------------------------------------------------
//  Autos de tráfico más reales (silueta extruida, vidrios,
//  rines, luces, espejos, placas y variantes: sedán, hatch,
//  camioneta, pickup y taxi). Geometrías y materiales compartidos.
// ------------------------------------------------------------
const CAR_DEFS = {
  sedan: {
    W: 1.82, L: 4.46, wr: 0.33, wz: 1.36,
    prof: [[-2.2, 0.34], [-2.24, 0.62], [-2.08, 0.86], [-1.05, 0.98], [-0.52, 1.42], [0.55, 1.45], [1.2, 1.02], [2.04, 0.92], [2.2, 0.62], [2.12, 0.34]],
  },
  hatch: {
    W: 1.76, L: 4.02, wr: 0.32, wz: 1.24,
    prof: [[-1.98, 0.34], [-2.02, 0.64], [-1.86, 0.86], [-0.98, 0.97], [-0.48, 1.43], [0.95, 1.46], [1.62, 1.05], [1.94, 0.86], [1.98, 0.58], [1.92, 0.34]],
  },
  suv: {
    W: 1.95, L: 4.68, wr: 0.39, wz: 1.38,
    prof: [[-2.28, 0.42], [-2.34, 0.76], [-2.16, 1.02], [-1.08, 1.12], [-0.58, 1.72], [1.15, 1.75], [1.52, 1.24], [2.2, 1.14], [2.33, 0.78], [2.25, 0.42]],
    rails: true,
  },
  pickup: {
    W: 1.94, L: 4.86, wr: 0.38, wz: 1.5,
    prof: [[-2.38, 0.42], [-2.44, 0.78], [-2.26, 1.05], [-1.18, 1.14], [-0.66, 1.72], [0.25, 1.75], [0.42, 1.2], [2.3, 1.16], [2.42, 0.78], [2.34, 0.42]],
    bed: true,
  },
  taxi: {
    W: 1.82, L: 4.48, wr: 0.33, wz: 1.36, taxi: true,
    prof: [[-2.21, 0.34], [-2.25, 0.62], [-2.09, 0.86], [-1.06, 0.98], [-0.52, 1.43], [0.55, 1.46], [1.21, 1.02], [2.05, 0.92], [2.21, 0.62], [2.13, 0.34]],
  },
};

const CAR_CACHE = { geos: {}, mats: {}, template: {} };
const CAR_INKS = [0xf4f5f7, 0xf4f5f7, 0xe2e5ea, 0xc3c9d1, 0x9aa2ad, 0x2f74bd, 0xc93f36, 0x2f8b5a, 0xd98128, 0xe8bc23, 0x3d434e, 0x1f3f8f, 0x7a1f2b, 0x1f8a8a];

function makeRimTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  ctx.fillStyle = '#111419';
  ctx.beginPath(); ctx.arc(cx, cy, S / 2, 0, Math.PI * 2); ctx.fill();
  // llanta metálica con 5 rayos dobles
  const g = ctx.createRadialGradient(cx - 8, cy - 8, 3, cx, cy, S * 0.44);
  g.addColorStop(0, '#f2f5f9');
  g.addColorStop(0.5, '#b8c1cc');
  g.addColorStop(0.85, '#7b8592');
  g.addColorStop(1, '#454d58');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.43, 0, Math.PI * 2); ctx.fill();
  // huecos oscuros entre rayos
  ctx.fillStyle = '#1a1e25';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    for (const off of [-0.27, 0.27]) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a + off) * S * 0.17, cy + Math.sin(a + off) * S * 0.17);
      ctx.lineTo(cx + Math.cos(a + off) * S * 0.38, cy + Math.sin(a + off) * S * 0.38);
      ctx.lineTo(cx + Math.cos(a + off * 1.7) * S * 0.38, cy + Math.sin(a + off * 1.7) * S * 0.38);
      ctx.lineTo(cx + Math.cos(a + off * 1.55) * S * 0.17, cy + Math.sin(a + off * 1.55) * S * 0.17);
      ctx.closePath(); ctx.fill();
    }
  }
  // disco de freno y tuerca central
  ctx.fillStyle = '#5d6570';
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d7dde6';
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a3039';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * S * 0.07, cy + Math.sin(a) * S * 0.07, S * 0.022, 0, Math.PI * 2); ctx.fill();
  }
  // pinza de freno roja
  ctx.strokeStyle = '#d63b2f';
  ctx.lineWidth = S * 0.055;
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.31, -0.45, 0.45); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6d33c';
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = '#1b1b18';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 42);
  ctx.fillStyle = '#181816';
  ctx.font = '900 24px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('MTL·3D', 64, 25);
  ctx.fillStyle = '#1f3d8a';
  ctx.fillRect(8, 6, 20, 5);
  ctx.fillRect(100, 37, 20, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTaxiSignTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(0, 0, 128, 40);
  ctx.fillStyle = '#1a1a17';
  ctx.font = '900 26px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 64, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function carMat(key, make) {
  if (!CAR_CACHE.mats[key]) CAR_CACHE.mats[key] = make();
  return CAR_CACHE.mats[key];
}

function extrudedCarBody(prof, width) {
  const shape = new THREE.Shape();
  shape.moveTo(prof[0][0], prof[0][1]);
  for (let i = 1; i < prof.length; i++) shape.lineTo(prof[i][0], prof[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.05,
    bevelSegments: 2, steps: 1, curveSegments: 3,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function slopeGlassData(p0, p1, width, thick) {
  const dz = p1[0] - p0[0], dy = p1[1] - p0[1];
  const len = Math.hypot(dz, dy);
  return {
    geo: new THREE.BoxGeometry(width, len * 0.92, thick),
    y: (p0[1] + p1[1]) / 2,
    z: (p0[0] + p1[0]) / 2,
    rx: Math.atan2(dz, dy),
  };
}

function carGeos(style) {
  if (CAR_CACHE.geos[style]) return CAR_CACHE.geos[style];
  const def = CAR_DEFS[style] || CAR_DEFS.sedan;
  const W = def.W, L = def.L, p = def.prof;
  const g = {};
  g.body = extrudedCarBody(p, W * 0.93);
  g.wh = [p[3][0], p[3][1], p[4][0], p[4][1], p[5][0], p[5][1], p[6][0], p[6][1]];
  const tireMat = carMat('tire', () => new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.88, metalness: 0.05 }));
  const rimMat = carMat('rim', () => new THREE.MeshStandardMaterial({ color: 0xc4cbd5, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.3 }));
  const hubMat = carMat('hub', () => new THREE.MeshStandardMaterial({ color: 0x6f757f, roughness: 0.4, metalness: 0.7 }));
  const rimFaceMat = carMat('rimFace', () => new THREE.MeshStandardMaterial({ map: makeRimTexture(), color: 0xffffff, roughness: 0.28, metalness: 0.72, envMapIntensity: 1.25 }));
  const darkMat = carMat('dark', () => new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.58, metalness: 0.35, envMapIntensity: 0.8 }));
  const glassMat = carMat('glass', () => new THREE.MeshStandardMaterial({ color: 0x1b2c3c, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.62, envMapIntensity: 1.35 }));
  const headMat = carMat('head', () => new THREE.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffe6a1, emissiveIntensity: 1.6, roughness: 0.2 }));
  const tailMat = carMat('tail', () => new THREE.MeshStandardMaterial({ color: 0xff3a2f, emissive: 0xff1a12, emissiveIntensity: 1.7, roughness: 0.25 }));
  const plateMat = carMat('plate', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: makePlateTexture(), roughness: 0.55 }));
  g.tireMat = tireMat; g.rimMat = rimMat; g.hubMat = hubMat; g.rimFaceMat = rimFaceMat; g.darkMat = darkMat;
  g.glassMat = glassMat; g.headMat = headMat; g.tailMat = tailMat; g.plateMat = plateMat;
  // geometrías compartidas por estilo (se reutilizan en cada auto)
  const sideZ0 = p[3][0] + (p[4][0] - p[3][0]) * 0.34;
  const sideZ1 = p[6][0] - (p[6][0] - p[5][0]) * 0.3;
  const sideLen = Math.max(0.75, (sideZ1 - sideZ0) * 0.84);
  const sideH = Math.max(0.26, (p[4][1] - p[3][1]) * 0.68);
  const sideY = p[3][1] + (p[4][1] - p[3][1]) * 0.56;
  g.sideGeo = new THREE.BoxGeometry(0.025, sideH, sideLen);
  g.side = { y: sideY, z: (sideZ0 + sideZ1) / 2 };
  g.ws = slopeGlassData([p[3][0], p[3][1]], [p[4][0], p[4][1]], W * 0.8, 0.045);
  g.rw = slopeGlassData([p[5][0], p[5][1]], [p[6][0], p[6][1]], W * 0.78, 0.045);
  g.tireGeo = new THREE.CylinderGeometry(def.wr, def.wr, 0.23, 18);
  g.rimGeo = new THREE.CylinderGeometry(def.wr * 0.6, def.wr * 0.6, 0.235, 14);
  g.hubGeo = new THREE.CylinderGeometry(def.wr * 0.2, def.wr * 0.2, 0.24, 10);
  g.grilleGeo = new THREE.BoxGeometry(W * 0.46, 0.16, 0.06);
  g.bumperGeo = new THREE.BoxGeometry(W * 0.92, 0.15, 0.12);
  g.lightGeo = new THREE.BoxGeometry(0.42, 0.15, 0.07);
  g.tailGeo = new THREE.BoxGeometry(0.45, 0.14, 0.07);
  g.plateGeoR = new THREE.BoxGeometry(0.42, 0.14, 0.025);
  g.plateGeoF = new THREE.BoxGeometry(0.38, 0.12, 0.025);
  g.mirrorGeo = new THREE.BoxGeometry(0.16, 0.09, 0.13);
  g.pillarGeo = new THREE.BoxGeometry(0.04, sideH * 1.04, 0.13);
  // detalles estéticos: llantas con rayos, molduras, faldones, LED, escape y aleta
  g.rimFaceGeo = new THREE.CircleGeometry(def.wr * 0.66, 20);
  g.trimGeo = new THREE.BoxGeometry(0.03, 0.035, sideLen * 1.05);
  g.handleGeo = new THREE.BoxGeometry(0.035, 0.05, 0.2);
  g.skirtGeo = new THREE.BoxGeometry(0.06, 0.15, L * 0.44);
  g.grilleBarGeo = new THREE.BoxGeometry(W * 0.4, 0.032, 0.04);
  g.ledGeo = new THREE.BoxGeometry(W * 0.4, 0.045, 0.045);
  g.tailBarGeo = new THREE.BoxGeometry(W * 0.6, 0.05, 0.055);
  g.finGeo = new THREE.BoxGeometry(0.06, 0.1, 0.2);
  g.exhaustGeo = new THREE.CylinderGeometry(0.05, 0.062, 0.22, 10);
  g.spoilerGeo = new THREE.BoxGeometry(W * 0.78, 0.04, 0.16);
  if (def.taxi) {
    g.signGeo = new THREE.BoxGeometry(0.62, 0.16, 0.22);
    g.stripeGeo = new THREE.BoxGeometry(0.025, 0.13, L * 0.72);
  } else if (def.rails) {
    g.railGeo = new THREE.BoxGeometry(0.06, 0.05, (p[5][0] - p[4][0]) * 0.92);
  } else if (def.bed) {
    g.bedFloorGeo = new THREE.BoxGeometry(W * 0.82, 0.05, 1.56);
    g.tailgateGeo = new THREE.BoxGeometry(W * 0.86, 0.4, 0.06);
  }
  g.shadowGeo = new THREE.PlaneGeometry(W + 1.25, L + 1.0);
  CAR_CACHE.geos[style] = g;
  return g;
}

function carMeshRole(mesh, geos, bodyMat) {
  const m = mesh.material;
  if (mesh.geometry === geos.shadowGeo) return 'shadow';
  if (mesh.geometry === geos.signGeo) return 'taxiSign';
  if (m === geos.tireMat) return 'tire';
  if (m === geos.rimMat) return 'rim';
  if (m === geos.hubMat) return 'hub';
  if (m === geos.rimFaceMat) return 'rimFace';
  if (m === geos.darkMat) return 'dark';
  if (m === geos.glassMat) return 'glass';
  if (m === geos.headMat) return 'head';
  if (m === geos.tailMat) return 'tail';
  if (m === geos.plateMat) return 'plate';
  return 'body';
}

function mergeCarTemplate(g, style, geos, bodyMat) {
  const buckets = new Map();
  const sprites = [];
  let details = 0;
  for (const child of g.children.slice()) {
    if (child.isSprite) {
      sprites.push({ mat: child.material, pos: child.position.clone(), scale: child.scale.clone() });
      continue;
    }
    if (!child.isMesh) continue;
    details++;
    child.updateMatrix();
    const role = carMeshRole(child, geos, bodyMat);
    let geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(child.matrix);
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') geo.deleteAttribute(key);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.morphAttributes = {};
    let b = buckets.get(role);
    if (!b) buckets.set(role, b = { geos: [], mat: role === 'body' ? null : child.material });
    b.geos.push(geo);
  }
  const template = {
    parts: [],
    sprites,
    details,
    carInfo: { ...g.userData.carInfo, lights: { ...g.userData.carInfo.lights } },
  };
  for (const child of g.children.slice()) if (child.isMesh) g.remove(child);
  for (const [role, b] of buckets) {
    let merged;
    if (b.geos.length === 1) merged = b.geos[0];
    else {
      merged = mergeGeometries(b.geos, false);
      if (!merged) {
        // Respaldo improbable: conservar la primera pieza.
        merged = b.geos[0];
      }
      for (let i = merged === b.geos[0] ? 1 : 0; i < b.geos.length; i++) b.geos[i].dispose();
    }
    const mat = role === 'body' ? bodyMat : b.mat;
    template.parts.push({ role, geo: merged, mat });
    g.add(new THREE.Mesh(merged, mat));
  }
  CAR_CACHE.template[style] = template;
  g.userData.details = details;
  return g;
}

export function makeTrafficCar(colors = [0x2f6df6, 0xe8352f, 0xf1c40f, 0xecf0f1, 0x2ecc71], forcedStyle = null) {
  const roll = Math.random();
  const style = forcedStyle || (roll < 0.42 ? 'sedan' : roll < 0.58 ? 'hatch' : roll < 0.76 ? 'suv' : roll < 0.9 ? 'pickup' : 'taxi');
  const def = CAR_DEFS[style] || CAR_DEFS.sedan;
  const geos = carGeos(style);
  const g = new THREE.Group();
  let color;
  if (def.taxi) color = 0xf4c218;
  else if (Array.isArray(colors) && colors.length && !forcedStyle && Math.random() < 0.22) color = colors[(Math.random() * colors.length) | 0];
  else color = CAR_INKS[(Math.random() * CAR_INKS.length) | 0];
  const bodyMat = carMat('body_' + color, () => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.27, metalness: 0.38, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
  }));
  const cachedTpl = CAR_CACHE.template[style];
  if (cachedTpl) {
    const out = new THREE.Group();
    for (let i = 0; i < cachedTpl.parts.length; i++) {
      const part = cachedTpl.parts[i];
      out.add(new THREE.Mesh(part.geo, part.role === 'body' ? bodyMat : part.mat));
    }
    for (let i = 0; i < cachedTpl.sprites.length; i++) {
      const s = cachedTpl.sprites[i];
      const sp = new THREE.Sprite(s.mat);
      sp.position.copy(s.pos);
      sp.scale.copy(s.scale);
      out.add(sp);
    }
    out.userData.carInfo = { ...cachedTpl.carInfo, lights: { ...cachedTpl.carInfo.lights } };
    out.userData.details = cachedTpl.details;
    out.userData.carColor = color;
    return out;
  }
  const W = def.W, L = def.L, p = def.prof;
  const body = new THREE.Mesh(geos.body, bodyMat);
  body.position.y = 0.02;
  g.add(body);

  // vidrios: parabrisas y luneta inclinados + ventanas laterales
  const ws = new THREE.Mesh(geos.ws.geo, geos.glassMat);
  ws.position.set(0, geos.ws.y, geos.ws.z); ws.rotation.x = geos.ws.rx; g.add(ws);
  const rw = new THREE.Mesh(geos.rw.geo, geos.glassMat);
  rw.position.set(0, geos.rw.y, geos.rw.z); rw.rotation.x = geos.rw.rx; g.add(rw);
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(geos.sideGeo, geos.glassMat);
    sw.position.set(sx * (W * 0.465 + 0.045), geos.side.y, geos.side.z);
    g.add(sw);
    const pillar = new THREE.Mesh(geos.pillarGeo, bodyMat);
    pillar.position.set(sx * (W * 0.465 + 0.056), geos.side.y, geos.side.z - 0.03);
    g.add(pillar);
  }

  // ruedas: caucho + llanta deportiva con rayos y pinza de freno
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wx = sx * (W * 0.5 - 0.035), wz = sz * def.wz, wy = def.wr;
      const tire = new THREE.Mesh(geos.tireGeo, geos.tireMat);
      tire.rotation.z = Math.PI / 2; tire.position.set(wx, wy, wz); g.add(tire);
      const face = new THREE.Mesh(geos.rimFaceGeo, geos.rimFaceMat);
      face.position.set(wx + sx * 0.119, wy, wz);
      face.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(face);
    }
  }

  // paragolpes, parrilla, espejos, placas y luces
  const frontZ = p[1][0], rearZ = p[8][0];
  const grille = new THREE.Mesh(geos.grilleGeo, geos.darkMat);
  grille.position.set(0, p[1][1] + 0.04, frontZ - 0.02); g.add(grille);
  const bumperF = new THREE.Mesh(geos.bumperGeo, geos.darkMat);
  bumperF.position.set(0, p[0][1] + 0.12, frontZ + 0.02); g.add(bumperF);
  const bumperR = new THREE.Mesh(geos.bumperGeo, geos.darkMat);
  bumperR.position.set(0, p[9][1] + 0.12, rearZ - 0.02); g.add(bumperR);
  const headY = (p[1][1] + p[2][1]) / 2 + 0.05;
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(geos.lightGeo, geos.headMat);
    hl.position.set(sx * W * 0.31, headY, p[2][0] - 0.035); g.add(hl);
    const tl = new THREE.Mesh(geos.tailGeo, geos.tailMat);
    tl.position.set(sx * W * 0.31, p[7][1] - 0.1, p[7][0] + 0.035); g.add(tl);
    const mirror = new THREE.Mesh(geos.mirrorGeo, bodyMat);
    mirror.position.set(sx * (W * 0.5 + 0.08), p[3][1] + 0.14, p[3][0] + (p[4][0] - p[3][0]) * 0.4);
    g.add(mirror);
  }
  const plateR = new THREE.Mesh(geos.plateGeoR, geos.plateMat);
  plateR.position.set(0, p[8][1] * 0.76, p[8][0] + 0.045); g.add(plateR);
  const plateF = new THREE.Mesh(geos.plateGeoF, geos.plateMat);
  plateF.position.set(0, p[0][1] + 0.2, frontZ - 0.045); g.add(plateF);

  if (def.taxi) {
    const signMat = carMat('taxiSign', () => {
      const tex = makeTaxiSignTexture();
      return new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.4 });
    });
    const sign = new THREE.Mesh(geos.signGeo, signMat);
    sign.position.set(0, p[4][1] + 0.11, (p[4][0] + p[5][0]) / 2); g.add(sign);
    for (const sx of [-1, 1]) {
      const stripe = new THREE.Mesh(geos.stripeGeo, geos.darkMat);
      stripe.position.set(sx * (W * 0.5 + 0.01), 0.72, 0.05); g.add(stripe);
    }
  } else if (def.rails) {
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(geos.railGeo, geos.darkMat);
      rail.position.set(sx * W * 0.35, p[4][1] + 0.06, (p[4][0] + p[5][0]) / 2); g.add(rail);
    }
  } else if (def.bed) {
    const bedFloor = new THREE.Mesh(geos.bedFloorGeo, geos.darkMat);
    bedFloor.position.set(0, p[7][1] - 0.02, p[7][0] - 0.5); g.add(bedFloor);
    const tailgate = new THREE.Mesh(geos.tailgateGeo, bodyMat);
    tailgate.position.set(0, p[7][1] + 0.16, p[8][0] - 0.04); g.add(tailgate);
  }

  // Molduras cromadas, manijas, faldones, aleta, escapes y barras LED
  const sideX = W * 0.465 + 0.058;
  const sideH = Math.max(0.26, (p[4][1] - p[3][1]) * 0.68);
  const sideZ = geos.side.z;
  const sideLen = Math.max(0.75, (geos.sideGeo.parameters.depth) / 0.84);
  for (const sx of [-1, 1]) {
    const trim = new THREE.Mesh(geos.trimGeo, geos.rimMat);
    trim.position.set(sx * sideX, geos.side.y - sideH / 2 - 0.012, sideZ);
    g.add(trim);
    for (const k of [-1, 1]) {
      const handle = new THREE.Mesh(geos.handleGeo, geos.rimMat);
      handle.position.set(sx * (W * 0.465 + 0.06), p[3][1] - 0.12, sideZ + k * sideLen * 0.26);
      g.add(handle);
    }
    const skirt = new THREE.Mesh(geos.skirtGeo, geos.darkMat);
    skirt.position.set(sx * (W * 0.465 + 0.018), 0.43, 0.04);
    g.add(skirt);
  }
  // Parrilla con barra cromada y tira LED inferior
  const grilleBar = new THREE.Mesh(geos.grilleBarGeo, geos.rimMat);
  grilleBar.position.set(0, p[1][1] + 0.1, frontZ - 0.055);
  g.add(grilleBar);
  const ledF = new THREE.Mesh(geos.ledGeo, geos.headMat);
  ledF.position.set(0, p[1][1] + 0.03, frontZ - 0.05);
  g.add(ledF);
  // Tira LED trasera y alerón/cola
  const tailBar = new THREE.Mesh(geos.tailBarGeo, geos.tailMat);
  tailBar.position.set(0, p[7][1] - 0.14, p[8][0] - 0.075);
  g.add(tailBar);
  if (style === 'sedan' || style === 'taxi') {
    const lip = new THREE.Mesh(geos.spoilerGeo, bodyMat);
    lip.position.set(0, p[7][1] + 0.07, p[7][0] - 0.12);
    g.add(lip);
  }
  // Aleta de tiburón en el techo
  const fin = new THREE.Mesh(geos.finGeo, geos.darkMat);
  fin.position.set(0, p[4][1] + 0.07, p[4][0] + (p[5][0] - p[4][0]) * 0.72);
  g.add(fin);
  // Escape cromado (doble en SUV/pickup)
  const dualExhaust = !!(def.rails || def.bed);
  for (const sx of (dualExhaust ? [-1, 1] : [1])) {
    const ex = new THREE.Mesh(geos.exhaustGeo, geos.rimMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx * W * 0.28, p[9][1] + 0.08, p[9][0] + 0.05);
    g.add(ex);
  }

  const shadow = new THREE.Mesh(geos.shadowGeo, getShadowMat());
  shadow.position.y = 0.02; shadow.rotation.x = -Math.PI / 2;
  g.add(shadow);
  const hglow = new THREE.Sprite(getGlowMat('warm'));
  hglow.position.set(0, headY + 0.02, p[1][0] - 0.12);
  hglow.scale.set(1.25, 1.25, 1);
  g.add(hglow);
  const tglow = new THREE.Sprite(getGlowMat('red'));
  tglow.position.set(0, p[7][1] - 0.08, p[8][0] + 0.14);
  tglow.scale.set(0.85, 0.85, 1);
  g.add(tglow);
  const bodyBox = new THREE.Box3(new THREE.Vector3(-W * 0.5, 0, -L * 0.5), new THREE.Vector3(W * 0.5, p[4][1] + 0.18, L * 0.5));
  g.userData.carInfo = {
    style, halfW: W * 0.5, halfL: L * 0.5, len: L, width: W,
    height: p[4][1], lights: { headY, frontZ, rearZ },
  };
  g.userData.carColor = color;
  return mergeCarTemplate(g, style, geos, bodyMat);
}

// Prepara las piezas del lote de tráfico combinando roles opacos, luces y
// texturas en pocas mallas por estilo (baja ~10 draws/estilo a ~5-6).
let _trafficOpaqueMat = null, _trafficLightsMat = null, _trafficAtlasMat = null;
let _trafficShadowGeo = null;
const TRAFFIC_BATCH_CACHE = new Map();

function trafficColoredGeos(parts, uv = null) {
  const geos = [];
  for (const part of parts) {
    const src = part.geo;
    if (!src || !src.attributes?.position) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', src.attributes.position);
    if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal);
    const n = src.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = part.mat?.color || new THREE.Color(0xffffff);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uv) {
      const uvs = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { uvs[i * 2] = uv[0]; uvs[i * 2 + 1] = uv[1]; }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    geos.push(g);
  }
  return geos;
}

let _trafficSignImg = null;
const TRAFFIC_ATLAS_W = 256, TRAFFIC_ATLAS_H = 256;
const TRAFFIC_ATLAS_RECTS = {
  rimFace: [0, 0, 128, 128],
  plate: [128, 0, 128, 48],
  taxiSign: [128, 48, 128, 40],
};
const TRAFFIC_WHITE_UV = [0.5, 0.25];

function ensureTrafficAtlas(parts) {
  let rimImg = null, plateImg = null;
  for (const part of parts) {
    const img = part.mat?.map?.image;
    if (!img) continue;
    if (part.role === 'rimFace' && !rimImg) rimImg = img;
    else if (part.role === 'plate' && !plateImg) plateImg = img;
  }
  if (_trafficAtlasMat) return true;
  if (!rimImg || !plateImg) return false;
  const c = document.createElement('canvas');
  c.width = TRAFFIC_ATLAS_W; c.height = TRAFFIC_ATLAS_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 132, TRAFFIC_ATLAS_W, TRAFFIC_ATLAS_H - 132);
  ctx.drawImage(rimImg, 0, 0, 128, 128);
  ctx.drawImage(plateImg, 128, 0, 128, 48);
  if (!_trafficSignImg) {
    const signTex = makeTaxiSignTexture();
    _trafficSignImg = signTex.image;
    signTex.dispose();
  }
  ctx.drawImage(_trafficSignImg, 128, 48, 128, 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, color: 0xffffff, vertexColors: true,
    roughness: 0.32, metalness: 0.42, envMapIntensity: 1.15,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aTint;\nattribute float aEmissive;\nvarying float vEmissive;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvEmissive = aEmissive;')
      .replace('#include <color_vertex>', `
        #if defined( USE_COLOR_ALPHA )
          vColor = vec4( 1.0 );
        #elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
          vColor = vec3( 1.0 );
        #endif
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, aTint );
        #endif
        #ifdef USE_BATCHING_COLOR
          vColor.xyz *= mix( vec3( 1.0 ), getBatchingColor( getIndirectIndex( gl_DrawID ) ), aTint );
        #endif
      `);
    shader.fragmentShader = 'varying float vEmissive;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vEmissive;'
    );
  };
  mat.customProgramCacheKey = () => 'toloTrafficSurface';
  _trafficAtlasMat = mat;
  return true;
}

function pushTrafficSurfacePart(geos, part, opts) {
  const raw = part.geo;
  if (!raw?.attributes?.position) return;
  const src = raw.index ? raw.toNonIndexed() : raw;
  const pos = src.attributes.position;
  const n = pos.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos);
  if (src.attributes.normal) g.setAttribute('normal', src.attributes.normal);
  else g.computeVertexNormals();
  const uv = new Float32Array(n * 2);
  if (opts.rect) {
    const [x0, y0, w, h] = opts.rect;
    const u0 = x0 / TRAFFIC_ATLAS_W, u1 = (x0 + w) / TRAFFIC_ATLAS_W;
    const v0 = 1 - (y0 + h) / TRAFFIC_ATLAS_H, v1 = 1 - y0 / TRAFFIC_ATLAS_H;
    const srcUv = src.attributes.uv;
    for (let i = 0; i < n; i++) {
      const su = srcUv ? srcUv.getX(i) : 0, sv = srcUv ? srcUv.getY(i) : 0;
      uv[i * 2] = u0 + su * (u1 - u0);
      uv[i * 2 + 1] = v0 + sv * (v1 - v0);
    }
  } else {
    const u = opts.uv ? opts.uv[0] : TRAFFIC_WHITE_UV[0];
    const v = opts.uv ? opts.uv[1] : TRAFFIC_WHITE_UV[1];
    for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = v; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const col = new Float32Array(n * 3);
  const c = opts.color || _trafficWhite || (_trafficWhite = new THREE.Color(0xffffff));
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tint = new Float32Array(n); tint.fill(opts.tint || 0);
  const em = new Float32Array(n); em.fill(opts.emissive || 0);
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  g.setAttribute('aEmissive', new THREE.BufferAttribute(em, 1));
  geos.push(g);
}
let _trafficWhite = null;

function prepareTrafficBatchParts(tpl, lowQuality) {
  const cached = TRAFFIC_BATCH_CACHE.get(tpl);
  const slot = lowQuality ? 1 : 0;
  if (cached && cached[slot]) return cached[slot];
  const rest = [];
  const bodyParts = [], signParts = [], lightParts = [], atlasParts = [], opaqueParts = [];
  for (const part of tpl.parts) {
    const role = part.role;
    if (role === 'shadow') continue;
    if (role === 'glass' && !lowQuality) { rest.push(part); continue; }
    if (role === 'body') bodyParts.push(part);
    else if (role === 'taxiSign') signParts.push(part);
    else if (role === 'head' || role === 'tail') lightParts.push(part);
    else if (part.mat?.map) atlasParts.push(part);
    else opaqueParts.push(part);
  }
  const out = rest.slice();
  const atlasOk = ensureTrafficAtlas(atlasParts);
  const geos = [];
  let surfaceOk = atlasOk && !!_trafficAtlasMat;
  if (surfaceOk) {
    const white = _trafficWhite || (_trafficWhite = new THREE.Color(0xffffff));
    for (const part of bodyParts) pushTrafficSurfacePart(geos, part, { color: white, uv: TRAFFIC_WHITE_UV, tint: 1 });
    for (const part of signParts) pushTrafficSurfacePart(geos, part, { color: white, rect: TRAFFIC_ATLAS_RECTS.taxiSign, emissive: 0.85 });
    for (const part of atlasParts) {
      const rect = TRAFFIC_ATLAS_RECTS[part.role];
      if (!rect) { surfaceOk = false; break; }
      pushTrafficSurfacePart(geos, part, { color: white, rect });
    }
    if (surfaceOk) {
      for (const part of lightParts) pushTrafficSurfacePart(geos, part, { color: part.mat?.color || white, uv: TRAFFIC_WHITE_UV, emissive: 0.85 });
      for (const part of opaqueParts) pushTrafficSurfacePart(geos, part, { color: part.mat?.color || white, uv: TRAFFIC_WHITE_UV });
      const merged = geos.length ? mergeGeometries(geos, false) : null;
      if (merged) out.push({ role: 'surface', geo: merged, mat: _trafficAtlasMat });
      else surfaceOk = false;
    }
  }
  if (!surfaceOk) {
    // Respaldo improbable: conservar las piezas originales.
    for (const part of tpl.parts) {
      if (part.role === 'shadow') continue;
      if (part.role === 'glass' && !lowQuality) continue;
      out.push(part);
    }
  }
  for (const g of geos) g.dispose?.();
  let arr = cached;
  if (!arr) { arr = []; TRAFFIC_BATCH_CACHE.set(tpl, arr); }
  arr[slot] = out;
  return out;
}

function trafficShadowMatrix(tpl) {
  const W = tpl.carInfo?.width || 1.8;
  const L = tpl.carInfo?.len || 4.4;
  const m = new THREE.Matrix4().makeTranslation(0, 0.025, 0);
  m.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  m.multiply(new THREE.Matrix4().makeScale(W + 1.25, L + 1.0, 1));
  return m;
}

// Lote instanciado para todo el tráfico: un InstancedMesh por estilo+material
// (y un Points por halo) en vez de decenas de mallas por auto.
export function createTrafficBatch(cars, scene, lowQuality) {
  const root = new THREE.Group();
  root.name = 'trafficBatch';
  scene.add(root);
  const byStyle = new Map();
  for (const car of cars) {
    let st = byStyle.get(car.style);
    if (!st) byStyle.set(car.style, st = { style: car.style, cars: [] });
    st.cars.push(car);
  }
  const styles = [];
  const ownedMats = [];
  const tmpColor = new THREE.Color();
  for (const st of byStyle.values()) {
    const tpl = CAR_CACHE.template[st.style];
    if (!tpl) continue;
    const list = st.cars;
    const n = list.length;
    const meshes = [];
    const batchParts = prepareTrafficBatchParts(tpl, lowQuality);
    const surfacePart = batchParts.find((p) => p.role === 'surface') || null;
    for (let pi = 0; pi < batchParts.length; pi++) {
      const part = batchParts[pi];
      if (part.role === 'surface') continue;
      let mat = part.mat;
      let recolored = false;
      if (part.role === 'body') {
        mat = part.mat.clone();
        mat.color.set(0xffffff);
        ownedMats.push(mat);
        recolored = true;
      }
      const inst = new THREE.InstancedMesh(part.geo, mat, n);
      inst.frustumCulled = false;
      inst.castShadow = !lowQuality && !mat.transparent;
      inst.receiveShadow = false;
      root.add(inst);
      if (recolored) {
        for (let i = 0; i < n; i++) {
          tmpColor.set(list[i].color ?? 0xffffff);
          inst.setColorAt(i, tmpColor);
        }
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
      meshes.push(inst);
    }
    st.meshes = meshes;
    st.surfacePart = surfacePart;
    st.tpl = tpl;
    st.shadowMatrix = trafficShadowMatrix(tpl);
    for (let i = 0; i < n; i++) { list[i]._tbStyle = st; list[i]._tbIdx = i; list[i]._tbBatchId = undefined; }
    styles.push(st);
  }
  // Todas las superficies de los distintos estilos comparten material/atributos:
  // un solo BatchedMesh (1 draw) en vez de un InstancedMesh por estilo.
  let surfaceBatch = null;
  if (styles.length && _trafficAtlasMat && styles.every((st) => st.surfacePart)) {
    let totalVerts = 0;
    for (const st of styles) totalVerts += st.surfacePart.geo.attributes.position.count;
    surfaceBatch = new THREE.BatchedMesh(Math.max(1, cars.length), totalVerts, 0, _trafficAtlasMat);
    surfaceBatch.name = 'trafficSurfaceBatch';
    surfaceBatch.frustumCulled = false;
    surfaceBatch.castShadow = !lowQuality;
    surfaceBatch.receiveShadow = false;
    for (const st of styles) {
      st.geomId = surfaceBatch.addGeometry(st.surfacePart.geo);
    }
    let nextId = 0;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const st = car._tbStyle;
      if (!st || st.geomId === undefined) continue;
      const id = surfaceBatch.addInstance(st.geomId);
      car._tbBatchId = id;
      tmpColor.set(car.color ?? 0xffffff);
      surfaceBatch.setColorAt(id, tmpColor);
      nextId++;
    }
    if (surfaceBatch._colorsTexture) surfaceBatch._colorsTexture.needsUpdate = true;
    root.add(surfaceBatch);
  }
  if (!_trafficShadowGeo) _trafficShadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowInst = new THREE.InstancedMesh(_trafficShadowGeo, getShadowMat(), Math.max(1, cars.length));
  shadowInst.frustumCulled = false;
  shadowInst.castShadow = false;
  shadowInst.count = cars.length;
  shadowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(shadowInst);
  // Halos de faros y luces traseras: un solo Points con tamaño/color por punto.
  const firstTpl = styles.length ? styles[0].tpl : null;
  const glowCount = firstTpl && firstTpl.sprites ? firstTpl.sprites.length : 0;
  let glow = null;
  if (glowCount > 0) {
    const total = cars.length * glowCount;
    const pos = new Float32Array(total * 3);
    const col = new Float32Array(total * 4);
    const sizes = new Float32Array(total);
    for (let i = 0; i < cars.length; i++) {
      for (let si = 0; si < glowCount; si++) {
        const k = i * glowCount + si;
        pos[k * 3 + 1] = -999;
        const sp = firstTpl.sprites[si];
        const mc = sp.mat.color || { r: 1, g: 1, b: 1 };
        const tint = si === 0 ? [1, 1, 1] : [1, 0.16, 0.1];
        col[k * 4] = mc.r * tint[0]; col[k * 4 + 1] = mc.g * tint[1]; col[k * 4 + 2] = mc.b * tint[2];
        col[k * 4 + 3] = sp.mat.opacity ?? 1;
        sizes[k] = sp.scale.x;
      }
    }
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    glowGeo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    glowGeo.setAttribute('aPointSize', new THREE.BufferAttribute(sizes, 1));
    const glowMat = enablePointSizes(new THREE.PointsMaterial({
      map: getGlowMat('warm').map, color: 0xffffff, size: 1, vertexColors: true,
      transparent: true, opacity: 1, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    const points = new THREE.Points(glowGeo, glowMat);
    points.frustumCulled = false;
    root.add(points);
    glow = { geo: glowGeo, mat: glowMat, pos, count: glowCount };
  }
  const worldMat = new THREE.Matrix4();
  const shadowWorld = new THREE.Matrix4();
  const posV = new THREE.Vector3();
  function sync(carsNow, menuHidden) {
    root.visible = !menuHidden;
    if (menuHidden) return;
    const arr = glow ? glow.pos : null;
    const gc = glow ? glow.count : 0;
    for (let i = 0; i < carsNow.length; i++) {
      const car = carsNow[i];
      const st = car._tbStyle;
      if (!st) continue;
      const visible = car.active && car.group.visible;
      if (visible) {
        car.group.updateMatrix();
        worldMat.copy(car.group.matrix);
      } else {
        worldMat.makeScale(0, 0, 0);
      }
      if (surfaceBatch && car._tbBatchId != null) surfaceBatch.setMatrixAt(car._tbBatchId, worldMat);
      const idx = car._tbIdx;
      const meshes = st.meshes;
      for (let m = 0; m < meshes.length; m++) meshes[m].setMatrixAt(idx, worldMat);
      shadowWorld.multiplyMatrices(worldMat, st.shadowMatrix);
      shadowInst.setMatrixAt(i, shadowWorld);
      if (arr) {
        for (let gi = 0; gi < gc; gi++) {
          const j = (i * gc + gi) * 3;
          if (visible && st.tpl.sprites && st.tpl.sprites[gi]) {
            const sp = st.tpl.sprites[gi];
            posV.copy(sp.pos).applyMatrix4(worldMat);
            arr[j] = posV.x; arr[j + 1] = posV.y; arr[j + 2] = posV.z;
          } else {
            arr[j] = 0; arr[j + 1] = -999; arr[j + 2] = 0;
          }
        }
      }
    }
    for (let si = 0; si < styles.length; si++) {
      const meshes = styles[si].meshes;
      for (let mi = 0; mi < meshes.length; mi++) meshes[mi].instanceMatrix.needsUpdate = true;
    }
    shadowInst.instanceMatrix.needsUpdate = true;
    if (glow) glow.geo.attributes.position.needsUpdate = true;
  }
  function dispose() {
    scene.remove(root);
    shadowInst.dispose?.();
    if (surfaceBatch) surfaceBatch.dispose?.();
    for (let si = 0; si < styles.length; si++) {
      for (const m of styles[si].meshes) m.dispose?.();
    }
    if (glow) { glow.geo.dispose(); glow.mat.dispose(); }
    for (const m of ownedMats) m.dispose?.();
    for (let i = 0; i < cars.length; i++) {
      cars[i]._tbStyle = null;
      cars[i]._tbBatchId = undefined;
    }
  }
  return { root, sync, dispose, styles, surfaceBatch };
}

// ------------------------------------------------------------
//  Baches de la carretera: textura irregular compartida
// ------------------------------------------------------------
let _potholeGeos = null, _potholeMats = {};
function potholeTexture(deep) {
  const S = 160;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S / 2;
  const rnd = (seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; })(deep ? 7331 : 4421);
  const poly = (radius, jitter, n) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = radius * (1 - jitter + rnd() * jitter * 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  };
  const trace = (pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  // borde roto de asfalto más claro para que se distinga mejor
  ctx.fillStyle = deep ? 'rgba(214,180,126,0.98)' : 'rgba(204,176,130,0.96)';
  trace(poly(S * 0.49, 0.13, 15)); ctx.fill();
  ctx.fillStyle = deep ? 'rgba(34,31,28,0.98)' : 'rgba(44,41,37,0.95)';
  trace(poly(S * 0.4, 0.14, 15)); ctx.fill();
  // hueco profundo
  const grd = ctx.createRadialGradient(cx, cy, 2, cx, cy, S * 0.33);
  if (deep) {
    grd.addColorStop(0, 'rgba(2,3,4,1)');
    grd.addColorStop(0.65, 'rgba(10,11,13,0.98)');
    grd.addColorStop(1, 'rgba(32,30,27,0.9)');
  } else {
    grd.addColorStop(0, 'rgba(12,13,15,0.95)');
    grd.addColorStop(1, 'rgba(45,42,37,0.8)');
  }
  ctx.fillStyle = grd;
  trace(poly(S * 0.34, 0.16, 13)); ctx.fill();
  // grietas
  ctx.strokeStyle = 'rgba(10,10,12,0.85)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < (deep ? 9 : 6); i++) {
    const a = rnd() * Math.PI * 2;
    let r = S * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    for (let k = 0; k < 3; k++) {
      r += S * (0.06 + rnd() * 0.06);
      const aa = a + (rnd() - 0.5) * 0.45;
      ctx.lineTo(cx + Math.cos(aa) * r, cy + Math.sin(aa) * r);
    }
    ctx.stroke();
  }
  if (deep) {
    // brillo de agua en el fondo
    ctx.fillStyle = 'rgba(90,140,170,0.18)';
    ctx.beginPath();
    ctx.ellipse(cx - S * 0.03, cy + S * 0.03, S * 0.11, S * 0.045, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let _potholeRingGeo = null;
function getPotholeMat(deep) {
  const key = deep ? 'deep' : 'shallow';
  if (!_potholeMats[key]) {
    _potholeMats[key] = new THREE.MeshBasicMaterial({
      map: potholeTexture(deep), transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    _potholeMats[key].forceSinglePass = true;
  }
  return _potholeMats[key];
}

export function makePotholeMesh(deep = false) {
  if (!_potholeGeos) _potholeGeos = new THREE.PlaneGeometry(2.6, 3.1);
  if (!_potholeRingGeo) _potholeRingGeo = new THREE.RingGeometry(0.82, 1.0, 36);
  const g = new THREE.Group();
  const plane = new THREE.Mesh(_potholeGeos, getPotholeMat(deep));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.034;
  plane.layers.set(2);
  g.add(plane);
  // Aro de advertencia luminoso para que el bache se lea desde lejos de día o de noche
  const proxyRingMat = new THREE.MeshBasicMaterial({
    color: deep ? 0xff8a3d : 0xffd23f, transparent: true, opacity: 0.62, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
  });
  proxyRingMat.forceSinglePass = true;
  const ring = new THREE.Mesh(_potholeRingGeo, proxyRingMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.044;
  ring.scale.set(1.28, 1.52, 1);
  ring.layers.set(2);
  g.add(ring);
  g.userData.ring = ring;
  if (deep) g.scale.setScalar(1.06);
  g.userData.deep = deep;
  return g;
}

// Baches instanciados: plano + aro fusionados en UNA geometría/InstancedMesh
// (atlas de 3 celdas: superficial, hondo, aro blanco; aPart/aDeep/aPhase por
// vértice e instancia y pulso en el vertex shader). 2 draws -> 1 draw.
let _potholeBatchMat = null;
let _potholeBatchGeo = null;
const _potholeRingOpacity = { value: 0.6 };
const _potholeTimeUniform = { value: 0 };
export function makePotholeBatch(maxCount = 12) {
  if (!_potholeBatchGeo) {
    const plane = new THREE.PlaneGeometry(2.6, 3.1).toNonIndexed();
    plane.rotateX(-Math.PI / 2);
    plane.translate(0, 0.034, 0);
    const ring = new THREE.RingGeometry(0.82, 1.0, 36).toNonIndexed();
    ring.scale(1.28, 1.52, 1);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, 0.044, 0);
    const setPart = (g, id) => {
      const n = g.attributes.position.count;
      const arr = new Float32Array(n);
      arr.fill(id);
      g.setAttribute('aPart', new THREE.BufferAttribute(arr, 1));
    };
    setPart(plane, 0);
    setPart(ring, 1);
    _potholeBatchGeo = mergeGeometries([plane, ring], false);
    plane.dispose(); ring.dispose();
  }
  const cap = Math.max(1, maxCount);
  const root = new THREE.Group();
  root.name = 'potholeBatch';
  if (!_potholeBatchMat) {
    const S = 160;
    const texS = potholeTexture(false), texD = potholeTexture(true);
    const c = document.createElement('canvas');
    c.width = S * 3; c.height = S;
    const ctx = c.getContext('2d');
    ctx.drawImage(texS.image, 0, 0);
    ctx.drawImage(texD.image, S, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(S * 2, 0, S, S);
    texS.dispose(); texD.dispose();
    const atlas = new THREE.CanvasTexture(c);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.anisotropy = 4;
    atlas.needsUpdate = true;
    _potholeBatchMat = new THREE.MeshBasicMaterial({
      map: atlas, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    _potholeBatchMat.forceSinglePass = true;
    const shallowCol = new THREE.Color(0xffd23f);
    const deepCol = new THREE.Color(0xff8a3d);
    _potholeBatchMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = _potholeTimeUniform;
      shader.uniforms.uRingOpacity = _potholeRingOpacity;
      shader.uniforms.uShallow = { value: shallowCol };
      shader.uniforms.uDeep = { value: deepCol };
      shader.vertexShader = `attribute float aPart;
attribute float aDeep;
attribute float aPhase;
uniform float uTime;
varying float vPart;
varying float vDeep;
` + shader.vertexShader
        .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv.x = vMapUv.x * 0.33333333 + ( aPart > 0.5 ? 0.66666667 : aDeep * 0.33333333 );
#endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  if ( aPart > 0.5 ) {
    float pulseP = 0.5 + 0.5 * sin( uTime * 6.2 + aPhase );
    float rsP = 1.0 + ( pulseP - 0.5 ) * 0.055;
    transformed.xz *= rsP;
  }
  vPart = aPart;
  vDeep = aDeep;`);
      shader.fragmentShader = `uniform float uRingOpacity;
uniform vec3 uShallow;
uniform vec3 uDeep;
varying float vPart;
varying float vDeep;
` + shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  if ( vPart > 0.5 ) {
    diffuseColor.rgb = mix( uShallow, uDeep, vDeep );
    diffuseColor.a *= uRingOpacity;
  }`
      );
    };
    _potholeBatchMat.customProgramCacheKey = () => 'toloPotholeAtlasRing';
    _potholeBatchMat.userData.ringOpacityUniform = _potholeRingOpacity;
  }
  const geo = _potholeBatchGeo.clone();
  const deepArr = new Float32Array(cap);
  const deepAttr = new THREE.InstancedBufferAttribute(deepArr, 1);
  deepAttr.setUsage(THREE.DynamicDrawUsage);
  const phaseArr = new Float32Array(cap);
  const phaseAttr = new THREE.InstancedBufferAttribute(phaseArr, 1);
  phaseAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aDeep', deepAttr);
  geo.setAttribute('aPhase', phaseAttr);
  const mesh = new THREE.InstancedMesh(geo, _potholeBatchMat, cap);
  mesh.name = 'potholePlane';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(mesh);
  root.userData = {
    mesh, deepArr, phaseArr, deepAttr, phaseAttr,
    ringOpacityUniform: _potholeRingOpacity,
    timeUniform: _potholeTimeUniform,
  };
  return root;
}

// Moto policial / tomba opcional
export function makeCopBike(cfg) {
  const g = makeBike({ ...cfg, bikeColor: 0x1b2a4a, bikeAccent: 0x9fe7ff, number: 0, bikeStyle: 'touring' }, { color: 0x1b2a4a, accent: 0x9fe7ff });
  const top = new THREE.Group();
  const red = mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0xff2b2b, { emissive: 0xff0000, emissiveIntensity: 2 }), -0.18, 1.24, -0.42);
  const blue = mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0x2f6dff, { emissive: 0x0044ff, emissiveIntensity: 2 }), 0.18, 1.24, -0.42);
  const bar = mesh(new THREE.BoxGeometry(0.36, 0.05, 0.07), dark());
  top.add(bar, red, blue);
  const gr = new THREE.Sprite(getGlowMat('red')); gr.position.copy(red.position); gr.scale.set(1.3, 1.3, 1);
  const gb = new THREE.Sprite(getGlowMat('blue')); gb.position.copy(blue.position); gb.scale.set(1.3, 1.3, 1);
  top.add(gr, gb);
  // no heredar el haz cálido de la moto policial: usa sus luces rojas/azules
  if (g.userData.bike.beam) g.userData.bike.beam.visible = false;
  if (g.userData.bike.lightPool) g.userData.bike.lightPool.visible = false;
  g.userData.bike.lean.add(top);
  g.userData.bike.copLights = [red, blue];
  g.userData.bike.copGlows = [gr, gb];
  return g;
}
function dark() { return mat(0x181b22, { roughness: 0.7 }); }


// ------------------------------------------------------------
//  Monedas coleccionables de la ruta (oro del barrio)
// ------------------------------------------------------------
let _coinGeo = null, _coinMat = null;
function coinAtlasTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  // Mitad izquierda: cara de la moneda (UV de las tapas).
  const g = ctx.createRadialGradient(28, 24, 3, 32, 32, 32);
  g.addColorStop(0, '#fff7c2');
  g.addColorStop(0.45, '#ffd23f');
  g.addColorStop(0.85, '#d99014');
  g.addColorStop(1, '#8a5a08');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(32, 32, 31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a08';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(32, 32, 25, 0, Math.PI * 2); ctx.stroke();
  // estrella de 5 puntas
  ctx.fillStyle = '#a36a0c';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? 7 : 16;
    const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  // Mitad derecha: canto dorado con estrías (UV del lateral del cilindro).
  const side = ctx.createLinearGradient(64, 0, 128, 0);
  side.addColorStop(0, '#a87412');
  side.addColorStop(0.35, '#ffd94f');
  side.addColorStop(0.7, '#c98b16');
  side.addColorStop(1, '#8a5a08');
  ctx.fillStyle = side;
  ctx.fillRect(64, 0, 64, 64);
  ctx.strokeStyle = 'rgba(90,55,6,0.45)';
  ctx.lineWidth = 2;
  for (let x = 68; x < 128; x += 8) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 64); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCoinMesh() {
  if (!_coinGeo) {
    _coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20);
    // Un solo material/draw call por moneda: tapas a la mitad izquierda del
    // atlas y canto dorado a la mitad derecha.
    const uv = _coinGeo.attributes.uv;
    const idx = _coinGeo.index;
    const setGroupUv = (group, isSide) => {
      if (!idx) return;
      for (let k = group.start; k < group.start + group.count; k++) {
        const vi = idx.getX(k);
        const u = uv.getX(vi);
        uv.setX(vi, isSide ? 0.5 + u * 0.5 : u * 0.5);
      }
    };
    for (let gi = 0; gi < _coinGeo.groups.length; gi++) {
      const grp = _coinGeo.groups[gi];
      setGroupUv(grp, grp.materialIndex === 0);
    }
    uv.needsUpdate = true;
    _coinGeo.clearGroups();
    _coinGeo.rotateX(Math.PI / 2);
    _coinMat = new THREE.MeshStandardMaterial({
      map: coinAtlasTexture(), roughness: 0.3, metalness: 0.78,
      emissive: 0x6a4200, emissiveIntensity: 0.5, envMapIntensity: 1.35,
    });
  }
  const m = new THREE.Mesh(_coinGeo, _coinMat);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}

// Lote instanciado para todas las monedas de la ruta: 1 draw; giro/bob en el
// vertex shader (matrices base solo se suben al reciclar/recoger/cambiar visibilidad).
let _coinBatchMat = null;
const _coinTimeUniform = { value: 0 };
export function makeCoinBatch(capacity) {
  if (!_coinGeo) makeCoinMesh();
  if (!_coinBatchMat) {
    _coinBatchMat = _coinMat.clone();
    _coinBatchMat.onBeforeCompile = (shader) => {
      shader.uniforms.uCoinTime = _coinTimeUniform;
      shader.vertexShader = 'attribute float aCoinPhase;\nattribute float aCoinYOff;\nuniform float uCoinTime;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          {
            float cang = uCoinTime * 3.2;
            float cc = cos( cang ), ss = sin( cang );
            objectNormal = vec3( cc * objectNormal.x + ss * objectNormal.z, objectNormal.y, -ss * objectNormal.x + cc * objectNormal.z );
          }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            float cang = uCoinTime * 3.2;
            float cc = cos( cang ), ss = sin( cang );
            transformed = vec3( cc * transformed.x + ss * transformed.z,
              transformed.y + aCoinYOff + sin( uCoinTime * 3.0 + aCoinPhase ) * 0.1,
              -ss * transformed.x + cc * transformed.z );
          }`);
    };
    _coinBatchMat.customProgramCacheKey = () => 'toloCoinBatchSpin';
  }
  const cap = Math.max(1, capacity);
  const geo = _coinGeo.clone();
  const phaseArr = new Float32Array(cap);
  const yOffArr = new Float32Array(cap);
  const phaseAttr = new THREE.InstancedBufferAttribute(phaseArr, 1);
  const yOffAttr = new THREE.InstancedBufferAttribute(yOffArr, 1);
  phaseAttr.setUsage(THREE.DynamicDrawUsage);
  yOffAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aCoinPhase', phaseAttr);
  geo.setAttribute('aCoinYOff', yOffAttr);
  const batch = new THREE.InstancedMesh(geo, _coinBatchMat, cap);
  batch.frustumCulled = false;
  batch.castShadow = true;
  batch.count = 0;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.userData = { phaseArr, yOffArr, phaseAttr, yOffAttr, timeUniform: _coinTimeUniform };
  return batch;
}

// ------------------------------------------------------------
//  Rampas de salto: rampa metálica con franjas de peligro,
//  flechas luminosas y balizas amarillas.
// ------------------------------------------------------------
let _rampGeo = null, _rampMat = null, _rampSideMat = null, _rampBeaconMat = null, _rampBeaconGeo = null;
function rampDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#262c38';
  ctx.fillRect(0, 0, 128, 256);
  // placas de metal
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke(); }
  // bordes amarillo/negro de peligro
  for (const x0 of [0, 108]) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, 0, 20, 256); ctx.clip();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x0, 0, 20, 256);
    ctx.fillStyle = '#16181d';
    for (let i = -256; i < 256; i += 36) {
      ctx.beginPath();
      ctx.moveTo(x0, i); ctx.lineTo(x0 + 20, i + 18);
      ctx.lineTo(x0 + 20, i + 36); ctx.lineTo(x0, i + 18);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // flechas chevron hacia adelante
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const cy = 185 - k * 58;
    ctx.globalAlpha = 0.55 + k * 0.2;
    ctx.beginPath();
    ctx.moveTo(34, cy + 18); ctx.lineTo(64, cy - 12); ctx.lineTo(94, cy + 18);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeRampMesh() {
  const H = 0.95, L = 3.9, W = 2.9;
  if (!_rampGeo) {
    _rampGeo = {
      deck: new THREE.BoxGeometry(W, 0.12, L),
      rail: new THREE.BoxGeometry(0.12, 0.14, L),
      support: new THREE.BoxGeometry(W * 0.92, H * 0.86, 0.26),
      brace: new THREE.BoxGeometry(0.14, 0.14, 2.2),
      lip: new THREE.BoxGeometry(W + 0.08, 0.16, 0.16),
    };
    _rampBeaconGeo = new THREE.SphereGeometry(0.13, 10, 8);
  }
  if (!_rampMat) {
    const tex = rampDeckTexture();
    _rampMat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.34,
      roughness: 0.55, metalness: 0.35, envMapIntensity: 0.9,
    });
    _rampSideMat = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.45, metalness: 0.45, emissive: 0x4a3200, emissiveIntensity: 0.45 });
    _rampBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
  }
  const g = new THREE.Group();
  const ang = Math.atan2(H, L);
  const deck = new THREE.Mesh(_rampGeo.deck, _rampMat);
  deck.position.set(0, H / 2 + 0.06, 0);
  deck.rotation.x = ang;
  g.add(deck);
  const beaconBatch = new THREE.InstancedMesh(_rampBeaconGeo, _rampBeaconMat, 2);
  const beaconPos = new Float32Array(6);
  const bDummy = new THREE.Object3D();
  let bi = 0;
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(_rampGeo.rail, _rampSideMat);
    rail.position.set(side * (W / 2 - 0.05), H / 2 + 0.16, 0);
    rail.rotation.x = ang;
    g.add(rail);
    const bx = side * (W / 2 - 0.1), by = H + 0.22, bz = -L / 2 + 0.12;
    beaconPos[bi * 3] = bx; beaconPos[bi * 3 + 1] = by; beaconPos[bi * 3 + 2] = bz;
    bDummy.position.set(bx, by, bz);
    bDummy.scale.setScalar(1);
    bDummy.updateMatrix();
    beaconBatch.setMatrixAt(bi, bDummy.matrix);
    bi++;
  }
  beaconBatch.instanceMatrix.needsUpdate = true;
  beaconBatch.frustumCulled = false;
  g.add(beaconBatch);
  // soporte trasero alto y travesaños
  const support = new THREE.Mesh(_rampGeo.support, _rampSideMat);
  support.position.set(0, (H * 0.86) / 2, -L / 2 + 0.28);
  g.add(support);
  for (const side of [-1, 1]) {
    const brace = new THREE.Mesh(_rampGeo.brace, _rampSideMat);
    brace.position.set(side * (W / 2 - 0.18), 0.35, 0.65);
    brace.rotation.x = ang * 0.55;
    g.add(brace);
  }
  const lip = new THREE.Mesh(_rampGeo.lip, _rampSideMat);
  lip.position.set(0, H + 0.04, -L / 2 + 0.02);
  g.add(lip);
  mergeDirectMeshesByMaterial(g);
  g.userData.ramp = true;
  g.userData.beaconBatch = beaconBatch;
  g.userData.beaconPos = beaconPos;
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}


// Lotes globales de rampas: 3 draw calls para todas las rampas y balizas.
let _rampSideMergedGeo = null;
function getRampSideGeo() {
  if (_rampSideMergedGeo) return _rampSideMergedGeo;
  if (!_rampGeo || !_rampMat) makeRampMesh();
  const H = 0.95, L = 3.9, W = 2.9;
  const ang = Math.atan2(H, L);
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(_rampGeo.rail, _rampSideMat);
    rail.position.set(side * (W / 2 - 0.05), H / 2 + 0.16, 0);
    rail.rotation.x = ang;
    g.add(rail);
  }
  const support = new THREE.Mesh(_rampGeo.support, _rampSideMat);
  support.position.set(0, (H * 0.86) / 2, -L / 2 + 0.28);
  g.add(support);
  for (const side of [-1, 1]) {
    const brace = new THREE.Mesh(_rampGeo.brace, _rampSideMat);
    brace.position.set(side * (W / 2 - 0.18), 0.35, 0.65);
    brace.rotation.x = ang * 0.55;
    g.add(brace);
  }
  const lip = new THREE.Mesh(_rampGeo.lip, _rampSideMat);
  lip.position.set(0, H + 0.04, -L / 2 + 0.02);
  g.add(lip);
  mergeDirectMeshesByMaterial(g);
  const merged = g.children.find((o) => o.isMesh);
  _rampSideMergedGeo = merged ? merged.geometry : _rampGeo.lip;
  return _rampSideMergedGeo;
}

export function makeRampBatch(maxCount) {
  if (!_rampGeo || !_rampMat) makeRampMesh();
  const cap = Math.max(1, maxCount);
  const root = new THREE.Group();
  root.name = 'rampBatch';
  const deck = new THREE.InstancedMesh(_rampGeo.deck, _rampMat, cap);
  const sides = new THREE.InstancedMesh(getRampSideGeo(), _rampSideMat, cap);
  const beacons = new THREE.InstancedMesh(_rampBeaconGeo, _rampBeaconMat, cap * 2);
  for (const inst of [deck, sides, beacons]) {
    inst.frustumCulled = false;
    inst.count = 0;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  root.add(deck, sides, beacons);
  root.userData = {
    deck, sides, beacons,
    beaconOffsets: new Float32Array([
      -(2.9 / 2 - 0.1), 0.95 + 0.22, -3.9 / 2 + 0.12,
      (2.9 / 2 - 0.1), 0.95 + 0.22, -3.9 / 2 + 0.12,
    ]),
  };
  return root;
}

// ------------------------------------------------------------
//  Placas de nitro: almohadilla luminosa sobre el asfalto con
//  flechas chevron, marco neón y balizas que laten.
// ------------------------------------------------------------
let _padGeo = null, _padMat = null, _padGlowMat = null, _padEdgeMat = null, _padBeaconGeo = null;
function nitroPadTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 192);
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, 'rgba(20,90,130,0.82)');
  g.addColorStop(0.5, 'rgba(8,34,64,0.78)');
  g.addColorStop(1, 'rgba(20,90,130,0.82)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(4, 4, 120, 184, 18) : ctx.rect(4, 4, 120, 184);
  ctx.fill();
  ctx.strokeStyle = '#4de8ff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(4, 4, 120, 184, 18) : ctx.rect(4, 4, 120, 184);
  ctx.stroke();
  // chevrones hacia adelante
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {
    const cy = 138 - k * 42;
    ctx.strokeStyle = k === 0 ? '#e8fdff' : k === 1 ? '#7df2ff' : '#38c8ff';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(34, cy + 16);
    ctx.lineTo(64, cy - 14);
    ctx.lineTo(94, cy + 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#bff7ff';
  ctx.font = '900 20px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NITRO', 64, 176);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeNitroPadMesh() {
  if (!_padGeo) {
    _padGeo = {
      plate: new THREE.PlaneGeometry(2.75, 4.05),
      glow: new THREE.PlaneGeometry(3.4, 4.8),
      edge: new THREE.BoxGeometry(0.15, 0.05, 4.05),
      beacon: new THREE.SphereGeometry(0.11, 8, 6),
    };
    _padMat = new THREE.MeshBasicMaterial({
      map: nitroPadTexture(), transparent: true, opacity: 0.95, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
      vertexColors: true,
    });
    _padGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff, transparent: true, opacity: 0.2, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    _padEdgeMat = new THREE.MeshBasicMaterial({ color: 0x7df2ff });
    _padBeaconGeo = _padGeo.beacon;
  }
  const g = new THREE.Group();
  const glow = new THREE.Mesh(_padGeo.glow, _padGlowMat);
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.045; g.add(glow);
  const plate = new THREE.Mesh(_padGeo.plate, _padMat);
  plate.rotation.x = -Math.PI / 2; plate.position.y = 0.062; g.add(plate);
  const beaconBatch = new THREE.InstancedMesh(_padBeaconGeo, _padEdgeMat, 4);
  const beaconPos = new Float32Array(12);
  const bDummy = new THREE.Object3D();
  let bi = 0;
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(_padGeo.edge, _padEdgeMat);
    edge.position.set(side * 1.38, 0.075, 0); g.add(edge);
    for (const bz of [1.98, -1.98]) {
      const bx = side * 1.38, by = 0.16;
      beaconPos[bi * 3] = bx; beaconPos[bi * 3 + 1] = by; beaconPos[bi * 3 + 2] = bz;
      bDummy.position.set(bx, by, bz);
      bDummy.scale.setScalar(1);
      bDummy.updateMatrix();
      beaconBatch.setMatrixAt(bi, bDummy.matrix);
      bi++;
    }
  }
  beaconBatch.instanceMatrix.needsUpdate = true;
  beaconBatch.frustumCulled = false;
  g.add(beaconBatch);
  mergeDirectMeshesByMaterial(g);
  g.userData.nitroPad = true;
  g.userData.beaconBatch = beaconBatch;
  g.userData.beaconPos = beaconPos;
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}


// Lotes globales de placas de nitro: 4 draw calls para todas las placas.
let _padEdgesMergedGeo = null;
function getPadEdgesGeo() {
  if (_padEdgesMergedGeo) return _padEdgesMergedGeo;
  if (!_padGeo) makeNitroPadMesh();
  const geos = [];
  for (const side of [-1, 1]) {
    const g = _padGeo.edge.clone();
    g.translate(side * 1.38, 0.075, 0);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false) || geos[0];
  for (const g of geos) if (g !== merged) g.dispose();
  _padEdgesMergedGeo = merged;
  return merged;
}

let _padBatchGlowGeo = null, _padBatchPlateGeo = null;
function getPadBatchGlowGeo() {
  if (_padBatchGlowGeo) return _padBatchGlowGeo;
  _padBatchGlowGeo = _padGeo.glow.clone().rotateX(-Math.PI / 2).translate(0, 0.045, 0);
  return _padBatchGlowGeo;
}
function getPadBatchPlateGeo() {
  if (_padBatchPlateGeo) return _padBatchPlateGeo;
  const plate = _padGeo.plate.clone().rotateX(-Math.PI / 2).translate(0, 0.062, 0);
  const pn = plate.attributes.position.count;
  const pc = new Float32Array(pn * 3);
  for (let i = 0; i < pn; i++) { pc[i * 3] = 1; pc[i * 3 + 1] = 1; pc[i * 3 + 2] = 1; }
  plate.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const edges = getPadEdgesGeo().clone();
  const uv = edges.attributes.uv;
  if (uv) {
    // Muestrea el chevron claro (#e8fdff) del mapa y lo tinta cian por vértice.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.354);
  }
  const en = edges.attributes.position.count;
  const ec = new Float32Array(en * 3);
  const cyan = new THREE.Color(0x7df2ff);
  for (let i = 0; i < en; i++) { ec[i * 3] = cyan.r; ec[i * 3 + 1] = cyan.g; ec[i * 3 + 2] = cyan.b; }
  edges.setAttribute('color', new THREE.BufferAttribute(ec, 3));
  const merged = mergeGeometries([plate, edges], false);
  if (merged) { merged.computeBoundingSphere(); _padBatchPlateGeo = merged; }
  else _padBatchPlateGeo = plate;
  return _padBatchPlateGeo;
}

export function makeNitroPadBatch(maxCount) {
  if (!_padGeo) makeNitroPadMesh();
  const cap = Math.max(1, maxCount);
  const root = new THREE.Group();
  root.name = 'nitroPadBatch';
  const glow = new THREE.InstancedMesh(getPadBatchGlowGeo(), _padGlowMat, cap);
  const plate = new THREE.InstancedMesh(getPadBatchPlateGeo(), _padMat, cap);
  const edges = new THREE.InstancedMesh(getPadEdgesGeo(), _padEdgeMat, cap);
  const beacons = new THREE.InstancedMesh(_padBeaconGeo, _padEdgeMat, cap * 4);
  for (const inst of [glow, plate, edges, beacons]) {
    inst.frustumCulled = false;
    inst.count = 0;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  edges.visible = false;
  root.add(glow, plate, edges, beacons);
  root.userData = {
    glow, plate, edges, beacons,
    beaconOffsets: new Float32Array([
      -1.38, 0.16, 1.98, 1.38, 0.16, 1.98,
      -1.38, 0.16, -1.98, 1.38, 0.16, -1.98,
    ]),
  };
  return root;
}

// ------------------------------------------------------------
//  Neón bajo la moto
// ------------------------------------------------------------
let _underglowTex = null, _underglowGeo = null;
function getUnderglowTex() {
  if (_underglowTex) return _underglowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _underglowTex = new THREE.CanvasTexture(c);
  _underglowTex.colorSpace = THREE.SRGBColorSpace;
  return _underglowTex;
}
function getUnderglowGeo() {
  if (!_underglowGeo) _underglowGeo = new THREE.PlaneGeometry(3.1, 4.6);
  return _underglowGeo;
}

// Permite tamaño por punto en PointsMaterial (atributo aPointSize).
function enablePointSizes(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aPointSize;\n' + shader.vertexShader.replace(
      'gl_PointSize = size;', 'gl_PointSize = size * aPointSize;'
    );
  };
  mat.customProgramCacheKey = () => 'toloPointSizes';
  return mat;
}

// Halos delanteros y traseros de todas las motos en un solo Points con
// tamaño y color por punto (aPointSize).
export function makeRacerGlowBatch(maxCount) {
  const cap = Math.max(1, maxCount);
  const root = new THREE.Group();
  root.name = 'racerGlowBatch';
  const total = cap * 2;
  const pos = new Float32Array(total * 3);
  const col = new Float32Array(total * 4);
  const sizes = new Float32Array(total);
  for (let i = 0; i < cap; i++) {
    const h = i, t = cap + i;
    pos[h * 3 + 1] = -999; pos[t * 3 + 1] = -999;
    col[h * 4] = 1; col[h * 4 + 1] = 1; col[h * 4 + 2] = 1; col[h * 4 + 3] = 0.84;
    col[t * 4] = 1; col[t * 4 + 1] = 0.18; col[t * 4 + 2] = 0.12; col[t * 4 + 3] = 0.68;
    sizes[h] = 0.96; sizes[t] = 0.5;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aPointSize', new THREE.BufferAttribute(sizes, 1));
  const mat = enablePointSizes(new THREE.PointsMaterial({
    map: getGlowMat('warm').map, color: 0xffffff, size: 1, vertexColors: true,
    transparent: true, opacity: 1, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);
  root.userData = { points, pos, posAttr, cap, geo, mat };
  return root;
}

// Sombras de todas las motos en un solo InstancedMesh.
export function makeRacerShadowBatch(maxCount) {
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.55, 2.75), getShadowMat(), Math.max(1, maxCount));
  inst.frustumCulled = false;
  inst.castShadow = false;
  inst.count = 0;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return inst;
}

export function setBikeNeon(bike, colorHex) {
  if (!bike || !bike.underglow) return;
  if (colorHex == null) {
    bike.underglow.visible = false;
    return;
  }
  bike.underglow.visible = true;
  bike.underglow.material.color.setHex(colorHex);
  bike.underglow.material.opacity = 0.58;
}
