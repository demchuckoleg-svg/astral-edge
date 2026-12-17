// True 3D Flashy Anime Sword Skills (Keqing + SAO Inspired!)
// Skill 1: STELLAR BLINK — 3D Electro-Stiletto + Live 3D Lightning Tether -> 3D Hologram Blink + Crossed X-Slash Domes + Sky Thunderbolt
// Skill 2: STARBURST WALTZ — Dual-Blade 8-Hit 3D Spherical Star-Blitz with Fresnel Clones -> 3D Corkscrew Vorpal Spiral Drill
// Skill 3: STARWARD ECLIPSE — 3D Camera Dive-In + Cosmic Starlight Domain -> 16 True 3D Spatial Rifts + 6 Airborne Hologram Clones -> High-Altitude Vertical Judgement Cleave
import * as THREE from 'three';
import { audio } from '../core/audio.js';
import { clamp, clampToArena, distXZ, easeOutExpo, lerp, rand, wrapAngle, yawTo } from '../core/math.js';

export class Skills3D {
  constructor(scene) {
    this.scene = scene;
    this._buildStilettoMesh();
  }

  _buildStilettoMesh() {
    // Sculpted glowing 3D Faceted Electro-Crystal Stiletto + Orbiting Arcane Ring + Live Tether Line!
    this.stilettoGroup = new THREE.Group();
    this.stilettoGroup.visible = false;

    const bladeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.85, 3.0) });
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.8, 3.4) });

    const blade = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bladeMat);
    blade.scale.set(0.32, 1.85, 0.32);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
    core.scale.set(0.25, 1.5, 0.25);

    this.stilettoRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.4, 0.65, 2.6),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.stilettoRing.rotation.x = Math.PI / 2;

    this.stilettoGroup.add(blade, core, this.stilettoRing);
    this.scene.add(this.stilettoGroup);

    // Live crackling electric tether line connecting Swordsman -> Stiletto!
    const tetherGeo = new THREE.BufferGeometry();
    this.tetherPos = new Float32Array(10 * 3);
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(this.tetherPos, 3));
    this.tetherLine = new THREE.Line(
      tetherGeo,
      new THREE.LineBasicMaterial({
        color: new THREE.Color(1.6, 0.75, 3.0),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      })
    );
    this.tetherLine.visible = false;
    this.tetherLine.frustumCulled = false;
    this.scene.add(this.tetherLine);
  }

  clear() {
    this.stilettoGroup.visible = false;
    this.tetherLine.visible = false;
  }

  // =========================================================================
  // SKILL 1: STELLAR BLINK (Keqing E — 2-Part Recast!)
  // =========================================================================
  triggerSkill1(player, input, boss, game) {
    if (!player.canCancelIntoSkill()) return false;

    if (player.stiletto) {
      this._executeBlinkCleave(player, boss, game);
      return true;
    }

    if (player.skill1Cd > 0) return false;
    const aim = player.resolveAimYaw(input, boss);
    player.yaw = aim;
    player.state = 'skill1';
    player.stateTimer = 0;
    player.stateDur = 0.16;

    let targetDist = 7.8;
    if (boss && boss.alive) {
      const toBoss = yawTo(player.x, player.z, boss.x, boss.z);
      const d = distXZ(player.x, player.z, boss.x, boss.z);
      if (Math.abs(wrapAngle(toBoss - aim)) < 0.8 && d < 12) {
        player.yaw = toBoss;
        targetDist = clamp(d + 2.1, 3.8, 10.5);
      }
    }

    const tx = player.x + Math.sin(player.yaw) * targetDist;
    const tz = player.z + Math.cos(player.yaw) * targetDist;
    const cl = clampToArena(tx, tz, 1.2);

    player.stiletto = {
      x: player.x + Math.sin(player.yaw) * 0.9,
      y: 1.5,
      z: player.z + Math.cos(player.yaw) * 0.9,
      targetX: cl.x,
      targetZ: cl.z,
      yaw: player.yaw,
      flying: true,
      hitBoss: false,
      life: 4.5,
    };

    audio.slash(1.48, false);
    audio.lightning(false);
    game.vfx.addVorpalLance({
      x: player.x,
      y: 1.35,
      z: player.z,
      yaw: player.yaw,
      length: 4.5,
      radius: 0.42,
      color: 0xc084fc,
      accent: 0x38bdf8,
      dur: 0.16,
    });
    player.spawnAfterimage(game.vfx, 0xc084fc, 0.25, 0.65);
    return true;
  }

  _executeBlinkCleave(player, boss, game) {
    const st = player.stiletto;
    const sx = player.x;
    const sz = player.z;
    const dx = st.x;
    const dz = st.z;
    const travelYaw = yawTo(sx, sz, dx, dz);

    // Leave 4 dramatic 3D Fresnel Hologram Clones spaced along the lightning blink path!
    for (let i = 0; i < 4; i++) {
      const u = i / 4;
      player.x = lerp(sx, dx, u);
      player.z = lerp(sz, dz, u);
      player.y = Math.sin(u * Math.PI) * 0.9;
      player.yaw = travelYaw;
      player.root.position.set(player.x, 0, player.z);
      player.bodyPivot.position.y = player.y;
      player.bodyPivot.rotation.set(0, travelYaw, 0);
      player.spawnAfterimage(game.vfx, i % 2 === 0 ? 0xc084fc : 0x38bdf8, 0.36 - u * 0.04, 0.78);
    }

    // Dual Forked 3D Lightning Bolts connecting origin -> destination!
    game.vfx.addLightning(new THREE.Vector3(sx, 1.3, sz), new THREE.Vector3(dx, 1.4, dz), {
      color: 0xc084fc,
      dur: 0.34,
      jitter: 0.75,
      forks: 4,
      radius: 0.085,
    });
    game.vfx.addLightning(new THREE.Vector3(sx, 1.15, sz), new THREE.Vector3(dx, 1.25, dz), {
      color: 0x38bdf8,
      dur: 0.26,
      jitter: 0.5,
      forks: 2,
      radius: 0.045,
    });

    // Arrive at Stiletto!
    player.x = dx;
    player.z = dz;
    player.y = 0.2;
    player.yaw = boss && boss.alive ? yawTo(dx, dz, boss.x, boss.z) : travelYaw;
    player.invulnTimer = Math.max(player.invulnTimer, 0.44);
    player.electroInfuse = 6.0;
    player.stiletto = null;
    this.clear();
    player.skill1Cd = player.skill1MaxCd * player.cdrMult;
    player.state = 'skill1';
    player.stateTimer = 0;
    player.stateDur = 0.24;

    const cleaveX = boss && boss.alive && distXZ(dx, dz, boss.x, boss.z) < 6.2 ? lerp(dx, boss.x, 0.55) : dx;
    const cleaveZ = boss && boss.alive && distXZ(dx, dz, boss.x, boss.z) < 6.2 ? lerp(dz, boss.z, 0.55) : dz;

    // Sky-to-Ground Electro Thunderbolt Pillar!
    game.vfx.addLightning(new THREE.Vector3(cleaveX, 11, cleaveZ), new THREE.Vector3(cleaveX, 0.2, cleaveZ), {
      color: 0xc084fc,
      dur: 0.3,
      jitter: 0.65,
      forks: 3,
      radius: 0.11,
    });

    // Intersecting 3D X-Cross Genshin Shader Slash Arcs!
    game.vfx.addSlashArc({
      x: cleaveX,
      y: 1.45,
      z: cleaveZ,
      yaw: player.yaw,
      pitch: 0.25,
      roll: 0.68,
      radius: 4.9,
      dir: 1,
      mainColor: 0xc084fc,
      edgeColor: 0x4c1d95,
      intensity: 3.3,
      dur: 0.36,
    });
    game.vfx.addSlashArc({
      x: cleaveX,
      y: 1.45,
      z: cleaveZ,
      yaw: player.yaw + 0.18,
      pitch: -0.25,
      roll: -0.68,
      radius: 4.7,
      dir: -1,
      mainColor: 0x38bdf8,
      edgeColor: 0x7e22ce,
      intensity: 3.1,
      dur: 0.36,
    });

    // X-Shaped Floor Scars + Shockwave Dome!
    game.vfx.addGroundScar(cleaveX, cleaveZ, travelYaw + 0.68, 5.4, 0.45, 0xc084fc);
    game.vfx.addGroundScar(cleaveX, cleaveZ, travelYaw - 0.68, 5.4, 0.45, 0x38bdf8);
    game.vfx.addRing(cleaveX, 0.15, cleaveZ, 0.6, 5.8, 0xc084fc, 0.38, 1.5);
    game.vfx.addShockDome(cleaveX, 0.05, cleaveZ, 0.5, 4.4, 0xc084fc, 0.34);
    game.vfx.addImpactGlint(cleaveX, 1.6, cleaveZ, 3.2, 0xc084fc, 0.22);
    game.vfx.spawnSparks(cleaveX, 1.2, cleaveZ, 28, 0xc084fc, 15);
    game.vfx.triggerFlash(0.22, '#e9d5ff');
    game.kickCamera(0.65);
    game.fovPunch(6, 0.24);
    audio.lightning(true);
    audio.slash(0.9, true);

    if (boss && boss.alive) {
      const dDest = distXZ(cleaveX, cleaveZ, boss.x, boss.z);
      const dMid = distXZ((sx + dx) * 0.5, (sz + dz) * 0.5, boss.x, boss.z);
      if (dDest < 6.0 || dMid < 4.5) {
        const dmg = 132 * player.dmgMult * (player.perfectDodgeBuff > 0 ? 1.45 : 1);
        game.applyDamageToBoss(dmg, {
          crit: true,
          stagger: 32,
          color: 0xd8b4fe,
          hitstop: 0.068,
          yaw: travelYaw,
          heavy: true,
        });
      }
    }
  }

  updateStiletto(player, dt, boss, game) {
    const st = player.stiletto;
    if (!st) {
      this.clear();
      return;
    }
    st.life -= dt;

    if (st.flying) {
      const dx = st.targetX - st.x;
      const dz = st.targetZ - st.z;
      const d = Math.hypot(dx, dz);
      const step = 36 * dt;
      if (d <= step) {
        st.x = st.targetX;
        st.z = st.targetZ;
        st.flying = false;
        game.vfx.addRing(st.x, 1.4, st.z, 0.3, 2.2, 0xc084fc, 0.26, 0.9);
        game.vfx.addImpactGlint(st.x, 1.5, st.z, 2.0, 0xc084fc, 0.18);
        game.vfx.spawnSparks(st.x, 1.5, st.z, 12, 0xc084fc, 9);
      } else {
        st.x += (dx / d) * step;
        st.z += (dz / d) * step;
      }

      if (!st.hitBoss && boss && boss.alive && distXZ(st.x, st.z, boss.x, boss.z) < boss.radius + 1.1) {
        st.hitBoss = true;
        game.applyDamageToBoss(44 * player.dmgMult, {
          crit: false,
          stagger: 10,
          color: 0xc084fc,
          hitstop: 0.025,
          yaw: st.yaw,
        });
      }
    }

    // Update 3D Stiletto visual & crackling 3D tether line!
    this.stilettoGroup.visible = true;
    this.stilettoGroup.position.set(st.x, st.y + Math.sin(game.time * 7) * 0.16, st.z);
    this.stilettoGroup.rotation.y += dt * 7;
    this.stilettoRing.rotation.z -= dt * 5;

    this.tetherLine.visible = true;
    for (let i = 0; i < 10; i++) {
      const u = i / 9;
      const j = i === 0 || i === 9 ? 0 : 0.22;
      this.tetherPos[i * 3 + 0] = lerp(player.x, st.x, u) + (Math.random() - 0.5) * j;
      this.tetherPos[i * 3 + 1] = lerp(player.y + 1.25, st.y, u) + Math.sin(u * Math.PI) * 0.4 + (Math.random() - 0.5) * j;
      this.tetherPos[i * 3 + 2] = lerp(player.z, st.z, u) + (Math.random() - 0.5) * j;
    }
    this.tetherLine.geometry.attributes.position.needsUpdate = true;

    if (st.life <= 0) {
      player.stiletto = null;
      this.clear();
      player.skill1Cd = player.skill1MaxCd * 0.55 * player.cdrMult;
    }
  }

  // =========================================================================
  // SKILL 2: STARBURST WALTZ (SAO Dual-Blade 8-Hit 3D Star-Blitz + Vorpal Drill!)
  // =========================================================================
  triggerSkill2(player, input, boss, game) {
    if (!player.canCancelIntoSkill() || player.skill2Cd > 0) return false;
    player.skill2Cd = player.skill2MaxCd * player.cdrMult;
    player.state = 'skill2';
    player.stateTimer = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 1.48);
    player.dualSword = true;

    const aim = player.resolveAimYaw(input, boss);
    const hasTarget = boss && boss.alive && distXZ(player.x, player.z, boss.x, boss.z) < 12.5;
    const ax = hasTarget ? boss.x : player.x + Math.sin(aim) * 4.8;
    const az = hasTarget ? boss.z : player.z + Math.cos(aim) * 4.8;

    const starAngles = [0.2, 2.75, -1.0, 1.65, -2.5, 0.7, -1.9, 2.2];
    player.skillData = {
      phase: 'flurry',
      ax,
      az,
      hitIndex: 0,
      hitCount: 8,
      stepTimer: 0,
      starAngles,
      vorpalYaw: aim,
      vorpalStart: null,
      vorpalEnd: null,
      vorpalHitDone: false,
    };

    audio.slash(1.32, true);
    game.triggerCutIn('STARBURST WALTZ', 'DUAL-BLADE BLITZ', '#38bdf8');
    game.vfx.addImpactGlint(player.x, 1.4, player.z, 2.5, 0x38bdf8, 0.22);
    game.vfx.addRing(player.x, 0.2, player.z, 0.4, 3.2, 0x38bdf8, 0.28, 1.0);
    game.fovPunch(-4, 1.25);
    return true;
  }

  // =========================================================================
  // SKILL 3 (ULTIMATE): STARWARD ECLIPSE — 5-BEAT GENSHIN-STYLE 3D CUTSCENE!
  // Beat 1: Low-Angle Hero Close-Up + Celestial Halo Crest + Eye-Glint Flare
  // Beat 2: 75° Orbital Camera Sweep + Raiden/Keqing Blazing Blade-Draw
  // Beat 3: Wide Vista 16-Rift 3D Dimensional Omnislash + Airborne Hologram Clones
  // Beat 4: Arlecchino/Raiden High-Contrast Sakuga Impact Frame + Reality Crack
  // Beat 5: High-Altitude Vertical Judgement Cleave Shattering All 16 Rifts!
  // =========================================================================
  triggerSkill3(player, input, boss, game) {
    if (!player.canCancelIntoSkill()) return false;
    if (player.skill3Cd > 0 || player.ultEnergy < player.maxUlt) return false;

    player.ultEnergy = 0;
    player.skill3Cd = player.skill3MaxCd * player.cdrMult;
    player.state = 'skill3';
    player.stateTimer = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 2.55);
    player.vx = 0;
    player.vz = 0;
    // Face directly toward camera / heroically angled for the Genshin close-up!
    player.yaw = 0.25;

    const cx = boss && boss.alive ? boss.x : player.x;
    const cz = boss && boss.alive ? boss.z : player.z - 4.0;

    player.skillData = {
      phase: 'closeup', // closeup -> draw -> storm -> impact -> land
      cx,
      cz,
      cutsDone: 0,
      cutsTotal: 16,
      cutTimer: 0,
      lastEnd: new THREE.Vector3(player.x, 1.5, player.z),
      originX: player.x,
      originZ: player.z,
    };

    audio.ultCutIn();
    game.vfx.domainTarget = 1.0;
    game.setCinematicMode(true);
    game.vfx.addRing(player.x, 0.14, player.z, 0.4, 5.2, 0xc084fc, 0.45, 1.2);
    game.vfx.addRing(player.x, 0.2, player.z, 3.8, 0.5, 0xfde047, 0.36, 0.9);
    game.arena.spawnLightFlash(player.x, 2.0, player.z + 1.5, 0xc084fc, 14, 0.8);
    return true;
  }

  updateActiveSkill(player, dt, boss, game) {
    player.stateTimer += dt;

    if (player.state === 'skill1') {
      player.y = Math.max(0, player.y - 3 * dt);
      if (player.stateTimer >= player.stateDur) {
        player.y = 0;
        player.state = 'idle';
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
  }

  _tickSkill2(player, dt, boss, game) {
    const d = player.skillData;
    if (boss && boss.alive) {
      d.ax = lerp(d.ax, boss.x, Math.min(1, dt * 10));
      d.az = lerp(d.az, boss.z, Math.min(1, dt * 10));
    }

    if (d.phase === 'flurry') {
      d.stepTimer -= dt;
      if (d.stepTimer <= 0) {
        if (d.hitIndex < d.hitCount) {
          const i = d.hitIndex++;
          d.stepTimer = 0.105;

          const prev = new THREE.Vector3(player.x, player.y + 1.1, player.z);
          const ang = d.starAngles[i % d.starAngles.length];
          const rad = 2.75 + (i % 2) * 0.65;
          const pos = clampToArena(d.ax + Math.sin(ang) * rad, d.az + Math.cos(ang) * rad, 1.1);
          const toCenter = yawTo(pos.x, pos.z, d.ax, d.az);
          const col = i % 2 === 0 ? 0x38bdf8 : 0xf43f5e;
          const edge = i % 2 === 0 ? 0x312e81 : 0x881337;

          player.spawnAfterimage(game.vfx, col, 0.42, 0.82);

          player.x = pos.x;
          player.z = pos.z;
          player.y = 0.25 + (i % 3) * 0.45;
          player.yaw = toCenter;
          player.root.position.set(player.x, 0, player.z);
          player.bodyPivot.position.y = player.y;
          player.bodyPivot.rotation.set(0, toCenter, 0);

          const nextP = new THREE.Vector3(player.x, player.y + 1.1, player.z);
          game.vfx.addLightning(prev, nextP, { color: col, dur: 0.22, jitter: 0.18, forks: 0, radius: 0.045 });

          game.vfx.addSlashArc({
            x: lerp(pos.x, d.ax, 0.55),
            y: 1.2 + (i % 3) * 0.45,
            z: lerp(pos.z, d.az, 0.55),
            yaw: toCenter,
            pitch: i % 2 === 0 ? 0.35 : -0.35,
            roll: i % 2 === 0 ? 0.68 : -0.68,
            radius: 4.0,
            dir: i % 2 === 0 ? 1 : -1,
            mainColor: col,
            edgeColor: edge,
            intensity: 1.65,
            dur: 0.3,
          });

          audio.slash(1.06 + i * 0.09, i === d.hitCount - 1);
          game.kickCamera(0.24);

          if (boss && boss.alive && distXZ(d.ax, d.az, boss.x, boss.z) < 5.6) {
            game.applyDamageToBoss(34 * player.dmgMult, {
              crit: i % 2 === 1,
              stagger: 6,
              color: col,
              hitstop: 0.018,
              yaw: toCenter,
            });
          }
        } else {
          d.phase = 'windup';
          d.stepTimer = 0.16;
          const backYaw = yawTo(d.ax, d.az, player.x, player.z);
          const launch = clampToArena(d.ax + Math.sin(backYaw) * 5.2, d.az + Math.cos(backYaw) * 5.2, 1.2);
          player.spawnAfterimage(game.vfx, 0x38bdf8, 0.32, 0.72);
          player.x = launch.x;
          player.z = launch.z;
          player.y = 0.15;
          d.vorpalYaw = yawTo(launch.x, launch.z, d.ax, d.az);
          player.yaw = d.vorpalYaw;
          game.vfx.addRing(player.x, 0.8, player.z, 3.0, 0.3, 0xfde047, 0.18, 0.9);
          game.vfx.addImpactGlint(player.x, 1.2, player.z, 2.0, 0xfde047, 0.16);
        }
      }
    } else if (d.phase === 'windup') {
      d.stepTimer -= dt;
      if (d.stepTimer <= 0) {
        d.phase = 'vorpal';
        d.stepTimer = 0.2;
        d.vorpalStart = { x: player.x, z: player.z };
        const end = clampToArena(d.ax + Math.sin(d.vorpalYaw) * 5.6, d.az + Math.cos(d.vorpalYaw) * 5.6, 1.2);
        d.vorpalEnd = end;
        d.vorpalHitDone = false;

        audio.slash(0.74, true);
        audio.lightning(true);
        const len = distXZ(d.vorpalStart.x, d.vorpalStart.z, end.x, end.z) + 2.0;
        game.vfx.addVorpalLance({
          x: d.vorpalStart.x,
          y: 1.25,
          z: d.vorpalStart.z,
          yaw: d.vorpalYaw,
          length: len,
          radius: 1.4,
          color: 0x38bdf8,
          accent: 0xfde047,
          dur: 0.4,
        });
        game.vfx.addGroundScar(
          (d.vorpalStart.x + end.x) * 0.5,
          (d.vorpalStart.z + end.z) * 0.5,
          d.vorpalYaw,
          len,
          0.55,
          0x38bdf8
        );
        game.vfx.triggerFlash(0.16, '#bae6fd');
        game.fovPunch(6, 0.26);
      }
    } else if (d.phase === 'vorpal') {
      d.stepTimer -= dt;
      const u = clamp(1 - d.stepTimer / 0.2, 0, 1);
      player.x = lerp(d.vorpalStart.x, d.vorpalEnd.x, easeOutExpo(u));
      player.z = lerp(d.vorpalStart.z, d.vorpalEnd.z, easeOutExpo(u));
      player.y = Math.sin(u * Math.PI) * 0.65;
      player.root.position.set(player.x, 0, player.z);
      player.spawnAfterimage(game.vfx, u < 0.5 ? 0x38bdf8 : 0xfde047, 0.34, 0.72);

      if (!d.vorpalHitDone && u >= 0.35) {
        d.vorpalHitDone = true;
        if (boss && boss.alive && distXZ(d.ax, d.az, boss.x, boss.z) < 6.0) {
          game.applyDamageToBoss(170 * player.dmgMult, {
            crit: true,
            stagger: 36,
            color: 0xfde047,
            hitstop: 0.075,
            yaw: d.vorpalYaw,
            heavy: true,
          });
          game.vfx.addRing(boss.x, 1.2, boss.z, 0.8, 6.2, 0xfde047, 0.4, 1.4);
          game.vfx.addShockDome(boss.x, 0.05, boss.z, 0.5, 4.4, 0x38bdf8, 0.36);
          game.vfx.addImpactGlint(boss.x, 1.8, boss.z, 3.2, 0xfde047, 0.24);
          game.vfx.spawnShards(boss.x, 1.6, boss.z, 22, 0xfde047, 15);
          game.kickCamera(0.7);
        }
      }

      if (d.stepTimer <= 0) {
        player.y = 0;
        player.dualSword = false;
        player.state = 'idle';
        player.skillData = null;
      }
    }
  }

  _tickSkill3(player, dt, boss, game) {
    const d = player.skillData;
    if (boss && boss.alive) {
      d.cx = lerp(d.cx, boss.x, Math.min(1, dt * 6));
      d.cz = lerp(d.cz, boss.z, Math.min(1, dt * 6));
    }

    // BEAT 1 (0.00 -> 0.38s): Dramatic Low-Angle Hero Close-Up Whip-Zoom (Raiden/Keqing style!)
    if (d.phase === 'closeup') {
      const u = clamp(player.stateTimer / 0.38, 0, 1);
      const e = easeOutExpo(u);
      const orbitA = lerp(-0.55, 0.15, e);
      const dist = lerp(5.2, 3.1, e);
      game.setCutsceneCamera({
        pos: new THREE.Vector3(player.x + Math.sin(orbitA) * dist, 1.55, player.z + Math.cos(orbitA) * dist),
        look: new THREE.Vector3(player.x, 1.52, player.z),
        fov: lerp(42, 29, e),
        roll: -0.09 * e,
      });

      if (player.stateTimer >= 0.38) {
        // BEAT 2: Orbital Blade-Draw Sweep + Blinding Star-Crest Slash!
        d.phase = 'draw';
        audio.slash(1.28, true);
        audio.lightning(false);
        game.triggerCutIn('STARWARD ECLIPSE', 'MUSOU OMNISLASH', '#c084fc');
        game.vfx.addSlashArc({
          x: player.x,
          y: 1.55,
          z: player.z,
          yaw: 0.2,
          pitch: 0.3,
          roll: -0.52,
          radius: 3.1,
          dir: 1,
          mainColor: 0xc084fc,
          edgeColor: 0x3b0764,
          coreColor: 0xfef08a,
          intensity: 1.9,
          dur: 0.34,
        });
        game.vfx.addImpactGlint(player.x + 0.2, 1.7, player.z + 0.3, 2.8, 0xfde047, 0.22);
        game.vfx.spawnSparks(player.x, 1.5, player.z, 22, 0xc084fc, 10);
      }
      return;
    }

    // BEAT 2 (0.38 -> 0.78s): Sweeping 75° Low-Angle Orbit around the Glowing Blade Draw!
    if (d.phase === 'draw') {
      const u = clamp((player.stateTimer - 0.38) / 0.4, 0, 1);
      const orbitA = lerp(0.15, 1.25, u);
      const dist = lerp(3.1, 3.85, u);
      game.setCutsceneCamera({
        pos: new THREE.Vector3(player.x + Math.sin(orbitA) * dist, lerp(1.55, 2.15, u), player.z + Math.cos(orbitA) * dist),
        look: new THREE.Vector3(player.x, 1.55, player.z),
        fov: lerp(29, 25, u),
        roll: lerp(-0.09, 0.08, u),
      });

      if (player.stateTimer >= 0.78) {
        // BEAT 3: Vanish into Starlight -> Epic Wide Battle Vista + 16 3D Spatial Rifts!
        d.phase = 'storm';
        d.cutTimer = 0;
        player.hidden = true;
        player.spawnAfterimage(game.vfx, 0xfde047, 0.44, 0.9);
        game.vfx.addImpactGlint(player.x, 1.5, player.z, 3.4, 0xfde047, 0.24);
        game.vfx.spawnSparks(player.x, 1.4, player.z, 26, 0xfde047, 13);
      }
      return;
    }

    // BEAT 3 (0.78 -> 1.58s): Wide Dramatic Orbit + 16 Non-Whiteout 3D Spatial Rifts + 6 Airborne Clones!
    if (d.phase === 'storm') {
      const stormU = clamp((player.stateTimer - 0.78) / 0.85, 0, 1);
      const camAng = lerp(-0.5, 0.55, stormU);
      game.setCutsceneCamera({
        pos: new THREE.Vector3(d.cx + Math.sin(camAng) * 11.8, 9.6, d.cz + Math.cos(camAng) * 11.8),
        look: new THREE.Vector3(d.cx, 1.8, d.cz),
        fov: 44,
        roll: Math.sin(stormU * Math.PI) * 0.06,
      });

      d.cutTimer -= dt;
      if (d.cutTimer <= 0) {
        if (d.cutsDone < d.cutsTotal) {
          const i = d.cutsDone++;
          d.cutTimer = 0.048;

          const a = i * 2.39996 + rand(-0.2, 0.2);
          const col = [0xc084fc, 0x38bdf8, 0xfde047][i % 3];

          game.vfx.addRiftSlash({
            x: d.cx + rand(-1.4, 1.4),
            y: rand(0.9, 3.6),
            z: d.cz + rand(-1.4, 1.4),
            length: rand(9.0, 13.5),
            width: rand(0.55, 0.92),
            yaw: a,
            pitch: rand(-0.75, 0.75),
            roll: rand(-0.85, 0.85),
            color: col,
            dur: 0.95,
            stayFrozen: true,
          });

          if (i % 3 === 0) {
            const cl = clampToArena(d.cx + Math.sin(a) * 4.2, d.cz + Math.cos(a) * 4.2, 1.1);
            const altY = rand(0.5, 2.7);
            player.x = cl.x;
            player.z = cl.z;
            player.y = altY;
            player.yaw = yawTo(cl.x, cl.z, d.cx, d.cz);
            player.root.position.set(cl.x, 0, cl.z);
            player.bodyPivot.position.y = altY;
            player.bodyPivot.rotation.set(0.25, player.yaw, 0);
            player.bodyPivot.visible = true;
            player.spawnAfterimage(game.vfx, col, 0.44, 0.86);
            player.bodyPivot.visible = false;

            const curEnd = new THREE.Vector3(cl.x, altY + 1.2, cl.z);
            game.vfx.addLightning(d.lastEnd, curEnd, { color: col, dur: 0.22, jitter: 0.35, forks: 1, radius: 0.048 });
            d.lastEnd = curEnd;
          }

          audio.slash(1.15 + i * 0.055, false);
          game.kickCamera(0.2);

          if (boss && boss.alive) {
            game.applyDamageToBoss(26 * player.dmgMult, {
              crit: i % 3 === 2,
              stagger: 3.5,
              color: col,
              hitstop: 0,
              yaw: a,
              noUltGain: true,
            });
          }
        } else {
          // BEAT 4: ARLECCHINO / RAIDEN SAKUGA IMPACT FRAME!!
          d.phase = 'impact';
          d.cutTimer = 0.16;
          game.triggerImpactFrame(0.11);
          game.vfx.addImpactGlint(d.cx, 2.2, d.cz, 4.2, 0xfde047, 0.16);
        }
      }
      return;
    }

    // BEAT 4: Tight punch-in + Sakuga Impact Frame -> BEAT 5: SHATTERING OVERHEAD CLEAVE!
    if (d.phase === 'impact') {
      d.cutTimer -= dt;
      game.setCutsceneCamera({
        pos: new THREE.Vector3(d.cx + 3.2, 6.2, d.cz + 8.5),
        look: new THREE.Vector3(d.cx, 1.8, d.cz),
        fov: 35,
        roll: -0.07,
      });

      if (d.cutTimer <= 0) {
        d.phase = 'land';
        d.cutTimer = 0.38;
        player.hidden = false;
        const land = clampToArena(d.cx, d.cz + 2.8, 1.2);
        player.x = land.x;
        player.z = land.z;
        player.y = 5.4;
        player.yaw = Math.PI;

        game.setCutsceneCamera(null); // Snap dramatically back out to combat camera with FOV kick!
        game.setCinematicMode(false);
        game.vfx.shatterAllRifts();
        game.vfx.domainTarget = 0;
        game.vfx.triggerFlash(0.28, '#fef08a');
        game.vfx.addSlashArc({
          x: d.cx,
          y: 2.2,
          z: d.cz,
          yaw: Math.PI,
          pitch: 0.12,
          roll: Math.PI * 0.5,
          radius: 6.2,
          dir: 1,
          mainColor: 0xfde047,
          edgeColor: 0x7e22ce,
          coreColor: 0xffffff,
          intensity: 2.1,
          dur: 0.46,
        });
        game.vfx.addRing(d.cx, 0.15, d.cz, 0.8, 10.2, 0xfde047, 0.52, 1.5);
        game.vfx.addRing(d.cx, 0.5, d.cz, 0.5, 7.2, 0xc084fc, 0.44, 1.2);
        game.vfx.addShockDome(d.cx, 0.05, d.cz, 0.6, 7.6, 0xc084fc, 0.45);
        game.vfx.addGroundScar(d.cx, d.cz, 0, 8.0, 0.68, 0xfde047);
        game.vfx.addImpactGlint(d.cx, 2.2, d.cz, 4.6, 0xfde047, 0.28);
        game.vfx.spawnSparks(d.cx, 1.8, d.cz, 38, 0xfde047, 16);

        audio.ultShatter();
        audio.bossSlam();
        game.kickCamera(0.95);
        game.fovPunch(8, 0.32);

        if (boss && boss.alive) {
          game.applyDamageToBoss(285 * player.dmgMult, {
            crit: true,
            stagger: 58,
            color: 0xfde047,
            hitstop: 0.1,
            yaw: Math.PI,
            heavy: true,
            noUltGain: true,
          });
        }
      }
      return;
    }

    if (d.phase === 'land') {
      d.cutTimer -= dt;
      player.y = Math.max(0, player.y - 20 * dt);
      if (d.cutTimer <= 0) {
        player.y = 0;
        player.state = 'idle';
        player.skillData = null;
      }
    }
  }
}
