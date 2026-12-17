// Aurelius, the Eclipse Sentinel — Full Multi-Phase Boss AI, Telegraphs & Hazards
const AE = (window.AE = window.AE || {});

AE.BossAI = {
  update(boss, dt, player, game) {
    // Update active lingering hazards (Starfall Light Pillars & Expanding Shock Rings)
    for (let i = boss.hazards.length - 1; i >= 0; i--) {
      const h = boss.hazards[i];
      h.life -= dt;
      if (h.type === 'wave') {
        const prog = 1 - h.life / h.maxLife;
        const rad = AE.lerp(h.rStart, h.rEnd, AE.easeOutCubic(prog));
        h.curR = rad;
        if (!h.hitPlayer && Math.abs(AE.dist(player.x, player.y, h.x, h.y) - rad) < 24 && player.z < 24) {
          if (player.takeDamage(h.dmg, h.x, h.y, game)) h.hitPlayer = true;
        }
      } else if (h.type === 'pillar' && !h.hitPlayer && h.life > h.maxLife * 0.45) {
        if (AE.dist(player.x, player.y, h.x, h.y) < h.radius) {
          if (player.takeDamage(h.dmg, h.x, h.y, game)) h.hitPlayer = true;
        }
      }
      if (h.life <= 0) boss.hazards.splice(i, 1);
    }

    // Phase shift dramatic hover pause
    if (boss.aiState === 'phase_shift') {
      boss.aiTimer -= dt;
      boss.z = AE.lerp(boss.z, 54, Math.min(1, dt * 6));
      if (boss.aiTimer <= 0) {
        boss.aiState = 'stalk';
        boss.aiTimer = 0.6;
      }
      return;
    }

    // Update telegraph fill animations
    for (const tg of boss.telegraphs) {
      tg.elapsed += dt;
      tg.progress = AE.clamp(tg.elapsed / tg.dur, 0, 1);
    }

    const toPlayer = AE.angleTo(boss.x, boss.y, player.x, player.y);
    const distP = AE.dist(boss.x, boss.y, player.x, player.y);
    const speedMult = boss.enraged ? 1.28 : 1.0;

    if (boss.aiState === 'idle' || boss.aiState === 'stalk') {
      boss.z = AE.lerp(boss.z, 18 + Math.sin(boss.bobTime * 2.5) * 6, Math.min(1, dt * 8));
      boss.facing = AE.lerpAngle(boss.facing, toPlayer, Math.min(1, dt * 5));
      boss.weaponAngle = boss.facing + 0.95 + Math.sin(boss.bobTime * 2) * 0.1;

      // Glide smoothly toward striking distance
      if (distP > 135) {
        const spd = (boss.enraged ? 155 : 118);
        boss.x += Math.cos(toPlayer) * spd * dt;
        boss.y += Math.sin(toPlayer) * spd * dt;
        const c = AE.clampToArena(boss.x, boss.y, 56);
        boss.x = c.x;
        boss.y = c.y;
      }

      boss.aiTimer -= dt * speedMult;
      if (boss.aiTimer <= 0) {
        this._pickNextAttack(boss, player, distP, game);
      }
      return;
    }

    // ---- ATTACK 1: ECLIPSE GREATSWORD CLEAVE (Double-sweep in Phase 2!) ----
    if (boss.aiState === 'cleave_windup') {
      const tg = boss.telegraphs[0];
      boss.facing = AE.lerpAngle(boss.facing, toPlayer, Math.min(1, dt * 2.2));
      if (tg) {
        tg.x = boss.x;
        tg.y = boss.y;
        tg.angle = boss.facing;
      }
      boss.weaponAngle = boss.facing - 1.85 * (boss._cleaveDir || 1);
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        this._execCleave(boss, player, game);
      }
      return;
    }

    // ---- ATTACK 2: 2.5D METEOR LEAP SLAM ----
    if (boss.aiState === 'meteor_rise') {
      boss.aiTimer -= dt;
      boss.z = AE.lerp(boss.z, 220, Math.min(1, dt * 9));
      const tg = boss.telegraphs[0];
      if (tg && tg.progress < 0.72) {
        // Gently tracks player early, then locks fair!
        tg.x = AE.lerp(tg.x, player.x, Math.min(1, dt * 4.2));
        tg.y = AE.lerp(tg.y, player.y, Math.min(1, dt * 4.2));
        const cl = AE.clampToArena(tg.x, tg.y, 70);
        tg.x = cl.x;
        tg.y = cl.y;
        boss.x = AE.lerp(boss.x, tg.x, Math.min(1, dt * 6));
        boss.y = AE.lerp(boss.y, tg.y, Math.min(1, dt * 6));
      }
      boss.weaponAngle += dt * 10;
      if (boss.aiTimer <= 0) {
        boss.aiState = 'meteor_drop';
        boss.aiTimer = 0.14;
      }
      return;
    }

    if (boss.aiState === 'meteor_drop') {
      boss.aiTimer -= dt;
      boss.z = Math.max(12, boss.z - 1600 * dt);
      if (boss.aiTimer <= 0) {
        const tg = boss.telegraphs[0];
        const sx = tg ? tg.x : boss.x;
        const sy = tg ? tg.y : boss.y;
        boss.x = sx;
        boss.y = sy;
        boss.z = 14;
        boss.telegraphs.length = 0;

        AE.Audio.bossSlam();
        game.kickCamera(0, 18, 16);
        game.vfx.addRing(sx, sy, 4, 15, 165, '#fb7185', 0.42, 7);
        game.vfx.addGroundScar(sx, sy, 0, 130, 11, '#fb7185');
        game.vfx.addGroundScar(sx, sy, Math.PI * 0.5, 130, 11, '#f59e0b');
        game.vfx.spawnSparks(sx, sy, 14, 24, '#f97316', 380);

        if (AE.dist(player.x, player.y, sx, sy) < 138 && player.z < 30) {
          player.takeDamage(24, sx, sy, game);
        }

        // Spawn Dodgeable Expanding Shockwave Ring!
        boss.hazards.push({
          type: 'wave',
          x: sx,
          y: sy,
          rStart: 45,
          rEnd: boss.enraged ? 340 : 275,
          curR: 45,
          dmg: 16,
          life: 0.72,
          maxLife: 0.72,
          color: boss.enraged ? '#fb7185' : '#f59e0b',
          hitPlayer: false,
        });

        boss.aiState = 'recover';
        boss.aiTimer = boss.enraged ? 0.65 : 0.95;
      }
      return;
    }

    // ---- ATTACK 3: CRIMSON BLADE RUSH ----
    if (boss.aiState === 'rush_windup') {
      boss.aiTimer -= dt;
      const tg = boss.telegraphs[0];
      if (tg && tg.progress < 0.55) {
        tg.angle = AE.lerpAngle(tg.angle, toPlayer, Math.min(1, dt * 4));
        boss.facing = tg.angle;
      }
      boss.weaponAngle = boss.facing + Math.PI;
      if (boss.aiTimer <= 0 && tg) {
        boss.aiState = 'rush_exec';
        boss.aiTimer = 0.24;
        boss._rushStart = { x: boss.x, y: boss.y };
        const end = AE.clampToArena(
          boss.x + Math.cos(tg.angle) * tg.length,
          boss.y + Math.sin(tg.angle) * tg.length,
          54
        );
        boss._rushEnd = end;
        boss._rushAngle = tg.angle;
        boss._rushHit = false;
        boss.telegraphs.length = 0;
        AE.Audio.slash(0.65, true);
        game.vfx.addThrustLance({
          x: boss.x,
          y: boss.y,
          z: 34,
          angle: tg.angle,
          length: AE.dist(boss.x, boss.y, end.x, end.y) + 40,
          width: 44,
          color: '#fb7185',
          accent: '#fde047',
          dur: 0.3,
        });
        game.vfx.addGroundScar(
          (boss.x + end.x) * 0.5,
          (boss.y + end.y) * 0.5,
          tg.angle,
          AE.dist(boss.x, boss.y, end.x, end.y),
          12,
          '#fb7185'
        );
      }
      return;
    }

    if (boss.aiState === 'rush_exec') {
      boss.aiTimer -= dt;
      const u = AE.clamp(1 - boss.aiTimer / 0.24, 0, 1);
      boss.x = AE.lerp(boss._rushStart.x, boss._rushEnd.x, AE.easeOutExpo(u));
      boss.y = AE.lerp(boss._rushStart.y, boss._rushEnd.y, AE.easeOutExpo(u));
      boss.weaponAngle = boss._rushAngle;
      if (!boss._rushHit && AE.dist(player.x, player.y, boss.x, boss.y) < 76) {
        if (player.takeDamage(22, boss.x, boss.y, game)) boss._rushHit = true;
      }
      if (boss.aiTimer <= 0) {
        boss.aiState = 'recover';
        boss.aiTimer = boss.enraged ? 0.55 : 0.85;
      }
      return;
    }

    // ---- ATTACK 4: STARFALL LIGHT PILLARS ----
    if (boss.aiState === 'pillars_windup') {
      boss.aiTimer -= dt;
      boss.z = AE.lerp(boss.z, 46, Math.min(1, dt * 6));
      boss.weaponAngle = -Math.PI / 2;
      if (boss.aiTimer <= 0) {
        AE.Audio.lightning(true);
        game.kickCamera(0, 10, 10);
        for (const tg of boss.telegraphs) {
          boss.hazards.push({
            type: 'pillar',
            x: tg.x,
            y: tg.y,
            radius: tg.radius,
            dmg: 20,
            life: 0.42,
            maxLife: 0.42,
            color: boss.enraged ? '#fb7185' : '#fbbf24',
            hitPlayer: false,
          });
          game.vfx.addRing(tg.x, tg.y, 4, 12, tg.radius * 1.25, '#fde047', 0.35, 5);
          game.vfx.spawnSparks(tg.x, tg.y, 26, 10, '#fde047', 260);
        }
        boss.telegraphs.length = 0;
        boss.aiState = 'recover';
        boss.aiTimer = boss.enraged ? 0.65 : 0.9;
      }
      return;
    }

    // ---- RECOVER WINDOW (Rewarding opening for player combos!) ----
    if (boss.aiState === 'recover') {
      boss.z = AE.lerp(boss.z, 18, Math.min(1, dt * 8));
      boss.aiTimer -= dt;
      if (boss.aiTimer <= 0) {
        boss.aiState = 'stalk';
        boss.aiTimer = boss.enraged ? 0.72 : 1.05;
      }
    }
  },

  _pickNextAttack(boss, player, distP, game) {
    const roll = Math.random();
    AE.Audio.telegraph();

    if (distP < 185 && roll < 0.46) {
      // Attack 1: Wide Eclipse Greatsword Cleave
      boss._cleaveDir = 1;
      boss._cleavesLeft = boss.enraged ? 2 : 1;
      this._startCleaveWindup(boss, player);
    } else if (roll < 0.68) {
      // Attack 2: 2.5D Meteor Leap Slam!
      const dur = boss.enraged ? 0.78 : 0.94;
      boss.aiState = 'meteor_rise';
      boss.aiTimer = dur;
      boss.telegraphs = [
        { type: 'circle', x: player.x, y: player.y, radius: 132, elapsed: 0, dur, progress: 0 },
      ];
    } else if (roll < 0.85) {
      // Attack 3: Crimson Blade Rush
      const dur = boss.enraged ? 0.62 : 0.76;
      const ang = AE.angleTo(boss.x, boss.y, player.x, player.y);
      boss.aiState = 'rush_windup';
      boss.aiTimer = dur;
      boss.telegraphs = [
        { type: 'line', x: boss.x, y: boss.y, angle: ang, length: 390, width: 66, elapsed: 0, dur, progress: 0 },
      ];
    } else {
      // Attack 4: Starfall Light Pillars (player spot + cross ring!)
      const dur = boss.enraged ? 0.78 : 0.92;
      boss.aiState = 'pillars_windup';
      boss.aiTimer = dur;
      const tgs = [{ type: 'circle', x: player.x, y: player.y, radius: 74, elapsed: 0, dur, progress: 0 }];
      const count = boss.enraged ? 5 : 4;
      const baseA = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = baseA + (i / count) * Math.PI * 2;
        const pos = AE.clampToArena(player.x + Math.cos(a) * 165, player.y + Math.sin(a) * 165, 65);
        tgs.push({ type: 'circle', x: pos.x, y: pos.y, radius: 72, elapsed: 0, dur, progress: 0 });
      }
      boss.telegraphs = tgs;
    }
  },

  _startCleaveWindup(boss, player) {
    const dur = boss.enraged ? 0.56 : 0.7;
    const ang = AE.angleTo(boss.x, boss.y, player.x, player.y);
    boss.facing = ang;
    boss.aiState = 'cleave_windup';
    boss.aiTimer = dur;
    boss.telegraphs = [
      { type: 'arc', x: boss.x, y: boss.y, angle: ang, span: 2.35, radius: 185, elapsed: 0, dur, progress: 0 },
    ];
  },

  _execCleave(boss, player, game) {
    const dir = boss._cleaveDir || 1;
    const ang = boss.facing;
    boss.telegraphs.length = 0;
    boss.weaponAngle = ang + 1.85 * dir;

    AE.Audio.slash(0.68, true);
    game.kickCamera(Math.cos(ang) * 10, Math.sin(ang) * 10, 10);
    game.vfx.addSlashArc({
      x: boss.x,
      y: boss.y,
      z: 34,
      angle: ang,
      span: 2.55,
      dir,
      radius: 185,
      thickness: 58,
      tilt: 0.25 * dir,
      color: boss.enraged ? '#fb7185' : '#f97316',
      accentColor: '#fde047',
      dur: 0.3,
    });

    const d = AE.dist(boss.x, boss.y, player.x, player.y);
    const toP = AE.angleTo(boss.x, boss.y, player.x, player.y);
    if (d < 192 && Math.abs(AE.wrapAngle(toP - ang)) < 1.32) {
      player.takeDamage(20, boss.x, boss.y, game);
    }

    boss._cleavesLeft = (boss._cleavesLeft || 1) - 1;
    if (boss._cleavesLeft > 0) {
      boss._cleaveDir = -dir;
      this._startCleaveWindup(boss, player);
    } else {
      boss.aiState = 'recover';
      boss.aiTimer = boss.enraged ? 0.58 : 0.85;
    }
  },

  drawTelegraphs(boss, ctx, cam, vw, vh) {
    const zScale = cam.zoom;
    const fillCol = boss.enraged ? 'rgba(244, 63, 94, 0.22)' : 'rgba(245, 158, 11, 0.2)';
    const fillHot = boss.enraged ? 'rgba(251, 113, 133, 0.44)' : 'rgba(251, 191, 36, 0.42)';
    const strokeCol = boss.enraged ? '#fb7185' : '#fbbf24';

    // 1. Ground Telegraphs (crisp red/gold fill-up warnings!)
    for (const tg of boss.telegraphs) {
      ctx.save();
      if (tg.type === 'circle') {
        const c = AE.project(tg.x, tg.y, 2, cam, vw, vh);
        const rx = tg.radius * zScale;
        const ry = tg.radius * AE.ISO_Y * zScale;
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Filling danger progress ellipse
        ctx.fillStyle = fillHot;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, rx * tg.progress, ry * tg.progress, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.4 * zScale;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (tg.type === 'arc') {
        const steps = 18;
        const start = tg.angle - tg.span * 0.5;
        const drawFan = (r, color) => {
          const c = AE.project(tg.x, tg.y, 2, cam, vw, vh);
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          for (let i = 0; i <= steps; i++) {
            const a = start + (i / steps) * tg.span;
            const pt = AE.project(tg.x + Math.cos(a) * r, tg.y + Math.sin(a) * r, 2, cam, vw, vh);
            ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        };
        drawFan(tg.radius, fillCol);
        drawFan(tg.radius * tg.progress, fillHot);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.4 * zScale;
        ctx.stroke();
      } else if (tg.type === 'line') {
        const cos = Math.cos(tg.angle);
        const sin = Math.sin(tg.angle);
        const nx = -sin * tg.width * 0.5;
        const ny = cos * tg.width * 0.5;
        const drawLane = (len, color) => {
          const p1 = AE.project(tg.x + nx, tg.y + ny, 2, cam, vw, vh);
          const p2 = AE.project(tg.x + cos * len + nx, tg.y + sin * len + ny, 2, cam, vw, vh);
          const p3 = AE.project(tg.x + cos * len - nx, tg.y + sin * len - ny, 2, cam, vw, vh);
          const p4 = AE.project(tg.x - nx, tg.y - ny, 2, cam, vw, vh);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p4.x, p4.y);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        };
        drawLane(tg.length, fillCol);
        drawLane(tg.length * tg.progress, fillHot);
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2 * zScale;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Active Hazards (2.5D Vertical Starfall Beams & Expanding Shockwave Rings!)
    for (const h of boss.hazards) {
      const t = h.life / h.maxLife;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (h.type === 'wave') {
        const c = AE.project(h.x, h.y, 4, cam, vw, vh);
        ctx.globalAlpha = t * 0.95;
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 9 * t * zScale;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = 18 * zScale;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, h.curR * zScale, h.curR * AE.ISO_Y * zScale, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * t * zScale;
        ctx.stroke();
      } else if (h.type === 'pillar') {
        const base = AE.project(h.x, h.y, 2, cam, vw, vh);
        const top = AE.project(h.x, h.y, 380, cam, vw, vh);
        const w = h.radius * (0.4 + 0.6 * t) * zScale;
        ctx.globalAlpha = t * 0.85;
        ctx.fillStyle = h.color;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = 24 * zScale;
        ctx.fillRect(base.x - w, top.y, w * 2, base.y - top.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(base.x - w * 0.42, top.y, w * 0.84, base.y - top.y);
      }
      ctx.restore();
    }
  },
};
