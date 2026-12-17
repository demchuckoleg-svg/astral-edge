// True 3D WebGL VFX Engine — Curved GLSL Slash Arcs, Live 3D Blade Trails, Spatial Rifts,
// 3D Forked Lightning, Vorpal Spiral Drills, Shockwave Domes & Single-Draw-Call Instanced 3D Particles
import * as THREE from 'three';
import {
  createSlashMaterial,
  createRiftMaterial,
  createVorpalMaterial,
} from '../shaders/slashShaders.js';
import { clamp, easeOutExpo, lerp, rand } from '../core/math.js';

// Pre-built reusable curved 3D ribbon-arc geometry (radius 0.48 -> 1.0, swept 240 deg)
function buildSlashArcGeometry(span = Math.PI * 1.35, segs = 28) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * span;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    // Slight cup-shaped 3D bevel makes the slash feel volumetric from top-down camera!
    const innerR = 0.42;
    const outerR = 1.0;
    const yCup = Math.sin(u * Math.PI) * 0.14;

    positions.push(sinA * innerR, -yCup * 0.4, cosA * innerR);
    uvs.push(u, 0);

    positions.push(sinA * outerR, yCup, cosA * outerR);
    uvs.push(u, 1);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Live 3D Ribbon Trail attached directly to a 3D sword's world-space hilt & tip!
