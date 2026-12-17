// High-Impact Anime Swordplay VFX Engine
// Crescent smears, dimensional cuts, lightning arcs, ghost afterimages, shockwaves, ground scars, sparks & screen juice
const AE = (window.AE = window.AE || {});

AE.VFX = class VFXSystem {
  constructor() {
    this.slashes = [];      // 2.5D tapered crescent sword smears
    this.thrusts = [];      // Piercing spiral lance cones (SAO style)
    this.dimSlashes = [];   // Dimensional anime cut-lines (Keqing Q / Judgement Cut)
    this.lightning = [];    // Jagged recursive electric arcs
    this.afterimages = [];  // Articulated full-pose swordsman ghosts
    this.rings = [];        // 2.5D ground/air shockwave ellipses
    this.scars = [];        // Glowing slash scorches burned onto the shrine floor
    this.sparks = [];       // 2.5D physics sparks with gravity & bounce
    this.glints = [];       // Crisp 4-point anime star impact flashes
    this.dmgTexts = [];     // Punchy floating damage numbers
    this.speedLines = [];   // Radial anime screen-edge action lines

    // Screen-space anime juice
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowMoTimer = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.domainDarkness = 0;
    this.domainTarget = 0;
    this.cutInBanner = null; // { title, sub, timer, maxTimer, color }
  }

  clear() {
    this.slashes.length = 0;
    this.thrusts.length = 0;
    this.dimSlashes.length = 0;
    this.lightning.length = 0;
    this.afterimages.length = 0;
    this.rings.length = 0;
    this.scars.length = 0;
    this.sparks.length = 0;
    this.glints.length = 0;
    this.dmgTexts.length = 0;
    this.speedLines.length = 0;
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowMoTimer = 0;
    this.flashAlpha = 0;
    this.domainDarkness = 0;
    this.domainTarget = 0;
    this.cutInBanner = null;
  }

  triggerHitstop(sec) {
    this.hitstop = Math.max(this.hitstop, sec);
  }

  triggerSlowMo(scale, dur) {
    this.timeScale = Math.min(this.timeScale, scale);
    this.slowMoTimer = Math.max(this.slowMoTimer, dur);
  }

  triggerFlash(alpha = 0.32, color = '#ffffff') {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
    this.flashColor = color;
  }

  triggerCutIn(title, sub, color = '#a78bfa') {
    this.cutInBanner = { title, sub, timer: 0.95, maxTimer: 0.95, color };
    this.spawnSpeedLines(26, color, 0.45);
  }

  spawnSpeedLines(count = 18, color = '#7dd3fc', dur = 0.25) {
    for (let i = 0; i < count; i++) {
      this.speedLines.push({
        angle: (i / count) * Math.PI * 2 + AE.rand(-0.08, 0.08),
        len: AE.rand(0.18, 0.38),
        width: AE.rand(1.5, 4.2),
        life: dur * AE.rand(0.7, 1.15),
        maxLife: dur,
        color,
      });
    }
  }

  // Tapered anime crescent sword smear in 2.5D!
  // tilt: 0 = flat horizontal, +/-0.6 = diagonal anime slash, 1.4 = vertical overhead cleave
  addSlashArc(opts) {
    this.slashes.push({
      x: opts.x,
      y: opts.y,
      z: opts.z ?? 26,
      angle: opts.angle,
      span: opts.span ?? Math.PI * 0.85,
      dir: opts.dir ?? 1, // 1 = CW, -1 = CCW
      radius: opts.radius ?? 92,
      thickness: opts.thickness ?? 34,
      tilt: opts.tilt ?? 0,
      color: opts.color ?? '#38bdf8',
      coreColor: opts.coreColor ?? '#ffffff',
      accentColor: opts.accentColor ?? '#c084fc',
      life: opts.dur ?? 0.24,
      maxLife: opts.dur ?? 0.24,
      progress: 0,
    });
  }

  // Piercing anime lance / spiral thrust (SAO Vorpal Strike / Sonic Leap)
  addThrustLance(opts) {
    this.thrusts.push({
      x: opts.x,
      y: opts.y,
      z: opts.z ?? 26,
      angle: opts.angle,
      length: opts.length ?? 170,
      width: opts.width ?? 28,
      color: opts.color ?? '#38bdf8',
      accent: opts.accent ?? '#fde047',
      spiral: !!opts.spiral,
      life: opts.dur ?? 0.22,
      maxLife: opts.dur ?? 0.22,
    });
  }

  // Dimensional slash line that stays frozen, flashes bright white-gold, then shatters!
  addDimSlash(opts) {
    this.dimSlashes.push({
      x1: opts.x1,
      y1: opts.y1,
      z1: opts.z1 ?? 30,
      x2: opts.x2,
      y2: opts.y2,
      z2: opts.z2 ?? 30,
      color: opts.color ?? '#a78bfa',
      core: opts.core ?? '#ffffff',
      width: opts.width ?? 6,
      life: opts.dur ?? 0.65,
      maxLife: opts.dur ?? 0.65,
      shatterAt: opts.shatterAt ?? 0,
      shattered: false,
      stayFrozen: !!opts.stayFrozen,
    });
  }

  shatterAllDimSlashes() {
    for (const d of this.dimSlashes) {
      d.stayFrozen = false;
      d.shattered = true;
      d.life = Math.min(d.life, 0.26);
      d.maxLife = 0.26;
      // Burst shards along the line!
      const steps = 6;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sx = AE.lerp(d.x1, d.x2, t);
        const sy = AE.lerp(d.y1, d.y2, t);
        const sz = AE.lerp(d.z1, d.z2, t);
        this.spawnSparks(sx, sy, sz, 3, d.color, 260);
      }
    }
  }

  // Recursive midpoint-displaced lightning bolt
  addLightning(x1, y1, z1, x2, y2, z2, opts = {}) {
    const pts = this._buildBolt(x1, y1, z1, x2, y2, z2, opts.jitter ?? 28, 4);
    const branches = [];
    if (opts.forks) {
      for (let i = 0; i < opts.forks; i++) {
        const idx = AE.randInt(3, pts.length - 4);
        const p = pts[idx];
        const a = AE.angleTo(x1, y1, x2, y2) + AE.rand(-0.9, 0.9);
        const len = AE.rand(35, 85);
        branches.push(
          this._buildBolt(p.x, p.y, p.z, p.x + Math.cos(a) * len, p.y + Math.sin(a) * len, p.z + AE.rand(-20, 35), 14, 3)
        );
      }
    }
    this.lightning.push({
      pts,
      branches,
      color: opts.color ?? '#c084fc',
      width: opts.width ?? 4.5,
      life: opts.dur ?? 0.22,
      maxLife: opts.dur ?? 0.22,
    });
  }

  _buildBolt(x1, y1, z1, x2, y2, z2, jitter, depth) {
    let pts = [
      { x: x1, y: y1, z: z1 },
      { x: x2, y: y2, z: z2 },
    ];
    let j = jitter;
    for (let d = 0; d < depth; d++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const off = AE.rand(-j, j);
        next.push({
          x: (a.x + b.x) * 0.5 + nx * off,
          y: (a.y + b.y) * 0.5 + ny * off,
          z: (a.z + b.z) * 0.5 + AE.rand(-j * 0.45, j * 0.45),
        });
        next.push(b);
      }
      pts = next;
      j *= 0.55;
    }
    return pts;
  }

  // Full articulated pose ghost for dashes, blinks & SAO star-blitzes!
  addAfterimage(pose, color = '#38bdf8', dur = 0.26, alpha = 0.65) {
    this.afterimages.push({
      x: pose.x,
      y: pose.y,
      z: pose.z,
      facing: pose.facing,
      lean: pose.lean,
      swordAngle: pose.swordAngle,
      swordZ: pose.swordZ,
      dualSword: pose.dualSword,
      scarfL: pose.scarfL.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      scarfR: pose.scarfR.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      color,
      alpha,
      life: dur,
      maxLife: dur,
    });
  }

  addRing(x, y, z, rStart, rEnd, color = '#67e8f9', dur = 0.32, width = 5) {
    this.rings.push({ x, y, z, rStart, rEnd, color, life: dur, maxLife: dur, width });
  }

  addGroundScar(x, y, angle, length, width = 7, color = '#7dd3fc', dur = 4.2) {
    this.scars.push({ x, y, angle, length, width, color, life: dur, maxLife: dur });
    if (this.scars.length > 32) this.scars.shift();
  }

  addGlint(x, y, z, size = 34, color = '#ffffff', accent = '#38bdf8', dur = 0.16, rot = 0) {
    this.glints.push({ x, y, z, size, color, accent, life: dur, maxLife: dur, rot });
  }

  spawnSparks(x, y, z, count = 10, color = '#7dd3fc', speed = 280, angleCenter = null, spread = Math.PI * 2) {
    for (let i = 0; i < count; i++) {
      const a = angleCenter === null ? Math.random() * Math.PI * 2 : angleCenter + AE.rand(-spread * 0.5, spread * 0.5);
      const spd = AE.rand(speed * 0.35, speed * 1.15);
      this.sparks.push({
        x,
        y,
        z: Math.max(2, z),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: AE.rand(85, 290),
        size: AE.rand(2.2, 4.8),
        color: Math.random() < 0.35 ? '#ffffff' : color,
        life: AE.rand(0.24, 0.52),
        maxLife: 0.52,
        gravity: 780,
      });
    }
  }

  spawnDust(x, y, count = 5, color = 'rgba(203, 213, 225, 0.65)') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = AE.rand(25, 95);
      this.sparks.push({
        x: x + AE.rand(-8, 8),
        y: y + AE.rand(-6, 6),
        z: 3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: AE.rand(18, 65),
        size: AE.rand(3.5, 6.5),
        color,
        life: AE.rand(0.22, 0.38),
        maxLife: 0.38,
        gravity: 90,
        dust: true,
      });
    }
  }

  addDamageText(x, y, z, amount, opts = {}) {
    this.dmgTexts.push({
      x: x + AE.rand(-18, 18),
      y: y + AE.rand(-10, 10),
      z: z + AE.rand(8, 22),
      vx: AE.rand(-28, 28),
      vz: opts.crit ? 125 : 85,
      text: opts.label ? opts.label : String(Math.round(amount)),
      color: opts.color ?? (opts.crit ? '#fde047' : '#f8fafc'),
      stroke: opts.stroke ?? (opts.crit ? '#7c2d12' : '#0f172a'),
      scale: opts.scale ?? (opts.crit ? 1.38 : 1.0),
      crit: !!opts.crit,
      life: opts.dur ?? 0.72,
      maxLife: opts.dur ?? 0.72,
    });
  }

  update(rawDt) {
    // Hitstop runs in real time so impact freeze feels crisp
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - rawDt);
    }

    // Slow-mo decay
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      if (this.slowMoTimer <= 0) this.timeScale = 1;
    } else {
      this.timeScale = AE.lerp(this.timeScale, 1, Math.min(1, rawDt * 12));
    }

    this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.6);
    this.domainDarkness = AE.lerp(this.domainDarkness, this.domainTarget, Math.min(1, rawDt * 10));

    if (this.cutInBanner) {
      this.cutInBanner.timer -= rawDt;
      if (this.cutInBanner.timer <= 0) this.cutInBanner = null;
    }

    const dt = rawDt * (this.hitstop > 0 ? 0.08 : this.timeScale);

    const tick = (arr, fn) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const item = arr[i];
        item.life -= dt;
        if (fn) fn(item, dt);
        if (item.life <= 0) arr.splice(i, 1);
      }
    };

    tick(this.slashes, (s) => {
      s.progress = 1 - s.life / s.maxLife;
    });
    tick(this.thrusts);
    tick(this.dimSlashes, (d) => {
      if (d.stayFrozen && d.life < 0.35) d.life = 0.35;
    });
    tick(this.lightning);
    tick(this.afterimages);
    tick(this.rings);
    tick(this.scars);
    tick(this.glints);
    tick(this.speedLines);
    tick(this.sparks, (p, d) => {
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.z += p.vz * d;
      p.vz -= p.gravity * d;
      if (p.z < 1) {
        p.z = 1;
        p.vz = Math.abs(p.vz) * 0.42;
        p.vx *= 0.72;
        p.vy *= 0.72;
      }
    });
    tick(this.dmgTexts, (t, d) => {
      t.x += t.vx * d;
      t.z += t.vz * d;
      t.vz *= Math.pow(0.08, d);
    });
  }

  // Layer 1: Ground Scars & Shockwave Rings (drawn directly onto the shrine deck)
  drawGroundLayer(ctx, cam, vw, vh) {
    // Glowing sword scars burned into floor
    for (const sc of this.scars) {
      const ratio = sc.life / sc.maxLife;
      const p1 = AE.project(
        sc.x - Math.cos(sc.angle) * sc.length * 0.5,
        sc.y - Math.sin(sc.angle) * sc.length * 0.5,
        1,
        cam,
        vw,
        vh
      );
      const p2 = AE.project(
        sc.x + Math.cos(sc.angle) * sc.length * 0.5,
        sc.y + Math.sin(sc.angle) * sc.length * 0.5,
        1,
        cam,
        vw,
        vh
      );
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = Math.min(1, ratio * 1.6) * 0.78;
      // Dark carved trench
      ctx.strokeStyle = '#070a14';
      ctx.lineWidth = sc.width * cam.zoom;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Cooling molten/electro inner ember
      if (ratio > 0.25) {
        ctx.globalAlpha = ((ratio - 0.25) / 0.75) * 0.9;
        ctx.strokeStyle = sc.color;
        ctx.lineWidth = sc.width * 0.48 * cam.zoom;
        ctx.shadowColor = sc.color;
        ctx.shadowBlur = 10 * cam.zoom;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2.5D Shockwave rings
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const e = AE.easeOutExpo(t);
      const rad = AE.lerp(r.rStart, r.rEnd, e);
      const p = AE.project(r.x, r.y, r.z, cam, vw, vh);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.92;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1.2, r.width * (1 - t * 0.75) * cam.zoom);
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 14 * cam.zoom;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad * cam.zoom, rad * AE.ISO_Y * cam.zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Layer 2: Afterimage ghosts (drawn behind/alongside entities)
  drawAfterimages(ctx, cam, vw, vh, drawGhostFn) {
    for (const g of this.afterimages) {
      const t = g.life / g.maxLife;
      drawGhostFn(ctx, g, cam, vw, vh, t * g.alpha);
    }
  }

  // Layer 3: High-Impact Anime Slashes, Thrusts, Lightning, Dimensional Cuts, Sparks & Glints
  drawCombatLayer(ctx, cam, vw, vh) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Crescent Slash Arcs (multi-pass tapered anime ribbon!)
    for (const s of this.slashes) {
      this._drawSlashArc(ctx, s, cam, vw, vh);
    }

    // 2. Piercing Spiral Thrust Cones
    for (const th of this.thrusts) {
      this._drawThrustLance(ctx, th, cam, vw, vh);
    }

    // 3. Recursive Lightning Bolts
    for (const b of this.lightning) {
      this._drawLightning(ctx, b, cam, vw, vh);
    }

    // 4. Dimensional Slash Lines (Keqing Q / Judgement Cut)
    for (const d of this.dimSlashes) {
      this._drawDimSlash(ctx, d, cam, vw, vh);
    }

    // 5. Star Impact Glints
    for (const gl of this.glints) {
      this._drawGlint(ctx, gl, cam, vw, vh);
    }

    ctx.restore();

    // 6. Sparks & Dust
    for (const sp of this.sparks) {
      const p = AE.project(sp.x, sp.y, sp.z, cam, vw, vh);
      const t = AE.clamp(sp.life / sp.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = t;
      if (sp.dust) {
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sp.size * (1.4 - t * 0.5) * cam.zoom, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Directional flying spark streak
        const tail = AE.project(
          sp.x - sp.vx * 0.025,
          sp.y - sp.vy * 0.025,
          Math.max(0, sp.z - sp.vz * 0.025),
          cam,
          vw,
          vh
        );
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * 0.72 * cam.zoom;
        ctx.lineCap = 'round';
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 8 * cam.zoom;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawSlashArc(ctx, s, cam, vw, vh) {
    const t = s.progress;
    const headFrac = AE.easeOutExpo(Math.min(1, t * 2.4));
    const tailFrac = AE.easeInCubic(Math.max(0, (t - 0.12) / 0.88));
    if (headFrac <= tailFrac + 0.01) return;

    const alpha = 1 - AE.easeInCubic(t);
    const startA = s.angle - s.span * 0.5 * s.dir;
    const steps = 20;
    const outerPts = [];
    const innerPts = [];

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const frac = AE.lerp(tailFrac, headFrac, u);
      const a = startA + frac * s.span * s.dir;
      // Taper crescent thickness smoothly (razor sharp tail, thick glowing leading edge!)
      const bell = Math.sin(u * Math.PI);
      const leadBoost = Math.pow(u, 0.55);
      const thick = s.thickness * bell * leadBoost * (1 - t * 0.25);

      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      // Apply 2.5D vertical pitch/tilt for diagonal & vertical anime slashes!
      const zOffOuter = Math.sin(a - s.angle) * s.radius * s.tilt;
      const zOffInner = Math.sin(a - s.angle) * (s.radius - thick) * s.tilt;
      const xyScale = Math.cos(Math.min(1.25, Math.abs(s.tilt) * 0.65));

      outerPts.push(
        AE.project(
          s.x + cosA * s.radius * xyScale,
          s.y + sinA * s.radius * xyScale,
          s.z + zOffOuter,
          cam,
          vw,
          vh
        )
      );
      innerPts.push(
        AE.project(
          s.x + cosA * Math.max(8, s.radius - thick) * xyScale,
          s.y + sinA * Math.max(8, s.radius - thick) * xyScale,
          s.z + zOffInner,
          cam,
          vw,
          vh
        )
      );
    }

    const buildRibbon = (ptsOut, ptsIn) => {
      ctx.beginPath();
      ptsOut.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = ptsIn.length - 1; i >= 0; i--) ctx.lineTo(ptsIn[i].x, ptsIn[i].y);
      ctx.closePath();
    };

    // Pass 1: Wide glowing aura
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 22 * cam.zoom;
    buildRibbon(outerPts, innerPts);
    ctx.fill();

    // Pass 2: Accent secondary tint along mid-body
    const midIn = outerPts.map((p, i) => ({
      x: AE.lerp(p.x, innerPts[i].x, 0.58),
      y: AE.lerp(p.y, innerPts[i].y, 0.58),
    }));
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = s.accentColor;
    buildRibbon(outerPts, midIn);
    ctx.fill();

    // Pass 3: Blinding white hot-core blade edge
    const coreIn = outerPts.map((p, i) => ({
      x: AE.lerp(p.x, innerPts[i].x, 0.28),
      y: AE.lerp(p.y, innerPts[i].y, 0.28),
    }));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.coreColor;
    ctx.shadowBlur = 8 * cam.zoom;
    buildRibbon(outerPts, coreIn);
    ctx.fill();
    ctx.restore();
  }

  _drawThrustLance(ctx, th, cam, vw, vh) {
    const t = 1 - th.life / th.maxLife;
    const alpha = 1 - AE.easeInCubic(t);
    const stretch = AE.easeOutExpo(Math.min(1, t * 3.5));
    const len = th.length * (0.45 + 0.65 * stretch);
    const w = th.width * (1 - t * 0.45);
    const cos = Math.cos(th.angle);
    const sin = Math.sin(th.angle);
    const nx = -sin;
    const ny = cos;

    const tip = AE.project(th.x + cos * len, th.y + sin * len, th.z, cam, vw, vh);
    const tail = AE.project(th.x - cos * 18, th.y - sin * 18, th.z, cam, vw, vh);
    const sideL = AE.project(th.x + cos * len * 0.22 + nx * w, th.y + sin * len * 0.22 + ny * w, th.z, cam, vw, vh);
    const sideR = AE.project(th.x + cos * len * 0.22 - nx * w, th.y + sin * len * 0.22 - ny * w, th.z, cam, vw, vh);

    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = th.color;
    ctx.shadowColor = th.color;
    ctx.shadowBlur = 18 * cam.zoom;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(sideL.x, sideL.y);
    ctx.lineTo(tail.x, tail.y);
    ctx.lineTo(sideR.x, sideR.y);
    ctx.closePath();
    ctx.fill();

    // Hot white inner needle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(AE.lerp(tail.x, sideL.x, 0.42), AE.lerp(tail.y, sideL.y, 0.42));
    ctx.lineTo(tail.x, tail.y);
    ctx.lineTo(AE.lerp(tail.x, sideR.x, 0.42), AE.lerp(tail.y, sideR.y, 0.42));
    ctx.closePath();
    ctx.fill();

    // Optional SAO corkscrew vortex rings!
    if (th.spiral) {
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 2.4 * cam.zoom;
      for (let i = 0; i < 3; i++) {
        const u = 0.25 + i * 0.24;
        const c = AE.project(th.x + cos * len * u, th.y + sin * len * u, th.z, cam, vw, vh);
        const rx = (w * (1.2 - u * 0.65) * (0.8 + t * 0.7)) * cam.zoom;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, rx * 0.55, rx * 0.95, th.angle, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawLightning(ctx, b, cam, vw, vh) {
    const t = b.life / b.maxLife;
    const strokeChain = (pts, width, color, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width * cam.zoom;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach((pt, i) => {
        const sp = AE.project(pt.x, pt.y, pt.z, cam, vw, vh);
        if (i === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
    };

    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 18 * cam.zoom;
    strokeChain(b.pts, b.width * 2.2, b.color, t * 0.78);
    strokeChain(b.pts, b.width * 0.85, '#ffffff', t);
    for (const br of b.branches) {
      strokeChain(br, b.width * 1.1, b.color, t * 0.65);
      strokeChain(br, b.width * 0.45, '#ffffff', t * 0.85);
    }
    ctx.restore();
  }

  _drawDimSlash(ctx, d, cam, vw, vh) {
    const t = AE.clamp(d.life / d.maxLife, 0, 1);
    const p1 = AE.project(d.x1, d.y1, d.z1, cam, vw, vh);
    const p2 = AE.project(d.x2, d.y2, d.z2, cam, vw, vh);
    const boost = d.shattered ? 1.65 : d.stayFrozen ? 1.1 : 1;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;

    const drawNeedle = (halfW, color, alpha, blur) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = d.color;
      ctx.shadowBlur = blur * cam.zoom;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(mx + nx * halfW, my + ny * halfW);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(mx - nx * halfW, my - ny * halfW);
      ctx.closePath();
      ctx.fill();
    };

    ctx.save();
    const w = d.width * boost * (0.45 + 0.55 * t) * cam.zoom;
    drawNeedle(w * 1.45, d.color, t * 0.88, d.shattered ? 22 : 14);
    drawNeedle(Math.max(1.4, w * 0.52), d.core, t, 6);
    ctx.restore();
  }

  _drawGlint(ctx, gl, cam, vw, vh) {
    const t = gl.life / gl.maxLife;
    const p = AE.project(gl.x, gl.y, gl.z, cam, vw, vh);
    const r = gl.size * (0.45 + 0.75 * AE.easeOutExpo(1 - t)) * cam.zoom;
    const w = Math.max(2, r * 0.16 * t);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(gl.rot);
    ctx.globalAlpha = t;
    ctx.shadowColor = gl.accent;
    ctx.shadowBlur = 16 * cam.zoom;
    ctx.fillStyle = gl.accent;
    this._star4(ctx, r * 1.15, w * 1.45);
    ctx.fillStyle = gl.color;
    this._star4(ctx, r, w);
    ctx.restore();
  }

  _star4(ctx, r, w) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(w, -w);
    ctx.lineTo(r, 0);
    ctx.lineTo(w, w);
    ctx.lineTo(0, r);
    ctx.lineTo(-w, w);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-w, -w);
    ctx.closePath();
    ctx.fill();
  }

  // Layer 4: Damage numbers & anime screen overlays (domain darkness, speed lines, flash, cut-in)
  drawScreenLayer(ctx, cam, vw, vh) {
    // Floating Damage Numbers
    for (const d of this.dmgTexts) {
      const p = AE.project(d.x, d.y, d.z, cam, vw, vh);
      const age = 1 - d.life / d.maxLife;
      const pop = age < 0.14 ? AE.easeOutBack(age / 0.14) : 1;
      const alpha = age > 0.72 ? 1 - (age - 0.72) / 0.28 : 1;
      const sz = Math.round(19 * d.scale * pop * Math.max(0.85, cam.zoom));

      ctx.save();
      ctx.globalAlpha = AE.clamp(alpha, 0, 1);
      ctx.font = `900 ${sz}px "Rajdhani", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, sz * 0.22);
      ctx.strokeStyle = d.stroke;
      ctx.strokeText(d.text, p.x, p.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, p.x, p.y);
      ctx.restore();
    }

    // Radial Anime Speed Lines around edges
    if (this.speedLines.length > 0) {
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const maxR = Math.hypot(cx, cy);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const sl of this.speedLines) {
        const t = sl.life / sl.maxLife;
        const rOuter = maxR * 1.05;
        const rInner = maxR * (1 - sl.len * (0.6 + 0.4 * t));
        ctx.globalAlpha = t * 0.42;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = sl.width;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(sl.angle) * rInner, cy + Math.sin(sl.angle) * rInner);
        ctx.lineTo(cx + Math.cos(sl.angle) * rOuter, cy + Math.sin(sl.angle) * rOuter);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Impact Flash
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    // Dramatic Anime Skill Cut-In Ribbon Banner
    if (this.cutInBanner) {
      const b = this.cutInBanner;
      const prog = 1 - b.timer / b.maxTimer;
      const inT = AE.easeOutExpo(Math.min(1, prog * 5));
      const outT = prog > 0.72 ? 1 - (prog - 0.72) / 0.28 : 1;
      const y = vh * 0.24;
      const h = Math.min(62, vh * 0.11);

      ctx.save();
      ctx.globalAlpha = outT;
      ctx.translate(vw * 0.5, y);
      ctx.rotate(-0.045);

      // Slanted dark slash bar
      ctx.fillStyle = 'rgba(8, 12, 24, 0.86)';
      ctx.fillRect(-vw * 0.7, -h * 0.5, vw * 1.4, h);
      ctx.fillStyle = b.color;
      ctx.fillRect(-vw * 0.7, -h * 0.5, vw * 1.4, 3);
      ctx.fillRect(-vw * 0.7, h * 0.5 - 3, vw * 1.4, 3);

      const slideX = (1 - inT) * -120;
      ctx.font = `900 ${Math.round(h * 0.52)}px "Rajdhani", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 14;
      ctx.fillText(b.title, slideX, -h * 0.08);

      ctx.font = `700 ${Math.round(h * 0.22)}px system-ui, sans-serif`;
      ctx.shadowBlur = 0;
      ctx.fillStyle = b.color;
      ctx.fillText(b.sub, slideX + 16, h * 0.3);
      ctx.restore();
    }
  }
};
