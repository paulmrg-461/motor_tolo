// ============================================================
//  Pilotos 3D: personajes diversos usando los GLB embebidos
//  (Quaternius Universal Base Characters, CC0) con pose de moto.
//  Los brazos se resuelven con IK de dos huesos para agarrar el
//  manubrio real de cada moto y separarse al pegar con cada mano.
// ============================================================
import * as THREE from 'three';
import { makeRiggedCharacter } from './rigged.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _v5 = new THREE.Vector3();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qc = new THREE.Quaternion();
const BAR_OFFSET = new THREE.Vector3(0, 0.055, -0.095);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const _tGripL = new THREE.Vector3();
const _tGripR = new THREE.Vector3();
const _tTarget = new THREE.Vector3();
const _tPole = new THREE.Vector3();
const _tAux = new THREE.Vector3();
const _tAux2 = new THREE.Vector3();
const _qh1 = new THREE.Quaternion();
const _qh2 = new THREE.Quaternion();
const _hm = new THREE.Matrix4();
const _hx = new THREE.Vector3();
const _hy = new THREE.Vector3();
const _hz = new THREE.Vector3();

const DEFAULT_FIT = {
  seatY: 0.92, seatZ: 0.25,
  grips: {
    left: new THREE.Vector3(-0.44, 1.1, -0.46),
    right: new THREE.Vector3(0.44, 1.1, -0.46),
  },
};

function applyBone(root, name, rx, ry, rz) {
  const b = root.getObjectByName(name);
  if (!b) return;
  if (!b.userData.baseQ) b.userData.baseQ = b.quaternion.clone();
  b.quaternion.copy(b.userData.baseQ);
  _e.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_e);
  b.quaternion.multiply(_q);
}

// Matriz de un hueso relativa a la raíz del modelo (sin incluir la raíz).
function localMatrixInRoot(root, obj, out) {
  const chain = [];
  let o = obj;
  while (o && o !== root) { chain.push(o); o = o.parent; }
  out.identity();
  const m = new THREE.Matrix4();
  for (let i = chain.length - 1; i >= 0; i--) {
    chain[i].updateMatrix();
    m.copy(chain[i].matrix);
    out.multiply(m);
  }
  return out;
}

// Pose sentado en moto: piernas abiertas y flexionadas, torso inclinado
// hacia adelante. Los brazos parten de esta base y luego el IK los lleva
// a las agarraderas del manubrio.
export function poseRider(root) {
  // piernas
  applyBone(root, 'thigh_l', -1.08, 0.0, 0.32);
  applyBone(root, 'thigh_r', -1.08, 0.0, -0.32);
  applyBone(root, 'calf_l', 1.18, 0.0, 0.0);
  applyBone(root, 'calf_r', 1.18, 0.0, 0.0);
  applyBone(root, 'foot_l', -0.28, 0.0, 0.0);
  applyBone(root, 'foot_r', -0.28, 0.0, 0.0);
  // torso inclinado hacia el tanque (más agresivo para deportivas)
  applyBone(root, 'spine_01', 0.4, 0.0, 0.0);
  applyBone(root, 'spine_02', 0.36, 0.0, 0.0);
  applyBone(root, 'spine_03', 0.3, 0.0, 0.0);
  applyBone(root, 'neck_01', -0.36, 0.0, 0.0);
  applyBone(root, 'Head', -0.3, 0.0, 0.0);
  // brazos: pose base (el IK la corrige cada cuadro)
  applyBone(root, 'clavicle_l', 0.0, 0.0, -0.16);
  applyBone(root, 'clavicle_r', 0.0, 0.0, 0.16);
  applyBone(root, 'upperarm_l', -0.92, 0.0, -0.32);
  applyBone(root, 'upperarm_r', -0.92, 0.0, 0.32);
  applyBone(root, 'lowerarm_l', -0.55, 0.0, 0.0);
  applyBone(root, 'lowerarm_r', -0.55, 0.0, 0.0);
  // manos y dedos relajados (luego el IK orienta la muñeca)
  for (const side of ['l', 'r']) {
    applyBone(root, 'hand_' + side, 0, 0, 0);
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      for (let i = 1; i <= 3; i++) applyBone(root, `${f}_0${i}_${side}`, 0.68, 0, 0);
    }
    for (let i = 1; i <= 3; i++) applyBone(root, `thumb_0${i}_${side}`, 0.6, 0, 0);
  }
}

