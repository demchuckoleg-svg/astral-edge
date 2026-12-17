// 2.5D Floating Octagonal Sky-Shrine Arena Renderer
const AE = (window.AE = window.AE || {});

AE.Arena = class Arena {
  constructor() {
    this.outerPts = AE.octagonPoints(AE.ARENA_RADIUS + 26);
    this.innerPts = AE.octagonPoints(AE.ARENA_RADIUS);
    this.midPts = AE.octagonPoints(AE.ARENA_RADIUS * 0.62);

    // 8 rim obelisk pillars at the octagon vertices
    this.pillars = this.outerPts.map((p, i) => ({
      x: p.x * 0.96,
      y: p.y * 0.96,
      height: 78 + (i % 2) * 18,
      phase: i * 0.85,
    }));

    // Parallax starfield & rising embers
    this.stars = [];
    for (let i = 0; i < 85; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: AE.rand(0.7, 2.2),
        twinkle: AE.rand(0, Math.PI * 2),
        speed: AE.rand(1.2, 3.4),
        hue: Math.random() < 0.35 ? '#7df9ff' : Math.random() < 0.6 ? '#ffd88a' : '#dbe8ff',
      });
    }

    this.embers = [];
    for (let i = 0; i < 36; i++) {
      this.embers.push(this._spawnEmber(true));
    }
  }

  _spawnEmber(randomZ = false) {
    const a = Math.random() * Math.PI * 2;
    const rad = AE.rand(AE.ARENA_RADIUS * 0.88, AE.ARENA_RADIUS * 1.45);
    return {
      x: Math.cos(a) * rad,
      y: Math.sin(a) * rad,
      z: randomZ ? AE.rand(-180, 180) : AE.rand(-200, -100),
      vz: AE.rand(24, 62),
      drift: AE.rand(0, Math.PI * 2),
      size: AE.rand(1.6, 3.6),
      color: Math.random() < 0.55 ? '#6ee7ff' : '#fbbf24',
    };
  }

  update(dt) {
    for (const e of this.embers) {
      e.z += e.vz * dt;
      e.drift += dt * 1.8;
      e.x += Math.cos(e.drift) * 14 * dt;
      if (e.z > 220) Object.assign(e, this._spawnEmber(false));
    }
  }

  drawBackdrop(ctx, cam, vw, vh, time, domainDarkness, bossEnraged) {
    // Deep night-sky gradient (clean minimal flat-stylized mood)
    const grad = ctx.createRadialGradient(
      vw * 0.5,
      vh * 0.44,
      40,
      vw * 0.5,
      vh * 0.5,
      Math.max(vw, vh) * 0.82
    );
    if (bossEnraged) {
      grad.addColorStop(0, '#1e1326');
      grad.addColorStop(0.55, '#110c1c');
      grad.addColorStop(1, '#07060d');
    } else {
      grad.addColorStop(0, '#172038');
      grad.addColorStop(0.55, '#0d1324');
      grad.addColorStop(1, '#060812');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);

    // Subtle twinkling stars with gentle parallax
    for (const s of this.stars) {
      const px = ((s.x * vw - cam.x * 0.04) % vw + vw) % vw;
      const py = ((s.y * vh - cam.y * 0.03) % vh + vh) % vh;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * s.speed + s.twinkle));
      ctx.globalAlpha = alpha * (1 - domainDarkness * 0.25);
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Rising void embers behind platform
    for (const e of this.embers) {
      if (e.y < 0) this._drawEmber(ctx, e, cam, vw, vh);
    }
  }

  _drawEmber(ctx, e, cam, vw, vh) {
    const p = AE.project(e.x, e.y, e.z, cam, vw, vh);
    const fade = 1 - Math.abs(e.z - 10) / 220;
    if (fade <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = AE.clamp(fade * 0.65, 0, 0.7);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, e.size * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlatform(ctx, cam, vw, vh, time, bossEnraged) {
    const cliffH = 68;
    const outerTop = this.outerPts.map((pt) => AE.project(pt.x, pt.y, 0, cam, vw, vh));
    const outerBot = this.outerPts.map((pt) => AE.project(pt.x, pt.y, -cliffH, cam, vw, vh));
    const innerTop = this.innerPts.map((pt) => AE.project(pt.x, pt.y, 0, cam, vw, vh));
    const midTop = this.midPts.map((pt) => AE.project(pt.x, pt.y, 0, cam, vw, vh));

    // Soft floating platform glow underneath
    const centerBot = AE.project(0, 0, -cliffH - 35, cam, vw, vh);
    const underGrad = ctx.createRadialGradient(
      centerBot.x,
      centerBot.y,
      20,
      centerBot.x,
      centerBot.y,
      AE.ARENA_RADIUS * 1.15 * cam.zoom
    );
    underGrad.addColorStop(0, bossEnraged ? 'rgba(244, 63, 94, 0.22)' : 'rgba(56, 189, 248, 0.2)');
    underGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = underGrad;
    ctx.beginPath();
    ctx.ellipse(
      centerBot.x,
      centerBot.y,
      AE.ARENA_RADIUS * 1.25 * cam.zoom,
      AE.ARENA_RADIUS * AE.ISO_Y * 1.25 * cam.zoom,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // 2.5D Extruded Cliff Sides (only front-facing edges where y > 0 visually)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const p1 = this.outerPts[i];
      const p2 = this.outerPts[j];
      if ((p1.y + p2.y) * 0.5 < -40) continue; // back face hidden
      ctx.beginPath();
      ctx.moveTo(outerTop[i].x, outerTop[i].y);
      ctx.lineTo(outerTop[j].x, outerTop[j].y);
      ctx.lineTo(outerBot[j].x, outerBot[j].y);
      ctx.lineTo(outerBot[i].x, outerBot[i].y);
      ctx.closePath();

      // Clean faceted shading per cliff face
      const shade = i === 1 || i === 2 ? '#1e2740' : i === 0 || i === 3 ? '#171f36' : '#12182b';
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Horizontal trim band along cliff edge
      const trim1 = AE.project(p1.x, p1.y, -16, cam, vw, vh);
      const trim2 = AE.project(p2.x, p2.y, -16, cam, vw, vh);
      ctx.beginPath();
      ctx.moveTo(trim1.x, trim1.y);
      ctx.lineTo(trim2.x, trim2.y);
      ctx.strokeStyle = bossEnraged ? 'rgba(251, 113, 133, 0.45)' : 'rgba(94, 234, 212, 0.35)';
      ctx.lineWidth = 2 * cam.zoom;
      ctx.stroke();
    }

    // Outer beveled rim deck
    ctx.beginPath();
    outerTop.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = '#29334d';
    ctx.fill();
    ctx.strokeStyle = bossEnraged ? '#fb7185' : '#67e8f9';
    ctx.lineWidth = 2.2 * cam.zoom;
    ctx.stroke();

    // Inner shrine floor (clean smooth slate with soft radial lift so VFX pop cleanly)
    const c = AE.project(0, 0, 0, cam, vw, vh);
    const floorGrad = ctx.createRadialGradient(
      c.x,
      c.y - 30 * cam.zoom,
      20,
      c.x,
      c.y,
      AE.ARENA_RADIUS * 1.12 * cam.zoom
    );
    floorGrad.addColorStop(0, bossEnraged ? '#261c30' : '#212b45');
    floorGrad.addColorStop(0.7, bossEnraged ? '#1b1526' : '#182036');
    floorGrad.addColorStop(1, '#13192b');

    ctx.beginPath();
    innerTop.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = floorGrad;
    ctx.fill();

    // Crisp minimalist geometric shrine inlays (zero noisy textures!)
    ctx.save();
    ctx.strokeStyle = bossEnraged ? 'rgba(251, 146, 60, 0.18)' : 'rgba(125, 211, 252, 0.16)';
    ctx.lineWidth = 1.5 * cam.zoom;

    // Inner octagon
    ctx.beginPath();
    midTop.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();

    // Cardinal geometric crosslines
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      const p1 = AE.project(Math.cos(a) * -AE.ARENA_RADIUS * 0.92, Math.sin(a) * -AE.ARENA_RADIUS * 0.92, 0, cam, vw, vh);
      const p2 = AE.project(Math.cos(a) * AE.ARENA_RADIUS * 0.92, Math.sin(a) * AE.ARENA_RADIUS * 0.92, 0, cam, vw, vh);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Center compass rings
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
    for (const r of [95, 210, 355]) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, r * cam.zoom, r * AE.ISO_Y * cam.zoom, 0, 0, Math.PI * 2);
      ctx.strokeStyle =
        r === 95
          ? bossEnraged
            ? `rgba(251, 113, 133, ${0.24 + pulse * 0.14})`
            : `rgba(103, 232, 249, ${0.22 + pulse * 0.14})`
          : 'rgba(148, 184, 230, 0.12)';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Returns renderable 2.5D pillar draw callbacks so they depth-sort with player & boss!
  getDepthItems(time, bossEnraged) {
    return this.pillars.map((pl) => ({
      sortY: pl.y,
      draw: (ctx, cam, vw, vh) => this._drawPillar(ctx, pl, cam, vw, vh, time, bossEnraged),
    }));
  }

  _drawPillar(ctx, pl, cam, vw, vh, time, bossEnraged) {
    const base = AE.project(pl.x, pl.y, 0, cam, vw, vh);
    const top = AE.project(pl.x, pl.y, pl.height, cam, vw, vh);
    const w = 13 * cam.zoom;
    const hover = Math.sin(time * 2.4 + pl.phase) * 5;
    const crystal = AE.project(pl.x, pl.y, pl.height + 20 + hover, cam, vw, vh);

    // Shadow on floor
    ctx.fillStyle = 'rgba(5, 8, 18, 0.42)';
    ctx.beginPath();
    ctx.ellipse(base.x + 8 * cam.zoom, base.y + 4 * cam.zoom, w * 1.4, w * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left lit facet & right shaded facet (crisp cel-shaded 2.5D obelisk)
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(base.x, base.y + w * 0.45);
    ctx.lineTo(top.x, top.y + w * 0.35);
    ctx.lineTo(top.x - w * 0.78, top.y);
    ctx.closePath();
    ctx.fillStyle = '#33415f';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(base.x + w, base.y);
    ctx.lineTo(base.x, base.y + w * 0.45);
    ctx.lineTo(top.x, top.y + w * 0.35);
    ctx.lineTo(top.x + w * 0.78, top.y);
    ctx.closePath();
    ctx.fillStyle = '#1f2840';
    ctx.fill();

    // Floating glowing crystal diamond above pillar
    const cw = 7.5 * cam.zoom;
    const ch = 13 * cam.zoom;
    const glowCol = bossEnraged ? '#fb7185' : '#67e8f9';
    ctx.save();
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = 14 * cam.zoom;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(crystal.x, crystal.y - ch);
    ctx.lineTo(crystal.x + cw, crystal.y);
    ctx.lineTo(crystal.x, crystal.y + ch * 0.85);
    ctx.lineTo(crystal.x - cw, crystal.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 2 * cam.zoom;
    ctx.stroke();
    ctx.restore();
  }

  drawForegroundEmbers(ctx, cam, vw, vh) {
    for (const e of this.embers) {
      if (e.y >= 0) this._drawEmber(ctx, e, cam, vw, vh);
    }
  }
};
