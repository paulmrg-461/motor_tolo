// ============================================================
//  MOTOS 3D, armas y accesorios procedurales
//  Todo construido con geometrías Three.js: cero texturas externas.
// ============================================================
import * as THREE from 'three';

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
  return new THREE.MeshBasicMaterial({
    map: _lightPoolTex, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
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

export function makeBike(cfg, opts = {}) {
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
  lean.add(headGlow);
  const tailGlow = new THREE.Sprite(getGlowMat('red'));
  tailGlow.position.set(0, 0.86, 0.98 * long);
  tailGlow.scale.set(0.58, 0.58, 1);
  lean.add(tailGlow);

  // haz de luz delantero y charco de luz en el piso (ruta nocturna)
  const beam = mesh(
    new THREE.ConeGeometry(2.35, 9.5, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffeec2, transparent: true, opacity: 0.075, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    0, 0.78, -4.75 * long - 0.3
  );
  beam.rotation.x = Math.PI / 2;
  beam.visible = false;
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

  // sombra suave de contacto
  const shadow = mesh(new THREE.PlaneGeometry(1.85, 2.85), getShadowMat(), 0, 0.016, 0.02);
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);

  root.userData.bike = {
    lean, wheelF, wheelR: wheelRR, flame, bodyMat, accentMat, style, shadow,
    long, headlight: null, headGlow, tailGlow, beam, lightPool,
  };
  return root;
}

export function paintBike(bikeRoot, color, accent) {
  const b = bikeRoot?.userData?.bike;
  if (!b) return;
  b.bodyMat.color.set(color);
  b.accentMat.color.set(accent);
}

// ------------------------------------------------------------
//  Armas y objetos coleccionables (modelos 3D simples)
// ------------------------------------------------------------
export function makeWeaponModel(type) {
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
    default: {
      const glove = mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xd9534f, { roughness: 0.8 }), 0, 0.4, 0);
      g.add(glove);
    }
  }
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
  return g;
}

export function makePickupMesh(type) {
  const g = new THREE.Group();
  const model = makeWeaponModel(type);
  model.scale.setScalar(1.15);
  model.position.y = 0.1;
  g.add(model);
  // halo / anillo en el piso
  const ring = mesh(
    new THREE.RingGeometry(0.55, 0.78, 22),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
    0, 0.04, 0
  );
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  const beam = mesh(
    new THREE.CylinderGeometry(0.22, 0.55, 2.6, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe98a, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
    0, 1.35, 0
  );
  g.add(beam);
  g.userData.spin = model;
  g.userData.ring = ring;
  return g;
}

// Carro de tráfico simple para la carretera
export function makeTrafficCar(colors = [0x2f6df6, 0xe8352f, 0xf1c40f, 0xecf0f1, 0x2ecc71]) {
  const g = new THREE.Group();
  const color = colors[(Math.random() * colors.length) | 0];
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.3, metalness: 0.35, clearcoat: 0.75, clearcoatRoughness: 0.16, envMapIntensity: 1.1,
  });
  const dark = mat(0x14171d, { roughness: 0.55, metalness: 0.45, envMapIntensity: 0.8 });
  const glass = mat(0xa9d8ff, { roughness: 0.07, transparent: true, opacity: 0.42, metalness: 0.15, envMapIntensity: 1.2 });
  const body = mesh(new THREE.BoxGeometry(1.75, 0.55, 3.8), bodyMat, 0, 0.56, 0);
  g.add(body);
  const cabin = mesh(new THREE.BoxGeometry(1.58, 0.5, 1.95), bodyMat, 0, 1.02, 0.1);
  g.add(cabin);
  const windshield = mesh(new THREE.BoxGeometry(1.42, 0.34, 0.05), glass, 0, 1.05, -0.89);
  windshield.rotation.x = -0.18;
  g.add(windshield);
  const rearGlass = mesh(new THREE.BoxGeometry(1.42, 0.31, 0.05), glass, 0, 1.04, 1.09);
  g.add(rearGlass);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), dark, sx * 0.86, 0.34, sz * 1.2);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);
    }
  }
  const lightMat = mat(0xfff1ba, { emissive: 0xffe08a, emissiveIntensity: 1.2 });
  const tailMat = mat(0xff2d2d, { emissive: 0xff1a1a, emissiveIntensity: 1.5 });
  for (const sx of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.36, 0.15, 0.05), lightMat, sx * 0.55, 0.62, -1.91));
    g.add(mesh(new THREE.BoxGeometry(0.34, 0.14, 0.05), tailMat, sx * 0.55, 0.64, 1.91));
  }
  const shadow = mesh(new THREE.PlaneGeometry(3.1, 5.4), getShadowMat(), 0, 0.018, 0);
  shadow.rotation.x = -Math.PI / 2;
  g.add(shadow);
  // halos suaves de faros y luces traseras
  const hglow = new THREE.Sprite(getGlowMat('warm'));
  hglow.position.set(0, 0.64, -1.98);
  hglow.scale.set(1.25, 1.25, 1);
  g.add(hglow);
  const tglow = new THREE.Sprite(getGlowMat('red'));
  tglow.position.set(0, 0.66, 1.98);
  tglow.scale.set(0.85, 0.85, 1);
  g.add(tglow);
  return g;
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