function makeFallbackRider(cfg) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: cfg.skin ?? 0xc98d63, roughness: 0.65 });
  const jacket = new THREE.MeshStandardMaterial({ color: cfg.shirt ?? 0xe8352f, roughness: 0.7 });
  const sleeveMat = (cfg.camisilla || cfg.sleeveless) ? skin : jacket;
  const pants = new THREE.MeshStandardMaterial({ color: cfg.shorts ?? 0x1b2436, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), jacket);
  torso.position.set(0, 1.12, 0.04);
  torso.rotation.x = 0.22;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin);
  head.position.set(0, 1.5, 0.03);
  g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.178, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: cfg.hair ?? 0x24170f, roughness: 0.9 }));
  hair.position.copy(head.position);
  g.add(hair);
  if (cfg.bigTeeth || cfg.teeth) {
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), new THREE.MeshStandardMaterial({ color: 0xfbfaf2, roughness: 0.32 }));
    teeth.position.set(0, 1.49, 0.165);
    g.add(teeth);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.38, 4, 8), sleeveMat);
    arm.position.set(sx * 0.31, 1.18, 0.24);
    arm.rotation.x = -1.05;
    arm.rotation.z = sx * 0.2;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), dark);
    hand.position.set(sx * 0.34, 1.0, 0.58);
    g.add(hand);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.42, 4, 8), pants);
    leg.position.set(sx * 0.2, 0.72, 0.16);
    leg.rotation.x = Math.PI / 2.6;
    g.add(leg);
  }
  return g;
}

// Orienta la mano: el hueso +Y (de la muñeca a los dedos) apunta en fingerDir
// y el eje X local queda alineado con el eje del manubrio (X del modelo).
function setHandQuat(out, fingerDir, xAxis) {
  _hy.copy(fingerDir).normalize();
  _hx.copy(xAxis).addScaledVector(_hy, -xAxis.dot(_hy));
  if (_hx.lengthSq() < 1e-6) _hx.set(1, 0, 0);
  _hx.normalize();
  _hz.crossVectors(_hx, _hy).normalize();
  _hm.makeBasis(_hx, _hy, _hz);
  out.setFromRotationMatrix(_hm);
  return out;
}

function setupArmIK(model, upperName, lowerName, handName, side) {
  const upper = model.getObjectByName(upperName);
  const lower = model.getObjectByName(lowerName);
  const hand = model.getObjectByName(handName);
  if (!upper || !lower || !hand) return null;
  const pm = new THREE.Matrix4();
  localMatrixInRoot(model, upper.parent, pm);
  const parentQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  pm.decompose(tmpPos, parentQuat, tmpScale);
  const shoulder = upper.position.clone().applyMatrix4(pm);
  const qU0 = upper.quaternion.clone();
  const qL0 = lower.quaternion.clone();
  const qH0 = hand.quaternion.clone();
  const elbowLocal = lower.position.clone();
  const wristLocal = hand.position.clone();
  const L1 = elbowLocal.length();
  const L2 = wristLocal.length();
  const dirULocal = elbowLocal.clone().normalize();
  const dirLLocal = wristLocal.clone().normalize();
  const baseUpperDir = dirULocal.clone().applyQuaternion(qU0).applyQuaternion(parentQuat);
  const lowerParentQ = parentQuat.clone().multiply(qU0);
  const baseLowerDir = dirLLocal.clone().applyQuaternion(qL0).applyQuaternion(lowerParentQ);
  const sideSign = Math.abs(shoulder.x) > 1e-4 ? Math.sign(shoulder.x) : (side < 0 ? 1 : -1);
  // Agarre del manubrio: dedos hacia adelante/abajo, eje de la mano en X.
  const barHandQ = setHandQuat(new THREE.Quaternion(), new THREE.Vector3(0, -0.48, 0.88), X_AXIS);
  const heldHandQ = setHandQuat(new THREE.Quaternion(), new THREE.Vector3(0, 0.92, 0.18), X_AXIS);
  return {
    side, upper, lower, hand,
    parentQuat, invParentQuat: parentQuat.clone().invert(),
    shoulder, qU0, qL0, qH0,
    L1, L2, dirULocal, dirLLocal,
    baseUpperDir, baseLowerDir, sideSign, barHandQ, heldHandQ,
  };
}

