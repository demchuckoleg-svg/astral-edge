// Astral Edge 3D — Main Three.js Engine, Half-Res Mobile-Optimized Unreal Bloom, Dynamic Action Camera & Crisp 2D FX Overlay
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import './styles3D.css';
import { Arena3D } from './scene/arena3D.js';
import { VFX3D } from './vfx/vfx3D.js';
import { Swordsman3D } from './entities/swordsman3D.js';
import { Skills3D } from './entities/skills3D.js';
import { Boss3D } from './entities/boss3D.js';
import { Controls3D } from './ui/controls3D.js';
import { GameLoopUI } from './ui/loop3D.js';
import { audio } from './core/audio.js';
import { clamp, easeOutBack, easeOutExpo, lerp, rand } from './core/math.js';

const RING_CIRC = 182.2;

class AstralEdge3D {
  constructor() {
    this.glCanvas = document.getElementById('gl-canvas');
    this.fxCanvas = document.getElementById('fx-canvas');
    this.fxCtx = this.fxCanvas.getContext('2d');

    this.isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
    this.liteMode = false; // Automatically optimizes bloom & DPR on phones; toggleable in Pause!

    this.vw = window.innerWidth;
    this.vh = window.innerHeight;

    // 1. Three.js WebGL Renderer (ACES Filmic Tone Mapping + Mobile GPU Tuned!)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.glCanvas,
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x04060e, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x04060e, 0.011);

