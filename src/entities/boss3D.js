// Sculpted 3D Articulated Floating Boss: Aurelius, Eclipse Sentinel
// Dual counter-rotating 3D Astrolabe Halo, hovering pauldrons, flowing mantle, giant 3D Runic Greatsword,
// 3D additive ground-projected shader telegraphs, towering 3D Starfall Light Pillars & multi-phase AI!
import * as THREE from 'three';
import { createCelMaterial, createTelegraphMaterial } from '../shaders/slashShaders.js';
import { audio } from '../core/audio.js';
import { clamp, clampToArena, distXZ, easeOutCubic, easeOutExpo, lerp, lerpAngle, wrapAngle, yawTo } from '../core/math.js';

export class Boss3D {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.celMats = [];
    this.telegraphs = [];
    this.hazards = [];

    this._telePlaneGeo = new THREE.PlaneGeometry(2, 2);
    this._telePlaneGeo.rotateX(-Math.PI / 2);
    this._laneGeo = new THREE.PlaneGeometry(1, 1);
    this._laneGeo.rotateX(-Math.PI / 2);
    this._laneGeo.translate(0, 0, 0.5);
    this._pillarGeo = new THREE.CylinderGeometry(1, 1, 18, 16, 1, true);
    this._pillarGeo.translate(0, 9, 0);
    this._waveGeo = new THREE.TorusGeometry(1, 0.14, 8, 40);
    this._waveGeo.rotateX(Math.PI / 2);