export function createRider(cfg, fit = null) {
  const useFit = fit || DEFAULT_FIT;
  const mount = new THREE.Group();
  mount.position.set(0, useFit.seatY ?? DEFAULT_FIT.seatY, useFit.seatZ ?? DEFAULT_FIT.seatZ);
  const model = makeRiggedCharacter(cfg, 0, { showTag: false });
  if (!model) {
    const fb = makeFallbackRider(cfg);
    fb.scale.setScalar(cfg.size === 'big' ? 0.92 : cfg.size === 'tall' ? 0.95 : cfg.size === 'small' ? 0.74 : 0.82);
    fb.rotation.y = Math.PI;
    const sc = fb.scale.x;
    fb.position.set(0, -(0.92 * sc), 0);
    mount.add(fb);
    mount.userData.rider = { fallback: true };
    return mount;
  }
  const parts = model.userData.parts;
  for (const k of ['shadow', 'ring', 'chargeRing', 'stars', 'tag']) {
    if (parts[k]) parts[k].visible = false;
  }
  model.traverse((o) => {
    if (o.isSprite) o.visible = false;
  });
  poseRider(model);

  // Escala general más cercana a un adulto real sobre la moto (los brazos
  // alcanzan el manubrio) manteniendo la diferencia grandotes / chiquitos.
  const sizeMul = cfg.size === 'big' ? 1.12 : cfg.size === 'small' ? 0.88 : cfg.size === 'tall' ? 1.14 : 1.0;
  const scale = 0.85 * sizeMul;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI;

  // Colocar la pelvis justo sobre el anclaje del asiento de la moto.
  const pelvisMat = new THREE.Matrix4();
  const pelvisBone = model.getObjectByName('pelvis');
  if (pelvisBone) {
    localMatrixInRoot(model, pelvisBone, pelvisMat);
    const pl = new THREE.Vector3().setFromMatrixPosition(pelvisMat);
    const hipLift = 0.025;
    model.position.set(scale * pl.x, hipLift - scale * pl.y, scale * pl.z);
  } else {
    model.position.set(0, -0.7, 0);
  }

  mount.add(model);
  const gripL = useFit.grips?.left || DEFAULT_FIT.grips.left;
  const gripR = useFit.grips?.right || DEFAULT_FIT.grips.right;
  const arms = {
    left: setupArmIK(model, 'upperarm_l', 'lowerarm_l', 'hand_l', -1),
    right: setupArmIK(model, 'upperarm_r', 'lowerarm_r', 'hand_r', 1),
  };
  const ik = {
    model, scale,
    modelPos: model.position.clone(),
    modelQuat: model.quaternion.clone(),
    invModelQuat: model.quaternion.clone().invert(),
    gripL: gripL.clone(),
    gripR: gripR.clone(),
    arms,
  };
  mount.userData.rider = { model, rig: model.userData.rig, fallback: false, ik, scale };
  mount.userData.heldWeapon = null;
  mount.userData.weaponSide = 1;
  // Auto-ajuste: si el piloto (sobre todo los chiquitos) no alcanza el
  // manubrio, se corre hacia el tanque. Además dejamos un margen de codo
  // flexionado (~87% del alcance) para que no se vea de brazos estirados.
  for (let pass = 0; pass < 10; pass++) {
    let worst = -1e9;
    for (const pair of [[arms.left, ik.gripL], [arms.right, ik.gripR]]) {
      const arm = pair[0];
      if (!arm) continue;
      const g = leanToModel(new THREE.Vector3(), pair[1], mount, ik);
      const tgt = barTargetFor(new THREE.Vector3(), arm, g);
      const comfort = (arm.L1 + arm.L2) * 0.87;
      const need = tgt.distanceTo(arm.shoulder) - comfort;
      if (need > worst) worst = need;
    }
    if (worst <= 0.004) break;
    model.position.z -= worst * scale * 1.15;
    ik.modelPos.copy(model.position);
  }
  ik.baseModelPos = model.position.clone();
  // Pose inicial: manos sujetando el manubrio desde el menú.
  updateRiderPose(mount, { time: 0, speedRatio: 0.12, steer: 0 });
  return mount;
}

