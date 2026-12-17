// Main Game Loop, 2.5D Dynamic Camera, Y-Sorted Render Pipeline & HUD Synchronization
const AE = (window.AE = window.AE || {});

AE.Game = class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;

    this.arena = new AE.Arena();
    this.vfx = new AE.VFX();
    this.player = new AE.Player();
    this.boss = new AE.Boss();
    this.controls = new AE.Controls(this.canvas, document.getElementById('hud'), this);

    this.cam = {
      x: 0,
      y: 25,
      zoom: 1,
      targetZoom: 1,
      baseZoom: 1,
      shakeX: 0,
      shakeY: 0,
      shakeMag: 0,
    };

    // Match & Combo State
    this.time = 0;
    this.running = true;
    this.combo = 0;
    this.comboDecay = 0;
    this.stats = {
      fightTime: 0,
      maxCombo: 0,
      perfectDodges: 0,
      totalDamage: 0,
      bossesSlain: 0,
    };

    // Cache HUD DOM elements
    this.el = {
      bossName: document.getElementById('boss-name'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossHpLag: document.getElementById('boss-hp-lag'),
      bossHpText: document.getElementById('boss-hp-text'),
      bossStaggerFill: document.getElementById('boss-stagger-fill'),
      bossPhaseBadge: document.getElementById('boss-phase-badge'),
      playerHpFill: document.getElementById('player-hp-fill'),
      playerHpText: document.getElementById('player-hp-text'),
      ultFill: document.getElementById('ult-fill'),
      comboBox: document.getElementById('combo-box'),
      comboNum: document.getElementById('combo-num'),
      comboRank: document.getElementById('combo-rank'),
      buffPills: document.getElementById('buff-pills'),
      s1Btn: document.getElementById('btn-s1'),
      s2Btn: document.getElementById('btn-s2'),
      s3Btn: document.getElementById('btn-s3'),
      dashBtn: document.getElementById('btn-dash'),
      s1Cd: document.getElementById('cd-s1'),
      s2Cd: document.getElementById('cd-s2'),
      s3Cd: document.getElementById('cd-s3'),
      dashCd: document.getElementById('cd-dash'),
      s1Sub: document.getElementById('s1-sub'),
      muteBtn: document.getElementById('btn-mute'),
      overlay: document.getElementById('overlay'),
    };

    this.bossHpDisplay = this.boss.hp;

    if (this.el.muteBtn) {
      this.el.muteBtn.addEventListener('click', () => {
        AE.Audio.unlock();
        const m = AE.Audio.toggleMute();
        this.el.muteBtn.textContent = m ? 'SFX OFF' : 'SFX ON';
      });
    }

    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    if (AE.Loop) AE.Loop.init(this);

    this._lastTs = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  _handleResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.canvas.width = Math.floor(this.vw * dpr);
    this.canvas.height = Math.floor(this.vh * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive 2.5D camera zoom: fits cleanly on both portrait phones & wide desktops!
    const minSide = Math.min(this.vw, this.vh * 1.15);
    this.cam.baseZoom = AE.clamp(minSide / 720, 0.54, 1.18);
    this.cam.targetZoom = this.cam.baseZoom;
    this.cam.zoom = this.cam.baseZoom;
  }

  kickCamera(dx, dy, mag = 9) {
    this.cam.shakeX += dx * 0.55;
    this.cam.shakeY += dy * 0.55;
    this.cam.shakeMag = Math.max(this.cam.shakeMag, mag);
  }

  zoomPulse(mult, dur = 0.25) {
    this.cam.targetZoom = this.cam.baseZoom * mult;
    this._zoomResetTimer = dur;
  }

  onAction(act) {
    if (!this.running) return;
    if (act === 'attack') {
      this.player.tryAttack(this.controls, this.boss, this);
    } else if (act === 'dash') {
      this.player.tryDash(this.controls, this);
    } else if (act === 'skill1' && AE.Skills) {
      AE.Skills.triggerSkill1(this.player, this.controls, this.boss, this);
    } else if (act === 'skill2' && AE.Skills) {
      AE.Skills.triggerSkill2(this.player, this.controls, this.boss, this);
    } else if (act === 'skill3' && AE.Skills) {
      AE.Skills.triggerSkill3(this.player, this.controls, this.boss, this);
    }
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

    const hitX = this.boss.x + AE.rand(-22, 22);
    const hitY = this.boss.y + AE.rand(-16, 16);
    const hitZ = this.boss.z + AE.rand(26, 56);

    if (!opts.silent) {
      AE.Audio.hit(opts.crit, 0.92 + Math.min(0.45, this.combo * 0.015));
    }
    if (opts.hitstop) {
      this.vfx.triggerHitstop(opts.hitstop);
    }
    if (opts.heavy || opts.crit) {
      this.kickCamera(Math.cos(opts.angle || 0) * 6, Math.sin(opts.angle || 0) * 6, opts.heavy ? 10 : 6);
    }

    // Impact sparks + star glint + punchy damage number
    this.vfx.addGlint(
      hitX,
      hitY,
      hitZ,
      opts.heavy ? 48 : opts.crit ? 38 : 26,
      '#ffffff',
      opts.color || '#38bdf8',
      0.16,
      AE.rand(0, Math.PI)
    );
    this.vfx.spawnSparks(hitX, hitY, hitZ, opts.heavy ? 14 : 7, opts.color || '#38bdf8', opts.heavy ? 360 : 250, opts.angle, 1.5);
    this.vfx.addDamageText(hitX, hitY, hitZ + 12, dealt, {
      crit: opts.crit,
      color: opts.crit ? '#fde047' : opts.color || '#f8fafc',
      scale: opts.heavy ? 1.48 : opts.crit ? 1.28 : 1.0,
    });

    // In Milestone 1/2 sandbox mode (before AI/loop is enabled), auto-revive boss HP so players can test endlessly
    if (!this.boss.aiEnabled && this.boss.hp <= 0) {
      this.boss.alive = true;
      this.boss.hp = this.boss.maxHp;
      this.vfx.addRing(this.boss.x, this.boss.y, 14, 20, 180, '#38bdf8', 0.45, 5);
    }
  }

  resetCombo() {
    this.combo = 0;
    this.comboDecay = 0;
  }

  getComboRank() {
    if (this.combo >= 45) return { letter: 'SSS', color: '#fde047' };
    if (this.combo >= 30) return { letter: 'SS', color: '#f43f5e' };
    if (this.combo >= 20) return { letter: 'S', color: '#c084fc' };
    if (this.combo >= 12) return { letter: 'A', color: '#38bdf8' };
    if (this.combo >= 6) return { letter: 'B', color: '#34d399' };
    return { letter: 'C', color: '#cbd5e1' };
  }

  _loop(ts) {
    const rawDt = Math.min(0.05, (ts - this._lastTs) / 1000);
    this._lastTs = ts;
    if (!this.manualCapture) {
      this.update(rawDt);
      this.render();
    }
    requestAnimationFrame((t) => this._loop(t));
  }

  stepCapture(dt = 1 / 24) {
    // Substep at 60Hz for crisp physics, then render once per GIF frame
    const sub = 2;
    for (let i = 0; i < sub; i++) this.update(dt / sub);
    this.render();
  }

  update(rawDt) {
    this.time += rawDt;
    this.vfx.update(rawDt);
    this.arena.update(rawDt);

    if (!this.running) return;

    // Effective sim dt respects hitstop freeze & Perfect Dodge / Ult time dilation!
    const simDt = this.vfx.hitstop > 0 ? 0 : rawDt * this.vfx.timeScale;
    this.stats.fightTime += simDt;

    this.controls.update();
    this.player.update(simDt, this.controls, this.boss, this);
    this.boss.update(simDt, this.player, this);

    if (this.player.hp <= 0 && this.running && this.onPlayerDefeated) {
      this.onPlayerDefeated();
      return;
    }

    // Combo decay timer
    if (this.comboDecay > 0) {
      this.comboDecay -= simDt;
      if (this.comboDecay <= 0) this.combo = 0;
    }

    // Dynamic 2.5D Action Camera: smoothly frames midpoint between Swordsman & Boss
    const focusX = this.boss.alive ? AE.lerp(this.player.x, this.boss.x, 0.36) : this.player.x;
    const focusY = this.boss.alive ? AE.lerp(this.player.y, this.boss.y, 0.36) : this.player.y;
    this.cam.x = AE.lerp(this.cam.x, focusX, Math.min(1, rawDt * 7.5));
    this.cam.y = AE.lerp(this.cam.y, focusY, Math.min(1, rawDt * 7.5));

    if (this._zoomResetTimer > 0) {
      this._zoomResetTimer -= rawDt;
      if (this._zoomResetTimer <= 0) this.cam.targetZoom = this.cam.baseZoom;
    }
    this.cam.zoom = AE.lerp(this.cam.zoom, this.cam.targetZoom, Math.min(1, rawDt * 8));

    // Spring-damped directional screen shake
    if (this.cam.shakeMag > 0.2) {
      this.cam.shakeX = AE.lerp(this.cam.shakeX, AE.rand(-this.cam.shakeMag, this.cam.shakeMag), 0.65);
      this.cam.shakeY = AE.lerp(this.cam.shakeY, AE.rand(-this.cam.shakeMag, this.cam.shakeMag), 0.65);
      this.cam.shakeMag *= Math.pow(0.002, rawDt);
    } else {
      this.cam.shakeX = AE.lerp(this.cam.shakeX, 0, Math.min(1, rawDt * 24));
      this.cam.shakeY = AE.lerp(this.cam.shakeY, 0, Math.min(1, rawDt * 24));
      this.cam.shakeMag = 0;
    }

    this.bossHpDisplay = AE.lerp(this.bossHpDisplay, this.boss.hp, Math.min(1, rawDt * 6));
    this._syncHud();
  }

  _syncHud() {
    const e = this.el;
    if (e.bossName) e.bossName.textContent = this.boss.name;
    const hpPct = (this.boss.hp / this.boss.maxHp) * 100;
    const lagPct = (this.bossHpDisplay / this.boss.maxHp) * 100;
    if (e.bossHpFill) e.bossHpFill.style.width = `${hpPct}%`;
    if (e.bossHpLag) e.bossHpLag.style.width = `${lagPct}%`;
    if (e.bossHpText) e.bossHpText.textContent = `${Math.ceil(this.boss.hp)} / ${this.boss.maxHp}`;
    if (e.bossStaggerFill) {
      const stPct = this.boss.brokenTimer > 0 ? (this.boss.brokenTimer / 4.2) * 100 : (this.boss.stagger / this.boss.maxStagger) * 100;
      e.bossStaggerFill.style.width = `${stPct}%`;
      e.bossStaggerFill.classList.toggle('broken', this.boss.brokenTimer > 0);
    }
    if (e.bossPhaseBadge) {
      e.bossPhaseBadge.textContent = this.boss.brokenTimer > 0 ? 'BROKEN' : this.boss.enraged ? 'PHASE II' : 'PHASE I';
      e.bossPhaseBadge.classList.toggle('enraged', this.boss.enraged);
      e.bossPhaseBadge.classList.toggle('broken', this.boss.brokenTimer > 0);
    }

    if (e.playerHpFill) e.playerHpFill.style.width = `${(this.player.hp / this.player.maxHp) * 100}%`;
    if (e.playerHpText) e.playerHpText.textContent = `${Math.ceil(this.player.hp)} / ${this.player.maxHp}`;
    if (e.ultFill) e.ultFill.style.width = `${(this.player.ultEnergy / this.player.maxUlt) * 100}%`;

    // Combo Rank HUD
    if (e.comboBox) {
      e.comboBox.classList.toggle('visible', this.combo > 1);
      if (this.combo > 1) {
        const rank = this.getComboRank();
        e.comboNum.textContent = `${this.combo}`;
        e.comboRank.textContent = rank.letter;
        e.comboRank.style.color = rank.color;
      }
    }

    // Active status pills (Electro Infused / Phantom Counter)
    if (e.buffPills) {
      const pills = [];
      if (this.player.electroInfuse > 0) {
        pills.push(`<span class="buff-pill electro">ELECTRO BLADE ${this.player.electroInfuse.toFixed(1)}s</span>`);
      }
      if (this.player.perfectDodgeBuff > 0) {
        pills.push(`<span class="buff-pill dodge">PHANTOM COUNTER</span>`);
      }
      e.buffPills.innerHTML = pills.join('');
    }

    // Cooldown overlays on buttons
    const syncCd = (btn, cdEl, cd, readyExtra = true) => {
      if (!btn || !cdEl) return;
      if (cd > 0.05) {
        cdEl.textContent = cd.toFixed(1);
        cdEl.classList.add('show');
        btn.classList.add('cooling');
        btn.classList.remove('ready-glow');
      } else {
        cdEl.textContent = '';
        cdEl.classList.remove('show');
        btn.classList.remove('cooling');
        btn.classList.toggle('ready-glow', readyExtra);
      }
    };
    syncCd(e.dashBtn, e.dashCd, this.player.dashCd, false);
    syncCd(e.s1Btn, e.s1Cd, this.player.stiletto ? 0 : this.player.skill1Cd, !!this.player.stiletto);
    if (e.s1Btn) e.s1Btn.classList.toggle('recast', !!this.player.stiletto);
    if (e.s1Sub) e.s1Sub.textContent = this.player.stiletto ? 'BLINK!' : 'MARK';
    syncCd(e.s2Btn, e.s2Cd, this.player.skill2Cd, false);
    const ultReady = this.player.ultEnergy >= this.player.maxUlt && this.player.skill3Cd <= 0;
    syncCd(e.s3Btn, e.s3Cd, this.player.skill3Cd, ultReady);
    if (e.s3Btn) e.s3Btn.classList.toggle('locked', !ultReady && this.player.skill3Cd <= 0);
  }

  render() {
    const ctx = this.ctx;
    const { cam, vw, vh, time } = this;

    // 1. Starfield Sky Backdrop
    this.arena.drawBackdrop(ctx, cam, vw, vh, time, this.vfx.domainDarkness, this.boss.enraged);

    // 2. Floating 2.5D Octagonal Shrine Platform
    this.arena.drawPlatform(ctx, cam, vw, vh, time, this.boss.enraged);

    // 3. Domain Darkness Overlay (dramatic starry veil during Ultimate!)
    if (this.vfx.domainDarkness > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(6, 5, 22, ${this.vfx.domainDarkness * 0.68})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    // 4. Floor Scars, Shockwave Rings & Boss Telegraphs
    this.vfx.drawGroundLayer(ctx, cam, vw, vh);
    this.boss.drawTelegraphs(ctx, cam, vw, vh);

    // 5. Skill 1 Tether & Stiletto (ground-to-air marker)
    if (this.player.stiletto && AE.Skills && AE.Skills.drawStiletto) {
      AE.Skills.drawStiletto(this.player, ctx, cam, vw, vh, time);
    }

    // 6. Articulated Pose Afterimages
    this.vfx.drawAfterimages(ctx, cam, vw, vh, AE.Player.drawGhost);

    // 7. True 2.5D Y-Depth-Sorted World Entities (Rim Pillars + Boss + Player)
    const items = this.arena.getDepthItems(time, this.boss.enraged);
    items.push({
      sortY: this.boss.y,
      draw: (c, cm, w, h) => this.boss.draw(c, cm, w, h),
    });
    items.push({
      sortY: this.player.y,
      draw: (c, cm, w, h) => this.player.draw(c, cm, w, h),
    });
    items.sort((a, b) => a.sortY - b.sortY);
    for (const it of items) it.draw(ctx, cam, vw, vh);

    // 8. High-Impact Combat VFX (Slash Arcs, Thrust Lances, Lightning, Dim Cuts, Sparks)
    this.vfx.drawCombatLayer(ctx, cam, vw, vh);

    // 9. Foreground Void Embers
    this.arena.drawForegroundEmbers(ctx, cam, vw, vh);

    // 10. Screen-Space Juice (Damage Numbers, Speed Lines, Impact Flash, Cut-In Banner)
    this.vfx.drawScreenLayer(ctx, cam, vw, vh);
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.game = new AE.Game();
});
