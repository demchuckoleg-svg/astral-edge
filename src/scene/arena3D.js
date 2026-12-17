// True 3D Floating Octagonal Sky-Shrine Arena + Dynamic Combat Lighting + Cosmic Domain Dome
import * as THREE from 'three';
import { ARENA_RADIUS, rand } from '../core/math.js';

export class Arena3D {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.pillars = [];
    this.crystals = [];
    this.rimMaterials = [];
    this.enraged = false;

    this._buildLighting();
    this._buildPlatform();
    this._buildPillars();
    this._buildCosmicDomeAndStars();
    this._buildCombatLights();
  }

  _buildLighting() {
    // Cool moonlit ambient + angled key light + dramatic cyan rim fill
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x16122b, 0.95);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    this.dirLight.position.set(14, 24, 10);
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 0.7);
    rimLight.position.set(-16, 10, -14);
    this.scene.add(rimLight);
  }

  _buildPlatform() {
    const outerR = (ARENA_RADIUS + 0.85) / Math.cos(Math.PI / 8);

    // 1. Main Beveled Octagonal Floating Shrine Slab
    const slabGeo = new THREE.CylinderGeometry(outerR, outerR * 0.92, 2.2, 8);
    slabGeo.rotateY(Math.PI / 8);
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x182035,
      roughness: 0.55,
      metalness: 0.35,
      flatShading: true,
    });
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.y = -1.1;
    this.group.add(slab);

    // Lower floating rocky foundation spire beneath the slab (reads awesome in 3D!)
    const underGeo = new THREE.CylinderGeometry(outerR * 0.86, outerR * 0.22, 6.2, 8);
    underGeo.rotateY(Math.PI / 8);
    const underMat = new THREE.MeshStandardMaterial({
      color: 0x0d1221,
      roughness: 0.75,
      metalness: 0.25,
      flatShading: true,
    });
    const under = new THREE.Mesh(underGeo, underMat);
    under.position.y = -5.3;
    this.group.add(under);

    // 2. Smooth Stylized Shrine Deck with Procedural Crisp Geometric Rune Inlay Shader!
    this.floorUniforms = {
      uTime: { value: 0 },
      uEnraged: { value: 0 },
      uDomain: { value: 0 },
    };
    const deckGeo = new THREE.CircleGeometry(outerR * 0.97, 8);
    deckGeo.rotateX(-Math.PI / 2);
    deckGeo.rotateY(Math.PI / 8);
    const deckMat = new THREE.ShaderMaterial({
      uniforms: this.floorUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uEnraged;
        uniform float uDomain;

        void main() {
          vec2 p = vWorldPos.xz;
          float r = length(p);
          float ang = atan(p.y, p.x);

          // True linear-space deep midnight obsidian slate (renders rich & high-contrast after sRGB OutputPass!)
          vec3 colCalm = mix(vec3(0.018, 0.026, 0.058), vec3(0.008, 0.011, 0.025), clamp(r / 15.0, 0.0, 1.0));
          vec3 colRage = mix(vec3(0.036, 0.012, 0.028), vec3(0.012, 0.006, 0.015), clamp(r / 15.0, 0.0, 1.0));
          vec3 base = mix(colCalm, colRage, uEnraged);

          // Crisp inlaid arcane concentric rings & star compass lines
          float ring1 = smoothstep(0.08, 0.018, abs(r - 3.2));
          float ring2 = smoothstep(0.065, 0.015, abs(r - 7.4));
          float ring3 = smoothstep(0.075, 0.018, abs(r - 11.8));

          float radLine = smoothstep(0.016, 0.004, abs(sin(ang * 4.0))) * smoothstep(2.8, 3.4, r);
          float notches = smoothstep(0.16, 0.04, abs(r - 3.65)) * step(0.45, sin(ang * 16.0 + uTime * 0.7));

          vec3 accent = mix(vec3(0.08, 0.42, 0.65), vec3(0.75, 0.12, 0.24), uEnraged);
          float pulse = 0.75 + 0.25 * sin(uTime * 2.2);

          base += accent * (ring1 * 0.45 * pulse + ring2 * 0.22 + ring3 * 0.28 + radLine * 0.12 + notches * 0.35);

          // Deep cosmic night domain darkening during Starward Eclipse!
          base = mix(base, vec3(0.004, 0.003, 0.016), uDomain * 0.85);
          gl_FragColor = vec4(base, 1.0);
        }
      `,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.01;
    this.group.add(deck);

    // 3. Sleek Jeweled Octagon Rim Trim (crisp accent without bloom blowout!)
    const rimGeo = new THREE.RingGeometry(outerR * 0.972, outerR * 0.998, 8);
    rimGeo.rotateX(-Math.PI / 2);
    rimGeo.rotateY(Math.PI / 8);
    this.rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.68, 0.95) });
    const rim = new THREE.Mesh(rimGeo, this.rimMat);
    rim.position.y = 0.03;
    this.group.add(rim);
  }

  _buildPillars() {
    const cornerR = (ARENA_RADIUS + 0.55) / Math.cos(Math.PI / 8);
    const pillarGeo = new THREE.CylinderGeometry(0.34, 0.56, 3.4, 6);
    const baseGeo = new THREE.CylinderGeometry(0.7, 0.82, 0.45, 6);
    const crystalGeo = new THREE.OctahedronGeometry(0.42, 0);
    const ringGeo = new THREE.TorusGeometry(0.62, 0.035, 6, 18);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x1e2942,
      roughness: 0.45,
      metalness: 0.4,
      flatShading: true,
    });
    this.crystalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.95, 1.25) });
    this.haloRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.18, 0.58, 0.88) });

    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      const px = Math.cos(a) * cornerR;
      const pz = Math.sin(a) * cornerR;

      const g = new THREE.Group();
      g.position.set(px, 0, pz);

      const pMesh = new THREE.Mesh(pillarGeo, stoneMat);
      pMesh.position.y = 1.7;
      g.add(pMesh);

      const bMesh = new THREE.Mesh(baseGeo, stoneMat);
      bMesh.position.y = 0.22;
      g.add(bMesh);

      const crys = new THREE.Mesh(crystalGeo, this.crystalMat);
      crys.position.y = 4.25;
      crys.scale.set(0.85, 1.45, 0.85);
      g.add(crys);

      const ring = new THREE.Mesh(ringGeo, this.haloRingMat);
      ring.position.y = 4.25;
      ring.rotation.x = Math.PI * 0.45;
      g.add(ring);

      this.group.add(g);
      this.crystals.push({ mesh: crys, ring, phase: i * 0.8 });
    }
  }

  _buildCosmicDomeAndStars() {
    // Distant twinkling 3D starfield surrounding the floating sky-shrine
    const starCount = 260;
    const pos = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0x93c5fd),
      new THREE.Color(0xe0f2fe),
      new THREE.Color(0xfde68a),
      new THREE.Color(0xd8b4fe),
    ];
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(rand(-0.55, 0.92));
      const rad = rand(36, 75);
      pos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = rad * Math.cos(phi) - 6;
      pos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      const c = palette[i % palette.length];
      colors[i * 3] = c.r * 1.4;
      colors[i * 3 + 1] = c.g * 1.4;
      colors[i * 3 + 2] = c.b * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.55,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);

    // Rising ambient void embers around the platform rim (1 instanced draw call!)
    const emberCount = 54;
    const eGeo = new THREE.OctahedronGeometry(0.11, 0);
    const eMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.8, 2.2) });
    this.emberMesh = new THREE.InstancedMesh(eGeo, eMat, emberCount);
    this.emberData = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = rand(ARENA_RADIUS * 0.92, ARENA_RADIUS * 1.45);
      this.emberData.push({
        x: Math.cos(a) * rad,
        y: rand(-7, 9),
        z: Math.sin(a) * rad,
        vy: rand(1.1, 2.5),
        phase: rand(0, Math.PI * 2),
        scale: rand(0.6, 1.4),
      });
    }
    this.scene.add(this.emberMesh);
  }

  _buildCombatLights() {
    // Pooled real-time dynamic 3D PointLights so every slash & lightning flash illuminates the 3D arena!
    this.flashLights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0x38bdf8, 0, 18, 1.6);
      l.position.set(0, 3, 0);
      this.scene.add(l);
      this.flashLights.push({ light: l, life: 0, maxLife: 0.25, peak: 0 });
    }
  }

  spawnLightFlash(x, y, z, color, intensity = 16, dur = 0.24) {
    // Pick the dimmest slot
    let slot = this.flashLights[0];
    for (const s of this.flashLights) {
      if (s.life < slot.life) slot = s;
    }
    slot.light.color.set(color);
    slot.light.position.set(x, Math.max(0.8, y), z);
    slot.light.intensity = intensity;
    slot.peak = intensity;
    slot.life = dur;
    slot.maxLife = dur;
  }

  update(dt, time, bossEnraged, domainDarkness) {
    this.floorUniforms.uTime.value = time;
    this.floorUniforms.uEnraged.value += ((bossEnraged ? 1 : 0) - this.floorUniforms.uEnraged.value) * Math.min(1, dt * 4);
    this.floorUniforms.uDomain.value = domainDarkness;

    // Tint rim & crystals smoothly when Aurelius enters Phase II!
    const targetRim = bossEnraged ? new THREE.Color(1.05, 0.2, 0.36) : new THREE.Color(0.16, 0.68, 0.95);
    this.rimMat.color.lerp(targetRim, Math.min(1, dt * 5));
    this.crystalMat.color.lerp(targetRim.clone().multiplyScalar(1.3), Math.min(1, dt * 5));

    // Animate levitating pillar crystals
    for (const c of this.crystals) {
      c.mesh.position.y = 4.2 + Math.sin(time * 2.4 + c.phase) * 0.25;
      c.mesh.rotation.y = time * 1.1 + c.phase;
      c.ring.rotation.z = time * 1.6 + c.phase;
    }

    // Slow cosmic rotation
    this.stars.rotation.y = time * 0.015;

    // Update rising instanced embers
    for (let i = 0; i < this.emberData.length; i++) {
      const e = this.emberData[i];
      e.y += e.vy * dt;
      e.phase += dt * 1.8;
      if (e.y > 10) e.y = -7;
      this._dummy.position.set(e.x + Math.cos(e.phase) * 0.4, e.y, e.z + Math.sin(e.phase) * 0.4);
      const fade = 1 - Math.abs(e.y - 1.5) / 9.0;
      const sc = Math.max(0.01, e.scale * fade);
      this._dummy.scale.setScalar(sc);
      this._dummy.rotation.set(e.phase, e.phase * 0.7, 0);
      this._dummy.updateMatrix();
      this.emberMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.emberMesh.instanceMatrix.needsUpdate = true;

    // Tick dynamic combat point lights
    for (const fl of this.flashLights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - dt);
        fl.light.intensity = fl.peak * (fl.life / fl.maxLife);
      }
    }
  }
}
