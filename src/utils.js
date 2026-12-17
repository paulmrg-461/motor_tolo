// Utilidades matemáticas y de azar
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (v - a) / (b - a || 1);
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const choice = (arr) => arr[(Math.random() * arr.length) | 0];
export const chance = (p) => Math.random() < p;
export const sign = (v) => (v < 0 ? -1 : 1);
export const TAU = Math.PI * 2;

// Suavizado independiente del framerate (camera-systems / game-feel)
export const damp = (current, target, rate, dt) =>
  lerp(current, target, 1 - Math.exp(-rate * dt));

export const dampAngle = (current, target, rate, dt) => {
  let d = ((target - current + Math.PI) % TAU) - Math.PI;
  if (d < -Math.PI) d += TAU;
  return current + d * (1 - Math.exp(-rate * dt));
};

export const length2 = (x, z) => Math.hypot(x, z);

export const dist2 = (a, b) => {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
};

export const distSq2 = (a, b) => {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
};

export const norm2 = (x, z) => {
  const l = Math.hypot(x, z);
  return l < 1e-6 ? { x: 0, z: 0, l: 0 } : { x: x / l, z: z / l, l };
};

// Distancia de un punto a un segmento 2D (para golpes y barridas)
export const segDist2 = (px, pz, ax, az, bx, bz) => {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const len2 = vx * vx + vz * vz || 1;
  const t = clamp((wx * vx + wz * vz) / len2, 0, 1);
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
};

export const inCone = (px, pz, ox, oz, fx, fz, range, halfAngle) => {
  const dx = px - ox, dz = pz - oz;
  const d = Math.hypot(dx, dz);
  if (d > range || d < 1e-4) return d < 0.4;
  const dot = (dx * fx + dz * fz) / d;
  return dot >= Math.cos(halfAngle);
};

export const formatTime = (sec) => {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const pick = (arr, prev) => {
  if (arr.length === 1) return arr[0];
  let v = choice(arr);
  if (v === prev) v = choice(arr);
  return v;
};

export const fmt = (str, obj) =>
  str.replace(/\{(\w+)\}/g, (_, k) => (obj[k] !== undefined ? obj[k] : `{${k}}`));

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export const seeded = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
