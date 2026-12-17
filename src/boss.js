// Aurelius, the Eclipse Sentinel — Articulated 2.5D Floating Armored Boss
// Milestone 1: Full animated 2.5D visual rig, hit-react wobble, stagger gauge, idle menace.
// Milestone 3 upgrades this class with full multi-phase telegraphed attack AI!
const AE = (window.AE = window.AE || {});

AE.Boss = class Boss {
  constructor() {
    this.reset(1);
  }

  reset(tier = 1) {
    this.tier = tier;
    this.name = tier === 1 ? 'AURELIUS, ECLIPSE SENTINEL' : `AURELIUS ASCENDED [MK.${tier}]`;
    this.x = 0;
    this.y = -110;
    this.z = 16;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.radius = 44;
    this.facing = Math.PI / 2;

    this.maxHp = Math.round(2400 * (1 + (tier - 1) * 0.45));
    this.hp = this.maxHp;
    this.maxStagger = 180 + (tier - 1) * 40;
    this.stagger = 0;
    this.brokenTimer = 0; // Staggered vulnerability window (1.5x damage taken!)

    this.phase = 1; // Phase 2 triggers at 50% HP
    this.enraged = false;
    this.alive = true;

    // Animation & hit feedback
    this.bobTime = 0;
    this.hitFlash = 0;
    this.hitShakeX = 0;
    this.hitShakeY = 0;
    this.weaponAngle = Math.PI * 0.75;
    this.haloRot = 0;
    this.eyeGlow = 0;

    // AI state (activated in Milestone 3 via aiEnabled flag)
    this.aiEnabled = false;
    this.aiState = 'idle';
    this.aiTimer = 1.4;
    this.telegraphs = [];
    this.hazards = [];
    this.orbitBlades = [];
  }

  isThreateningNear(px, py, pad = 90) {
    // Used for Perfect Dodge detection
    for (const tg of this.telegraphs) {
      if (tg.progress > 0.65) {
        if (tg.type === 'circle' && AE.dist(px, py, tg.x, tg.y) < tg.radius + pad) return true;
        if (tg.type === 'arc' && AE.dist(px, py, tg.x, tg.y) < tg.radius + pad) return true;
        if (tg.type === 'line') return true;
      }
    }
    return false;
  }

  takeDamage(amount, opts, game) {
    if (!this.alive) return 0;
    const mult = this.brokenTimer > 0 ? 1.55 : 1.0;
    const finalDmg = amount * mult;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitFlash = 0.11;
    const push = opts.heavy ? 9 : 4.5;
    this.hitShakeX = Math.cos(opts.angle || 0) * push;
    this.hitShakeY = Math.sin(opts.angle || 0) * push;

    // Build Stagger / Break bar
    if (this.brokenTimer <= 0 && opts.stagger) {
      this.stagger = Math.min(this.maxStagger, this.stagger + opts.stagger);
      if (this.stagger >= this.maxStagger) {
        this.stagger = 0;
        this.brokenTimer = 4.2;
        this.telegraphs.length = 0;
        this.aiState = 'broken';
        this.aiTimer = 4.2;
        AE.Audio.breakGuard();
        game.vfx.triggerHitstop(0.085);
        game.vfx.triggerFlash(0.32, '#fde047');
        game.vfx.addRing(this.x, this.y, 18, 20, 220, '#fde047', 0.48, 7);
        game.vfx.spawnSparks(this.x, this.y, 44, 24, '#fde047', 380);
        game.vfx.addDamageText(this.x, this.y, 92, 0, {
          label: 'GUARD BROKEN! ×1.55',
          color: '#fde047',
          stroke: '#451a03',
          scale: 1.4,
          dur: 1.15,
        });
        if (game.player && game.player.hp > 0 && game.player.hp < game.player.maxHp) {
          const heal = Math.min(18, game.player.maxHp - game.player.hp);
          game.player.hp += heal;
          game.vfx.addRing(game.player.x, game.player.y, 10, 10, 72, '#34d399', 0.36, 4);
          game.vfx.addDamageText(game.player.x, game.player.y, 50, heal, {
            label: `+${Math.round(heal)} HP`,
            color: '#34d399',
            stroke: '#064e3b',
            scale: 1.1,
          });
        }
      }
    }

    // Trigger Phase 2 Enrage at 50% HP (when AI active)
    if (this.aiEnabled && this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.enterPhase2(game);
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.telegraphs.length = 0;
      this.hazards.length = 0;
      if (game.onBossDefeated) game.onBossDefeated();
    }
    return finalDmg;
  }

  enterPhase2(game) {
    this.phase = 2;
    this.enraged = true;
    this.telegraphs.length = 0;
    this.aiState = 'phase_shift';
    this.aiTimer = 1.1;
    AE.Audio.ultCutIn();
    AE.Audio.bossSlam();
    game.vfx.triggerHitstop(0.09);
    game.vfx.triggerFlash(0.38, '#fb7185');
    game.vfx.triggerCutIn('ECLIPSE AWAKENING', 'PHASE II — CRIMSON HALO', '#fb7185');
    game.vfx.addRing(this.x, this.y, 16, 25, 340, '#fb7185', 0.6, 8);
    game.vfx.spawnSparks(this.x, this.y, 48, 32, '#fb7185', 420);
    game.kickCamera(0, 18);
  }

  update(dt, player, game) {
    if (!this.alive) return;
    this.bobTime += dt;
    this.haloRot += dt * (this.enraged ? 2.4 : 1.1);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.hitShakeX = AE.lerp(this.hitShakeX, 0, Math.min(1, dt * 22));
    this.hitShakeY = AE.lerp(this.hitShakeY, 0, Math.min(1, dt * 22));

    if (this.brokenTimer > 0) {
      this.brokenTimer = Math.max(0, this.brokenTimer - dt);
      this.z = AE.lerp(this.z, 2, Math.min(1, dt * 10));
      return;
    }

    // Idle hover & menacing tracking when AI is off (Milestone 1 & 2 showcase mode)
    if (!this.aiEnabled) {
      this.z = 18 + Math.sin(this.bobTime * 2.3) * 6;
      this.facing = AE.lerpAngle(this.facing, AE.angleTo(this.x, this.y, player.x, player.y), Math.min(1, dt * 3));
      this.weaponAngle = this.facing + 0.9 + Math.sin(this.bobTime * 1.8) * 0.12;
      // Auto-refill HP in showcase mode if killed, or let Milestone 3 handle full victory loop
      return;
    }

    // Milestone 3 AI hook
    if (AE.BossAI) {
      AE.BossAI.update(this, dt, player, game);
    }
  }

  drawTelegraphs(ctx, cam, vw, vh) {
    if (AE.BossAI && AE.BossAI.drawTelegraphs) {
      AE.BossAI.drawTelegraphs(this, ctx, cam, vw, vh);
    }
  }

  draw(ctx, cam, vw, vh) {
    if (!this.alive) return;
    const zScale = cam.zoom;
    const bx = this.x + this.hitShakeX;
    const by = this.y + this.hitShakeY;
    const foot = AE.project(bx, by, 0, cam, vw, vh);
    const body = AE.project(bx, by, this.z, cam, vw, vh);
    const accent = this.brokenTimer > 0 ? '#fde047' : this.enraged ? '#fb7185' : '#f59e0b';
    const core = this.hitFlash > 0 ? '#ffffff' : this.enraged ? '#3b0724' : '#1e1b3a';

    ctx.save();

    // 1. Ground shadow (clearly communicates 2.5D boss jump height!)
    const sh = AE.clamp(1 - this.z / 260, 0.28, 1);
    ctx.fillStyle = 'rgba(4, 6, 14, 0.58)';
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y + 4 * zScale, 46 * sh * zScale, 26 * sh * zScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Rotating Floating Eclipse Halo behind boss
    const haloCenter = AE.project(bx, by, this.z + 64, cam, vw, vh);
    ctx.save();
    ctx.translate(haloCenter.x, haloCenter.y);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2 * zScale;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 * zScale;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38 * zScale, 15 * zScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting halo crown shards
    for (let i = 0; i < 6; i++) {
      const a = this.haloRot + (i * Math.PI) / 3;
      const hx = Math.cos(a) * 40 * zScale;
      const hy = Math.sin(a) * 16 * zScale;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.2 * zScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Boss Armored Torso + Hovering Pauldrons + Mantle
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.scale(zScale, zScale);
    if (this.brokenTimer > 0) {
      ctx.rotate(Math.sin(this.bobTime * 16) * 0.08 + 0.14);
    }

    // Flowing royal cape / tattered banners
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.enraged ? '#881337' : '#312e81';
    ctx.beginPath();
    ctx.moveTo(-24, -44);
    ctx.lineTo(24, -44);
    ctx.lineTo(32 + Math.sin(this.bobTime * 4) * 4, 2);
    ctx.lineTo(0, -8);
    ctx.lineTo(-32 + Math.cos(this.bobTime * 4) * 4, 2);
    ctx.closePath();
    ctx.fill();

    // Main geometric armored chestplate
    ctx.fillStyle = core;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(26, -46);
    ctx.lineTo(18, -12);
    ctx.lineTo(0, -4);
    ctx.lineTo(-18, -12);
    ctx.lineTo(-26, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Eclipse Core diamond in chest
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(9, -34);
    ctx.lineTo(0, -22);
    ctx.lineTo(-9, -34);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Twin Hovering Geometric Pauldrons (bob independently!)
    const pBob = Math.sin(this.bobTime * 3.4) * 3.5;
    for (const s of [-1, 1]) {
      ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#272448';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s * 24, -56 + pBob);
      ctx.lineTo(s * 42, -48 + pBob);
      ctx.lineTo(s * 36, -26 + pBob);
      ctx.lineTo(s * 22, -34 + pBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Crowned Sentinel Helm + Piercing Eye Slit
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#0f172a';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(14, -68);
    ctx.lineTo(11, -54);
    ctx.lineTo(0, -50);
    ctx.lineTo(-11, -54);
    ctx.lineTo(-14, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing visor eye
    ctx.fillStyle = this.brokenTimer > 0 ? '#94a3b8' : '#fef08a';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.fillRect(-7, -66, 14, 3.6);
    ctx.restore();

    // 4. Giant Boss Eclipse Greatsword
    const wHand = AE.project(
      bx + Math.cos(this.weaponAngle) * 28,
      by + Math.sin(this.weaponAngle) * 28,
      this.z + 32,
      cam,
      vw,
      vh
    );
    const wTip = AE.project(
      bx + Math.cos(this.weaponAngle) * 116,
      by + Math.sin(this.weaponAngle) * 116,
      this.z + 40,
      cam,
      vw,
      vh
    );
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 9 * zScale;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 * zScale;
    ctx.beginPath();
    ctx.moveTo(wHand.x, wHand.y);
    ctx.lineTo(wTip.x, wTip.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2 * zScale;
    ctx.beginPath();
    ctx.moveTo(wHand.x, wHand.y);
    ctx.lineTo(wTip.x, wTip.y);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
};