function solveArm(arm, targetLocal, poleLocal, actW = 0, readyW = 0) {
  if (!arm) return;
  // distancia hombro -> muñeca (objetivo limitado al alcance del brazo)
  _v1.copy(targetLocal).sub(arm.shoulder);
  let dist = _v1.length();
  const maxR = arm.L1 + arm.L2 - 0.004;
  const minR = Math.abs(arm.L1 - arm.L2) + 0.004;
  if (dist < 1e-5) { _v1.set(0, 0, 1); dist = 1; }
  if (dist > maxR) { _v1.multiplyScalar(maxR / dist); dist = maxR; }
  else if (dist < minR) { _v1.multiplyScalar(minR / dist); dist = minR; }
  const dir = _v2.copy(_v1).multiplyScalar(1 / dist);

  const a = (arm.L1 * arm.L1 - arm.L2 * arm.L2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, arm.L1 * arm.L1 - a * a));
  // dirección de flexión del codo (pole) perpendicular a la línea hombro-muñeca
  const p = _v3.copy(poleLocal).addScaledVector(dir, -poleLocal.dot(dir));
  if (p.lengthSq() < 1e-6) {
    p.set(0, 0, -1).addScaledVector(dir, dir.z);
    if (p.lengthSq() < 1e-6) p.set(1, 0, 0);
  }
  p.normalize();

  // posición/dirección del codo
  const elbowDir = _v4.copy(dir).multiplyScalar(a).addScaledVector(p, h).normalize();

  // rotar el hueso superior para alinear el codo
  _qa.setFromUnitVectors(arm.baseUpperDir, elbowDir);
  _qb.copy(arm.parentQuat).multiply(arm.qU0); // orientación base en espacio modelo
  _qb.premultiply(_qa);
  arm.upper.quaternion.copy(arm.invParentQuat).multiply(_qb);

  // hueso inferior: padre = orientación actual del superior
  const upperParentQ = _qc.copy(arm.parentQuat).multiply(arm.upper.quaternion);
  const elbowPos = _v3.copy(arm.shoulder).addScaledVector(elbowDir, arm.L1);
  const targetEff = _v4.copy(arm.shoulder).addScaledVector(dir, dist);
  const dL = targetEff.sub(elbowPos).normalize();
  const curLowerDir = _v1.copy(arm.dirLLocal).applyQuaternion(arm.qL0).applyQuaternion(upperParentQ);
  _qa.setFromUnitVectors(curLowerDir, dL);
  const qLowerBase = _qb.copy(upperParentQ).multiply(arm.qL0);
  qLowerBase.premultiply(_qa);
  arm.lower.quaternion.copy(upperParentQ).invert().multiply(qLowerBase);

  // mano: agarre del manubrio, objeto en alto o puño extendido al golpear
  const qHandModel = _qh1.copy(arm.barHandQ);
  if (readyW > 0.001) {
    qHandModel.slerp(arm.heldHandQ, readyW);
  }
  if (actW > 0.001) {
    setHandQuat(_qh2, dL, X_AXIS);
    qHandModel.slerp(_qh2, actW);
  }
  arm.hand.quaternion.copy(qLowerBase).invert().multiply(qHandModel);
}

// Convierte un punto del espacio de la moto (lean) al espacio local del modelo.
function leanToModel(out, point, mount, ik) {
  _qa.copy(mount.quaternion).invert();
  out.copy(point)
    .sub(mount.position)
    .applyQuaternion(_qa)
    .sub(ik.modelPos)
    .applyQuaternion(ik.invModelQuat)
    .multiplyScalar(1 / ik.scale);
  return out;
}

function barTargetFor(out, arm, gripModel) {
  out.copy(gripModel).add(BAR_OFFSET);
  out.x -= Math.sign(gripModel.x || arm.sideSign) * 0.012;
  return out;
}

// Actualiza la pose de los brazos: agarre del manubrio, carga del golpe y
// golpe con la mano izquierda o derecha (con o sin objeto en la mano).
const ARMS = ['left', 'right'];

