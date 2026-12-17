// High-Detail Hierarchical Articulated 3D Anime Swordsman Rig
// Full multi-joint skeletal poses, 3D flowing hair & twin coat-tails, live 3D katana ribbon trails,
// Fresnel 3D hologram afterimages, 4-hit anime combo (with aerial somersault slam!), and Phantom Dodge!
import * as THREE from 'three';
import { createCelMaterial, createHologramMaterial, createRiftMaterial } from '../shaders/slashShaders.js';
import { BladeTrail3D } from '../vfx/vfx3D.js';
import { audio } from '../core/audio.js';
import { clamp, clampToArena, distXZ, lerp, lerpAngle, wrapAngle, yawTo } from '../core/math.js';

export class Swordsman3D {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.celMats = [];
    this._buildRig();

    // Live 3D ribbon trails anchored directly to primary katana & secondary SAO phantom blade!
    this.mainTrail = new BladeTrail3D(scene, 18, 0x38bdf8);
    this.dualTrail = new BladeTrail3D(scene, 16, 0xf43f5e);

    // Reusable temp vectors for zero-GC world-space blade sampling
    this._hiltW = new THREE.Vector3();
    this._tipW = new THREE.Vector3();
    this._hiltW2 = new THREE.Vector3();
    this._tipW2 = new THREE.Vector3();