export class BladeTrail3D {
  constructor(scene, maxPoints = 18, color = 0x38bdf8) {
    this.maxPoints = maxPoints;
    this.points = []; // { hilt: Vector3, tip: Vector3 }
    this.active = false;
    this.fade = 0;

    const vertCount = maxPoints * 2;
    this.posArr = new Float32Array(vertCount * 3);
    const uvArr = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < maxPoints; i++) {
      const u = i / (maxPoints - 1);
      uvArr[i * 4 + 0] = u;
      uvArr[i * 4 + 1] = 0;
      uvArr[i * 4 + 2] = u;
      uvArr[i * 4 + 3] = 1;
      if (i < maxPoints - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.posArr, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    this.geo.setIndex(indices);

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uFade: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uFade;
        void main() {
          // vUv.x: 0 = newest live blade edge, 1 = fading tail
          float along = pow(1.0 - vUv.x, 1.65);
          // vUv.y: 0 = hilt, 1 = glowing blade tip
          float tipBias = smoothstep(0.05, 0.88, vUv.y);
          float edgeHot = smoothstep(0.72, 0.98, vUv.y) * (1.0 - vUv.x * 0.7);
          float alpha = along * tipBias * uFade * 0.9;
          if (alpha < 0.01) discard;
          vec3 col = mix(uColor * 1.9, vec3(2.8, 2.9, 3.2), edgeHot);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  setColor(hex) {
    this.mat.uniforms.uColor.value.set(hex);
  }

  clear() {
    this.points.length = 0;
    this.fade = 0;
    this.mat.uniforms.uFade.value = 0;
    this.mesh.visible = false;
  }

  sample(hiltWorld, tipWorld, emit, dt) {
    if (emit) {
      this.fade = 1.0;
      this.points.unshift({ hilt: hiltWorld.clone(), tip: tipWorld.clone() });
      if (this.points.length > this.maxPoints) this.points.pop();
    } else {
      this.fade = Math.max(0, this.fade - dt * 5.2);
      if (this.points.length > 0 && this.fade > 0.01) {
        this.points.unshift({ hilt: hiltWorld.clone(), tip: tipWorld.clone() });
        if (this.points.length > this.maxPoints) this.points.pop();
      } else if (this.fade <= 0.01) {
        this.points.length = 0;
      }
    }

    if (this.points.length < 2 || this.fade <= 0.01) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    this.mat.uniforms.uFade.value = this.fade;
    const last = this.points[this.points.length - 1];
    for (let i = 0; i < this.maxPoints; i++) {
      const pt = this.points[Math.min(i, this.points.length - 1)] || last;
      const idx = i * 6;
      this.posArr[idx + 0] = pt.hilt.x;
      this.posArr[idx + 1] = pt.hilt.y;
      this.posArr[idx + 2] = pt.hilt.z;
      this.posArr[idx + 3] = pt.tip.x;
      this.posArr[idx + 4] = pt.tip.y;
      this.posArr[idx + 5] = pt.tip.z;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class VFX3D {
  constructor(scene, arena, isMobile = false) {
    this.scene = scene;
    this.arena = arena;
    this.isMobile = isMobile;

    this.slashGeo = buildSlashArcGeometry(Math.PI * 1.4, 28);
    this.ringGeo = new THREE.TorusGeometry(1, 0.055, 8, 36);
    this.ringGeo.rotateX(Math.PI / 2);
    this.domeGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    this.riftGeo = new THREE.PlaneGeometry(1, 1);
    this.scarGeo = new THREE.PlaneGeometry(1, 1);
    this.scarGeo.rotateX(-Math.PI / 2);
    this.coneGeo = new THREE.ConeGeometry(1, 1, 16, 1, true);
    this.coneGeo.rotateX(Math.PI / 2);

    this.slashes = [];
    this.rifts = [];
    this.rings = [];
    this.domes = [];
    this.bolts = [];
    this.vorpals = [];
    this.scars = [];
    this.ghosts = [];
    this.glints = [];

    // Screen-space juice synced to HUD/Camera
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowMoTimer = 0;
    this.domainDarkness = 0;
    this.domainTarget = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.time = 0;

    this._initInstancedParticles();
  }

  _initInstancedParticles() {
    // 1. Velocity-stretched HDR 3D Needle Sparks (1 draw call!)
    this.maxSparks = this.isMobile ? 140 : 220;
    const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
    sparkGeo.scale(0.45, 0.45, 3.6);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.maxSparks);
    this.sparkMesh.frustumCulled = false;
    this.sparks = [];
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1 });
      this.sparkMesh.setMatrixAt(i, zeroM);
      this.sparkMesh.setColorAt(i, white);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sparkMesh);

    // 2. Tumbling 3D Crystal Star-Shards (for Ultimate shatter & Guard Break! 1 draw call!)
    this.maxShards = this.isMobile ? 60 : 96;
    const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
    shardGeo.scale(0.55, 1.55, 0.55);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shardMesh.frustumCulled = false;
    this.shards = [];
    for (let i = 0; i < this.maxShards; i++) {
      this.shards.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0,
        life: 0, maxLife: 1, size: 1,
      });
      this.shardMesh.setMatrixAt(i, zeroM);
      this.shardMesh.setColorAt(i, white);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.shardMesh);

    this._dummy = new THREE.Object3D();
    this._lookTarget = new THREE.Vector3();
    this._tmpColor = new THREE.Color();
  }

  clear() {
    const clearGroup = (arr) => {
      for (const it of arr) {
        this.scene.remove(it.mesh);
        if (it.disposeGeo && it.mesh.geometry) it.mesh.geometry.dispose();
        if (it.disposeMat && it.mesh.material) {
          if (Array.isArray(it.mesh.material)) it.mesh.material.forEach((m) => m.dispose());
          else it.mesh.material.dispose();
        }
      }
      arr.length = 0;
    };
    clearGroup(this.slashes);
    clearGroup(this.rifts);
    clearGroup(this.rings);
    clearGroup(this.domes);
    clearGroup(this.bolts);
    clearGroup(this.vorpals);
    clearGroup(this.scars);
    clearGroup(this.ghosts);
    clearGroup(this.glints);

    for (const s of this.sparks) s.active = false;
    for (const s of this.shards) s.active = false;
    this.hitstop = 0;
    this.timeScale = 1;
    this.slowMoTimer = 0;
    this.domainDarkness = 0;
    this.domainTarget = 0;
    this.flashAlpha = 0;
  }

