// The 3 Flashy Anime Sword Skills (Keqing & SAO Inspired!)
// Skill 1: STELLAR BLINK (2-Part Lightning Stiletto Mark -> Teleport Cross-Cleave + Electro Infusion)
// Skill 2: STARBURST WALTZ (Dual-Blade 8-Slash Omnidirectional Star-Blitz -> Vorpal Spiral Lance Finisher)
// Skill 3: STARWARD ECLIPSE (Domain Cut-In -> 14 Frozen Dimensional Cuts + Phantom Clones -> Shattering Final Cleave)
const AE = (window.AE = window.AE || {});

AE.Skills = {
  // =========================================================================
  // SKILL 1: STELLAR BLINK (Keqing E — Stellar Restoration!)
  // =========================================================================
  triggerSkill1(player, input, boss, game) {
    if (!player.canCancelIntoSkill()) return false;

    // CAST 2: Recast while Stiletto is planted -> LIGHTNING BLINK + X-CROSS CLEAVE!
    if (player.stiletto) {
      this._executeBlinkCleave(player, boss, game);
      return true;
    }

    // CAST 1: Throw Lightning Stiletto Mark
    if (player.skill1Cd > 0) return false;
    const aim = player.resolveAimAngle(input, boss);
    player.facing = aim;
    player.state = 'skill1';
    player.stateTimer = 0;
    player.stateDur = 0.16;
    player.swordAngle = aim;
    player.squashX = 1.32;
    player.squashY = 0.78;

    // Calculate target landing spot (slightly past boss if aimed near boss for classic teleport-through!)
    let targetDist = 250;
    if (boss && boss.alive) {
      const toBoss = AE.angleTo(player.x, player.y, boss.x, boss.y);
      const d = AE.dist(player.x, player.y, boss.x, boss.y);
      if (Math.abs(AE.wrapAngle(toBoss - aim)) < 0.75 && d < 360) {
        player.facing = toBoss;
        targetDist = AE.clamp(d + 58, 120, 320);
      }
    }

    const tx = player.x + Math.cos(player.facing) * targetDist;
    const ty = player.y + Math.sin(player.facing) * targetDist;
    const clamped = AE.clampToArena(tx, ty, 36);

    player.stiletto = {
      x: player.x + Math.cos(player.facing) * 26,
      y: player.y + Math.sin(player.facing) * 26,
      z: 34,
      targetX: clamped.x,
      targetY: clamped.y,
      angle: player.facing,
      flying: true,
      hitBoss: false,
      life: 4.5,
      spin: 0,
    };

    AE.Audio.slash(1.45, false);
    AE.Audio.lightning(false);
    game.vfx.addThrustLance({
      x: player.x,
      y: player.y,
      z: 32,
      angle: player.facing,
      length: 130,
      width: 18,
      color: '#c084fc',
      accent: '#38bdf8',
      dur: 0.16,
    });
    game.vfx.addAfterimage(player.getPoseSnapshot(), '#c084fc', 0.22, 0.55);
    return true;
  },

  _executeBlinkCleave(player, boss, game) {
    const st = player.stiletto;
    const startX = player.x;
    const startY = player.y;
    const destX = st.x;
    const destY = st.y;
    const travelAngle = AE.angleTo(startX, startY, destX, destY);

    // Spawn 5 rapid electric ghost silhouettes along the blink trajectory!
    for (let i = 0; i < 5; i++) {
      const u = i / 5;
      const ghost = player.getPoseSnapshot();
      ghost.x = AE.lerp(startX, destX, u);
      ghost.y = AE.lerp(startY, destY, u);
      ghost.z = 16 + Math.sin(u * Math.PI) * 24;
      ghost.facing = travelAngle;
      ghost.swordAngle = travelAngle + (i % 2 === 0 ? -1.1 : 1.1);
      game.vfx.addAfterimage(ghost, i % 2 === 0 ? '#c084fc' : '#38bdf8', 0.34 - u * 0.04, 0.72);
    }

    // Jagged forked lightning bolt connecting origin -> destination!
    game.vfx.addLightning(startX, startY, 32, destX, destY, 34, {
      color: '#c084fc',
      width: 6.5,
      dur: 0.34,
      forks: 4,
    });
    game.vfx.addLightning(startX, startY, 28, destX, destY, 30, {
      color: '#38bdf8',
      width: 3.2,
      dur: 0.26,
      forks: 2,
    });

    // Teleport player!
    player.x = destX;
    player.y = destY;
    player.z = 12;
    player.vz = -160;
    player.vx = Math.cos(travelAngle) * 140;
    player.vy = Math.sin(travelAngle) * 140;
    player.facing = boss && boss.alive ? AE.angleTo(destX, destY, boss.x, boss.y) : travelAngle;
    player.invulnTimer = Math.max(player.invulnTimer, 0.42);
    player.electroInfuse = 6.0; // Electro-Starlight sword infusion!
    player.stiletto = null;
    player.skill1Cd = player.skill1MaxCd * player.cdrMult;
    player.state = 'skill1';
    player.stateTimer = 0;
    player.stateDur = 0.22;
    player.squashX = 1.38;
    player.squashY = 0.74;
    player.swordAngle = player.facing + 1.5;

    // Colossal X-Shaped Electro Cross-Cleave + Dimensional X-Scars!
    const cleaveX = boss && boss.alive && AE.dist(destX, destY, boss.x, boss.y) < 190
      ? AE.lerp(destX, boss.x, 0.55)
      : destX;
    const cleaveY = boss && boss.alive && AE.dist(destX, destY, boss.x, boss.y) < 190
      ? AE.lerp(destY, boss.y, 0.55)
      : destY;

    game.vfx.addSlashArc({
      x: cleaveX,
      y: cleaveY,
      z: 34,
      angle: player.facing,
      span: 3.15,
      dir: 1,
      radius: 148,
      thickness: 52,
      tilt: 0.55,
      color: '#c084fc',
      accentColor: '#38bdf8',
      dur: 0.34,
    });
    game.vfx.addSlashArc({
      x: cleaveX,
      y: cleaveY,
      z: 34,
      angle: player.facing + Math.PI * 0.15,
      span: 3.15,
      dir: -1,
      radius: 142,
      thickness: 48,
      tilt: -0.55,
      color: '#38bdf8',
      accentColor: '#fde047',
      dur: 0.34,
    });

    // Twin X dimensional cross-cuts & floor scars!
    for (const ang of [travelAngle + 0.65, travelAngle - 0.65]) {
      game.vfx.addDimSlash({
        x1: cleaveX - Math.cos(ang) * 145,
        y1: cleaveY - Math.sin(ang) * 145,
        z1: 42,
        x2: cleaveX + Math.cos(ang) * 145,
        y2: cleaveY + Math.sin(ang) * 145,
        z2: 24,
        color: '#c084fc',
        width: 7,
        dur: 0.34,
      });
      game.vfx.addGroundScar(cleaveX, cleaveY, ang, 165, 9, '#c084fc');
    }

    game.vfx.addRing(cleaveX, cleaveY, 6, 18, 175, '#c084fc', 0.38, 6);
    game.vfx.addRing(cleaveX, cleaveY, 16, 10, 115, '#38bdf8', 0.28, 4);
    game.vfx.addGlint(cleaveX, cleaveY, 36, 72, '#ffffff', '#c084fc', 0.22, Math.PI * 0.25);
    game.vfx.spawnSparks(cleaveX, cleaveY, 32, 26, '#c084fc', 420);
    game.vfx.spawnSpeedLines(18, '#c084fc', 0.24);
    game.vfx.triggerFlash(0.24, '#e9d5ff');
    game.kickCamera(Math.cos(travelAngle) * 14, Math.sin(travelAngle) * 14, 12);
    game.zoomPulse(1.06, 0.22);
    AE.Audio.lightning(true);
    AE.Audio.slash(0.92, true);

    // Damage boss if near blink path OR arrival zone!
    if (boss && boss.alive) {
      const distDest = AE.dist(cleaveX, cleaveY, boss.x, boss.y);
      const distMid = AE.dist((startX + destX) * 0.5, (startY + destY) * 0.5, boss.x, boss.y);
      if (distDest < 185 || distMid < 140) {
        const dmg = 128 * player.dmgMult * (player.perfectDodgeBuff > 0 ? 1.45 : 1);
        game.applyDamageToBoss(dmg, {
          crit: true,
          stagger: 30,
          color: '#d8b4fe',
          hitstop: 0.068,
          angle: travelAngle,
          heavy: true,
        });
      }
    }
  },

  updateStiletto(player, dt, boss, game) {
    const st = player.stiletto;
    if (!st) return;
    st.life -= dt;
    st.spin += dt * 11;

    if (st.flying) {
      const dx = st.targetX - st.x;
      const dy = st.targetY - st.y;
      const dist = Math.hypot(dx, dy);
      const step = 1150 * dt;
      if (dist <= step) {
        st.x = st.targetX;
        st.y = st.targetY;
        st.flying = false;
        game.vfx.addRing(st.x, st.y, 26, 8, 68, '#c084fc', 0.28, 4);
        game.vfx.addGlint(st.x, st.y, 34, 42, '#ffffff', '#c084fc', 0.18, 0);
        game.vfx.spawnSparks(st.x, st.y, 32, 10, '#c084fc', 240);
      } else {
        st.x += (dx / dist) * step;
        st.y += (dy / dist) * step;
        if (Math.random() < 0.75) {
          game.vfx.spawnSparks(st.x, st.y, 32, 1, '#c084fc', 110);
        }
      }

      // Piercing hit on throw!
      if (!st.hitBoss && boss && boss.alive && AE.dist(st.x, st.y, boss.x, boss.y) < boss.radius + 32) {
        st.hitBoss = true;
        game.applyDamageToBoss(42 * player.dmgMult, {
          crit: false,
          stagger: 10,
          color: '#c084fc',
          hitstop: 0.025,
          angle: st.angle,
        });
      }
    } else if (Math.random() < dt * 10) {
      game.vfx.spawnSparks(st.x, st.y, st.z, 1, '#c084fc', 90);
    }

    if (st.life <= 0) {
      player.stiletto = null;
      player.skill1Cd = player.skill1MaxCd * 0.55 * player.cdrMult;
    }
  },

  drawStiletto(player, ctx, cam, vw, vh, time) {
    const st = player.stiletto;
    if (!st) return;
    const zScale = cam.zoom;
    const pPos = AE.project(player.x, player.y, player.z + 28, cam, vw, vh);
    const sPos = AE.project(st.x, st.y, st.z + Math.sin(time * 7) * 4, cam, vw, vh);
    const foot = AE.project(st.x, st.y, 2, cam, vw, vh);

    ctx.save();
    // Crackling violet electric tether back to swordsman!
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 2.2 * zScale;
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 12 * zScale;
    ctx.beginPath();
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const jitter = i === 0 || i === segs ? 0 : Math.sin(time * 38 + i * 2.7) * 7 * zScale;
      const tx = AE.lerp(pPos.x, sPos.x, u) + jitter;
      const ty = AE.lerp(pPos.y, sPos.y, u) - Math.sin(u * Math.PI) * 8 * zScale;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();

    // Rotating Arcane Star Sigil on the floor under the Stiletto
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
    ctx.lineWidth = 2 * zScale;
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y, 32 * zScale, 32 * AE.ISO_Y * zScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Floating Glowing Lightning Stiletto Sword-Kunai
    ctx.translate(sPos.x, sPos.y);
    ctx.rotate(st.flying ? st.angle : Math.sin(time * 5) * 0.14 - Math.PI * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.5 * zScale;
    ctx.shadowBlur = 18 * zScale;
    ctx.beginPath();
    ctx.moveTo(22 * zScale, 0);
    ctx.lineTo(0, 7 * zScale);
    ctx.lineTo(-14 * zScale, 0);
    ctx.lineTo(0, -7 * zScale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  },

  // =========================================================================
  // SKILL 2: STARBURST WALTZ (SAO Starburst Stream + Vorpal Spiral Lance!)
  // =========================================================================
  triggerSkill2(player, input, boss, game) {
    if (!player.canCancelIntoSkill() || player.skill2Cd > 0) return false;
    player.skill2Cd = player.skill2MaxCd * player.cdrMult;
    player.state = 'skill2';
    player.stateTimer = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 1.42);
    player.dualSword = true; // Materialize SAO Second Spectral Blade!

    const aim = player.resolveAimAngle(input, boss);
    const anchorX = boss && boss.alive && AE.dist(player.x, player.y, boss.x, boss.y) < 380
      ? boss.x
      : player.x + Math.cos(aim) * 145;
    const anchorY = boss && boss.alive && AE.dist(player.x, player.y, boss.x, boss.y) < 380
      ? boss.y
      : player.y + Math.sin(aim) * 145;

    // 8-point Starburst flanking vertices around the target!
    const starAngles = [0.2, 2.75, -1.0, 1.65, -2.5, 0.7, -1.9, 2.2];
    player.skillData = {
      phase: 'flurry', // flurry -> windup -> vorpal -> recover
      anchorX,
      anchorY,
      hitIndex: 0,
      hitCount: 8,
      stepTimer: 0,
      starAngles,
      vorpalDir: aim,
      vorpalStart: null,
      vorpalEnd: null,
      vorpalHitDone: false,
    };

    AE.Audio.slash(1.3, true);
    game.vfx.triggerCutIn('STARBURST WALTZ', 'DUAL-BLADE 8-HIT BLITZ', '#38bdf8');
    game.vfx.addGlint(player.x, player.y, 32, 56, '#ffffff', '#38bdf8', 0.2, 0);
    game.vfx.addRing(player.x, player.y, 12, 12, 95, '#38bdf8', 0.28, 4);
    game.zoomPulse(1.07, 1.25);
    return true;
  },

  // =========================================================================
  // SKILL 3 (ULTIMATE): STARWARD ECLIPSE (Keqing Q + Dimensional Omnislash!)
  // =========================================================================
  triggerSkill3(player, input, boss, game) {
    if (!player.canCancelIntoSkill()) return false;
    if (player.skill3Cd > 0 || player.ultEnergy < player.maxUlt) return false;

    player.ultEnergy = 0;
    player.skill3Cd = player.skill3MaxCd * player.cdrMult;
    player.state = 'skill3';
    player.stateTimer = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 2.15);
    player.vx = 0;
    player.vy = 0;

    const cx = boss && boss.alive ? boss.x : player.x + Math.cos(player.facing) * 110;
    const cy = boss && boss.alive ? boss.y : player.y + Math.sin(player.facing) * 110;

    player.skillData = {
      phase: 'cutin', // cutin -> storm -> suspense -> shatter -> land
      cx,
      cy,
      cutsDone: 0,
      cutsTotal: 14,
      cutTimer: 0,
      lastEnd: { x: player.x, y: player.y },
    };

    AE.Audio.ultCutIn();
    game.vfx.domainTarget = 1.0;
    game.vfx.triggerCutIn('STARWARD ECLIPSE', 'DIMENSIONAL OMNISLASH', '#fde047');
    game.vfx.triggerFlash(0.28, '#e0e7ff');
    game.vfx.addRing(player.x, player.y, 4, 15, 220, '#fde047', 0.45, 5);
    game.vfx.addRing(cx, cy, 4, 240, 45, '#a78bfa', 0.42, 4);
    game.zoomPulse(1.18, 1.65);
    return true;
  },

  // =========================================================================
  // ACTIVE SKILL STATE MACHINE TICK
  // =========================================================================
  updateActiveSkill(player, dt, boss, game) {
    player.stateTimer += dt;

    if (player.state === 'skill1') {
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.vx *= Math.pow(0.01, dt);
      player.vy *= Math.pow(0.01, dt);
      if (player.z > 0) {
        player.z = Math.max(0, player.z + player.vz * dt);
      }
      if (player.stateTimer >= player.stateDur) {
        player.state = 'idle';
        player.z = 0;
      }
      return;
    }

    if (player.state === 'skill2') {
      this._tickSkill2(player, dt, boss, game);
      return;
    }

    if (player.state === 'skill3') {
      this._tickSkill3(player, dt, boss, game);
    }
  },

  _tickSkill2(player, dt, boss, game) {
    const d = player.skillData;
    if (boss && boss.alive) {
      d.anchorX = AE.lerp(d.anchorX, boss.x, Math.min(1, dt * 10));
      d.anchorY = AE.lerp(d.anchorY, boss.y, Math.min(1, dt * 10));
    }

    if (d.phase === 'flurry') {
      d.stepTimer -= dt;
      if (d.stepTimer <= 0) {
        if (d.hitIndex < d.hitCount) {
          const i = d.hitIndex++;
          d.stepTimer = 0.105;

          const prevX = player.x;
          const prevY = player.y;
          const ang = d.starAngles[i % d.starAngles.length];
          const rad = 84 + (i % 2) * 20;
          const pos = AE.clampToArena(d.anchorX + Math.cos(ang) * rad, d.anchorY + Math.sin(ang) * rad, 34);
          const toCenter = AE.angleTo(pos.x, pos.y, d.anchorX, d.anchorY);

          // Warp swordsman to next star vertex leaving a dual-blade ghost at previous spot!
          const col = i % 2 === 0 ? '#38bdf8' : '#f43f5e';
          const accent = i % 2 === 0 ? '#a78bfa' : '#fde047';
          game.vfx.addAfterimage(player.getPoseSnapshot(), col, 0.36, 0.78);

          // High-speed streak line between star vertices
          game.vfx.addDimSlash({
            x1: prevX,
            y1: prevY,
            z1: 28,
            x2: pos.x,
            y2: pos.y,
            z2: 28,
            color: col,
            width: 4.2,
            dur: 0.28,
          });

          player.x = pos.x;
          player.y = pos.y;
          player.z = 8 + (i % 3) * 8;
          player.facing = toCenter;
          player.swordAngle = toCenter + (i % 2 === 0 ? 1.55 : -1.55);
          player.squashX = 1.3;
          player.squashY = 0.78;

          // Dazzling alternating twin crescent slashes cutting straight through the boss!
          game.vfx.addSlashArc({
            x: AE.lerp(pos.x, d.anchorX, 0.45),
            y: AE.lerp(pos.y, d.anchorY, 0.45),
            z: 30 + (i % 3) * 8,
            angle: toCenter,
            span: 2.85,
            dir: i % 2 === 0 ? 1 : -1,
            radius: 126,
            thickness: 44,
            tilt: i % 2 === 0 ? 0.58 : -0.58,
            color: col,
            accentColor: accent,
            dur: 0.28,
          });

          AE.Audio.slash(1.05 + i * 0.09, i === d.hitCount - 1);
          game.kickCamera(Math.cos(toCenter) * 6, Math.sin(toCenter) * 6, 6);

          if (boss && boss.alive && AE.dist(d.anchorX, d.anchorY, boss.x, boss.y) < 175) {
            game.applyDamageToBoss(32 * player.dmgMult, {
              crit: i % 2 === 1,
              stagger: 6,
              color: col,
              hitstop: 0.018,
              angle: toCenter,
            });
          }
        } else {
          // Transition to Vorpal Spiral Lance Windup!
          d.phase = 'windup';
          d.stepTimer = 0.16;
          const backAng = AE.angleTo(d.anchorX, d.anchorY, player.x, player.y);
          const launch = AE.clampToArena(d.anchorX + Math.cos(backAng) * 165, d.anchorY + Math.sin(backAng) * 165, 34);
          game.vfx.addAfterimage(player.getPoseSnapshot(), '#38bdf8', 0.3, 0.7);
          player.x = launch.x;
          player.y = launch.y;
          player.z = 6;
          d.vorpalDir = AE.angleTo(launch.x, launch.y, d.anchorX, d.anchorY);
          player.facing = d.vorpalDir;
          player.swordAngle = d.vorpalDir;
          player.squashX = 0.72;
          player.squashY = 1.32;
          game.vfx.addRing(player.x, player.y, 20, 95, 10, '#fde047', 0.18, 4);
          game.vfx.addGlint(player.x, player.y, 28, 46, '#ffffff', '#fde047', 0.16, 0);
        }
      }
    } else if (d.phase === 'windup') {
      d.stepTimer -= dt;
      if (d.stepTimer <= 0) {
        // LAUNCH VORPAL SPIRAL LANCE RIGHT THROUGH THE BOSS!
        d.phase = 'vorpal';
        d.stepTimer = 0.18;
        d.vorpalStart = { x: player.x, y: player.y };
        const end = AE.clampToArena(
          d.anchorX + Math.cos(d.vorpalDir) * 175,
          d.anchorY + Math.sin(d.vorpalDir) * 175,
          34
        );
        d.vorpalEnd = end;
        d.vorpalHitDone = false;

        AE.Audio.slash(0.75, true);
        AE.Audio.lightning(true);
        game.vfx.addThrustLance({
          x: d.vorpalStart.x,
          y: d.vorpalStart.y,
          z: 30,
          angle: d.vorpalDir,
          length: AE.dist(d.vorpalStart.x, d.vorpalStart.y, end.x, end.y) + 60,
          width: 48,
          color: '#38bdf8',
          accent: '#fde047',
          spiral: true,
          dur: 0.38,
        });
        game.vfx.addGroundScar(
          (d.vorpalStart.x + end.x) * 0.5,
          (d.vorpalStart.y + end.y) * 0.5,
          d.vorpalDir,
          280,
          12,
          '#38bdf8'
        );
        game.vfx.spawnSpeedLines(26, '#fde047', 0.3);
        game.vfx.triggerFlash(0.26, '#e0f2fe');
      }
    } else if (d.phase === 'vorpal') {
      d.stepTimer -= dt;
      const u = AE.clamp(1 - d.stepTimer / 0.18, 0, 1);
      const e = AE.easeOutExpo(u);
      player.x = AE.lerp(d.vorpalStart.x, d.vorpalEnd.x, e);
      player.y = AE.lerp(d.vorpalStart.y, d.vorpalEnd.y, e);
      player.z = Math.sin(u * Math.PI) * 18;
      player.squashX = 1.45;
      player.squashY = 0.68;
      game.vfx.addAfterimage(player.getPoseSnapshot(), u < 0.5 ? '#38bdf8' : '#fde047', 0.34, 0.72);

      if (!d.vorpalHitDone && u >= 0.35) {
        d.vorpalHitDone = true;
        if (boss && boss.alive && AE.dist(d.anchorX, d.anchorY, boss.x, boss.y) < 190) {
          game.applyDamageToBoss(165 * player.dmgMult, {
            crit: true,
            stagger: 34,
            color: '#fde047',
            hitstop: 0.075,
            angle: d.vorpalDir,
            heavy: true,
          });
          game.vfx.addRing(boss.x, boss.y, 26, 20, 195, '#fde047', 0.4, 6);
          game.vfx.addGlint(boss.x, boss.y, 44, 84, '#ffffff', '#fde047', 0.25, Math.PI * 0.25);
          game.vfx.spawnSparks(boss.x, boss.y, 40, 28, '#fde047', 460);
          game.kickCamera(Math.cos(d.vorpalDir) * 18, Math.sin(d.vorpalDir) * 18, 15);
        }
      }

      if (d.stepTimer <= 0) {
        player.z = 0;
        player.dualSword = false;
        player.state = 'idle';
        player.skillData = null;
      }
    }
  },

  _tickSkill3(player, dt, boss, game) {
    const d = player.skillData;
    if (boss && boss.alive) {
      d.cx = AE.lerp(d.cx, boss.x, Math.min(1, dt * 6));
      d.cy = AE.lerp(d.cy, boss.y, Math.min(1, dt * 6));
    }

    if (d.phase === 'cutin') {
      player.squashX = 0.84;
      player.squashY = 1.22;
      if (player.stateTimer >= 0.28) {
        // VANISH INTO PURE STARLIGHT!
        d.phase = 'storm';
        d.cutTimer = 0;
        player.hidden = true;
        game.vfx.addGlint(player.x, player.y, 32, 85, '#ffffff', '#fde047', 0.24, 0);
        game.vfx.spawnSparks(player.x, player.y, 30, 20, '#fde047', 340);
        game.vfx.addAfterimage(player.getPoseSnapshot(), '#fde047', 0.4, 0.85);
      }
    } else if (d.phase === 'storm') {
      d.cutTimer -= dt;
      if (d.cutTimer <= 0) {
        if (d.cutsDone < d.cutsTotal) {
          const i = d.cutsDone++;
          d.cutTimer = 0.062;

          // Screen-spanning geometric slash cutting through boss!
          const a = (i * 2.39996) + AE.rand(-0.22, 0.22); // Golden-angle distribution for crisp star web!
          const spread = 240 + (i % 3) * 45;
          const offX = AE.rand(-34, 34);
          const offY = AE.rand(-24, 24);
          const x1 = d.cx + offX - Math.cos(a) * spread;
          const y1 = d.cy + offY - Math.sin(a) * spread;
          const x2 = d.cx + offX + Math.cos(a) * spread;
          const y2 = d.cy + offY + Math.sin(a) * spread;
          const z1 = AE.rand(18, 72);
          const z2 = AE.rand(18, 72);

          const palette = ['#c084fc', '#38bdf8', '#fde047'];
          const col = palette[i % 3];

          game.vfx.addDimSlash({
            x1,
            y1,
            z1,
            x2,
            y2,
            z2,
            color: col,
            width: 5.5 + (i % 2) * 2,
            dur: 0.9,
            stayFrozen: true,
          });

          // Flash a dramatic Phantom Swordsman Clone at slash endpoint!
          if (i % 2 === 0) {
            const clampedEnd = AE.clampToArena(
              d.cx + Math.cos(a) * 140,
              d.cy + Math.sin(a) * 140,
              32
            );
            const ghost = player.getPoseSnapshot();
            ghost.x = clampedEnd.x;
            ghost.y = clampedEnd.y;
            ghost.z = AE.rand(12, 48);
            ghost.facing = a + Math.PI;
            ghost.swordAngle = a + Math.PI + 0.9;
            ghost.dualSword = false;
            game.vfx.addAfterimage(ghost, col, 0.36, 0.82);

            game.vfx.addLightning(d.lastEnd.x, d.lastEnd.y, 38, clampedEnd.x, clampedEnd.y, ghost.z + 24, {
              color: col,
              width: 2.6,
              dur: 0.22,
            });
            d.lastEnd = clampedEnd;
          }

          AE.Audio.slash(1.15 + i * 0.06, false);
          game.kickCamera(Math.cos(a) * 5, Math.sin(a) * 5, 5);

          if (boss && boss.alive) {
            game.applyDamageToBoss(26 * player.dmgMult, {
              crit: i % 3 === 2,
              stagger: 3.5,
              color: col,
              hitstop: 0,
              angle: a,
              noUltGain: true,
            });
          }
        } else {
          // Dramatic 0.20s anime freeze-silence before Final Judgement Cleave!
          d.phase = 'suspense';
          d.cutTimer = 0.22;
          game.zoomPulse(1.24, 0.24);
          game.vfx.addGlint(d.cx, d.cy, 45, 92, '#ffffff', '#fde047', 0.22, Math.PI * 0.25);
        }
      }
    } else if (d.phase === 'suspense') {
      d.cutTimer -= dt;
      if (d.cutTimer <= 0) {
        // REAPPEAR HIGH OVERHEAD -> SHATTERING FINAL ECLIPSE CLEAVE!
        d.phase = 'land';
        d.cutTimer = 0.28;
        player.hidden = false;
        const land = AE.clampToArena(d.cx, d.cy + 78, 34);
        player.x = land.x;
        player.y = land.y;
        player.z = 110;
        player.facing = -Math.PI / 2;
        player.swordAngle = -Math.PI / 2 + 2.2;
        player.squashX = 1.42;
        player.squashY = 0.68;

        // SHATTER ALL 14 DIMENSIONAL CUTS SIMULTANEOUSLY!!
        game.vfx.shatterAllDimSlashes();
        game.vfx.domainTarget = 0;
        game.vfx.triggerFlash(0.55, '#ffffff');
        game.vfx.spawnSpeedLines(36, '#fde047', 0.42);
        game.vfx.addSlashArc({
          x: d.cx,
          y: d.cy,
          z: 42,
          angle: -Math.PI / 2,
          span: 3.6,
          dir: 1,
          radius: 185,
          thickness: 68,
          tilt: 0.95,
          color: '#fde047',
          accentColor: '#c084fc',
          dur: 0.44,
        });
        game.vfx.addRing(d.cx, d.cy, 6, 20, 320, '#fde047', 0.52, 9);
        game.vfx.addRing(d.cx, d.cy, 18, 12, 240, '#c084fc', 0.45, 6);
        game.vfx.addGroundScar(d.cx, d.cy, -Math.PI / 2, 240, 14, '#fde047');
        game.vfx.addGlint(d.cx, d.cy, 44, 130, '#ffffff', '#fde047', 0.3, 0);
        game.vfx.spawnSparks(d.cx, d.cy, 42, 42, '#fde047', 520);

        AE.Audio.ultShatter();
        AE.Audio.bossSlam();
        game.kickCamera(0, 24, 22);
        game.zoomPulse(0.96, 0.25);

        if (boss && boss.alive) {
          game.applyDamageToBoss(275 * player.dmgMult, {
            crit: true,
            stagger: 55,
            color: '#fde047',
            hitstop: 0.11,
            angle: -Math.PI / 2,
            heavy: true,
            noUltGain: true,
          });
        }
      }
    } else if (d.phase === 'land') {
      d.cutTimer -= dt;
      player.z = Math.max(0, player.z - 520 * dt);
      player.swordAngle = AE.lerpAngle(player.swordAngle, -Math.PI / 2 - 1.4, Math.min(1, dt * 18));
      if (d.cutTimer <= 0) {
        player.z = 0;
        player.state = 'idle';
        player.skillData = null;
      }
    }
  },
};