    this.reset();
  }

  _cel(color, opts = {}) {
    const m = createCelMaterial(color, opts);
    this.celMats.push(m);
    return m;
  }

  _buildRig() {
    const darkNavy = this._cel(0x1b2338, { rimColor: 0x7dd3fc, rimStrength: 0.55 });
    const slateCoat = this._cel(0x273452, { rimColor: 0x93c5fd, rimStrength: 0.6 });
    const ivory = this._cel(0xf1f5f9, { rimColor: 0xbae6fd, rimStrength: 0.4 });
    const skin = this._cel(0xfde8d0, { rimColor: 0xfef3c7, rimStrength: 0.35 });
    const hair = this._cel(0x13192b, { rimColor: 0x67e8f9, rimStrength: 0.72 });
    const gold = this._cel(0xf59e0b, { rimColor: 0xfef08a, rimStrength: 0.85, emissive: 0xf59e0b, emissiveIntensity: 0.25 });
    this.sashMat = this._cel(0x38bdf8, { rimColor: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.9 });
    this.scarfMat = this._cel(0x38bdf8, { rimColor: 0xffffff, emissive: 0x0ea5e9, emissiveIntensity: 0.65 });

    // Soft grounded shadow disc (zero-cost crisp mobile ground anchor!)
    const shadowGeo = new THREE.CircleGeometry(0.72, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x02040a, transparent: true, opacity: 0.52, depthWrite: false });
    this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadowMesh.position.y = 0.03;
    this.root.add(this.shadowMesh);

    // Subtle Electro/Phantom foot aura ring
    const auraGeo = new THREE.RingGeometry(0.65, 0.78, 28);
    auraGeo.rotateX(-Math.PI / 2);
    this.auraMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.4, 0.8, 2.4),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.auraMesh = new THREE.Mesh(auraGeo, this.auraMat);
    this.auraMesh.position.y = 0.04;
    this.root.add(this.auraMesh);

    // Body container (rotates with yaw + aerial flips!)
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // === HIPS ===
    this.hips = new THREE.Group();
    this.hips.position.y = 0.96;
    this.bodyPivot.add(this.hips);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.24, 8), darkNavy);
    this.hips.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 8), gold);
    belt.position.y = 0.09;
    this.hips.add(belt);

    // Flowing 3D Sculpted Coat-Tails (Left, Right, Back) attached to Hips
    this.coatTails = [];
    const tailSpecs = [
      { x: -0.22, z: -0.14, ry: -0.35, w: 0.28, h: 0.78 },
      { x: 0.22, z: -0.14, ry: 0.35, w: 0.28, h: 0.78 },
      { x: 0, z: -0.24, ry: 0, w: 0.36, h: 0.88 },
    ];
    for (const ts of tailSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(ts.x, 0.02, ts.z);
      pivot.rotation.y = ts.ry;
      const geo = new THREE.BoxGeometry(ts.w, ts.h, 0.05);
      geo.translate(0, -ts.h * 0.5, 0);
      const m = new THREE.Mesh(geo, slateCoat);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(ts.w * 1.04, 0.08, 0.06), this.sashMat);
      trim.position.y = -ts.h + 0.05;
      pivot.add(m, trim);
      this.hips.add(pivot);
      this.coatTails.push(pivot);
    }

    // === SPINE & CHEST ===
    this.spine = new THREE.Group();
    this.spine.position.y = 0.14;
    this.hips.add(this.spine);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.62, 8), slateCoat);
    torso.position.y = 0.31;
    this.spine.add(torso);

    // High stylized anime collar + glowing diagonal energy sash
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.18, 8, 1, true), ivory);
    collar.position.y = 0.62;
    this.spine.add(collar);

    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.34), this.sashMat);
    sash.position.set(0, 0.32, 0.08);
    sash.rotation.z = -0.52;
    this.spine.add(sash);

    // Sculpted Asymmetric Shoulder Pauldrons
    const pauldronGeo = new THREE.ConeGeometry(0.24, 0.28, 6);
    const pL = new THREE.Mesh(pauldronGeo, ivory);
    pL.position.set(-0.37, 0.57, 0);
    pL.rotation.z = 0.62;
    const pR = new THREE.Mesh(pauldronGeo, ivory);
    pR.position.set(0.37, 0.57, 0);
    pR.rotation.z = -0.62;
    this.spine.add(pL, pR);

    // === TWIN 3D ARTICULATED FLOWING SCARF RIBBONS ===
    this.scarves = [];
    for (const side of [-1, 1]) {
      const chain = [];
      let parent = this.spine;
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        if (i === 0) seg.position.set(side * 0.16, 0.6, -0.2);
        else seg.position.set(0, 0, -0.34);
        const w = 0.14 * (1 - i * 0.18);
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, 0.36), i === 3 ? ivory : this.scarfMat);
        box.position.z = -0.17;
        seg.add(box);
        parent.add(seg);
        parent = seg;
        chain.push(seg);
      }
      this.scarves.push(chain);
    }

    // === HEAD & MULTI-LOCK ANIME HAIR ===
    this.head = new THREE.Group();
    this.head.position.y = 0.72;
    this.spine.add(this.head);

    const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), skin);
    skull.position.y = 0.15;
    skull.scale.set(0.95, 1.05, 0.96);
    this.head.add(skull);

    // Stylized swept anime hair crown + spikes
    const hairCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.265, 1), hair);
    hairCap.position.set(0, 0.2, -0.04);
    hairCap.scale.set(1.02, 0.98, 1.06);
    this.head.add(hairCap);

    // Glowing anime eyes facing +Z
    this.eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.55, 2.1) });
    for (const sx of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.04), this.eyeMat);
      eye.position.set(sx, 0.15, 0.22);
      this.head.add(eye);
    }

    // Raiden/Keqing Ultimate Close-Up Eye Glint Star Flare (sleek tapered anime sparkle!)
    this.eyeGlint = new THREE.Group();
    this.eyeGlint.position.set(0.08, 0.15, 0.27);
    this.eyeGlint.visible = false;
    const egMat = createRiftMaterial({ color: 0x38bdf8, core: 0xffffff });
    const egH = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.075), egMat);
    const egV = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.065), egMat);
    egV.rotation.z = Math.PI * 0.5;
    this.eyeGlint.add(egH, egV);
    this.head.add(this.eyeGlint);

    // Raiden/Tsaritsa-Inspired 3D Celestial Eclipse Halo Crest unfolding behind back during Ult Cutscene!
    this.ultCrest = new THREE.Group();
    this.ultCrest.position.set(0, 0.55, -0.58);
    this.ultCrest.visible = false;
    const crestRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 0.52, 1.85) });
    const crestGoldMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.25, 0.35) });
    const outerC = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 8, 40), crestRingMat);
    const innerC = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.028, 8, 32), crestGoldMat);
    this.ultCrest.add(outerC, innerC);
    const diamondGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = new THREE.Mesh(diamondGeo, i % 2 === 0 ? crestGoldMat : crestRingMat);
      d.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0);
      d.scale.set(0.65, 1.4, 0.45);
      d.rotation.z = a - Math.PI / 2;
      this.ultCrest.add(d);
    }
    this.spine.add(this.ultCrest);

    // Articulated Twin Hair Tails (Keqing-inspired swept back hair locks!)
    this.hairLocks = [];
    for (const side of [-1, 0, 1]) {
      const lock = new THREE.Group();
      lock.position.set(side * 0.14, 0.2, -0.2);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.56, 5), hair);
      spike.rotation.x = -Math.PI * 0.65;
      spike.position.set(0, -0.14, -0.22);
      lock.add(spike);
      this.head.add(lock);
      this.hairLocks.push(lock);
    }

    // === ARMS (Shoulder -> Upper -> Forearm -> Hand -> Katana!) ===
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.38, 0.54, 0);
      this.spine.add(shoulder);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.38, 6), darkNavy);
      upper.position.y = -0.19;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.38;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.36, 6), ivory);
      forearm.position.y = -0.18;
      elbow.add(forearm);

      const hand = new THREE.Group();
      hand.position.y = -0.37;
      elbow.add(hand);

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.11), darkNavy);
      hand.add(glove);

      return { shoulder, elbow, hand };
    };

    this.armR = buildArm(1);
    this.armL = buildArm(-1);

    // === PRIMARY 3D ASTRAL KATANA (Attached to Right Hand) ===
    const buildKatana = (edgeHex) => {
      const g = new THREE.Group();
      // Hilt
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.38, 6), darkNavy);
      hilt.rotation.x = Math.PI / 2;
      hilt.position.z = -0.12;
      g.add(hilt);

      // Golden diamond tsuba guard
      const tsuba = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gold);
      tsuba.scale.set(1.2, 1.2, 0.3);
      tsuba.position.z = 0.08;
      g.add(tsuba);

      // Sculpted sleek steel spine
      const spineMesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.085, 1.75), ivory);
      spineMesh.position.set(0, 0.015, 0.96);
      g.add(spineMesh);

      // Glowing HDR Plasma Cutting Edge (triggers Unreal Bloom!)
      const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(edgeHex).multiplyScalar(2.4) });
      const edgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.055, 1.88), edgeMat);
      edgeMesh.position.set(0, -0.025, 1.02);
      g.add(edgeMesh);

      // Tapered razor blade tip
      const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), edgeMat);
      tipCone.rotation.x = Math.PI / 2;
      tipCone.position.set(0, 0, 2.04);
      g.add(tipCone);

      // World-space trail anchor empties
      const hiltAnchor = new THREE.Object3D();
      hiltAnchor.position.set(0, 0, 0.25);
      const tipAnchor = new THREE.Object3D();
      tipAnchor.position.set(0, 0, 2.15);
      g.add(hiltAnchor, tipAnchor);

      return { group: g, edgeMat, hiltAnchor, tipAnchor };
    };

    this.katana = buildKatana(0x38bdf8);
    this.armR.hand.add(this.katana.group);

    // === SECONDARY SAO PHANTOM CRIMSON-AZURE BLADE (Summoned during Skill 2!) ===
    this.phantomBlade = buildKatana(0xf43f5e);
    this.phantomBlade.group.visible = false;
    this.armL.hand.add(this.phantomBlade.group);

    // === LEGS (Hip -> Thigh -> Knee -> Shin -> Armored Boot) ===
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.16, -0.08, 0);
      this.hips.add(hip);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.44, 6), darkNavy);
      thigh.position.y = -0.22;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.075, 0.44, 6), slateCoat);
      shin.position.y = -0.22;
      knee.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.28), ivory);
      boot.position.set(0, -0.44, 0.06);
      knee.add(boot);

      return { hip, knee };
    };

    this.legL = buildLeg(-1);
    this.legR = buildLeg(1);
  }

  // Clone the player's EXACT current 3D skeletal pose into a translucent Fresnel hologram!
  spawnAfterimage(vfx, color = 0x38bdf8, dur = 0.32, alpha = 0.82) {
    this.root.updateMatrixWorld(true);
    const mat = createHologramMaterial(color);
    const ghostGroup = new THREE.Group();

    const copyMesh = (src) => {
      if (src.isMesh && src.visible && src !== this.shadowMesh && src !== this.auraMesh) {
        const m = new THREE.Mesh(src.geometry, mat);
        m.matrixAutoUpdate = false;
        m.matrix.copy(src.matrixWorld);
        ghostGroup.add(m);
      }
      for (const ch of src.children) {
        if (ch.visible) copyMesh(ch);
      }
    };
    copyMesh(this.bodyPivot);
    vfx.addGhostMesh(ghostGroup, mat, dur, alpha);
  }

  reset() {
    this.x = 0;
    this.y = 0; // 3D vertical height!
    this.z = 7.4;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = Math.PI; // Facing toward boss at -Z

    this.maxHp = 100;
    this.hp = 100;
    this.ultEnergy = 100;
    this.maxUlt = 100;
    this.invulnTimer = 0;
    this.hurtFlash = 0;
    this.perfectDodgeBuff = 0;
    this.electroInfuse = 0;

    this.dashCd = 0;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.skill1MaxCd = 5.2;
    this.skill2MaxCd = 7.8;
    this.skill3MaxCd = 13.5;

    this.state = 'idle';
    this.stateTimer = 0;
    this.stateDur = 0;
    this.hidden = false;
    this.dualSword = false;

    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.attackBuffered = false;
    this.hitDone = false;
    this.thrustHitsLeft = 0;
    this.thrustTimer = 0;

    this.stiletto = null;
    this.skillData = null;

    this.dmgMult = 1.0;
    this.cdrMult = 1.0;
    this.critChance = 0.24;

    this.runCycle = 0;
    this.poseBlend = 0;
    this.flipSpinX = 0;
    this.bodySpinY = 0;
    this.afterimageTick = 0;
    this.trailActive = false;

    this.root.position.set(this.x, 0, this.z);
    this.bodyPivot.visible = true;
    this.phantomBlade.group.visible = false;
    this.mainTrail.clear();
    this.dualTrail.clear();
  }

  canCancelIntoDash() {
    return this.dashCd <= 0 && this.state !== 'skill3';
  }

  canCancelIntoSkill() {
    return this.state !== 'skill2' && this.state !== 'skill3';
  }

  resolveAimYaw(input, boss) {
    if (input.aimActive && input.aimYaw !== null) return input.aimYaw;
    if (input.moveMag > 0.18) {
      const moveYaw = Math.atan2(input.moveX, input.moveZ);
      if (boss && boss.alive && input.touchMode) {
        const toBoss = yawTo(this.x, this.z, boss.x, boss.z);
        if (Math.abs(wrapAngle(toBoss - moveYaw)) < 1.15) return toBoss;
      }
      return moveYaw;
    }
    if (boss && boss.alive) return yawTo(this.x, this.z, boss.x, boss.z);
    return this.yaw;
  }

  tryAttack(input, boss, game) {
    if (this.state === 'skill2' || this.state === 'skill3') return;
    if (this.state === 'attack') {
      if (this.stateTimer > this.stateDur * 0.34) this.attackBuffered = true;
      return;
    }
    this._startCombo(this.comboResetTimer > 0 ? (this.comboStep % 4) + 1 : 1, input, boss, game);
  }

  _startCombo(step, input, boss, game) {
    this.state = 'attack';
    this.comboStep = step;
    this.attackBuffered = false;
    this.hitDone = false;
    this.stateTimer = 0;
    this.comboResetTimer = 0.96;
    this.bodySpinY = 0;
    this.flipSpinX = 0;
    this.yaw = this.resolveAimYaw(input, boss);

    // Subtle anime magnetic gap-close toward boss when in melee range!
    if (boss && boss.alive) {
      const d = distXZ(this.x, this.z, boss.x, boss.z);
      if (d < 6.8 && d > 2.2) this.yaw = yawTo(this.x, this.z, boss.x, boss.z);
    }

    const empowered = this.perfectDodgeBuff > 0;
    const infused = this.electroInfuse > 0;
    const mainC = empowered ? 0xfde047 : infused ? 0xc084fc : 0x38bdf8;
    const edgeC = empowered ? 0xf97316 : infused ? 0x38bdf8 : 0x6366f1;

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);

    if (step === 1) {
      // HIT 1: Explosive Diagonal Forehand Draw-Cleave
      this.stateDur = 0.27;
      this.vx = fx * 11.5;
      this.vz = fz * 11.5;
      audio.slash(1.06, false);
      game.vfx.addSlashArc({
        x: this.x + fx * 0.7,
        y: 1.2,
        z: this.z + fz * 0.7,
        yaw: this.yaw,
        pitch: 0.22,
        roll: 0.42,
        radius: 3.1,
        dir: 1,
        mainColor: mainC,
        edgeColor: edgeC,
        dur: 0.29,
      });
      this.spawnAfterimage(game.vfx, mainC, 0.24, 0.58);
    } else if (step === 2) {
      // HIT 2: 360-Degree Reverse Pirouette Cross-Slash
      this.stateDur = 0.28;
      this.vx = fx * 12.5;
      this.vz = fz * 12.5;
      audio.slash(1.22, false);
      game.vfx.addSlashArc({
        x: this.x + fx * 0.75,
        y: 1.35,
        z: this.z + fz * 0.75,
        yaw: this.yaw,
        pitch: -0.18,
        roll: -0.48,
        radius: 3.45,
        dir: -1,
        mainColor: edgeC,
        edgeColor: mainC,
        dur: 0.31,
      });
      this.spawnAfterimage(game.vfx, edgeC, 0.26, 0.62);
    } else if (step === 3) {
      // HIT 3: SAO Linear / Sonic Tri-Thrust (3 rapid piercing energy drills!)
      this.stateDur = 0.34;
      this.thrustHitsLeft = 3;
      this.thrustTimer = 0;
      this.vx = fx * 15.5;
      this.vz = fz * 15.5;
      this.spawnAfterimage(game.vfx, 0x38bdf8, 0.28, 0.66);
    } else {
      // HIT 4: Aerial 360° Front-Flip Somersault & Shattering Vertical Slam!
      this.stateDur = 0.48;
      this.vx = fx * 11.5;
      this.vz = fz * 11.5;
      this.vy = 11.8; // High 3D leap!
      audio.slash(0.84, true);
      game.vfx.addRing(this.x, 0.08, this.z, 0.4, 2.2, 0x7dd3fc, 0.24, 0.7);
      game.vfx.addSlashArc({
        x: this.x + fx * 0.7,
        y: 1.9,
        z: this.z + fz * 0.7,
        yaw: this.yaw,
        pitch: 0.1,
        roll: Math.PI * 0.5, // Vertical overhead 3D wheel slash!
        radius: 3.7,
        dir: 1,
        mainColor: 0xfde047,
        edgeColor: 0xc084fc,
        intensity: 3.2,
        dur: 0.38,
      });
      this.spawnAfterimage(game.vfx, 0xfde047, 0.32, 0.68);
    }
  }

  tryDash(input, game) {
    if (!this.canCancelIntoDash()) return false;
    this.state = 'dash';
    this.stateTimer = 0;
    this.stateDur = 0.19;
    this.dashCd = 0.62 * this.cdrMult;
    this.invulnTimer = Math.max(this.invulnTimer, 0.3);
    this.attackBuffered = false;
    this.bodySpinY = 0;
    this.flipSpinX = 0;

    const dirYaw = input.moveMag > 0.15 ? Math.atan2(input.moveX, input.moveZ) : this.yaw;
    this.yaw = dirYaw;
    this.vx = Math.sin(dirYaw) * 26.5;
    this.vz = Math.cos(dirYaw) * 26.5;
    this.afterimageTick = 0;

    audio.dash();
    game.vfx.addRing(this.x, 0.12, this.z, 0.35, 1.9, 0x67e8f9, 0.22, 0.7);
    game.vfx.spawnSparks(this.x, 0.5, this.z, 8, 0x7dd3fc, 8);
    this.spawnAfterimage(game.vfx, this.electroInfuse > 0 ? 0xc084fc : 0x38bdf8, 0.3, 0.75);
    game.fovPunch(5, 0.2);

    if (game.boss && game.boss.isThreateningNear(this.x, this.z, 3.6)) {
      this._triggerPerfectDodge(game);
    }
    return true;
  }

  _triggerPerfectDodge(game) {
    if (this.perfectDodgeBuff > 2.2) return;
    this.perfectDodgeBuff = 3.4;
    this.ultEnergy = Math.min(this.maxUlt, this.ultEnergy + 20);
    this.skill1Cd = Math.max(0, this.skill1Cd - 1.5);
    this.skill2Cd = Math.max(0, this.skill2Cd - 1.5);
    audio.perfectDodge();
    game.vfx.triggerSlowMo(0.22, 0.36);
    game.vfx.triggerFlash(0.24, '#7dd3fc');
    game.vfx.addRing(this.x, 0.35, this.z, 0.5, 5.2, 0xfde047, 0.38, 1.4);
    game.vfx.addShockDome(this.x, 0.05, this.z, 0.4, 3.8, 0x7dd3fc, 0.32);
    game.vfx.spawnSparks(this.x, 1.0, this.z, 18, 0xfde047, 13);
    game.spawnFloatingText(this.x, 2.4, this.z, 'PHANTOM DODGE', '#fde047', 1.25);
    game.stats.perfectDodges++;
  }

  takeDamage(amount, fromX, fromZ, game) {
    if (this.invulnTimer > 0 || this.hidden) {
      if (this.state === 'dash' && this.perfectDodgeBuff < 2.2) this._triggerPerfectDodge(game);
      return false;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.65;
    this.hurtFlash = 0.22;
    const kb = yawTo(fromX, fromZ, this.x, this.z);
    this.vx = Math.sin(kb) * 10;
    this.vz = Math.cos(kb) * 10;
    audio.hit(false, 0.58);
    game.vfx.triggerHitstop(0.055);
    game.vfx.triggerFlash(0.22, '#f43f5e');
    game.kickCamera(0.55);
    game.spawnFloatingText(this.x, 2.2, this.z, `-${Math.round(amount)}`, '#fb7185', 1.15);
    game.resetCombo();
    return true;
  }

  update(dt, input, boss, game, skills) {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.perfectDodgeBuff = Math.max(0, this.perfectDodgeBuff - dt);
    this.electroInfuse = Math.max(0, this.electroInfuse - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.skill1Cd = Math.max(0, this.skill1Cd - dt);
    this.skill2Cd = Math.max(0, this.skill2Cd - dt);
    this.skill3Cd = Math.max(0, this.skill3Cd - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);

    // Update Skill 1 planted Stiletto if present
    if (this.stiletto && skills) skills.updateStiletto(this, dt, boss, game);

    let speedXZ = Math.hypot(this.vx, this.vz);
    this.trailActive = false;

    // Delegate active skill state machine
    if ((this.state === 'skill1' || this.state === 'skill2' || this.state === 'skill3') && skills) {
      skills.updateActiveSkill(this, dt, boss, game);
      this.trailActive = !this.hidden;
    } else if (this.state === 'dash') {
      this.stateTimer += dt;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.vx *= Math.pow(0.05, dt);
      this.vz *= Math.pow(0.05, dt);
      this.trailActive = true;
      this.afterimageTick += dt;
      if (this.afterimageTick >= 0.032) {
        this.afterimageTick = 0;
        const col = this.perfectDodgeBuff > 0 ? 0xfde047 : this.electroInfuse > 0 ? 0xc084fc : 0x38bdf8;
        this.spawnAfterimage(game.vfx, col, 0.28, 0.68);
      }
      if (this.stateTimer >= this.stateDur) this.state = 'idle';
    } else if (this.state === 'attack') {
      this.stateTimer += dt;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.vx *= Math.pow(0.005, dt);
      this.vz *= Math.pow(0.005, dt);
      this.trailActive = true;

      // 3D Aerial Leap & Somersault Slam on Combo Hit 4!
      if (this.comboStep === 4) {
        const u = clamp(this.stateTimer / this.stateDur, 0, 1);
        this.flipSpinX = u * Math.PI * 2;
      } else if (this.comboStep === 2) {
        const u = clamp(this.stateTimer / this.stateDur, 0, 1);
        this.bodySpinY = -u * Math.PI * 2;
      }

      if (this.y > 0 || this.vy !== 0) {
        this.y += this.vy * dt;
        this.vy -= 48 * dt;
        if (this.y <= 0) {
          this.y = 0;
          this.vy = 0;
          const sx = this.x + Math.sin(this.yaw) * 1.6;
          const sz = this.z + Math.cos(this.yaw) * 1.6;
          game.vfx.addRing(sx, 0.08, sz, 0.5, 4.4, 0xfde047, 0.36, 1.4);
          game.vfx.addShockDome(sx, 0.04, sz, 0.4, 3.2, 0xc084fc, 0.34);
          game.vfx.addGroundScar(sx, sz, this.yaw, 4.2, 0.48, 0xfde047);
          game.vfx.spawnSparks(sx, 0.3, sz, 22, 0xfde047, 13);
          game.kickCamera(0.5);
          audio.bossSlam();
          this._dealMeleeHit(boss, game, {
            range: 4.5,
            arc: Math.PI,
            dmg: 48,
            stagger: 16,
            critBonus: 0.35,
            color: 0xfde047,
            hitstop: 0.068,
            heavy: true,
          });
        }
      }

      if (this.comboStep === 1 && !this.hitDone && this.stateTimer >= 0.055) {
        this.hitDone = true;
        this._dealMeleeHit(boss, game, { range: 3.7, arc: 2.3, dmg: 24, stagger: 6, color: 0x38bdf8, hitstop: 0.032 });
      } else if (this.comboStep === 2 && !this.hitDone && this.stateTimer >= 0.055) {
        this.hitDone = true;
        this._dealMeleeHit(boss, game, { range: 4.0, arc: 2.6, dmg: 28, stagger: 7, color: 0xa78bfa, hitstop: 0.038 });
      } else if (this.comboStep === 3 && this.thrustHitsLeft > 0) {
        this.thrustTimer -= dt;
        if (this.thrustTimer <= 0) {
          this.thrustHitsLeft--;
          this.thrustTimer = 0.072;
          const col = this.electroInfuse > 0 ? 0xc084fc : 0x38bdf8;
          audio.slash(1.36 + (2 - this.thrustHitsLeft) * 0.14, false);
          game.vfx.addVorpalLance({
            x: this.x + Math.sin(this.yaw) * 0.6,
            y: 1.15 + (this.thrustHitsLeft - 1) * 0.18,
            z: this.z + Math.cos(this.yaw) * 0.6,
            yaw: this.yaw + (Math.random() - 0.5) * 0.14,
            length: 4.6,
            radius: 0.45,
            color: col,
            accent: 0xfde047,
            dur: 0.17,
          });
          this._dealMeleeHit(boss, game, { range: 4.9, arc: 1.2, dmg: 16, stagger: 5, color: col, hitstop: 0.022 });
        }
      }

      if (this.stateTimer >= this.stateDur) {
        this.flipSpinX = 0;
        this.bodySpinY = 0;
        if (this.attackBuffered) this._startCombo((this.comboStep % 4) + 1, input, boss, game);
        else this.state = 'idle';
      }
    } else {
      // Free movement (idle / sprint)
      const moveSpeed = 10.4;
      if (input.moveMag > 0.06) {
        this.state = 'run';
        this.vx = lerp(this.vx, input.moveX * moveSpeed, Math.min(1, dt * 18));
        this.vz = lerp(this.vz, input.moveZ * moveSpeed, Math.min(1, dt * 18));
        const targetYaw = Math.atan2(input.moveX, input.moveZ);
        this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 18));
        this.runCycle += dt * 15 * input.moveMag;
      } else {
        this.state = 'idle';
        this.vx = lerp(this.vx, 0, Math.min(1, dt * 16));
        this.vz = lerp(this.vz, 0, Math.min(1, dt * 16));
        this.runCycle += dt * 2.6;
      }
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      speedXZ = Math.hypot(this.vx, this.vz);
    }

    // Clamp to octagonal 3D shrine
    const cl = clampToArena(this.x, this.z, 0.85);
    this.x = cl.x;
    this.z = cl.z;

    // Smooth collision separation from boss core
    if (boss && boss.alive && this.state !== 'dash' && this.state !== 'skill2' && this.state !== 'skill3') {
      const dx = this.x - boss.x;
      const dz = this.z - boss.z;
      const d = Math.hypot(dx, dz);
      const minSep = boss.radius + 0.65;
      if (d > 0.001 && d < minSep) {
        this.x = boss.x + (dx / d) * minSep;
        this.z = boss.z + (dz / d) * minSep;
      }
    }

    // Electro infusion ambient crackling sparks around sword!
    if (this.electroInfuse > 0 && !this.hidden && Math.random() < dt * 16) {
      game.vfx.spawnSparks(this.x, this.y + 1.1, this.z, 1, 0xc084fc, 5);
    }

    // Animate full 3D skeletal pose + update blade glow & live 3D ribbon trails!
    this._updateSkeletalPose(dt, speedXZ);
  }

  _dealMeleeHit(boss, game, cfg) {
    if (!boss || !boss.alive) return;
    const d = distXZ(this.x, this.z, boss.x, boss.z);
    if (d > cfg.range + boss.radius) return;
    const toBoss = yawTo(this.x, this.z, boss.x, boss.z);
    if (Math.abs(wrapAngle(toBoss - this.yaw)) > cfg.arc * 0.56) return;

    const empowered = this.perfectDodgeBuff > 0;
    const infused = this.electroInfuse > 0;
    let dmg = cfg.dmg * this.dmgMult * (empowered ? 1.65 : 1) * (infused ? 1.22 : 1);
    const crit = empowered || Math.random() < this.critChance + (cfg.critBonus || 0);
    if (crit) dmg *= 1.55;

    if (empowered) {
      this.perfectDodgeBuff = 0;
      game.vfx.addLightning(
        new THREE.Vector3(this.x, 1.2, this.z),
        new THREE.Vector3(boss.x, 1.8, boss.z),
        { color: 0xfde047, forks: 2, radius: 0.06 }
      );
    }

    game.applyDamageToBoss(dmg, {
      crit,
      stagger: cfg.stagger,
      color: empowered ? 0xfde047 : infused ? 0xc084fc : cfg.color,
      hitstop: cfg.hitstop,
      yaw: toBoss,
      heavy: cfg.heavy,
    });

    if (infused) {
      // Bonus sky-to-boss Electro lightning proc!
      game.vfx.addLightning(
        new THREE.Vector3(boss.x + (Math.random() - 0.5), 6.2, boss.z + (Math.random() - 0.5)),
        new THREE.Vector3(boss.x, 1.4, boss.z),
        { color: 0xc084fc, dur: 0.16, forks: 1, radius: 0.045 }
      );
      game.applyDamageToBoss(dmg * 0.3, {
        crit: false,
        stagger: 2.5,
        color: 0xd8b4fe,
        hitstop: 0,
        yaw: toBoss,
        silent: true,
      });
    }
  }

  _updateSkeletalPose(dt, speedXZ) {
    this.root.position.set(this.x, 0, this.z);
    this.bodyPivot.visible = !this.hidden;
    this.shadowMesh.visible = !this.hidden;
    const shScale = clamp(1 - this.y / 6.5, 0.35, 1.0);
    this.shadowMesh.scale.setScalar(shScale);

    // Animate Ult Celestial Halo Crest & Eye Glint during Cutscene Beats 1-2!
    const inUltClose = this.state === 'skill3' && (this.skillData?.phase === 'closeup' || this.skillData?.phase === 'draw');
    this.ultCrest.visible = inUltClose;
    this.eyeGlint.visible = inUltClose;
    if (inUltClose) {
      const sc = clamp(this.stateTimer * 4.5, 0.15, 1.15);
      this.ultCrest.scale.setScalar(sc);
      this.ultCrest.rotation.z += dt * 1.4;
      const pulse = 0.75 + 0.55 * Math.sin(this.stateTimer * 26);
      this.eyeGlint.scale.set(pulse * 1.35, pulse, 1);
      this.eyeGlint.rotation.z = Math.sin(this.stateTimer * 8) * 0.12;
    }

    // Sync Electro / Phantom Dodge visual materials
    const activeColor = this.perfectDodgeBuff > 0 ? 0xfde047 : this.electroInfuse > 0 ? 0xc084fc : 0x38bdf8;
    this.katana.edgeMat.color.set(activeColor).multiplyScalar(1.55);
    this.sashMat.uniforms.uColor.value.set(activeColor);
    this.sashMat.uniforms.uEmissive.value.set(activeColor);
    this.scarfMat.uniforms.uColor.value.set(activeColor);
    this.mainTrail.setColor(activeColor);
    this.auraMat.opacity = this.perfectDodgeBuff > 0 || this.electroInfuse > 0 ? 0.65 : 0;
    this.auraMat.color.set(activeColor).multiplyScalar(2.0);
    this.auraMesh.rotation.z += dt * 3;
    this.phantomBlade.group.visible = this.dualSword;

    // Hurt flash uniform
    for (const m of this.celMats) m.uniforms.uFlash.value = this.hurtFlash > 0 ? 0.75 : 0;

    // Compute target joint angles for the current animation state!
    let hipY = 0.96;
    let spineX = 0.06;
    let spineY = 0;
    let armRX = -0.35;
    let armRY = 0.25;
    let armRZ = -0.35;
    let elbRX = -0.55;
    let armLX = 0.2;
    let armLZ = 0.32;
    let elbLX = -0.45;
    let legLX = 0;
    let kneeLX = 0.08;
    let legRX = 0;
    let kneeRX = 0.08;

    if (this.state === 'idle') {
      const b = Math.sin(this.runCycle);
      hipY = 0.94 + b * 0.025;
      spineX = 0.08;
      spineY = -0.28; // Stylish anime hanmi combat stance!
      armRX = 0.32 + b * 0.04;
      armRY = 0.45;
      armRZ = -0.45;
      elbRX = -0.35;
      armLX = -0.45;
      armLZ = 0.25;
      elbLX = -0.7;
      legLX = -0.18;
      legRX = 0.22;
      kneeLX = 0.22;
      kneeRX = 0.16;
    } else if (this.state === 'run') {
      const s = Math.sin(this.runCycle);
      const c = Math.cos(this.runCycle);
      hipY = 0.88 + Math.abs(c) * 0.07;
      spineX = 0.44; // Aggressive Keqing/Kirito forward anime sprint lean!
      spineY = s * 0.16;
      // Sword swept dramatically back behind hip while sprinting!
      armRX = 0.95;
      armRY = 0.2;
      armRZ = -0.55;
      elbRX = -0.25;
      armLX = -0.65 - s * 0.45;
      armLZ = 0.2;
      elbLX = -0.85;
      legLX = s * 0.85;
      legRX = -s * 0.85;
      kneeLX = Math.max(0.08, -c * 1.1);
      kneeRX = Math.max(0.08, c * 1.1);
    } else if (this.state === 'dash') {
      hipY = 0.78;
      spineX = 0.68;
      spineY = -0.35;
      armRX = 1.25;
      armRZ = -0.7;
      armLX = -0.9;
      legLX = -0.7;
      legRX = 0.85;
      kneeRX = 0.95;
    } else if (this.state === 'attack') {
      const u = clamp(this.stateTimer / Math.max(0.01, this.stateDur), 0, 1);
      if (this.comboStep === 1) {
        // Forehand diagonal sweep: coiled right -> explosive follow-through left!
        const sw = Math.min(1, u * 2.4);
        hipY = 0.84;
        spineX = 0.28;
        spineY = lerp(-0.95, 1.15, sw);
        armRX = lerp(-1.2, -0.35, sw);
        armRY = lerp(1.1, -1.35, sw);
        armRZ = -0.75;
        elbRX = -0.18;
        armLX = 0.45;
        armLZ = 0.7;
        legLX = -0.45;
        legRX = 0.45;
      } else if (this.comboStep === 2) {
        // 360-degree spinning horizontal reverse cut
        hipY = 0.82;
        spineX = 0.34;
        spineY = 0.6;
        armRX = -1.45;
        armRY = -0.4;
        armRZ = -1.25;
        elbRX = -0.1;
        armLX = -0.6;
        armLZ = 1.1;
      } else if (this.comboStep === 3) {
        // SAO Linear low fencing thrust!
        const jab = Math.sin(u * Math.PI * 6) * 0.25;
        hipY = 0.74;
        spineX = 0.52;
        spineY = -0.65;
        armRX = -1.52 + jab;
        armRY = 0.1;
        armRZ = -0.05;
        elbRX = -0.05;
        armLX = 0.85;
        armLZ = 0.55;
        legLX = -0.72;
        legRX = 0.65;
        kneeLX = 0.85;
      } else {
        // Hit 4 Aerial Somersault Slam
        hipY = 0.86;
        spineX = 0.38;
        armRX = -2.4 + u * 2.1;
        armRZ = -0.18;
        elbRX = -0.12;
        armLX = -2.1 + u * 1.9;
        legLX = -0.65;
        legRX = -0.5;
        kneeLX = 1.2;
        kneeRX = 1.1;
      }
    } else if (this.state === 'skill2') {
      // SAO Dual-Blade Aggressive X-Slash Pose!
      const alt = Math.sin(this.stateTimer * 28);
      hipY = 0.82;
      spineX = 0.42;
      spineY = alt * 0.9;
      armRX = -1.25 + alt * 0.55;
      armRY = alt * 0.9;
      armRZ = -0.9;
      armLX = -1.25 - alt * 0.55;
      armLZ = 0.9;
      elbRX = -0.2;
      elbLX = -0.2;
    } else if (this.state === 'skill3') {
      const phase = this.skillData?.phase;
      if (phase === 'closeup') {
        // Beat 1: Heroic Iaido Unsheathe Stance (left hand near hilt, intense head angle!)
        hipY = 0.84;
        spineX = 0.14;
        spineY = -0.45;
        armRX = 0.15;
        armRY = 0.7;
        armRZ = -0.35;
        elbRX = -1.15;
        armLX = -0.55;
        armLZ = 0.2;
        elbLX = -1.05;
        legLX = -0.25;
        legRX = 0.25;
      } else if (phase === 'draw') {
        // Beat 2: Raiden/Keqing Dramatic Blade-Draw sweeping high across chest!
        const du = clamp((this.stateTimer - 0.36) / 0.38, 0, 1);
        hipY = 0.94;
        spineX = -0.06;
        spineY = lerp(-0.5, 0.65, du);
        armRX = lerp(-0.4, -2.15, du);
        armRY = lerp(0.8, -0.55, du);
        armRZ = lerp(-0.3, -0.75, du);
        elbRX = lerp(-1.0, -0.18, du);
        armLX = -0.95;
        armLZ = 0.65;
        elbLX = -0.6;
      } else {
        // Overhead Judgement Drop!
        hipY = 0.86;
        spineX = 0.42;
        armRX = -2.3;
        armRZ = -0.15;
        armLX = -2.0;
      }
    } else if (this.state === 'skill1') {
      hipY = 0.82;
      spineX = 0.36;
      spineY = 0.95;
      armRX = -1.35;
      armRZ = -0.85;
      armLX = -0.7;
      armLZ = 0.85;
    }

    const k = Math.min(1, dt * 22);
    this.bodyPivot.position.y = this.y;
    this.bodyPivot.rotation.set(this.flipSpinX, this.yaw + this.bodySpinY, 0);

    this.hips.position.y = lerp(this.hips.position.y, hipY, k);
    this.spine.rotation.x = lerp(this.spine.rotation.x, spineX, k);
    this.spine.rotation.y = lerp(this.spine.rotation.y, spineY, k);

    this.armR.shoulder.rotation.x = lerp(this.armR.shoulder.rotation.x, armRX, k);
    this.armR.shoulder.rotation.y = lerp(this.armR.shoulder.rotation.y, armRY, k);
    this.armR.shoulder.rotation.z = lerp(this.armR.shoulder.rotation.z, armRZ, k);
    this.armR.elbow.rotation.x = lerp(this.armR.elbow.rotation.x, elbRX, k);

    this.armL.shoulder.rotation.x = lerp(this.armL.shoulder.rotation.x, armLX, k);
    this.armL.shoulder.rotation.z = lerp(this.armL.shoulder.rotation.z, armLZ, k);
    this.armL.elbow.rotation.x = lerp(this.armL.elbow.rotation.x, elbLX, k);

    this.legL.hip.rotation.x = lerp(this.legL.hip.rotation.x, legLX, k);
    this.legL.knee.rotation.x = lerp(this.legL.knee.rotation.x, kneeLX, k);
    this.legR.hip.rotation.x = lerp(this.legR.hip.rotation.x, legRX, k);
    this.legR.knee.rotation.x = lerp(this.legR.knee.rotation.x, kneeRX, k);

    // Dynamic secondary motion: hair locks, coat-tails & twin 3D scarves whip with speed!
    const wind = clamp(speedXZ * 0.08, 0, 1.15);
    const wave = this.runCycle * 1.3;
    this.coatTails.forEach((ct, i) => {
      ct.rotation.x = lerp(ct.rotation.x, 0.14 + wind * 0.65 + Math.sin(wave + i) * 0.08, Math.min(1, dt * 14));
    });
    this.hairLocks.forEach((hl, i) => {
      hl.rotation.x = lerp(hl.rotation.x, wind * 0.55 + Math.sin(wave + i * 0.8) * 0.1, Math.min(1, dt * 15));
    });
    this.scarves.forEach((chain, sIdx) => {
      chain.forEach((seg, i) => {
        const pitchTarget = (i === 0 ? -0.15 + wind * 0.35 : Math.sin(wave - i * 1.1 + sIdx) * (0.14 + wind * 0.16));
        const yawTarget = Math.cos(wave * 0.9 - i * 0.8 + sIdx * 2) * (0.12 + wind * 0.14);
        seg.rotation.x = lerp(seg.rotation.x, pitchTarget, Math.min(1, dt * 16));
        seg.rotation.y = lerp(seg.rotation.y, yawTarget, Math.min(1, dt * 16));
      });
    });

    // Update world matrices & feed exact 3D sword hilt/tip into Live Blade Ribbon Trails!
    this.root.updateMatrixWorld(true);
    this.katana.hiltAnchor.getWorldPosition(this._hiltW);
    this.katana.tipAnchor.getWorldPosition(this._tipW);
    this.mainTrail.sample(this._hiltW, this._tipW, this.trailActive && !this.hidden, dt);

    if (this.dualSword && !this.hidden) {
      this.phantomBlade.hiltAnchor.getWorldPosition(this._hiltW2);
      this.phantomBlade.tipAnchor.getWorldPosition(this._tipW2);
      this.dualTrail.sample(this._hiltW2, this._tipW2, true, dt);
    } else {
      this.dualTrail.sample(this._hiltW2, this._tipW2, false, dt);
    }
  }
}