  triggerHitstop(sec) {
    this.hitstop = Math.max(this.hitstop, sec);
  }

  triggerSlowMo(scale, dur) {
    this.timeScale = Math.min(this.timeScale, scale);
    this.slowMoTimer = Math.max(this.slowMoTimer, dur);
  }

  triggerFlash(alpha = 0.25, color = '#ffffff') {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
    this.flashColor = color;
  }

  // Spawn Genshin-style 3D Curved Slash Arc (supports double-layer outer + hot inner!)
  addSlashArc({
    x, y = 1.1, z,
    yaw = 0,
    pitch = 0,
    roll = 0,
    radius = 2.9,
    dir = 1,
    mainColor = 0x38bdf8,
    edgeColor = 0x312e81,
    coreColor = 0xffffff,
    intensity = 1.65,
    dur = 0.28,
    doubleLayer = true,
  }) {
    const spawnOne = (rScale, rRoll, mainC, edgeC, intBoost, d) => {
      const mat = createSlashMaterial({
        mainColor: mainC,
        edgeColor: edgeC,
        coreColor,
        intensity: intBoost,
        dir,
      });
      const mesh = new THREE.Mesh(this.slashGeo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.set(pitch, yaw, rRoll);
      mesh.scale.set(radius * rScale, radius * rScale, radius * rScale);
      this.scene.add(mesh);
      this.slashes.push({ mesh, mat, life: d, maxLife: d, disposeMat: true });
    };

    spawnOne(1.0, roll, mainColor, edgeColor, intensity, dur);
    if (doubleLayer) {
      spawnOne(1.08, roll + 0.14 * dir, edgeColor, mainColor, intensity * 0.78, dur * 1.1);
    }

    if (this.arena) {
      this.arena.spawnLightFlash(x, y + 0.6, z, mainColor, 7, dur * 0.8);
    }
  }

  // 3D Starward Eclipse Spatial Dimensional Rift Plane!
  addRiftSlash({
    x, y, z,
    length = 11.5,
    width = 0.85,
    yaw = 0,
    pitch = 0,
    roll = 0,
    color = 0xc084fc,
    dur = 0.9,
    stayFrozen = true,
  }) {
    const mat = createRiftMaterial({ color });
    const mesh = new THREE.Mesh(this.riftGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(pitch, yaw, roll);
    mesh.scale.set(length, width, 1);
    this.scene.add(mesh);
    this.rifts.push({
      mesh,
      mat,
      life: dur,
      maxLife: dur,
      stayFrozen,
      shattering: false,
      color,
      disposeMat: true,
    });
  }

  shatterAllRifts() {
    for (const r of this.rifts) {
      r.stayFrozen = false;
      r.shattering = true;
      r.life = 0.34;
      r.maxLife = 0.34;
      // Explode 3D tumbling crystal shards right off the spatial crack!
      this.spawnShards(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, 7, r.color, 13);
    }
  }

  // True 3D Forked Lightning Bolt spanning two 3D points!
  addLightning(p1, p2, { color = 0xc084fc, dur = 0.24, jitter = 0.7, forks = 2, radius = 0.065 } = {}) {
    const buildChain = (a, b, j, depth) => {
      let pts = [a.clone(), b.clone()];
      let curJ = j;
      for (let d = 0; d < depth; d++) {
        const next = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
          mid.x += rand(-curJ, curJ);
          mid.y += rand(-curJ * 0.65, curJ * 0.8);
          mid.z += rand(-curJ, curJ);
          next.push(mid, pts[i + 1]);
        }
        pts = next;
        curJ *= 0.54;
      }
      return pts;
    };

    const makeTube = (pts, r, colHex, hdr) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), r, 5, false);
      const c = new THREE.Color(colHex).multiplyScalar(hdr);
      const mat = new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.scene.add(mesh);
      this.bolts.push({ mesh, mat, life: dur, maxLife: dur, disposeGeo: true, disposeMat: true });
    };

    const mainPts = buildChain(p1, p2, jitter, 3);
    makeTube(mainPts, radius * 1.45, color, 2.2);
    makeTube(mainPts, radius * 0.52, 0xffffff, 3.4);

    for (let f = 0; f < forks; f++) {
      const idx = Math.floor(rand(2, mainPts.length - 2));
      const start = mainPts[idx];
      const end = start.clone().add(new THREE.Vector3(rand(-2.2, 2.2), rand(-1.0, 1.8), rand(-2.2, 2.2)));
      const subPts = buildChain(start, end, jitter * 0.5, 2);
      makeTube(subPts, radius * 0.65, color, 2.0);
    }

    if (this.arena) {
      const mid = p1.clone().lerp(p2, 0.5);
      this.arena.spawnLightFlash(mid.x, mid.y + 0.5, mid.z, color, 18, dur);
    }
  }

  // SAO Vorpal Spiral Energy Drill Mesh!
  addVorpalLance({ x, y = 1.15, z, yaw, length = 7.2, radius = 1.15, color = 0x38bdf8, accent = 0xfde047, dur = 0.32 }) {
    const mat = createVorpalMaterial({ color, accent });
    const mesh = new THREE.Mesh(this.coneGeo, mat);
    mesh.position.set(x + Math.sin(yaw) * length * 0.5, y, z + Math.cos(yaw) * length * 0.5);
    mesh.rotation.y = yaw;
    mesh.scale.set(radius, radius, length);
    this.scene.add(mesh);
    this.vorpals.push({ mesh, mat, life: dur, maxLife: dur, yaw, disposeMat: true });
    if (this.arena) this.arena.spawnLightFlash(x, y + 0.5, z, color, 18, dur);
  }

  // 3D Shockwave Ring expanding on ground or mid-air
  addRing(x, y, z, rStart, rEnd, color = 0x38bdf8, dur = 0.36, thickness = 1.0) {
    const c = new THREE.Color(color).multiplyScalar(2.4);
    const mat = new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(rStart, thickness, rStart);
    this.scene.add(mesh);
    this.rings.push({ mesh, mat, rStart, rEnd, thickness, life: dur, maxLife: dur, disposeMat: true });
  }

  // 3D Expanding Fresnel Rim Energy Dome (crystal-clear center, glowing spherical rim!)
  addShockDome(x, y, z, rStart, rEnd, color = 0xfde047, dur = 0.42) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uAlpha: { value: 0.72 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        uniform vec3 uColor;
        uniform float uAlpha;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormalW), normalize(vViewDir))), 2.6);
          float alpha = fresnel * uAlpha;
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(uColor * 1.45, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(this.domeGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(rStart);
    this.scene.add(mesh);
    this.domes.push({ mesh, mat, rStart, rEnd, life: dur, maxLife: dur, disposeMat: true });
  }

  // Razor-Tapered 3D 4-Point Anime Diamond Star Impact Glint (zero boxy rectangles!)
  addImpactGlint(x, y, z, size = 1.6, color = 0x38bdf8, dur = 0.18) {
    const mat = createRiftMaterial({ color, core: 0xffffff });
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const p1 = new THREE.Mesh(this.riftGeo, mat);
    p1.scale.set(size * 1.65, size * 0.28, 1);
    const p2 = new THREE.Mesh(this.riftGeo, mat);
    p2.rotation.z = Math.PI * 0.5;
    p2.scale.set(size * 1.25, size * 0.24, 1);
    group.add(p1, p2);
    group.rotation.set(rand(-0.35, 0.35), rand(0, Math.PI), rand(-0.4, 0.4));
    this.scene.add(group);
    this.glints.push({ mesh: group, mat, size, life: dur, maxLife: dur, disposeMat: true });
  }

  // Glowing 3D Ground Slash Fissure burned onto the obsidian shrine deck
  addGroundScar(x, z, yaw, length = 3.8, width = 0.36, color = 0x38bdf8, dur = 3.8) {
    const mat = createRiftMaterial({ color });
    const mesh = new THREE.Mesh(this.scarGeo, mat);
    mesh.position.set(x, 0.045, z);
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.scale.set(length, 1, width);
    this.scene.add(mesh);
    this.scars.push({ mesh, mat, life: dur, maxLife: dur, disposeMat: true });
    if (this.scars.length > 22) {
      const old = this.scars.shift();
      this.scene.remove(old.mesh);
      old.mat.dispose();
    }
  }

  // Register a cloned 3D Fresnel Hologram Character Mesh for fade-out
  addGhostMesh(group, mat, dur = 0.34, startAlpha = 0.85) {
    this.scene.add(group);
    this.ghosts.push({ mesh: group, mat, life: dur, maxLife: dur, startAlpha, disposeMat: true });
  }

  spawnSparks(x, y, z, count = 14, colorHex = 0x38bdf8, speed = 11) {
    this._tmpColor.set(colorHex).multiplyScalar(2.4);
    let spawned = 0;
    for (let i = 0; i < this.maxSparks && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.active) continue;
      const a = Math.random() * Math.PI * 2;
      const elev = rand(0.15, 1.15);
      const spd = rand(speed * 0.45, speed * 1.15);
      s.active = true;
      s.x = x + rand(-0.25, 0.25);
      s.y = Math.max(0.12, y + rand(-0.2, 0.25));
      s.z = z + rand(-0.25, 0.25);
      s.vx = Math.cos(a) * Math.cos(elev) * spd;
      s.vy = Math.sin(elev) * spd + rand(1.5, 4.5);
      s.vz = Math.sin(a) * Math.cos(elev) * spd;
      s.maxLife = rand(0.24, 0.55);
      s.life = s.maxLife;
      s.size = rand(0.7, 1.45);
      this.sparkMesh.setColorAt(i, Math.random() < 0.32 ? new THREE.Color(3, 3, 3.2) : this._tmpColor);
      spawned++;
    }
    if (spawned > 0 && this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  spawnShards(x, y, z, count = 16, colorHex = 0xfde047, speed = 12) {
    this._tmpColor.set(colorHex).multiplyScalar(2.3);
    let spawned = 0;
    for (let i = 0; i < this.maxShards && spawned < count; i++) {
      const s = this.shards[i];
      if (s.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = rand(speed * 0.3, speed * 1.1);
      s.active = true;
      s.x = x + rand(-0.7, 0.7);
      s.y = Math.max(0.25, y + rand(-0.4, 0.8));
      s.z = z + rand(-0.7, 0.7);
      s.vx = Math.cos(a) * spd;
      s.vy = rand(2.5, 9.5);
      s.vz = Math.sin(a) * spd;
      s.rx = rand(0, 6.28);
      s.ry = rand(0, 6.28);
      s.rz = rand(0, 6.28);
      s.vrx = rand(-12, 12);
      s.vry = rand(-12, 12);
      s.maxLife = rand(0.45, 0.85);
      s.life = s.maxLife;
      s.size = rand(0.65, 1.45);
      this.shardMesh.setColorAt(i, Math.random() < 0.35 ? new THREE.Color(3, 3, 3.2) : this._tmpColor);
      spawned++;
    }
    if (spawned > 0 && this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
  }

  update(rawDt) {
    this.time += rawDt;
    if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - rawDt);

    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      if (this.slowMoTimer <= 0) this.timeScale = 1;
    } else {
      this.timeScale = lerp(this.timeScale, 1, Math.min(1, rawDt * 12));
    }

    this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.8);
    this.domainDarkness = lerp(this.domainDarkness, this.domainTarget, Math.min(1, rawDt * 9));

    const dt = rawDt * (this.hitstop > 0 ? 0.08 : this.timeScale);

    const tick = (arr, fn) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const it = arr[i];
        it.life -= dt;
        if (fn) fn(it, dt);
        if (it.life <= 0) {
          this.scene.remove(it.mesh);
          if (it.disposeGeo && it.mesh.geometry) it.mesh.geometry.dispose();
          if (it.disposeMat && it.mat) it.mat.dispose();
          arr.splice(i, 1);
        }
      }
    };

    tick(this.slashes, (s) => {
      s.mat.uniforms.uProgress.value = clamp(1 - s.life / s.maxLife, 0, 1);
    });

    tick(this.rifts, (r) => {
      if (r.stayFrozen && r.life < 0.45) r.life = 0.45;
      const u = clamp(r.life / r.maxLife, 0, 1);
      r.mat.uniforms.uLife.value = u;
      r.mat.uniforms.uTime.value = this.time;
      if (r.shattering) r.mat.uniforms.uShatter.value = 1 - u;
    });

    tick(this.rings, (r) => {
      const t = 1 - r.life / r.maxLife;
      const rad = lerp(r.rStart, r.rEnd, easeOutExpo(t));
      r.mesh.scale.set(rad, r.thickness * (1 - t * 0.7), rad);
      r.mat.opacity = (1 - t) * 0.95;
    });

    tick(this.domes, (d) => {
      const t = 1 - d.life / d.maxLife;
      const rad = lerp(d.rStart, d.rEnd, easeOutExpo(t));
      d.mesh.scale.setScalar(rad);
      d.mat.uniforms.uAlpha.value = (1 - t) * 0.78;
    });

    tick(this.bolts, (b) => {
      b.mat.opacity = clamp(b.life / b.maxLife, 0, 1);
    });

    tick(this.vorpals, (v) => {
      v.mat.uniforms.uTime.value = this.time;
      v.mat.uniforms.uLife.value = clamp(v.life / v.maxLife, 0, 1);
      v.mesh.rotation.z += dt * 18;
    });

    tick(this.scars, (sc) => {
      const u = clamp(sc.life / sc.maxLife, 0, 1);
      sc.mat.uniforms.uLife.value = u * 0.85;
      sc.mat.uniforms.uTime.value = this.time * 0.35;
    });

    tick(this.ghosts, (g) => {
      const u = clamp(g.life / g.maxLife, 0, 1);
      g.mat.uniforms.uAlpha.value = u * u * g.startAlpha;
    });

    tick(this.glints, (gl) => {
      const u = clamp(gl.life / gl.maxLife, 0, 1);
      const pop = 0.55 + 0.75 * easeOutExpo(1 - u);
      gl.mesh.scale.setScalar(pop);
      gl.mat.uniforms.uLife.value = u;
      gl.mat.uniforms.uTime.value = this.time;
    });

    // Update Instanced 3D Sparks
    for (let i = 0; i < this.maxSparks; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 26 * dt;
      if (s.y < 0.06) {
        s.y = 0.06;
        s.vy = Math.abs(s.vy) * 0.45;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }
      const u = s.life / s.maxLife;
      this._dummy.position.set(s.x, s.y, s.z);
      this._lookTarget.set(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      this._dummy.lookAt(this._lookTarget);
      const spdScale = clamp(Math.hypot(s.vx, s.vy, s.vz) * 0.12, 0.5, 2.2);
      this._dummy.scale.set(s.size * u, s.size * u, s.size * u * spdScale);
      this._dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    // Update Instanced 3D Crystal Shards
    for (let i = 0; i < this.maxShards; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 22 * dt;
      if (s.y < 0.1) {
        s.y = 0.1;
        s.vy = Math.abs(s.vy) * 0.5;
        s.vx *= 0.75;
        s.vz *= 0.75;
      }
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      const u = s.life / s.maxLife;
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(s.rx, s.ry, s.rz);
      this._dummy.scale.setScalar(s.size * Math.min(1, u * 1.8));
      this._dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }
}
