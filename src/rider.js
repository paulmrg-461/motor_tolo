// ============================================================
//  Pilotos 3D: personajes diversos usando los GLB embebidos
//  (Quaternius Universal Base Characters, CC0) con pose de moto.
// ============================================================
import * as THREE from 'three';
import { makeRiggedCharacter } from './rigged.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

function applyBone(root, name, rx, ry, rz) {
  const b = root.getObjectByName(name);
  if (!b) return;
  if (!b.userData.baseQ) b.userData.baseQ = b.quaternion.clone();
  b.quaternion.copy(b.userData.baseQ);
  _e.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_e);
  b.quaternion.multiply(_q);
}

// Pose sentado en moto: piernas abiertas y flexionadas, torso inclinado
// hacia adelante y brazos estirados al manubrio. Se ajusta respecto al
// bind pose original guardado en baseQ.
export function poseRider(root) {
  // piernas
  applyBone(root, 'thigh_l', -1.08, 0.0, 0.32);
  applyBone(root, 'thigh_r', -1.08, 0.0, -0.32);
  applyBone(root, 'calf_l', 1.18, 0.0, 0.0);
  applyBone(root, 'calf_r', 1.18, 0.0, 0.0);
  applyBone(root, 'foot_l', -0.28, 0.0, 0.0);
  applyBone(root, 'foot_r', -0.28, 0.0, 0.0);
  // torso inclinado
  applyBone(root, 'spine_01', 0.13, 0.0, 0.0);
  applyBone(root, 'spine_02', 0.12, 0.0, 0.0);
  applyBone(root, 'spine_03', 0.1, 0.0, 0.0);
  applyBone(root, 'neck_01', -0.16, 0.0, 0.0);
  applyBone(root, 'Head', -0.1, 0.0, 0.0);
  // brazos al manubrio
  applyBone(root, 'clavicle_l', 0.0, 0.0, -0.16);
  applyBone(root, 'clavicle_r', 0.0, 0.0, 0.16);
  applyBone(root, 'upperarm_l', -0.92, 0.0, -0.32);
  applyBone(root, 'upperarm_r', -0.92, 0.0, 0.32);
  applyBone(root, 'lowerarm_l', -0.55, 0.0, 0.0);
  applyBone(root, 'lowerarm_r', -0.55, 0.0, 0.0);
}

function makeFallbackRider(cfg) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: cfg.skin ?? 0xc98d63, roughness: 0.65 });
  const jacket = new THREE.MeshStandardMaterial({ color: cfg.shirt ?? 0xe8352f, roughness: 0.7 });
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
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.38, 4, 8), jacket);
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

export function createRider(cfg) {
  const mount = new THREE.Group();
  const model = makeRiggedCharacter(cfg, 0, { showTag: false });
  if (!model) {
    const fb = makeFallbackRider(cfg);
    fb.scale.setScalar(cfg.size === 'big' ? 0.92 : cfg.size === 'small' ? 0.74 : 0.82);
    fb.rotation.y = Math.PI;
    fb.position.set(0, 0.1, 0.18);
    mount.add(fb);
    mount.userData.rider = { fallback: true };
    return mount;
  }
  const parts = model.userData.parts;
  for (const k of ['shadow', 'ring', 'chargeRing', 'stars', 'tag']) {
    if (parts[k]) parts[k].visible = false;
  }
  // Quitamos la sombra de pie y cualquier anillo de fútbol.
  model.traverse((o) => {
    if (o.isSprite) o.visible = false;
  });
  poseRider(model);
  const scale = cfg.size === 'big' ? 0.84 : cfg.size === 'small' ? 0.66 : 0.75;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI;
  model.position.set(0, 0.1, 0.22);
  mount.add(model);
  mount.userData.rider = { model, rig: model.userData.rig, fallback: false };
  return mount;
}

// Animación de golpe/brazo durante ataque. Se aplica sobre la pose base.
export function setRiderAttackPose(riderMount, side, amount = 1, weapon = 'fists') {
  const rider = riderMount?.userData?.rider;
  if (!rider || !rider.model) return;
  const model = rider.model;
  const armName = side < 0 ? 'upperarm_l' : 'upperarm_r';
  const lowerName = side < 0 ? 'lowerarm_l' : 'lowerarm_r';
  const arm = model.getObjectByName(armName);
  const lower = model.getObjectByName(lowerName);
  if (!arm || !lower) return;
  if (!arm.userData.poseQ) arm.userData.poseQ = arm.quaternion.clone();
  if (!lower.userData.poseQ) lower.userData.poseQ = lower.quaternion.clone();
  arm.quaternion.copy(arm.userData.poseQ);
  lower.quaternion.copy(lower.userData.poseQ);
  if (amount <= 0.001) return;
  // swing lateral: el brazo barre hacia el costado del golpe
  const swing = Math.sin(Math.min(1, amount) * Math.PI);
  const dir = side < 0 ? 1 : -1;
  _e.set(-0.35 * swing, dir * 1.05 * swing, dir * 0.55 * swing, 'XYZ');
  _q.setFromEuler(_e);
  arm.quaternion.multiply(_q);
  _e.set(-0.55 * swing, 0, 0, 'XYZ');
  _q.setFromEuler(_e);
  lower.quaternion.multiply(_q);
}

export function mountWeaponOnRider(riderMount, weaponMesh, side = 1) {
  const rider = riderMount?.userData?.rider;
  if (!rider || !rider.model) return;
  const hand = rider.model.getObjectByName('hand_r') || rider.model;
  if (riderMount.userData.heldWeapon) {
    if (riderMount.userData.heldWeapon.parent) riderMount.userData.heldWeapon.parent.remove(riderMount.userData.heldWeapon);
  }
  if (!weaponMesh) { riderMount.userData.heldWeapon = null; return; }
  weaponMesh.scale.setScalar(0.72);
  weaponMesh.position.set(0, -0.1, 0.06);
  weaponMesh.rotation.x = Math.PI;
  hand.add(weaponMesh);
  riderMount.userData.heldWeapon = weaponMesh;
}