export function updateRiderPose(riderMount, opts = {}) {
  const rider = riderMount?.userData?.rider;
  if (!rider || !rider.model || rider.fallback) return;
  const ik = rider.ik;
  if (!ik) return;
  const {
    attackSide = 1, attackAmt = 0, charging = false, chargeSide = 0, charge = 0,
    steer = 0, speedRatio = 0.12, time = 0, pitch = 0, boosting = false, phase = 0,
  } = opts;
  const amt = Math.max(0, Math.min(1, Number(attackAmt) || 0));
  const cw = charging ? (0.35 + 0.65 * Math.max(0, Math.min(1, Number(charge) || 0))) : 0;

  // Animación sutil del cuerpo sobre la moto: rebote de suspensión, inclinación
  // al doblar y empuje al acelerar/frenar. Las manos siguen clavadas en el
  // manubrio porque el IK recalcula los brazos cada cuadro.
  const base = ik.baseModelPos || ik.modelPos;
  const sr = Math.max(0, Math.min(1.3, Number(speedRatio) || 0));
  const atkDir = attackSide >= 0 ? 1 : -1;
  const atkLunge = amt * 0.115;
  const atkLeaning = atkDir * amt * 0.018;
  const bobY = Math.sin(time * 9.2 + (phase || 0)) * 0.0145 * sr + (boosting ? 0.008 : 0);
  const swayX = (Number(steer) || 0) * 0.048 * sr + Math.sin(time * 2.1 + (phase || 0) * 0.7) * 0.006 * sr + atkLeaning;
  const swayZ = (Number(pitch) || 0) * 0.44 + Math.cos(time * 7.4 + (phase || 0)) * 0.010 * sr + atkLunge;
  ik.model.position.set(base.x + swayX, base.y + bobY, base.z + swayZ);
  ik.modelPos.copy(ik.model.position);

  const gLeft = leanToModel(_tGripL, ik.gripL, riderMount, ik);
  const gRight = leanToModel(_tGripR, ik.gripR, riderMount, ik);
  const heldSide = riderMount.userData.heldWeapon ? (riderMount.userData.weaponSide || 1) : 0;

  for (let ai = 0; ai < ARMS.length; ai++) {
    const name = ARMS[ai];
    const arm = ik.arms[name];
    if (!arm) continue;
    const side = arm.side; // -1 izquierda, +1 derecha
    const sgn = arm.sideSign; // dirección lateral del brazo en espacio modelo
    const gripModel = name === 'left' ? gLeft : gRight;
    const target = barTargetFor(_tTarget, arm, gripModel);
    const pole = _tPole.set(sgn * 0.85, -0.55, -0.35);
    let actW = 0;
    let readyW = 0;
    if (charging && side === (chargeSide || 1)) {
      const wt = _tAux.copy(arm.shoulder).add(_tAux2.set(sgn * 0.22, 0.20, -0.16));
      target.lerp(wt, cw);
      pole.lerp(_tAux2.set(sgn * 0.98, 0.06, -0.12), cw);
      actW = cw;
    } else if (amt > 0 && side === (attackSide || 1)) {
      const pt = _tAux.copy(arm.shoulder).add(_tAux2.set(sgn * 0.40, -0.01, 0.60));
      target.lerp(pt, amt);
      pole.lerp(_tAux2.set(sgn * 1.02, 0.14, -0.02), amt);
      actW = amt;
    } else if (heldSide === side) {
      // arma en mano: brazo flexionado con el objeto en alto, listo para pegar
      target.copy(arm.shoulder).add(_tAux2.set(sgn * 0.16, 0.06, 0.12));
      pole.set(sgn * 0.95, -0.35, -0.15);
      readyW = 1;
    }
    solveArm(arm, target, pole, actW, readyW);
  }
}

// Compatibilidad con llamadas antiguas.
export function setRiderAttackPose(riderMount, side, amount = 1, weapon = 'fists') {
  updateRiderPose(riderMount, { attackSide: side, attackAmt: amount, weapon });
}

export function mountWeaponOnRider(riderMount, weaponMesh, side = 1) {
  const rider = riderMount?.userData?.rider;
  if (!rider || !rider.model) return;
  if (!weaponMesh) {
    const prev = riderMount.userData.heldWeapon;
    if (prev?.parent) prev.parent.remove(prev);
    riderMount.userData.heldWeapon = null;
    riderMount.userData.weaponSide = 0;
    return;
  }
  const s = side < 0 ? -1 : 1;
  const hand = rider.model.getObjectByName(s < 0 ? 'hand_l' : 'hand_r') || rider.model;
  const prev = riderMount.userData.heldWeapon;
  if (prev && prev !== weaponMesh && prev.parent) prev.parent.remove(prev);
  if (weaponMesh.parent && weaponMesh.parent !== hand) weaponMesh.parent.remove(weaponMesh);
  if (weaponMesh.parent !== hand) hand.add(weaponMesh);
  weaponMesh.scale.setScalar(0.62);
  weaponMesh.position.set(0, 0.045, 0);
  weaponMesh.rotation.set(0, 0, 0);
  riderMount.userData.heldWeapon = weaponMesh;
  riderMount.userData.weaponSide = s;
}