    this._buildRig();
    this.reset(1);
  }

  _cel(color, opts = {}) {
    const m = createCelMaterial(color, opts);
    this.celMats.push(m);
    return m;
  }

  _buildRig() {
    this.armorMat = this._cel(0x1b1736, { rimColor: 0xf59e0b, rimStrength: 0.85 });
    this.trimMat = this._cel(0xf59e0b, { rimColor: 0xfef08a, rimStrength: 0.9, emissive: 0xd97706, emissiveIntensity: 0.45 });
    this.capeMat = this._cel(0x312e81, { rimColor: 0x818cf8, rimStrength: 0.55 });
    this.coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.25) });
    this.bladeEdgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.35, 0.25) });

    // Grounded contact shadow disc (scales dynamically with 3D Meteor Leap altitude!)
    const shGeo = new THREE.CircleGeometry(1.75, 24);
    shGeo.rotateX(-Math.PI / 2);
    this.shadowMesh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({ color: 0x020308, transparent: true, opacity: 0.62, depthWrite: false })
    );
    this.shadowMesh.position.y = 0.03;
    this.root.add(this.shadowMesh);

    this.body = new THREE.Group();
    this.root.add(this.body);

    // Sculpted Armored Torso (diamond-faceted sentinel cuirass!)
    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), this.armorMat);
    chest.scale.set(1.05, 1.35, 0.78);
    chest.position.y = 1.95;
    this.body.add(chest);

    const chestTrim = new THREE.Mesh(new THREE.OctahedronGeometry(1.18, 0), this.trimMat);
    chestTrim.scale.set(1.08, 0.35, 0.82);
    chestTrim.position.y = 2.05;
    this.body.add(chestTrim);

    // Blazing HDR Eclipse Core Diamond embedded in chest
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.coreMat);
    core.scale.set(0.8, 1.3, 0.6);
    core.position.set(0, 2.05, 0.78);
    this.body.add(core);

    // Armored Skirt / Floating Lower Plates
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 0.14), this.armorMat);
      plate.position.set(Math.sin(a) * 0.72, 0.95, Math.cos(a) * 0.72);
      plate.rotation.y = a;
      plate.rotation.x = -0.22;
      this.body.add(plate);
    }

    // Flowing 3D Royal Cape Banner
    this.cape = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.2, 0.1), this.capeMat);
    this.cape.position.set(0, 1.35, -0.78);
    this.cape.rotation.x = 0.2;
    this.body.add(this.cape);

    // Crowned Sentinel Helm + Glowing Visor Slit
    this.helm = new THREE.Group();
    this.helm.position.set(0, 3.35, 0);
    this.body.add(this.helm);

    const headMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), this.armorMat);
    headMesh.scale.set(0.9, 1.25, 0.95);
    this.helm.add(headMesh);

    // Crown horns
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 4), this.trimMat);
      horn.position.set(sx * 0.38, 0.45, -0.05);
      horn.rotation.z = -sx * 0.42;
      this.helm.add(horn);
    }

    // Piercing HDR Eye Visor
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.2), this.coreMat);
    visor.position.set(0, 0.04, 0.46);
    this.helm.add(visor);

    // Independently Hovering Articulated 3D Shoulder Pauldrons!
    this.pauldrons = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 1.68, 2.55, 0);
      const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), this.armorMat);
      outer.scale.set(0.85, 1.25, 0.9);
      const edge = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 4), this.trimMat);
      edge.position.set(s * 0.22, 0.45, 0);
      edge.rotation.z = -s * 0.45;
      p.add(outer, edge);
      this.body.add(p);
      this.pauldrons.push({ group: p, side: s });
    }

    // Dual Counter-Rotating 3D Astrolabe Eclipse Halo behind shoulders!
    this.haloGroup = new THREE.Group();
    this.haloGroup.position.set(0, 3.2, -0.45);
    this.body.add(this.haloGroup);

    this.haloOuter = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.065, 8, 36), this.coreMat);
    this.haloInner = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.045, 8, 28), this.trimMat);
    this.haloInner.rotation.x = 0.35;
    this.haloGroup.add(this.haloOuter, this.haloInner);

    // 6 Orbiting HDR Halo Crown Shards
    this.haloShards = new THREE.Group();
    const shdGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = new THREE.Mesh(shdGeo, this.coreMat);
      m.position.set(Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0);
      this.haloShards.add(m);
    }
    this.haloGroup.add(this.haloShards);

    // Colossal 3D Eclipse Runic Greatsword (articulated swing pivot!)
    this.weaponPivot = new THREE.Group();
    this.weaponPivot.position.set(0, 1.8, 0);
    this.body.add(this.weaponPivot);

    this.swordGroup = new THREE.Group();
    this.swordGroup.position.set(1.55, 0, 0.45);
    this.weaponPivot.add(this.swordGroup);

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), this.armorMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = -0.35;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.22), this.trimMat);
    guard.position.z = 0.22;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 3.45), this.armorMat);
    blade.position.z = 2.02;
    const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 3.62), this.bladeEdgeMat);
    bladeGlow.position.z = 2.06;
    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 4), this.bladeEdgeMat);
    bladeTip.rotation.x = Math.PI / 2;
    bladeTip.rotation.z = Math.PI / 4;
    bladeTip.position.z = 4.2;
    this.swordGroup.add(hilt, guard, blade, bladeGlow, bladeTip);
  }

  clearTelegraphsAndHazards() {
    for (const tg of this.telegraphs) {
      this.scene.remove(tg.mesh);
      tg.mat.dispose();
    }
    this.telegraphs.length = 0;
    for (const h of this.hazards) {
      this.scene.remove(h.mesh);
      h.mat.dispose();
    }
    this.hazards.length = 0;
  }

  reset(tier = 1) {
    this.clearTelegraphsAndHazards();
    this.tier = tier;
    this.name = tier === 1 ? 'AURELIUS, ECLIPSE SENTINEL' : `AURELIUS ASCENDED · MK.${tier}`;
    this.x = 0;
    this.y = 0.5;
    this.z = -4.2;
    this.radius = 1.55;
    this.yaw = 0;

    this.maxHp = Math.round(2500 * (1 + (tier - 1) * 0.45));
    this.hp = this.maxHp;
    this.maxStagger = 190 + (tier - 1) * 40;
    this.stagger = 0;
    this.brokenTimer = 0;

    this.phase = 1;
    this.enraged = false;
    this.alive = true;

    this.bobTime = 0;
    this.hitFlash = 0;
    this.shakeX = 0;
    this.shakeZ = 0;
    this.weaponYaw = 0.7;

    this.aiEnabled = false;
    this.aiState = 'stalk';
    this.aiTimer = 1.15;

    this.root.visible = true;
    this.root.position.set(this.x, 0, this.z);
    this._applyThemeColors(false);
  }

  _applyThemeColors(rage) {
    const col = rage ? new THREE.Color(2.6, 0.42, 0.65) : new THREE.Color(2.4, 1.4, 0.25);
    this.coreMat.color.copy(col);
    this.bladeEdgeMat.color.copy(col);
    this.armorMat.uniforms.uColor.value.set(rage ? 0x2b0a1c : 0x1b1736);
    this.armorMat.uniforms.uRimColor.value.set(rage ? 0xfb7185 : 0xf59e0b);
    this.capeMat.uniforms.uColor.value.set(rage ? 0x881337 : 0x312e81);
  }

  isThreateningNear(px, pz, pad = 3.2) {
    for (const tg of this.telegraphs) {
      if (tg.progress > 0.6) {
        if (tg.type === 'circle' && distXZ(px, pz, tg.x, tg.z) < tg.radius + pad) return true;
        if (tg.type === 'arc' && distXZ(px, pz, tg.x, tg.z) < tg.radius + pad) return true;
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
    const push = opts.heavy ? 0.36 : 0.16;
    this.shakeX = Math.sin(opts.yaw || 0) * push;
    this.shakeZ = Math.cos(opts.yaw || 0) * push;

    // Guard Break gauge
    if (this.brokenTimer <= 0 && opts.stagger) {
      this.stagger = Math.min(this.maxStagger, this.stagger + opts.stagger);
      if (this.stagger >= this.maxStagger) {
        this.stagger = 0;
        this.brokenTimer = 4.2;
        this.clearTelegraphsAndHazards();
        this.aiState = 'broken';
        this.aiTimer = 4.2;
        audio.breakGuard();
        game.vfx.triggerHitstop(0.085);
        game.vfx.triggerFlash(0.28, '#fde047');
        game.vfx.addRing(this.x, 0.25, this.z, 0.8, 7.2, 0xfde047, 0.48, 1.5);
        game.vfx.addShockDome(this.x, 0.05, this.z, 0.5, 4.8, 0xfde047, 0.42);
        game.vfx.spawnShards(this.x, 1.8, this.z, 22, 0xfde047, 13);
        game.spawnFloatingText(this.x, 3.6, this.z, 'GUARD BROKEN ×1.55', '#fde047', 1.35);

        if (game.player && game.player.hp > 0 && game.player.hp < game.player.maxHp) {
          const heal = Math.min(18, game.player.maxHp - game.player.hp);
          game.player.hp += heal;
          game.vfx.addRing(game.player.x, 0.2, game.player.z, 0.4, 2.6, 0x34d399, 0.36, 1.0);
          game.spawnFloatingText(game.player.x, 2.2, game.player.z, `+${Math.round(heal)}`, '#34d399', 1.1);
        }
      }
    }

    if (this.aiEnabled && this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.enterPhase2(game);
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.root.visible = false;
      this.clearTelegraphsAndHazards();
      if (game.onBossDefeated) game.onBossDefeated();
    }
    return finalDmg;
  }

  enterPhase2(game) {
    this.phase = 2;
    this.enraged = true;
    this._applyThemeColors(true);
    this.clearTelegraphsAndHazards();
    this.aiState = 'phase_shift';
    this.aiTimer = 1.05;
    audio.ultCutIn();
    audio.bossSlam();
    game.vfx.triggerHitstop(0.09);
    game.vfx.triggerFlash(0.32, '#fb7185');
    game.triggerCutIn('ECLIPSE AWAKENING', 'CRIMSON PHASE II', '#fb7185');
    game.vfx.addRing(this.x, 0.3, this.z, 1.0, 11.0, 0xfb7185, 0.58, 1.8);
    game.vfx.addShockDome(this.x, 0.05, this.z, 0.8, 7.5, 0xfb7185, 0.5);
    game.vfx.spawnShards(this.x, 2.2, this.z, 26, 0xfb7185, 14);
    game.kickCamera(0.8);
  }

  // ---- TELEGRAPH & HAZARD SPAWNERS ----
  _spawnTelegraph(cfg) {
    const col = this.enraged ? 0xfb7185 : 0xf59e0b;
    const mode = cfg.type === 'circle' ? 0 : cfg.type === 'arc' ? 1 : 2;
    const mat = createTelegraphMaterial({ color: col, mode });
    if (cfg.span) mat.uniforms.uSpan.value = cfg.span;
    const geo = cfg.type === 'line' ? this._laneGeo : this._telePlaneGeo;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cfg.x, 0.055, cfg.z);
    if (cfg.type === 'line') {
      mesh.rotation.y = cfg.yaw;
      mesh.scale.set(cfg.width, 1, cfg.length);
    } else {
      mesh.rotation.y = cfg.yaw || 0;
      mesh.scale.set(cfg.radius, 1, cfg.radius);
    }
    this.scene.add(mesh);
    const tg = { ...cfg, mesh, mat, elapsed: 0, progress: 0 };
    this.telegraphs.push(tg);
    return tg;
  }

  _spawnWaveHazard(x, z, rStart, rEnd, dmg, dur) {
    const col = this.enraged ? 0xfb7185 : 0xf59e0b;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col).multiplyScalar(2.6),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._waveGeo, mat);
    mesh.position.set(x, 0.18, z);
    mesh.scale.set(rStart, 1.3, rStart);
    this.scene.add(mesh);
    this.hazards.push({ type: 'wave', mesh, mat, x, z, rStart, rEnd, curR: rStart, dmg, life: dur, maxLife: dur, hitPlayer: false });
  }

  _spawnPillarHazard(x, z, radius, dmg, dur) {
    const col = this.enraged ? 0xfb7185 : 0xfde047;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col).multiplyScalar(2.5),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._pillarGeo, mat);
    mesh.position.set(x, 0.04, z);
    mesh.scale.set(radius * 0.85, 1, radius * 0.85);
    this.scene.add(mesh);
    this.hazards.push({ type: 'pillar', mesh, mat, x, z, radius, dmg, life: dur, maxLife: dur, hitPlayer: false });
  }

  update(dt, player, game) {
    if (!this.alive) return;
    this.bobTime += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.shakeX = lerp(this.shakeX, 0, Math.min(1, dt * 22));
    this.shakeZ = lerp(this.shakeZ, 0, Math.min(1, dt * 22));

    for (const m of this.celMats) m.uniforms.uFlash.value = this.hitFlash > 0 ? 0.85 : 0;

    // Spin 3D Astrolabe Halo & bob floating pauldrons!
    const haloSpd = this.enraged ? 2.6 : 1.15;
    this.haloOuter.rotation.z += dt * haloSpd;
    this.haloInner.rotation.z -= dt * haloSpd * 1.4;
    this.haloShards.rotation.z += dt * haloSpd * 0.85;
    for (const p of this.pauldrons) {
      p.group.position.y = 2.55 + Math.sin(this.bobTime * 3.2 + p.side) * 0.14;
    }

    // Update lingering 3D Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      const u = clamp(h.life / h.maxLife, 0, 1);
      if (h.type === 'wave') {
        const rad = lerp(h.rStart, h.rEnd, easeOutCubic(1 - u));
        h.curR = rad;
        h.mesh.scale.set(rad, 1.2 * u + 0.25, rad);
        h.mat.opacity = u * 0.95;
        if (!h.hitPlayer && Math.abs(distXZ(player.x, player.z, h.x, h.z) - rad) < 0.85 && player.y < 1.1) {
          if (player.takeDamage(h.dmg, h.x, h.z, game)) h.hitPlayer = true;
        }
      } else if (h.type === 'pillar') {
        h.mesh.scale.set(h.radius * (0.35 + 0.65 * u), 1, h.radius * (0.35 + 0.65 * u));
        h.mat.opacity = u * 0.9;
        if (!h.hitPlayer && u > 0.45 && distXZ(player.x, player.z, h.x, h.z) < h.radius) {
          if (player.takeDamage(h.dmg, h.x, h.z, game)) h.hitPlayer = true;
        }
      }
      if (h.life <= 0) {
        this.scene.remove(h.mesh);
        h.mat.dispose();
        this.hazards.splice(i, 1);
      }
    }

    // Update ground telegraph shaders
    for (const tg of this.telegraphs) {
      tg.elapsed += dt;
      tg.progress = clamp(tg.elapsed / tg.dur, 0, 1);
      tg.mat.uniforms.uProgress.value = tg.progress;
      tg.mat.uniforms.uTime.value = this.bobTime;
    }

    // Guard Broken state
    if (this.brokenTimer > 0) {
      this.brokenTimer = Math.max(0, this.brokenTimer - dt);
      this.y = lerp(this.y, 0.05, Math.min(1, dt * 10));
      this.body.rotation.z = Math.sin(this.bobTime * 18) * 0.09 + 0.15;
      this._syncTransform();
      return;
    }
    this.body.rotation.z = lerp(this.body.rotation.z, 0, Math.min(1, dt * 10));

    if (!this.aiEnabled) {
      this.y = 0.55 + Math.sin(this.bobTime * 2.2) * 0.2;
      this.yaw = lerpAngle(this.yaw, yawTo(this.x, this.z, player.x, player.z), Math.min(1, dt * 3));
      this.weaponYaw = lerp(this.weaponYaw, 0.65 + Math.sin(this.bobTime * 1.8) * 0.12, Math.min(1, dt * 8));
      this._syncTransform();
      return;
    }

    // === MULTI-PHASE AI STATE MACHINE ===
    this._tickAI(dt, player, game);
    this._syncTransform();
  }

  _tickAI(dt, player, game) {
    const toP = yawTo(this.x, this.z, player.x, player.z);
    const distP = distXZ(this.x, this.z, player.x, player.z);
    const pace = this.enraged ? 1.28 : 1.0;

    if (this.aiState === 'phase_shift') {
      this.aiTimer -= dt;
      this.y = lerp(this.y, 1.9, Math.min(1, dt * 6));
      if (this.aiTimer <= 0) {
        this.aiState = 'stalk';
        this.aiTimer = 0.55;
      }
      return;
    }

    if (this.aiState === 'stalk' || this.aiState === 'idle') {
      this.y = lerp(this.y, 0.55 + Math.sin(this.bobTime * 2.4) * 0.2, Math.min(1, dt * 8));
      this.yaw = lerpAngle(this.yaw, toP, Math.min(1, dt * 5));
      this.weaponYaw = lerp(this.weaponYaw, 0.72, Math.min(1, dt * 8));

      if (distP > 4.4) {
        const spd = this.enraged ? 5.2 : 3.9;
        this.x += Math.sin(toP) * spd * dt;
        this.z += Math.cos(toP) * spd * dt;
        const cl = clampToArena(this.x, this.z, 1.8);
        this.x = cl.x;
        this.z = cl.z;
      }
      this.aiTimer -= dt * pace;
      if (this.aiTimer <= 0) this._pickNextAttack(player, distP);
      return;
    }

    if (this.aiState === 'cleave_windup') {
      const tg = this.telegraphs[0];
      this.yaw = lerpAngle(this.yaw, toP, Math.min(1, dt * 2.1));
      if (tg) {
        tg.x = this.x;
        tg.z = this.z;
        tg.yaw = this.yaw;
        tg.mesh.position.set(this.x, 0.055, this.z);
        tg.mesh.rotation.y = this.yaw;
      }
      this.weaponYaw = lerp(this.weaponYaw, -1.75 * (this._cleaveDir || 1), Math.min(1, dt * 10));
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) this._execCleave(player, game);
      return;
    }

    if (this.aiState === 'meteor_rise') {
      this.aiTimer -= dt;
      this.y = lerp(this.y, 7.6, Math.min(1, dt * 8.5));
      const tg = this.telegraphs[0];
      if (tg && tg.progress < 0.72) {
        tg.x = lerp(tg.x, player.x, Math.min(1, dt * 4.2));
        tg.z = lerp(tg.z, player.z, Math.min(1, dt * 4.2));
        const cl = clampToArena(tg.x, tg.z, 2.2);
        tg.x = cl.x;
        tg.z = cl.z;
        tg.mesh.position.set(tg.x, 0.055, tg.z);
        this.x = lerp(this.x, tg.x, Math.min(1, dt * 6));
        this.z = lerp(this.z, tg.z, Math.min(1, dt * 6));
      }
      this.weaponYaw += dt * 11;
      if (this.aiTimer <= 0) {
        this.aiState = 'meteor_drop';
        this.aiTimer = 0.14;
      }
      return;
    }

    if (this.aiState === 'meteor_drop') {
      this.aiTimer -= dt;
      this.y = Math.max(0.45, this.y - 54 * dt);
      if (this.aiTimer <= 0) {
        const tg = this.telegraphs[0];
        const sx = tg ? tg.x : this.x;
        const sz = tg ? tg.z : this.z;
        this.x = sx;
        this.z = sz;
        this.y = 0.45;
        this.clearTelegraphsAndHazards();

        audio.bossSlam();
        game.kickCamera(0.85);
        const col = this.enraged ? 0xfb7185 : 0xf97316;
        game.vfx.addRing(sx, 0.14, sz, 0.8, 5.4, col, 0.42, 1.5);
        game.vfx.addShockDome(sx, 0.05, sz, 0.5, 4.4, col, 0.4);
        game.vfx.addGroundScar(sx, sz, 0, 4.5, 0.5, col);
        game.vfx.addGroundScar(sx, sz, Math.PI * 0.5, 4.5, 0.5, 0xfde047);
        game.vfx.spawnSparks(sx, 0.5, sz, 26, col, 14);

        if (distXZ(player.x, player.z, sx, sz) < 4.3 && player.y < 1.2) {
          player.takeDamage(24, sx, sz, game);
        }

        // Expanding dodgeable 3D shockwave ring!
        this._spawnWaveHazard(sx, sz, 1.4, this.enraged ? 11.2 : 9.2, 16, 0.74);

        this.aiState = 'recover';
        this.aiTimer = this.enraged ? 0.62 : 0.92;
      }
      return;
    }

    if (this.aiState === 'rush_windup') {
      this.aiTimer -= dt;
      const tg = this.telegraphs[0];
      if (tg && tg.progress < 0.55) {
        tg.yaw = lerpAngle(tg.yaw, toP, Math.min(1, dt * 4));
        this.yaw = tg.yaw;
        tg.mesh.rotation.y = tg.yaw;
      }
      this.weaponYaw = lerp(this.weaponYaw, 2.2, Math.min(1, dt * 10));
      if (this.aiTimer <= 0 && tg) {
        this.aiState = 'rush_exec';
        this.aiTimer = 0.24;
        this._rushStart = { x: this.x, z: this.z };
        const end = clampToArena(this.x + Math.sin(tg.yaw) * tg.length, this.z + Math.cos(tg.yaw) * tg.length, 1.8);
        this._rushEnd = end;
        this._rushYaw = tg.yaw;
        this._rushHit = false;
        const rushLen = distXZ(this.x, this.z, end.x, end.z);
        this.clearTelegraphsAndHazards();

        audio.slash(0.65, true);
        game.vfx.addVorpalLance({
          x: this.x,
          y: 1.45,
          z: this.z,
          yaw: this._rushYaw,
          length: rushLen + 1.5,
          radius: 1.35,
          color: 0xfb7185,
          accent: 0xfde047,
          dur: 0.34,
        });
        game.vfx.addGroundScar(
          (this.x + end.x) * 0.5,
          (this.z + end.z) * 0.5,
          this._rushYaw,
          rushLen,
          0.55,
          0xfb7185
        );
      }
      return;
    }

    if (this.aiState === 'rush_exec') {
      this.aiTimer -= dt;
      const u = clamp(1 - this.aiTimer / 0.24, 0, 1);
      this.x = lerp(this._rushStart.x, this._rushEnd.x, easeOutExpo(u));
      this.z = lerp(this._rushStart.z, this._rushEnd.z, easeOutExpo(u));
      this.weaponYaw = 0;
      if (!this._rushHit && distXZ(player.x, player.z, this.x, this.z) < 2.5) {
        if (player.takeDamage(22, this.x, this.z, game)) this._rushHit = true;
      }
      if (this.aiTimer <= 0) {
        this.aiState = 'recover';
        this.aiTimer = this.enraged ? 0.55 : 0.85;
      }
      return;
    }

    if (this.aiState === 'pillars_windup') {
      this.aiTimer -= dt;
      this.y = lerp(this.y, 1.6, Math.min(1, dt * 6));
      this.weaponYaw = lerp(this.weaponYaw, 0, Math.min(1, dt * 8));
      if (this.aiTimer <= 0) {
        audio.lightning(true);
        game.kickCamera(0.45);
        const spots = this.telegraphs.map((tg) => ({ x: tg.x, z: tg.z, r: tg.radius }));
        this.clearTelegraphsAndHazards();
        for (const sp of spots) {
          this._spawnPillarHazard(sp.x, sp.z, sp.r, 20, 0.44);
          game.vfx.addRing(sp.x, 0.14, sp.z, 0.4, sp.r * 1.35, 0xfde047, 0.36, 1.2);
          game.vfx.spawnSparks(sp.x, 1.0, sp.z, 10, 0xfde047, 11);
        }
        this.aiState = 'recover';
        this.aiTimer = this.enraged ? 0.62 : 0.88;
      }
      return;
    }

    if (this.aiState === 'recover') {
      this.y = lerp(this.y, 0.55, Math.min(1, dt * 8));
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.aiState = 'stalk';
        this.aiTimer = this.enraged ? 0.68 : 1.02;
      }
    }
  }

  _pickNextAttack(player, distP) {
    const roll = Math.random();
    audio.telegraph();

    if (distP < 6.0 && roll < 0.46) {
      this._cleaveDir = 1;
      this._cleavesLeft = this.enraged ? 2 : 1;
      this._startCleaveWindup(player);
    } else if (roll < 0.68) {
      const dur = this.enraged ? 0.78 : 0.94;
      this.aiState = 'meteor_rise';
      this.aiTimer = dur;
      this._spawnTelegraph({ type: 'circle', x: player.x, z: player.z, radius: 4.3, dur });
    } else if (roll < 0.85) {
      const dur = this.enraged ? 0.62 : 0.76;
      const yaw = yawTo(this.x, this.z, player.x, player.z);
      this.aiState = 'rush_windup';
      this.aiTimer = dur;
      this._spawnTelegraph({ type: 'line', x: this.x, z: this.z, yaw, length: 12.5, width: 2.3, dur });
    } else {
      const dur = this.enraged ? 0.78 : 0.92;
      this.aiState = 'pillars_windup';
      this.aiTimer = dur;
      this._spawnTelegraph({ type: 'circle', x: player.x, z: player.z, radius: 2.4, dur });
      const count = this.enraged ? 5 : 4;
      const baseA = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = baseA + (i / count) * Math.PI * 2;
        const pos = clampToArena(player.x + Math.sin(a) * 5.2, player.z + Math.cos(a) * 5.2, 2.2);
        this._spawnTelegraph({ type: 'circle', x: pos.x, z: pos.z, radius: 2.35, dur });
      }
    }
  }

  _startCleaveWindup(player) {
    const dur = this.enraged ? 0.56 : 0.7;
    const yaw = yawTo(this.x, this.z, player.x, player.z);
    this.yaw = yaw;
    this.aiState = 'cleave_windup';
    this.aiTimer = dur;
    this._spawnTelegraph({ type: 'arc', x: this.x, z: this.z, yaw, span: 2.35, radius: 6.1, dur });
  }

  _execCleave(player, game) {
    const dir = this._cleaveDir || 1;
    const yaw = this.yaw;
    this.clearTelegraphsAndHazards();
    this.weaponYaw = 1.85 * dir;

    audio.slash(0.66, true);
    game.kickCamera(0.45);
    game.vfx.addSlashArc({
      x: this.x,
      y: 1.5,
      z: this.z,
      yaw,
      pitch: 0.1,
      roll: 0.25 * dir,
      radius: 6.2,
      dir,
      mainColor: this.enraged ? 0xfb7185 : 0xf97316,
      edgeColor: 0x7c2d12,
      coreColor: 0xfef08a,
      intensity: 2.8,
      dur: 0.34,
    });

    const d = distXZ(this.x, this.z, player.x, player.z);
    const toP = yawTo(this.x, this.z, player.x, player.z);
    if (d < 6.3 && Math.abs(wrapAngle(toP - yaw)) < 1.32) {
      player.takeDamage(20, this.x, this.z, game);
    }

    this._cleavesLeft = (this._cleavesLeft || 1) - 1;
    if (this._cleavesLeft > 0) {
      this._cleaveDir = -dir;
      this._startCleaveWindup(player);
    } else {
      this.aiState = 'recover';
      this.aiTimer = this.enraged ? 0.58 : 0.85;
    }
  }

  _syncTransform() {
    this.root.position.set(this.x + this.shakeX, 0, this.z + this.shakeZ);
    this.body.position.y = this.y;
    this.body.rotation.y = this.yaw;
    this.weaponPivot.rotation.y = this.weaponYaw;
    const sh = clamp(1 - this.y / 9.5, 0.26, 1.0);
    this.shadowMesh.scale.setScalar(sh);
  }
}
