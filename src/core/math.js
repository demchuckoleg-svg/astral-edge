// 3D Math, Easing & Octagonal Shrine Geometry Helpers (World units: meters, Y-up, XZ ground plane)
export const ARENA_RADIUS = 13.8;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
export const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));

export const distXZ = (x1, z1, x2, z2) => Math.hypot(x2 - x1, z2 - z1);
// Yaw angle in XZ plane: 0 faces +Z, Math.PI/2 faces +X (standard Three.js Y-rotation convention!)
export const yawTo = (x1, z1, x2, z2) => Math.atan2(x2 - x1, z2 - z1);

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * t;
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInCubic = (t) => t * t * t;
export const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// Keep 3D XZ coordinates smoothly inside the octagonal floating shrine
export function clampToArena(x, z, margin = 0.9) {
  const r = ARENA_RADIUS - margin;
  const invSqrt2 = Math.SQRT1_2;
  let nx = clamp(x, -r, r);
  let nz = clamp(z, -r, r);
  const diag = (Math.abs(nx) + Math.abs(nz)) * invSqrt2;
  if (diag > r) {
    const excess = (diag - r) * invSqrt2;
    nx -= Math.sign(nx) * excess;
    nz -= Math.sign(nz) * excess;
  }
  return { x: nx, z: nz };
}
