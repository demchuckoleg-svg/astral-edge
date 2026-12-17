// Complete Action-RPG Gameplay Loop — Title Overlay, Ascension Blessing Draft, Victory & Defeat Flow
const AE = (window.AE = window.AE || {});

AE.Loop = {
  BLESSINGS: [
    {
      id: 'thunder',
      title: 'THUNDER SOVEREIGN',
      tag: 'OFFENSE',
      desc: '+28% Sword & Skill DMG · +12% Crit Rate',
      color: '#c084fc',
      apply(p) {
        p.dmgMult *= 1.28;
        p.critChance = Math.min(0.85, p.critChance + 0.12);
      },
    },
    {
      id: 'tempo',
      title: 'PHANTOM TEMPO',
      tag: 'HASTE',
      desc: '-22% Skill & Dash Cooldowns · Instant Full Ult',
      color: '#38bdf8',
      apply(p) {
        p.cdrMult *= 0.78;
        p.ultEnergy = p.maxUlt;
      },
    },
    {
      id: 'vitality',
      title: 'ASTRAL AEGIS',
      tag: 'SURVIVE',
      desc: '+35 Max HP · Full Heal · +15% DMG',
      color: '#34d399',
      apply(p) {
        p.maxHp += 35;
        p.hp = p.maxHp;
        p.dmgMult *= 1.15;
      },
    },
  ],

  init(game) {
    this.game = game;
    this.tier = 1;
    this.blessingsPicked = [];

    // Hook boss defeat & player defeat
    game.onBossDefeated = () => this._handleBossVictory();
    game.onPlayerDefeated = () => this._handleDefeat();

    // Pause/Reset quick button
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        AE.Audio.unlock();
        if (game.running) this.showPause();
      });
    }

    // Show clean Title overlay on launch (can be bypassed by capture script via game.startBattle())
    this.showTitle();
  },

  startBattle(tier = 1, keepUpgrades = false) {
    const g = this.game;
    AE.Audio.unlock();
    this.tier = tier;
    const saved = keepUpgrades
      ? { dmgMult: g.player.dmgMult, cdrMult: g.player.cdrMult, critChance: g.player.critChance, maxHp: g.player.maxHp }
      : null;

    g.vfx.clear();
    g.player.reset();
    if (saved) {
      g.player.dmgMult = saved.dmgMult;
      g.player.cdrMult = saved.cdrMult;
      g.player.critChance = saved.critChance;
      g.player.maxHp = saved.maxHp;
      g.player.hp = saved.maxHp;
    } else {
      this.blessingsPicked = [];
      g.stats.bossesSlain = 0;
    }

    g.boss.reset(tier);
    g.boss.aiEnabled = true;
    g.bossHpDisplay = g.boss.hp;
    g.combo = 0;
    g.comboDecay = 0;
    g.stats.fightTime = 0;
    g.stats.maxCombo = 0;
    g.stats.perfectDodges = 0;
    g.stats.totalDamage = 0;

    g.running = true;
    this._hideOverlay();
    g.vfx.triggerCutIn(
      tier === 1 ? 'AURELIUS AWAKENS' : `ASCENSION TIER ${tier}`,
      'ECLIPSE SENTINEL · DUEL START',
      '#38bdf8'
    );
  },

  showTitle() {
    const g = this.game;
    g.running = false;
    g.boss.aiEnabled = false;
    this._showOverlay(`
      <div class="modal-card title-card">
        <div class="modal-eyebrow">2.5D SWORDSMAN BOSSFIGHT</div>
        <h1 class="modal-title">ASTRAL EDGE</h1>
        <p class="modal-sub">Chain 4-hit combos, trigger <b>Phantom Dodges</b>, and unleash 3 anime sword arts against <b>Aurelius, Eclipse Sentinel</b>.</p>
        <div class="skill-preview-row">
          <div class="sp-chip s1"><b>Q · BLINK</b><span>Stiletto Mark &amp; Lightning Cross-Cleave</span></div>
          <div class="sp-chip s2"><b>E · BURST</b><span>Dual-Blade Star-Blitz &amp; Vorpal Lance</span></div>
          <div class="sp-chip s3"><b>R · ECLIPSE</b><span>14-Cut Dimensional Omnislash Ult</span></div>
        </div>
        <button id="ov-start" class="modal-cta primary" type="button">ENTER THE SHRINE</button>
        <div class="modal-footnote">Mobile Touch Joystick + Right-Thumb Arc · Desktop WASD + Mouse / Q E R</div>
      </div>
    `);
    document.getElementById('ov-start')?.addEventListener('click', () => this.startBattle(1, false));
  },

  showPause() {
    const g = this.game;
    g.running = false;
    this._showOverlay(`
      <div class="modal-card compact">
        <div class="modal-eyebrow">TIER ${this.tier} · PAUSED</div>
        <h2 class="modal-title small">DUEL PAUSED</h2>
        <div class="modal-btn-row">
          <button id="ov-resume" class="modal-cta primary" type="button">RESUME</button>
          <button id="ov-restart" class="modal-cta ghost" type="button">RESTART</button>
        </div>
      </div>
    `);
    document.getElementById('ov-resume')?.addEventListener('click', () => {
      this._hideOverlay();
      g.running = true;
    });
    document.getElementById('ov-restart')?.addEventListener('click', () => this.startBattle(1, false));
  },

  _handleBossVictory() {
    const g = this.game;
    g.stats.bossesSlain++;
    AE.Audio.ultShatter();
    g.vfx.triggerSlowMo(0.22, 0.85);
    g.vfx.triggerFlash(0.5, '#fde047');
    g.vfx.addRing(g.boss.x, g.boss.y, 20, 20, 360, '#fde047', 0.75, 9);
    g.vfx.spawnSparks(g.boss.x, g.boss.y, 44, 48, '#fde047', 480);

    setTimeout(() => {
      g.running = false;
      const rank = g.stats.maxCombo >= 35 ? 'SSS' : g.stats.maxCombo >= 24 ? 'SS' : g.stats.maxCombo >= 15 ? 'S' : 'A';
      const cards = this.BLESSINGS.map(
        (b) => `
          <button class="blessing-card" data-bless="${b.id}" type="button" style="--bcol:${b.color}">
            <span class="bl-tag">${b.tag}</span>
            <span class="bl-title">${b.title}</span>
            <span class="bl-desc">${b.desc}</span>
          </button>`
      ).join('');

      this._showOverlay(`
        <div class="modal-card victory-card">
          <div class="modal-eyebrow gold">SENTINEL VANQUISHED · TIER ${this.tier} CLEAR</div>
          <h2 class="modal-title small">ECLIPSE SHATTERED</h2>
          <div class="stat-strip">
            <div><span>TIME</span><b>${g.stats.fightTime.toFixed(1)}s</b></div>
            <div><span>RANK</span><b style="color:#fde047">${rank}</b></div>
            <div><span>MAX COMBO</span><b>${g.stats.maxCombo}</b></div>
            <div><span>DODGES</span><b>${g.stats.perfectDodges}</b></div>
          </div>
          <div class="blessing-prompt">CHOOSE AN ASTRAL BLESSING FOR TIER ${this.tier + 1}</div>
          <div class="blessing-grid">${cards}</div>
        </div>
      `);

      document.querySelectorAll('[data-bless]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const b = this.BLESSINGS.find((x) => x.id === btn.dataset.bless);
          if (b) {
            b.apply(g.player);
            this.blessingsPicked.push(b.title);
          }
          this.startBattle(this.tier + 1, true);
        });
      });
    }, 900);
  },

  _handleDefeat() {
    const g = this.game;
    g.running = false;
    const bossPct = Math.round((g.boss.hp / g.boss.maxHp) * 100);
    this._showOverlay(`
      <div class="modal-card defeat-card">
        <div class="modal-eyebrow crimson">BLADE SHATTERED · TIER ${this.tier}</div>
        <h2 class="modal-title small">FALLEN IN THE SHRINE</h2>
        <div class="stat-strip">
          <div><span>BOSS LEFT</span><b style="color:#fb7185">${bossPct}%</b></div>
          <div><span>TIME</span><b>${g.stats.fightTime.toFixed(1)}s</b></div>
          <div><span>MAX COMBO</span><b>${g.stats.maxCombo}</b></div>
          <div><span>DODGES</span><b>${g.stats.perfectDodges}</b></div>
        </div>
        <div class="modal-btn-row">
          <button id="ov-retry" class="modal-cta primary" type="button">REMATCH TIER ${this.tier}</button>
          <button id="ov-reset" class="modal-cta ghost" type="button">NEW RUN</button>
        </div>
      </div>
    `);
    document.getElementById('ov-retry')?.addEventListener('click', () => this.startBattle(this.tier, true));
    document.getElementById('ov-reset')?.addEventListener('click', () => this.startBattle(1, false));
  },

  _showOverlay(html) {
    const ov = this.game.el.overlay;
    if (!ov) return;
    ov.innerHTML = html;
    ov.classList.add('show');
  },

  _hideOverlay() {
    const ov = this.game.el.overlay;
    if (!ov) return;
    ov.classList.remove('show');
    ov.innerHTML = '';
  },
};
