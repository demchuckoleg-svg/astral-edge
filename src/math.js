// 2.5D Projection, Vector Math, Easing & Arena Geometry Helpers
const AE = (window.AE = window.AE || {});

AE.ISO_Y = 0.72; // 2.5D top-down foreshortening factor
AE.ARENA_RADIUS = 470; // Octagonal shrine outer playable radius

AE.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
AE.lerp = (a, b, t) => a + (b - a) * t;
AE.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
AE.angleTo = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
AE.rand = (lo, hi) => lo + Math.random() * (hi - lo);
AE.randInt = (lo, hi) => Math.floor(AE.rand(lo, hi + 1));

AE.wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

AE.lerpAngle = (a, b, t) => a + AE.wrapAngle(b - a) * t;

AE.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
AE.easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
AE.easeInCubic = (t) => t * t * t;
AE.easeInOutQuart = (t) =>
  t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
AE.easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// Octagon signed distance clamp: keeps entities cleanly inside the 8-sided sky shrine
AE.clampToArena = (x, y, margin = 26) => {
  const r = AE.ARENA_RADIUS - margin;
  // An octagon is bounded by |x| <= r, |y| <= r, and (|x| + |y|) / sqrt(2) <= r
  const invSqrt2 = Math.SQRT1_2;
  let nx = x;
  let ny = y;
  if (nx > r) nx = r;
  if (nx < -r) nx = -r;
  if (ny > r) ny = r;
  if (ny < -r) ny = -r;
  const diag = (Math.abs(nx) + Math.abs(ny)) * invSqrt2;
  if (diag > r) {
    const excess = (diag - r) * invSqrt2;
    nx -= Math.sign(nx) * excess;
    ny -= Math.sign(ny) * excess;
  }
  return { x: nx, y: ny };
};

// Project world (x, y, z) to screen (sx, sy) using camera state
AE.project = (x, y, z, cam, vw, vh) => {
  const dx = x - cam.x;
  const dy = y - cam.y;
  return {
    x: vw * 0.5 + (dx + cam.shakeX) * cam.zoom,
    y: vh * 0.52 + (dy * AE.ISO_Y - z + cam.shakeY) * cam.zoom,
  };
};

// Generate vertices of a regular octagon rotated by 22.5 deg (flat top/bottom/sides)
AE.octagonPoints = (radius) => {
  const pts = [];
  const step = Math.PI / 4;
  const start = Math.PI / 8;
  const cornerR = radius / Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = start + i * step;
    pts.push({ x: Math.cos(a) * cornerR, y: Math.sin(a) * cornerR });
  }
  return pts;
};