    // 2. Dynamic 3D Action-RPG Perspective Camera (heroic close 2.5D framing!)
    this.baseFov = this.vw < this.vh ? 48 : 39;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, this.vw / this.vh, 0.5, 160);
    this.camTarget = new THREE.Vector3(0, 1.0, 1.0);
    this.camPos = new THREE.Vector3(0, 12.6, 12.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.camShake = 0;
    this.fovOffset = 0;
    this.fovResetTimer = 0;

    // 3. Post-Processing: Crisp Jeweled Selective Unreal Bloom (zero milky whiteout!)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const bloomScale = this.isMobile ? 0.35 : 0.5;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, this.vw * bloomScale), Math.max(64, this.vh * bloomScale)),
      0.34,  // Tight jeweled bloom glow
      0.26,  // Crisp halo radius (never washes out screen!)
      1.12   // High HDR threshold so ONLY glowing blade cores & sparks bloom!
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 4. Core 3D World, Shaders, Entities & Controls
    this.arena = new Arena3D(this.scene);
    this.vfx = new VFX3D(this.scene, this.arena, this.isMobile);
    this.player = new Swordsman3D(this.scene);
    this.skills = new Skills3D(this.scene);
    this.boss = new Boss3D(this.scene);
    this.controls = new Controls3D(this.glCanvas, this);

    // 5. Crisp 2D Projected Overlay (Floating Damage Numbers + Slanted Anime Cut-In + Sakuga Impact Frame)
    this.floatTexts = [];
    this.cutIn = null;
    this.cutsceneCam = null;
    this.impactFrameTimer = 0;
    this.impactFrameMax = 0.11;
    this.cinematicActive = false;
    this._projVec = new THREE.Vector3();

    this.hudEl = document.getElementById('hud');
    this.lbTop = document.getElementById('letterbox-top');
    this.lbBot = document.getElementById('letterbox-bot');

    // Match State
    this.time = 0;
    this.running = false;
    this.manualCapture = false;
    this.combo = 0;
    this.comboDecay = 0;
    this.bossHpLag = this.boss.hp;
    this.stats = { fightTime: 0, maxCombo: 0, perfectDodges: 0, totalDamage: 0 };

    // HUD Cache
    this.el = {
      bossName: document.getElementById('boss-name'),
      bossPip: document.getElementById('boss-phase-pip'),
      bossHp: document.getElementById('boss-hp-fill'),
      bossLag: document.getElementById('boss-hp-lag'),
      bossStagger: document.getElementById('boss-stagger-fill'),
      playerHp: document.getElementById('player-hp-fill'),
      buffIcons: document.getElementById('buff-icons'),
      comboBox: document.getElementById('combo-box'),
      comboRank: document.getElementById('combo-rank'),
      comboNum: document.getElementById('combo-num'),
      s1Btn: document.getElementById('btn-s1'),
      s2Btn: document.getElementById('btn-s2'),
      s3Btn: document.getElementById('btn-s3'),
      dashBtn: document.getElementById('btn-dash'),
      s1Ring: document.getElementById('ring-s1'),
      s2Ring: document.getElementById('ring-s2'),
      s3Ring: document.getElementById('ring-s3'),
      dashRing: document.getElementById('ring-dash'),
      s1Cd: document.getElementById('cd-s1'),
      s2Cd: document.getElementById('cd-s2'),
      s3Cd: document.getElementById('cd-s3'),
      dashCd: document.getElementById('cd-dash'),
      icoOn: document.getElementById('ico-sound-on'),
      icoOff: document.getElementById('ico-sound-off'),
    };

    document.getElementById('btn-mute')?.addEventListener('click', () => {
      audio.unlock();
      const muted = audio.toggleMute();
      if (this.el.icoOn) this.el.icoOn.style.display = muted ? 'none' : '';
      if (this.el.icoOff) this.el.icoOff.style.display = muted ? '' : 'none';
    });

    this.loopUI = new GameLoopUI(this);
    this._applySize();
    window.addEventListener('resize', () => this._applySize());

    // Pre-compile all 3D shaders on boot so the very first slash never hitches on phones!
    this.renderer.compile(this.scene, this.camera);

    this._lastTs = performance.now();
    requestAnimationFrame((ts) => this._tick(ts));
  }

  setCinematicMode(on) {
    this.cinematicActive = on;
    this.hudEl?.classList.toggle('cinematic', on);
    this.lbTop?.classList.toggle('show', on);
    this.lbBot?.classList.toggle('show', on);
  }

  setCutsceneCamera(cfg) {
    this.cutsceneCam = cfg;
  }

  triggerImpactFrame(dur = 0.11) {
    this.impactFrameTimer = dur;
    this.impactFrameMax = dur;
  }

  toggleQuality() {
    this.liteMode = !this.liteMode;
    this._applySize();
    return this.liteMode;
  }

  togglePause() {
    if (this.running && !this.cinematicActive) this.loopUI.showPause();
  }

  _applySize() {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    const isPortrait = this.vh > this.vw;
    this.baseFov = isPortrait ? 48 : 39;

    const maxDpr = this.liteMode ? 1.0 : this.isMobile ? 1.35 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.vw, this.vh, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.vw, this.vh);

    const bloomScale = this.isMobile ? 0.35 : 0.5;
    this.bloomPass.resolution.set(Math.max(64, this.vw * bloomScale), Math.max(64, this.vh * bloomScale));

    this.camera.aspect = this.vw / this.vh;
    this.camera.fov = this.baseFov + this.fovOffset;
    this.camera.updateProjectionMatrix();

    const fxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.fxCanvas.width = Math.floor(this.vw * fxDpr);
    this.fxCanvas.height = Math.floor(this.vh * fxDpr);
    this.fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
  }

  kickCamera(amount = 0.5) {
    this.camShake = Math.max(this.camShake, amount);
  }

  fovPunch(deltaDeg, dur = 0.25) {
    this.fovOffset = deltaDeg;
    this.fovResetTimer = dur;
  }

  triggerCutIn(title, sub, color = '#38bdf8') {
    this.cutIn = { title, sub, color, timer: 0.9, maxTimer: 0.9 };
  }

  spawnFloatingText(wx, wy, wz, text, color = '#f8fafc', scale = 1.0) {
    this.floatTexts.push({
      wx: wx + rand(-0.45, 0.45),
      wy: wy + rand(0, 0.4),
      wz: wz + rand(-0.45, 0.45),
      vy: 2.8 * scale,
      text: String(text),
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  onAction(act) {
    if (!this.running) return;
    if (act === 'attack') this.player.tryAttack(this.controls, this.boss, this);
    else if (act === 'dash') this.player.tryDash(this.controls, this);
    else if (act === 'skill1') this.skills.triggerSkill1(this.player, this.controls, this.boss, this);
    else if (act === 'skill2') this.skills.triggerSkill2(this.player, this.controls, this.boss, this);
    else if (act === 'skill3') this.skills.triggerSkill3(this.player, this.controls, this.boss, this);
  }

  applyDamageToBoss(rawDmg, opts = {}) {
    if (!this.boss.alive) return;
    const dealt = this.boss.takeDamage(rawDmg, opts, this);
    if (dealt <= 0) return;

    this.stats.totalDamage += dealt;
    this.combo++;
    this.comboDecay = 3.8;
    if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;

    if (!opts.noUltGain) {
      this.player.ultEnergy = Math.min(this.player.maxUlt, this.player.ultEnergy + (opts.heavy ? 5.5 : 3.2));
    }

    const hx = this.boss.x + rand(-0.7, 0.7);
    const hy = this.boss.y + rand(1.1, 2.5);
    const hz = this.boss.z + rand(-0.7, 0.7);

    if (!opts.silent) audio.hit(opts.crit, 0.92 + Math.min(0.45, this.combo * 0.015));
    if (opts.hitstop) this.vfx.triggerHitstop(opts.hitstop);
    if (opts.heavy || opts.crit) this.kickCamera(opts.heavy ? 0.5 : 0.25);

    this.vfx.addImpactGlint(hx, hy, hz, opts.heavy ? 2.5 : opts.crit ? 1.9 : 1.3, opts.color || 0x38bdf8, 0.16);
    this.vfx.spawnSparks(hx, hy, hz, opts.heavy ? 18 : 9, opts.color || 0x38bdf8, opts.heavy ? 14 : 10);

    const colHex = opts.crit ? '#fde047' : opts.color ? `#${opts.color.toString(16).padStart(6, '0')}` : '#f8fafc';
    this.spawnFloatingText(hx, hy + 0.5, hz, Math.round(dealt), colHex, opts.heavy ? 1.45 : opts.crit ? 1.25 : 1.0);
  }

  resetCombo() {
    this.combo = 0;
    this.comboDecay = 0;
  }

  _getComboRank() {
    if (this.combo >= 45) return { letter: 'SSS', color: '#fde047' };
    if (this.combo >= 30) return { letter: 'SS', color: '#fb7185' };
    if (this.combo >= 20) return { letter: 'S', color: '#c084fc' };
    if (this.combo >= 12) return { letter: 'A', color: '#38bdf8' };
    if (this.combo >= 6) return { letter: 'B', color: '#34d399' };
    return { letter: 'C', color: '#cbd5e1' };
  }

  _tick(ts) {
    const rawDt = Math.min(0.05, (ts - this._lastTs) / 1000);
    this._lastTs = ts;
    if (!this.manualCapture) {
      this.update(rawDt);
      this.render();
    }
    requestAnimationFrame((t) => this._tick(t));
  }

  stepCapture(dt = 1 / 20) {
    for (let i = 0; i < 2; i++) this.update(dt / 2);
    this.render();
  }

  update(rawDt) {
    this.time += rawDt;
    this.vfx.update(rawDt);
    this.arena.update(rawDt, this.time, this.boss.enraged, this.vfx.domainDarkness);

    if (this.impactFrameTimer > 0) this.impactFrameTimer = Math.max(0, this.impactFrameTimer - rawDt);

    if (this.cutIn) {
      this.cutIn.timer -= rawDt;
      if (this.cutIn.timer <= 0) this.cutIn = null;
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const f = this.floatTexts[i];
      f.life -= rawDt;
      f.wy += f.vy * rawDt;
      f.vy *= Math.pow(0.08, rawDt);
      if (f.life <= 0) this.floatTexts.splice(i, 1);
    }

    const simDt = !this.running ? 0 : this.vfx.hitstop > 0 ? 0 : rawDt * this.vfx.timeScale;
    if (this.running) {
      this.stats.fightTime += simDt;
      this.controls.update();
      this.player.update(simDt, this.controls, this.boss, this, this.skills);
      // Pause Boss AI during Genshin-style Ult Cutscene Close-Up (authentic Burst time-freeze!)
      const freezeBoss = this.player.state === 'skill3' && (this.player.skillData?.phase === 'closeup' || this.player.skillData?.phase === 'draw');
      this.boss.update(freezeBoss ? 0 : simDt, this.player, this);

      if (this.player.hp <= 0 && this.running && this.onPlayerDefeated) {
        this.setCinematicMode(false);
        this.setCutsceneCamera(null);
        this.onPlayerDefeated();
      }
      if (this.comboDecay > 0) {
        this.comboDecay -= simDt;
        if (this.comboDecay <= 0) this.combo = 0;
      }
    } else {
      this.boss.update(rawDt * 0.6, this.player, this);
      this.player._updateSkeletalPose(rawDt, 0);
    }

    // === CAMERA CONTROLLER: Genshin 3D Cutscene Rig OR Heroic Top-Down Action Camera ===
    let sx = 0;
    let sy = 0;
    if (this.camShake > 0.02) {
      sx = rand(-this.camShake, this.camShake);
      sy = rand(-this.camShake, this.camShake);
      this.camShake *= Math.pow(0.002, rawDt);
    } else {
      this.camShake = 0;
    }

    if (this.cutsceneCam) {
      const c = this.cutsceneCam;
      this.camPos.lerp(c.pos, Math.min(1, rawDt * 18));
      this.camTarget.lerp(c.look, Math.min(1, rawDt * 18));
      this.camera.position.set(this.camPos.x + sx * 0.4, this.camPos.y + sy * 0.4, this.camPos.z);
      this.camera.lookAt(this.camTarget);
      this.camera.rotateZ(c.roll || 0);
      if (Math.abs(this.camera.fov - c.fov) > 0.05) {
        this.camera.fov = lerp(this.camera.fov, c.fov, Math.min(1, rawDt * 14));
        this.camera.updateProjectionMatrix();
      }
    } else {
      const fx = this.boss.alive ? lerp(this.player.x, this.boss.x, 0.4) : this.player.x;
      const fz = this.boss.alive ? lerp(this.player.z, this.boss.z, 0.4) : this.player.z;

      this.camTarget.x = lerp(this.camTarget.x, fx, Math.min(1, rawDt * 7.5));
      this.camTarget.y = lerp(this.camTarget.y, 1.0, Math.min(1, rawDt * 7.5));
      this.camTarget.z = lerp(this.camTarget.z, fz, Math.min(1, rawDt * 7.5));

      const isPortrait = this.vh > this.vw;
      const distY = isPortrait ? 16.0 : 12.6;
      const distZ = isPortrait ? 13.6 : 11.8;

      this.camPos.x = lerp(this.camPos.x, this.camTarget.x, Math.min(1, rawDt * 7.5));
      this.camPos.y = lerp(this.camPos.y, distY, Math.min(1, rawDt * 7.5));
      this.camPos.z = lerp(this.camPos.z, this.camTarget.z + distZ, Math.min(1, rawDt * 7.5));

      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
      this.camera.lookAt(this.camTarget);

      if (this.fovResetTimer > 0) {
        this.fovResetTimer -= rawDt;
        if (this.fovResetTimer <= 0) this.fovOffset = 0;
      }
      const targetFov = this.baseFov + this.fovOffset;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = lerp(this.camera.fov, targetFov, Math.min(1, rawDt * 10));
        this.camera.updateProjectionMatrix();
      }
    }

    this.bossHpLag = lerp(this.bossHpLag, this.boss.hp, Math.min(1, rawDt * 6));
    this._syncHud();
  }

  _syncHud() {
    const e = this.el;
    if (e.bossName) e.bossName.textContent = this.boss.name;
    if (e.bossHp) e.bossHp.style.width = `${(this.boss.hp / this.boss.maxHp) * 100}%`;
    if (e.bossLag) e.bossLag.style.width = `${(this.bossHpLag / this.boss.maxHp) * 100}%`;
    if (e.bossStagger) {
      const pct = this.boss.brokenTimer > 0 ? (this.boss.brokenTimer / 4.2) * 100 : (this.boss.stagger / this.boss.maxStagger) * 100;
      e.bossStagger.style.width = `${pct}%`;
      e.bossStagger.classList.toggle('broken', this.boss.brokenTimer > 0);
    }
    if (e.bossPip) {
      e.bossPip.classList.toggle('enraged', this.boss.enraged);
      e.bossPip.classList.toggle('broken', this.boss.brokenTimer > 0);
    }
    if (e.playerHp) e.playerHp.style.width = `${(this.player.hp / this.player.maxHp) * 100}%`;

    if (e.comboBox) {
      e.comboBox.classList.toggle('visible', this.combo > 1);
      if (this.combo > 1) {
        const r = this._getComboRank();
        e.comboRank.textContent = r.letter;
        e.comboRank.style.color = r.color;
        e.comboNum.textContent = `${this.combo} HIT`;
      }
    }

    if (e.buffIcons) {
      let html = '';
      if (this.player.electroInfuse > 0) {
        html += `<span class="buff-chip electro"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 10-12h-7z"/></svg>${this.player.electroInfuse.toFixed(1)}s</span>`;
      }
      if (this.player.perfectDodgeBuff > 0) {
        html += `<span class="buff-chip dodge"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></svg>COUNTER</span>`;
      }
      if (e.buffIcons.innerHTML !== html) e.buffIcons.innerHTML = html;
    }

    const syncRing = (btn, ringEl, cdEl, cd, maxCd) => {
      if (!btn || !ringEl || !cdEl) return;
      if (cd > 0.05) {
        const ratio = clamp(1 - cd / Math.max(0.01, maxCd), 0, 1);
        ringEl.style.strokeDashoffset = `${RING_CIRC * (1 - ratio)}`;
        cdEl.textContent = cd.toFixed(1);
        cdEl.classList.add('show');
        btn.classList.add('cooling');
      } else {
        ringEl.style.strokeDashoffset = '0';
        cdEl.textContent = '';
        cdEl.classList.remove('show');
        btn.classList.remove('cooling');
      }
    };

    syncRing(e.dashBtn, e.dashRing, e.dashCd, this.player.dashCd, 0.62 * this.player.cdrMult);
    syncRing(e.s1Btn, e.s1Ring, e.s1Cd, this.player.stiletto ? 0 : this.player.skill1Cd, this.player.skill1MaxCd * this.player.cdrMult);
    if (e.s1Btn) e.s1Btn.classList.toggle('recast', !!this.player.stiletto);

    syncRing(e.s2Btn, e.s2Ring, e.s2Cd, this.player.skill2Cd, this.player.skill2MaxCd * this.player.cdrMult);

    const ultReady = this.player.ultEnergy >= this.player.maxUlt && this.player.skill3Cd <= 0;
    if (this.player.skill3Cd > 0.05) {
      syncRing(e.s3Btn, e.s3Ring, e.s3Cd, this.player.skill3Cd, this.player.skill3MaxCd * this.player.cdrMult);
      e.s3Btn?.classList.remove('ult-ready', 'ult-charging');
    } else {
      e.s3Cd?.classList.remove('show');
      e.s3Btn?.classList.remove('cooling');
      const chargeRatio = clamp(this.player.ultEnergy / this.player.maxUlt, 0, 1);
      if (e.s3Ring) e.s3Ring.style.strokeDashoffset = `${RING_CIRC * (1 - chargeRatio)}`;
      e.s3Btn?.classList.toggle('ult-ready', ultReady);
      e.s3Btn?.classList.toggle('ult-charging', !ultReady);
    }
  }

  render() {
    if (this.liteMode) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    const ctx = this.fxCtx;
    ctx.clearRect(0, 0, this.vw, this.vh);

    // === ARLECCHINO / RAIDEN SHOGUN HIGH-CONTRAST SAKUGA IMPACT FRAME! ===
    if (this.impactFrameTimer > 0) {
      const u = this.impactFrameTimer / this.impactFrameMax;
      const cx = this.vw * 0.5;
      const cy = this.vh * 0.5;
      ctx.save();
      // Stark dark-ink anime contrast wash with violet/white reality-splitting lightning crack!
      ctx.fillStyle = u > 0.55 ? 'rgba(6, 4, 18, 0.86)' : 'rgba(248, 250, 255, 0.82)';
      ctx.fillRect(0, 0, this.vw, this.vh);

      // Dramatic radial sakuga impact spikes converging on center
      ctx.strokeStyle = u > 0.55 ? '#ffffff' : '#0b071c';
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + 0.12;
        const rIn = Math.min(this.vw, this.vh) * (0.14 + (i % 3) * 0.08);
        const rOut = Math.hypot(cx, cy) * 1.1;
        ctx.lineWidth = i % 2 === 0 ? 4.5 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.stroke();
      }

      // Colossal Diagonal Reality-Splitting Slash tearing across the whole viewport!
      ctx.strokeStyle = u > 0.55 ? '#c084fc' : '#6d28d9';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-40, this.vh * 0.82);
      ctx.lineTo(this.vw + 40, this.vh * 0.18);
      ctx.stroke();

      ctx.strokeStyle = u > 0.55 ? '#ffffff' : '#05030e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-40, this.vh * 0.82);
      ctx.lineTo(this.vw + 40, this.vh * 0.18);
      ctx.stroke();

      // Blinding 4-point Eclipse Star at exact center
      ctx.fillStyle = u > 0.55 ? '#fde047' : '#09051a';
      const r = Math.min(this.vw, this.vh) * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.12, cy - r * 0.12);
      ctx.lineTo(cx + r * 1.4, cy);
      ctx.lineTo(cx + r * 0.12, cy + r * 0.12);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.12, cy + r * 0.12);
      ctx.lineTo(cx - r * 1.4, cy);
      ctx.lineTo(cx - r * 0.12, cy - r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (this.vfx.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.vfx.flashAlpha;
      ctx.fillStyle = this.vfx.flashColor;
      ctx.fillRect(0, 0, this.vw, this.vh);
      ctx.restore();
    }

    for (const f of this.floatTexts) {
      this._projVec.set(f.wx, f.wy, f.wz).project(this.camera);
      if (this._projVec.z > 1) continue;
      const sx = (this._projVec.x * 0.5 + 0.5) * this.vw;
      const sy = (-this._projVec.y * 0.5 + 0.5) * this.vh;
      const age = 1 - f.life / f.maxLife;
      const pop = age < 0.14 ? easeOutBack(age / 0.14) : 1;
      const alpha = age > 0.72 ? 1 - (age - 0.72) / 0.28 : 1;
      const sz = Math.round(20 * f.scale * pop);

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.font = `900 ${sz}px "Rajdhani", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, sz * 0.22);
      ctx.strokeStyle = 'rgba(5, 8, 20, 0.92)';
      ctx.strokeText(f.text, sx, sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, sy);
      ctx.restore();
    }

    if (this.cutIn) {
      const c = this.cutIn;
      const prog = 1 - c.timer / c.maxTimer;
      const inT = easeOutExpo(Math.min(1, prog * 5));
      const outT = prog > 0.72 ? 1 - (prog - 0.72) / 0.28 : 1;
      const y = this.vh * 0.22;
      const h = Math.min(54, this.vh * 0.095);

      ctx.save();
      ctx.globalAlpha = outT;
      ctx.translate(this.vw * 0.5, y);
      ctx.rotate(-0.04);

      ctx.fillStyle = 'rgba(6, 9, 20, 0.84)';
      ctx.fillRect(-this.vw * 0.7, -h * 0.5, this.vw * 1.4, h);
      ctx.fillStyle = c.color;
      ctx.fillRect(-this.vw * 0.7, -h * 0.5, this.vw * 1.4, 2.5);
      ctx.fillRect(-this.vw * 0.7, h * 0.5 - 2.5, this.vw * 1.4, 2.5);

      const slideX = (1 - inT) * -110;
      ctx.font = `900 ${Math.round(h * 0.54)}px "Rajdhani", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 16;
      ctx.fillText(c.title, slideX, -h * 0.08);

      ctx.font = `800 ${Math.round(h * 0.22)}px system-ui, sans-serif`;
      ctx.shadowBlur = 0;
      ctx.fillStyle = c.color;
      ctx.fillText(c.sub, slideX + 14, h * 0.3);
      ctx.restore();
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new AstralEdge3D();
});
