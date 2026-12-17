// Articulated 2.5D Anime Swordsman — Rig, Cloth Scarf Physics, 4-Hit Fluid Combo & Blink Dash
const AE = (window.AE = window.AE || {});

AE.Player = class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 0;
    this.y = 195;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = -Math.PI / 2;

    this.maxHp = 100;
    this.hp = 100;
    this.ultEnergy = 100; // Start ready or charge fast so players feel awesome right away!
    this.maxUlt = 100;
    this.invulnTimer = 0;
    this.hurtFlash = 0;
    this.perfectDodgeBuff = 0; // Empowers next slash after a Perfect Dodge
    this.electroInfuse = 0;    // 5s Electro-Starlight sword infusion from Skill 1 Blink!

    // Cooldowns
    this.dashCd = 0;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.skill1MaxCd = 5.5;
    this.skill2MaxCd = 8.0;
    this.skill3MaxCd = 14.0;

    // Action State Machine
    this.state = 'idle'; // idle | run | attack | dash | skill1 | skill2 | skill3
    this.stateTimer = 0;
    this.stateDur = 0;
    this.hidden = false; // True during Ultimate vanish-storm

    // 4-Hit Fluid Combo state
    this.comboStep = 0;       // 1..4
    this.comboResetTimer = 0;
    this.attackBuffered = false;
    this.hitDoneThisStage = 0;
    this.thrustHitsLeft = 0;
    this.thrustHitTimer = 0;

    // Active Skill data (wired up in skills.js in Milestone 2, hooks ready now!)
    this.stiletto = null; // Skill 1 planted lightning sword-mark
    this.skillData = null;

    // Relic/Upgrade modifiers (used in Milestone 3 gameplay loop)
    this.dmgMult = 1.0;
    this.cdrMult = 1.0;
    this.critChance = 0.22;

    // Procedural Animation Rig Pose
    this.runCycle = 0;
    this.lean = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.swordAngle = -Math.PI / 2 + 1.1;
    this.swordTargetAngle = -Math.PI / 2 + 1.1;
    this.swordZ = 22;
    this.dualSword = false;
    this.afterimageTick = 0;

    // 2.5D Flowing Twin Scarf / Coat-tail Ribbon Nodes
    this.scarfL = [];
    this.scarfR = [];
    for (let i = 0; i < 6; i++) {
      this.scarfL.push({ x: this.x - 6, y: this.y + i * 7, z: 24 });
      this.scarfR.push({ x: this.x + 6, y: this.y + i * 7, z: 24 });
    }
  }

  getPoseSnapshot() {
    return {
      x: this.x,
      y: this.y,
      z: this.z,
      facing: this.facing,
      lean: this.lean,
      swordAngle: this.swordAngle,
      swordZ: this.swordZ,
      dualSword: this.dualSword,
      scarfL: this.scarfL,
      scarfR: this.scarfR,
    };
  }

  canCancelIntoDash() {
    return this.dashCd <= 0 && this.state !== 'skill3';
  }

  canCancelIntoSkill() {
    return this.state !== 'skill2' && this.state !== 'skill3';
  }

  // Snap facing toward boss if close/no stick override, or along input vector
  resolveAimAngle(input, boss) {
    if (input.aimActive && input.aimAngle !== null) return input.aimAngle;
    if (input.moveMag > 0.2) {
      // Soft auto-assist toward boss when moving generally toward them or on touch
      const moveA = Math.atan2(input.moveY, input.moveX);
      if (boss && boss.alive && input.touchMode) {
        const toBoss = AE.angleTo(this.x, this.y, boss.x, boss.y);
        if (Math.abs(AE.wrapAngle(toBoss - moveA)) < 1.15) return toBoss;
      }
      return moveA;
    }
    if (boss && boss.alive) return AE.angleTo(this.x, this.y, boss.x, boss.y);
    return this.facing;
  }

  tryAttack(input, boss, game) {
    if (this.state === 'skill2' || this.state === 'skill3') return;
    if (this.state === 'attack') {
      if (this.stateTimer > this.stateDur * 0.36) {
        this.attackBuffered = true;
      }
      return;
    }
    this._startComboHit(this.comboResetTimer > 0 ? (this.comboStep % 4) + 1 : 1, input, boss, game);
  }

  _startComboHit(step, input, boss, game) {
    this.state = 'attack';
    this.comboStep = step;
    this.attackBuffered = false;
    this.hitDoneThisStage = 0;
    this.stateTimer = 0;
    this.comboResetTimer = 0.92;
    this.facing = this.resolveAimAngle(input, boss);

    // Subtle magnetic step-in toward boss if within striking reach
    if (boss && boss.alive) {
      const d = AE.dist(this.x, this.y, boss.x, boss.y);
      if (d < 210 && d > 58) {
        this.facing = AE.angleTo(this.x, this.y, boss.x, boss.y);
      }
    }

    const infused = this.electroInfuse > 0 || this.perfectDodgeBuff > 0;
    const baseColor = this.perfectDodgeBuff > 0 ? '#fde047' : infused ? '#c084fc' : '#38bdf8';
    const accent = infused ? '#38bdf8' : '#a78bfa';

    if (step === 1) {
      // Hit 1: Crisp Diagonal Forehand Cleave
      this.stateDur = 0.25;
      this.vx = Math.cos(this.facing) * 350;
      this.vy = Math.sin(this.facing) * 350;
      this.swordAngle = this.facing - 1.65;
      this.swordTargetAngle = this.facing + 1.55;
      this.squashX = 1.24;
      this.squashY = 0.82;
      AE.Audio.slash(1.08, false);
      game.vfx.addSlashArc({
        x: this.x + Math.cos(this.facing) * 20,
        y: this.y + Math.sin(this.facing) * 20,
        z: 26,
        angle: this.facing,
        span: 2.55,
        dir: 1,
        radius: 108,
        thickness: 42,
        tilt: 0.34,
        color: baseColor,
        accentColor: accent,
        dur: 0.28,
      });
      game.vfx.addAfterimage(this.getPoseSnapshot(), baseColor, 0.24, 0.52);
    } else if (step === 2) {
      // Hit 2: Reverse Spinning Backhand Cross-Cut
      this.stateDur = 0.26;
      this.vx = Math.cos(this.facing) * 390;
      this.vy = Math.sin(this.facing) * 390;
      this.swordAngle = this.facing + 1.7;
      this.swordTargetAngle = this.facing - 1.7;
      this.squashX = 1.26;
      this.squashY = 0.8;
      AE.Audio.slash(1.22, false);
      game.vfx.addSlashArc({
        x: this.x + Math.cos(this.facing) * 22,
        y: this.y + Math.sin(this.facing) * 22,
        z: 30,
        angle: this.facing,
        span: 2.75,
        dir: -1,
        radius: 118,
        thickness: 46,
        tilt: -0.38,
        color: accent,
        accentColor: baseColor,
        dur: 0.29,
      });
      game.vfx.addAfterimage(this.getPoseSnapshot(), accent, 0.25, 0.56);
    } else if (step === 3) {
      // Hit 3: SAO Linear / Sonic Tri-Thrust (3 rapid piercing strikes!)
      this.stateDur = 0.32;
      this.thrustHitsLeft = 3;
      this.thrustHitTimer = 0;
      this.vx = Math.cos(this.facing) * 490;
      this.vy = Math.sin(this.facing) * 490;
      this.swordAngle = this.facing;
      this.swordTargetAngle = this.facing;
      this.squashX = 1.38;
      this.squashY = 0.74;
      game.vfx.addAfterimage(this.getPoseSnapshot(), '#7dd3fc', 0.28, 0.6);
    } else {
      // Hit 4: 2.5D Airborne Rising Spin & Shattering Vertical Slam!
      this.stateDur = 0.44;
      this.vx = Math.cos(this.facing) * 360;
      this.vy = Math.sin(this.facing) * 360;
      this.vz = 410; // Jumps high into 2.5D air!
      this.swordAngle = this.facing - 2.2;
      this.swordTargetAngle = this.facing + 2.4;
      this.squashX = 0.8;
      this.squashY = 1.34;
      AE.Audio.slash(0.84, true);
      game.vfx.spawnDust(this.x, this.y, 7);
      game.vfx.addSlashArc({
        x: this.x + Math.cos(this.facing) * 18,
        y: this.y + Math.sin(this.facing) * 18,
        z: 44,
        angle: this.facing,
        span: 3.3,
        dir: 1,
        radius: 128,
        thickness: 52,
        tilt: 0.85,
        color: '#fde047',
        accentColor: '#c084fc',
        dur: 0.35,
      });
    }
  }

  tryDash(input, game) {
    if (!this.canCancelIntoDash()) return false;
    this.state = 'dash';
    this.stateTimer = 0;
    this.stateDur = 0.19;
    this.dashCd = 0.62 * this.cdrMult;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.attackBuffered = false;

    const dirAngle = input.moveMag > 0.15 ? Math.atan2(input.moveY, input.moveX) : this.facing;
    this.facing = dirAngle;
    this.vx = Math.cos(dirAngle) * 840;
    this.vy = Math.sin(dirAngle) * 840;
    this.squashX = 1.42;
    this.squashY = 0.72;
    this.afterimageTick = 0;

    AE.Audio.dash();
    game.vfx.spawnDust(this.x, this.y, 8, 'rgba(125, 211, 252, 0.7)');
    game.vfx.addRing(this.x, this.y, 4, 8, 48, '#67e8f9', 0.2, 3);
    game.vfx.addAfterimage(this.getPoseSnapshot(), '#38bdf8', 0.28, 0.72);

    // Check Perfect Dodge window against imminent boss hit!
    if (game.boss && game.boss.isThreateningNear(this.x, this.y, 130)) {
      this._triggerPerfectDodge(game);
    }
    return true;
  }

  _triggerPerfectDodge(game) {
    if (this.perfectDodgeBuff > 2.2) return; // Prevent double trigger on same swing
    this.perfectDodgeBuff = 3.2;
    this.ultEnergy = Math.min(this.maxUlt, this.ultEnergy + 18);
    this.skill1Cd = Math.max(0, this.skill1Cd - 1.5);
    this.skill2Cd = Math.max(0, this.skill2Cd - 1.5);
    AE.Audio.perfectDodge();
    game.vfx.triggerSlowMo(0.24, 0.34);
    game.vfx.triggerFlash(0.26, '#7dd3fc');
    game.vfx.spawnSpeedLines(22, '#fde047', 0.34);
    game.vfx.addRing(this.x, this.y, 14, 15, 165, '#fde047', 0.36, 5);
    game.vfx.addDamageText(this.x, this.y, 58, 0, {
      label: 'PHANTOM DODGE!',
      color: '#fde047',
      stroke: '#1e1b4b',
      scale: 1.25,
      dur: 0.9,
    });
    game.stats.perfectDodges++;
  }

  takeDamage(amount, fromX, fromY, game) {
    if (this.invulnTimer > 0 || this.hidden) {
      // If dodging right through an active hitbox, reward Perfect Dodge!
      if (this.state === 'dash' && this.perfectDodgeBuff < 2.2) {
        this._triggerPerfectDodge(game);
      }
      return false;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.65;
    this.hurtFlash = 0.25;
    const kb = AE.angleTo(fromX, fromY, this.x, this.y);
    this.vx = Math.cos(kb) * 320;
    this.vy = Math.sin(kb) * 320;
    this.squashX = 0.78;
    this.squashY = 1.26;
    AE.Audio.hit(false, 0.6);
    game.vfx.triggerHitstop(0.055);
    game.vfx.triggerFlash(0.24, '#f43f5e');
    game.kickCamera(Math.cos(kb) * 12, Math.sin(kb) * 12);
    game.vfx.addDamageText(this.x, this.y, 44, amount, {
      label: `-${Math.round(amount)}`,
      color: '#fb7185',
      stroke: '#4c0519',
      scale: 1.15,
    });
    game.resetCombo();
    return true;
  }

  update(dt, input, boss, game) {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.perfectDodgeBuff = Math.max(0, this.perfectDodgeBuff - dt);
    this.electroInfuse = Math.max(0, this.electroInfuse - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.skill1Cd = Math.max(0, this.skill1Cd - dt);
    this.skill2Cd = Math.max(0, this.skill2Cd - dt);
    this.skill3Cd = Math.max(0, this.skill3Cd - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);

    // Elastic squash-and-stretch recovery
    this.squashX = AE.lerp(this.squashX, 1, Math.min(1, dt * 14));
    this.squashY = AE.lerp(this.squashY, 1, Math.min(1, dt * 14));

    // Update planted Skill 1 Stiletto if present
    if (this.stiletto && AE.Skills) {
      AE.Skills.updateStiletto(this, dt, boss, game);
    }

    // Active skill state delegated to AE.Skills (Milestone 2)
    if ((this.state === 'skill1' || this.state === 'skill2' || this.state === 'skill3') && AE.Skills) {
      AE.Skills.updateActiveSkill(this, dt, boss, game);
      this._updateScarf(dt);
      return;
    }

    if (this.state === 'dash') {
      this.stateTimer += dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.08, dt);
      this.vy *= Math.pow(0.08, dt);
      this.lean = 0.45;
      this.afterimageTick += dt;
      if (this.afterimageTick >= 0.028) {
        this.afterimageTick = 0;
        const col = this.perfectDodgeBuff > 0 ? '#fde047' : this.electroInfuse > 0 ? '#c084fc' : '#38bdf8';
        game.vfx.addAfterimage(this.getPoseSnapshot(), col, 0.24, 0.62);
      }
      if (this.stateTimer >= this.stateDur) {
        this.state = 'idle';
      }
    } else if (this.state === 'attack') {
      this.stateTimer += dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.004, dt);
      this.vy *= Math.pow(0.004, dt);

      // 2.5D Air jump arc on Combo Step 4
      if (this.z > 0 || this.vz !== 0) {
        this.z += this.vz * dt;
        this.vz -= 1650 * dt;
        if (this.z <= 0) {
          this.z = 0;
          this.vz = 0;
          this.squashX = 1.32;
          this.squashY = 0.72;
          // Slam shockwave & ground scar!
          const slamX = this.x + Math.cos(this.facing) * 48;
          const slamY = this.y + Math.sin(this.facing) * 48;
          game.vfx.addRing(slamX, slamY, 2, 16, 125, '#fde047', 0.34, 6);
          game.vfx.addGroundScar(slamX, slamY, this.facing, 110, 9, '#c084fc');
          game.vfx.spawnSparks(slamX, slamY, 8, 16, '#fde047', 340);
          game.kickCamera(Math.cos(this.facing) * 10, 12);
          AE.Audio.bossSlam();
          this._dealMeleeHit(boss, game, {
            range: 145,
            arc: Math.PI,
            dmg: 46,
            stagger: 16,
            critBonus: 0.35,
            color: '#fde047',
            hitstop: 0.065,
            heavy: true,
          });
        }
      }

      // Smooth rapid sword swing interpolation
      this.swordAngle = AE.lerpAngle(this.swordAngle, this.swordTargetAngle, Math.min(1, dt * 26));
      this.lean = 0.28;

      // Hit timings per combo step
      if (this.comboStep === 1 && !this.hitDoneThisStage && this.stateTimer >= 0.05) {
        this.hitDoneThisStage = 1;
        this._dealMeleeHit(boss, game, { range: 118, arc: 2.2, dmg: 22, stagger: 6, color: '#38bdf8', hitstop: 0.032 });
      } else if (this.comboStep === 2 && !this.hitDoneThisStage && this.stateTimer >= 0.05) {
        this.hitDoneThisStage = 1;
        this._dealMeleeHit(boss, game, { range: 124, arc: 2.4, dmg: 26, stagger: 7, color: '#a78bfa', hitstop: 0.038 });
      } else if (this.comboStep === 3 && this.thrustHitsLeft > 0) {
        this.thrustHitTimer -= dt;
        if (this.thrustHitTimer <= 0) {
          this.thrustHitsLeft--;
          this.thrustHitTimer = 0.068;
          const jitter = AE.rand(-0.18, 0.18);
          const col = this.electroInfuse > 0 ? '#c084fc' : '#38bdf8';
          AE.Audio.slash(1.35 + (2 - this.thrustHitsLeft) * 0.14, false);
          game.vfx.addThrustLance({
            x: this.x + Math.cos(this.facing) * 18,
            y: this.y + Math.sin(this.facing) * 18,
            z: 24 + AE.rand(-6, 8),
            angle: this.facing + jitter,
            length: 145,
            width: 22,
            color: col,
            accent: '#fde047',
            dur: 0.16,
          });
          this._dealMeleeHit(boss, game, {
            range: 155,
            arc: 1.15,
            dmg: 14,
            stagger: 4.5,
            color: col,
            hitstop: 0.022,
          });
        }
      }

      if (this.stateTimer >= this.stateDur) {
        if (this.attackBuffered) {
          this._startComboHit((this.comboStep % 4) + 1, input, boss, game);
        } else {
          this.state = 'idle';
        }
      }
    } else {
      // Free movement (idle / run)
      const moveSpeed = 315;
      if (input.moveMag > 0.06) {
        this.state = 'run';
        const tx = input.moveX * moveSpeed;
        const ty = input.moveY * moveSpeed;
        this.vx = AE.lerp(this.vx, tx, Math.min(1, dt * 18));
        this.vy = AE.lerp(this.vy, ty, Math.min(1, dt * 18));
        this.facing = AE.lerpAngle(this.facing, Math.atan2(input.moveY, input.moveX), Math.min(1, dt * 18));
        this.runCycle += dt * 14 * input.moveMag;
        this.lean = AE.lerp(this.lean, 0.24 * input.moveMag, Math.min(1, dt * 14));
        if (Math.random() < dt * 10) {
          game.vfx.spawnDust(this.x, this.y, 1, 'rgba(148, 163, 184, 0.45)');
        }
      } else {
        this.state = 'idle';
        this.vx = AE.lerp(this.vx, 0, Math.min(1, dt * 16));
        this.vy = AE.lerp(this.vy, 0, Math.min(1, dt * 16));
        this.lean = AE.lerp(this.lean, 0, Math.min(1, dt * 12));
        this.runCycle += dt * 3;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.swordAngle = AE.lerpAngle(this.swordAngle, this.facing + 1.25, Math.min(1, dt * 12));
      this.swordZ = 22 + Math.sin(this.runCycle) * 2.5;
    }

    // Clamp to octagonal shrine
    const clamped = AE.clampToArena(this.x, this.y, 26);
    this.x = clamped.x;
    this.y = clamped.y;

    // Gentle separation from boss body so player never gets stuck inside sprite
    if (boss && boss.alive && this.state !== 'dash') {
      const dx = this.x - boss.x;
      const dy = this.y - boss.y;
      const d = Math.hypot(dx, dy);
      const minSep = boss.radius + 18;
      if (d > 0.01 && d < minSep) {
        this.x = boss.x + (dx / d) * minSep;
        this.y = boss.y + (dy / d) * minSep;
      }
    }

    // Electro infusion passive crackle sparks
    if (this.electroInfuse > 0 && Math.random() < dt * 14) {
      game.vfx.spawnSparks(this.x, this.y, this.z + 24, 1, '#c084fc', 120);
    }

    this._updateScarf(dt);
  }

  _dealMeleeHit(boss, game, cfg) {
    if (!boss || !boss.alive) return;
    const d = AE.dist(this.x, this.y, boss.x, boss.y);
    if (d > cfg.range + boss.radius) return;
    const toBoss = AE.angleTo(this.x, this.y, boss.x, boss.y);
    if (Math.abs(AE.wrapAngle(toBoss - this.facing)) > cfg.arc * 0.55) return;

    const empowered = this.perfectDodgeBuff > 0;
    const infused = this.electroInfuse > 0;
    let dmg = cfg.dmg * this.dmgMult * (empowered ? 1.65 : 1) * (infused ? 1.22 : 1);
    const crit = empowered || Math.random() < this.critChance + (cfg.critBonus || 0);
    if (crit) dmg *= 1.55;

    if (empowered) {
      this.perfectDodgeBuff = 0;
      game.vfx.addLightning(this.x, this.y, 28, boss.x, boss.y, 44, { color: '#fde047', width: 4, forks: 2 });
    }

    game.applyDamageToBoss(dmg, {
      crit,
      stagger: cfg.stagger,
      color: empowered ? '#fde047' : infused ? '#c084fc' : cfg.color,
      hitstop: cfg.hitstop,
      angle: toBoss,
      heavy: cfg.heavy,
    });

    // Bonus Electro lightning arc proc when Electro-Infused!
    if (infused) {
      const bonus = dmg * 0.32;
      game.vfx.addLightning(
        boss.x + AE.rand(-28, 28),
        boss.y + AE.rand(-22, 22),
        120,
        boss.x,
        boss.y,
        36,
        { color: '#c084fc', width: 2.8, dur: 0.16, forks: 1 }
      );
      game.applyDamageToBoss(bonus, {
        crit: false,
        stagger: 2.5,
        color: '#d8b4fe',
        hitstop: 0,
        angle: toBoss,
        silent: true,
      });
    }
  }

  _updateScarf(dt) {
    // 2.5D Spring-follow ribbon physics for twin scarves
    const backX = -Math.cos(this.facing);
    const backY = -Math.sin(this.facing);
    const sideX = -backY;
    const sideY = backX;
    const anchorZ = this.z + 29;

    const updateChain = (chain, sideSign) => {
      chain[0].x = this.x + backX * 6 + sideX * 6 * sideSign;
      chain[0].y = this.y + backY * 6 + sideY * 6 * sideSign;
      chain[0].z = anchorZ;
      for (let i = 1; i < chain.length; i++) {
        const prev = chain[i - 1];
        const cur = chain[i];
        // Flutter wave + gentle trail drag
        const flutter = Math.sin(this.runCycle * 1.4 - i * 0.9 + sideSign) * 2.5;
        const targetX = prev.x + backX * 8.5 + sideX * flutter;
        const targetY = prev.y + backY * 8.5 + sideY * flutter;
        const targetZ = Math.max(4, prev.z - 2.2 + Math.cos(this.runCycle + i) * 1.4);
        const k = Math.min(1, dt * 24);
        cur.x = AE.lerp(cur.x, targetX, k);
        cur.y = AE.lerp(cur.y, targetY, k);
        cur.z = AE.lerp(cur.z, targetZ, k);
      }
    };

    updateChain(this.scarfL, -1);
    updateChain(this.scarfR, 1);
  }

  draw(ctx, cam, vw, vh) {
    if (this.hidden) return;
    AE.Player.drawArticulated(ctx, this.getPoseSnapshot(), cam, vw, vh, {
      ghostAlpha: 0,
      squashX: this.squashX,
      squashY: this.squashY,
      runCycle: this.runCycle,
      isRunning: this.state === 'run',
      hurtFlash: this.hurtFlash > 0,
      electroInfuse: this.electroInfuse > 0,
      perfectBuff: this.perfectDodgeBuff > 0,
    });
  }

  static drawGhost(ctx, pose, cam, vw, vh, alpha) {
    AE.Player.drawArticulated(ctx, pose, cam, vw, vh, {
      ghostAlpha: alpha,
      ghostColor: pose.color,
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      isRunning: false,
    });
  }

  static drawArticulated(ctx, p, cam, vw, vh, opt) {
    const isGhost = opt.ghostAlpha > 0;
    const zScale = cam.zoom;
    const foot = AE.project(p.x, p.y, 0, cam, vw, vh);
    const body = AE.project(p.x, p.y, p.z, cam, vw, vh);
    const facingRight = Math.cos(p.facing) >= 0;

    ctx.save();
    if (isGhost) {
      ctx.globalAlpha = opt.ghostAlpha;
      ctx.globalCompositeOperation = 'lighter';
    }

    // 1. Ground contact shadow (shrinks cleanly with 2.5D elevation z!)
    if (!isGhost) {
      const shScale = AE.clamp(1 - p.z / 160, 0.35, 1);
      ctx.fillStyle = 'rgba(4, 7, 16, 0.52)';
      ctx.beginPath();
      ctx.ellipse(foot.x, foot.y + 2 * zScale, 18 * shScale * zScale, 10 * shScale * zScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Electro-Infusion / Perfect Dodge aura ring under feet
      if (opt.perfectBuff || opt.electroInfuse) {
        const col = opt.perfectBuff ? '#fde047' : '#c084fc';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2 * zScale;
        ctx.shadowColor = col;
        ctx.shadowBlur = 12 * zScale;
        ctx.beginPath();
        ctx.ellipse(foot.x, foot.y + 1 * zScale, 24 * zScale, 14 * zScale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }

    // 2. Flowing Twin Scarves (drawn behind torso when facing down, over when facing up)
    const drawScarf = (pts, col, width) => {
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        const a = AE.project(pts[i].x, pts[i].y, pts[i].z, cam, vw, vh);
        const b = AE.project(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, cam, vw, vh);
        ctx.lineWidth = Math.max(1.5, width * (1 - i / pts.length) * zScale);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    };

    const scarfMain = isGhost
      ? opt.ghostColor
      : opt.perfectBuff
      ? '#fde047'
      : opt.electroInfuse
      ? '#c084fc'
      : '#38bdf8';
    const scarfSub = isGhost ? opt.ghostColor : '#e0f2fe';
    drawScarf(p.scarfL, scarfMain, 6.5);
    drawScarf(p.scarfR, scarfSub, 5.2);

    // 3. Articulated Body (with squash/stretch & forward sprint lean!)
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate((facingRight ? 1 : -1) * (p.lean || 0));
    ctx.scale(opt.squashX * zScale, opt.squashY * zScale);

    // Legs / animated stride
    const stride = opt.isRunning ? Math.sin(opt.runCycle) * 7 : 0;
    const liftL = opt.isRunning ? Math.max(0, Math.cos(opt.runCycle)) * 4 : 0;
    const liftR = opt.isRunning ? Math.max(0, -Math.cos(opt.runCycle)) * 4 : 0;

    ctx.strokeStyle = isGhost ? opt.ghostColor : '#0f172a';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-5 - stride * 0.6, -liftL);
    ctx.moveTo(4, -10);
    ctx.lineTo(5 + stride * 0.6, -liftR);
    ctx.stroke();

    // Stylized Swordsman Tunic / Coat (crisp cel-shaded silhouette)
    ctx.fillStyle = isGhost ? opt.ghostColor : opt.hurtFlash ? '#fda4af' : '#1e293b';
    ctx.strokeStyle = isGhost ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -28);
    ctx.lineTo(10, -28);
    ctx.lineTo(12, -10);
    ctx.lineTo(0, -7);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp chest sash & gold emblem
    if (!isGhost) {
      ctx.strokeStyle = opt.electroInfuse ? '#c084fc' : '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-8, -27);
      ctx.lineTo(8, -12);
      ctx.stroke();

      // Shoulder mantle pads
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(-9, -27, 5, 3.2, -0.3, 0, Math.PI * 2);
      ctx.ellipse(9, -27, 5, 3.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head & windswept anime hair silhouette
    ctx.fillStyle = isGhost ? opt.ghostColor : '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, -36, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Hair spikes leaning opposite facing
    const dir = facingRight ? 1 : -1;
    ctx.fillStyle = isGhost ? opt.ghostColor : '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -38, 8.8, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(dir * 9, -35);
    ctx.lineTo(dir * 5, -39);
    ctx.lineTo(-dir * 13, -42);
    ctx.lineTo(-dir * 9, -35);
    ctx.lineTo(-dir * 14, -31);
    ctx.lineTo(-dir * 7, -30);
    ctx.closePath();
    ctx.fill();

    // Glowing anime eyes / resolve glint
    if (!isGhost) {
      ctx.fillStyle = opt.perfectBuff ? '#fde047' : opt.electroInfuse ? '#e879f9' : '#38bdf8';
      ctx.fillRect(dir * 2.2 - 1, -36.5, 3.2, 2.2);
    }
    ctx.restore();

    // 4. Articulated Astral Katana (and Phantom Dual Blade during Skill 2!)
    const drawBlade = (angle, bladeColor, edgeColor, len = 48) => {
      const handX = p.x + Math.cos(angle) * 14;
      const handY = p.y + Math.sin(angle) * 14;
      const tipX = handX + Math.cos(angle) * len;
      const tipY = handY + Math.sin(angle) * len;
      const hilt = AE.project(handX, handY, p.z + (p.swordZ ?? 22), cam, vw, vh);
      const tip = AE.project(tipX, tipY, p.z + (p.swordZ ?? 22) + 4, cam, vw, vh);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = edgeColor;
      ctx.shadowBlur = (isGhost ? 10 : 14) * zScale;

      // Glowing plasma outer edge
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 5.4 * zScale;
      ctx.beginPath();
      ctx.moveTo(hilt.x, hilt.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      // Gleaming steel white core
      ctx.strokeStyle = bladeColor;
      ctx.lineWidth = 2.4 * zScale;
      ctx.beginPath();
      ctx.moveTo(hilt.x, hilt.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      // Tsuba handguard glint
      if (!isGhost) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(hilt.x, hilt.y, 3.2 * zScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const edgeCol = isGhost
      ? opt.ghostColor
      : opt.perfectBuff
      ? '#fde047'
      : opt.electroInfuse
      ? '#c084fc'
      : '#38bdf8';
    drawBlade(p.swordAngle, '#ffffff', edgeCol, 50);

    // SAO Dual-Wield Phantom Azure/Crimson Second Sword!
    if (p.dualSword) {
      drawBlade(p.swordAngle + Math.PI * 0.72, '#ffffff', '#f43f5e', 48);
    }

    ctx.restore();
  }
};
