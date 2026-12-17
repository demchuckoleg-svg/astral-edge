// Sleek, Minimalist Action-RPG Gameplay Loop — Title, Pause (+ HD/LITE GFX Toggle), Victory Blessing Draft & Defeat
import { audio } from '../core/audio.js';

const BLESSINGS = [
  {
    id: 'thunder',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/></svg>`,
    title: 'THUNDER',
    stat: '+28% DMG · +12% CRIT',
    color: '#c084fc',
    apply(p) {
      p.dmgMult *= 1.28;
      p.critChance = Math.min(0.85, p.critChance + 0.12);
    },
  },
  {
    id: 'tempo',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>`,
    title: 'TEMPO',
    stat: '-22% CD · FULL ULT',
    color: '#38bdf8',
    apply(p) {
      p.cdrMult *= 0.78;
      p.ultEnergy = p.maxUlt;
    },
  },
  {
    id: 'aegis',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V6l8-3z"/></svg>`,
    title: 'AEGIS',
    stat: '+35 HP · FULL HEAL',
    color: '#34d399',
    apply(p) {
      p.maxHp += 35;
      p.hp = p.maxHp;
      p.dmgMult *= 1.14;
    },
  },
];

export class GameLoopUI {
  constructor(game) {
    this.game = game;
    this.tier = 1;
    this.overlay = document.getElementById('overlay');

    game.onBossDefeated = () => this._onVictory();
    game.onPlayerDefeated = () => this._onDefeat();

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      audio.unlock();
      if (game.running) this.showPause();
    });

    this.showTitle();
  }

  startBattle(tier = 1, keepUpgrades = false) {
    const g = this.game;
    audio.unlock();
    this.tier = tier;
    const saved = keepUpgrades
      ? { dmgMult: g.player.dmgMult, cdrMult: g.player.cdrMult, critChance: g.player.critChance, maxHp: g.player.maxHp }
      : null;

    g.vfx.clear();
    g.skills.clear();
    g.player.reset();
    if (saved) {
      g.player.dmgMult = saved.dmgMult;
      g.player.cdrMult = saved.cdrMult;
      g.player.critChance = saved.critChance;
      g.player.maxHp = saved.maxHp;
      g.player.hp = saved.maxHp;
    }

    g.boss.reset(tier);
    g.boss.aiEnabled = true;
    g.bossHpLag = g.boss.hp;
    g.combo = 0;
    g.comboDecay = 0;
    g.stats = { fightTime: 0, maxCombo: 0, perfectDodges: 0, totalDamage: 0 };

    g.running = true;
    this._hide();
    g.triggerCutIn(tier === 1 ? 'AURELIUS' : `TIER ${tier}`, 'ECLIPSE SENTINEL', '#38bdf8');
  }

  showTitle() {
    this.game.running = false;
    this.game.boss.aiEnabled = false;
    this._show(`
      <div class="game-modal title-modal">
        <div class="emblem-crest">
          <svg viewBox="0 0 64 64" fill="none">
            <path d="M32 6L40 24L58 32L40 40L32 58L24 40L6 32L24 24Z" stroke="#7dd3fc" stroke-width="2" fill="rgba(56,189,248,0.14)"/>
            <path d="M18 46L46 18M42 16L48 16L48 22" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>
          </svg>
        </div>
        <h1 class="game-title">ASTRAL EDGE</h1>
        <div class="title-divider"><span></span><i></i><span></span></div>
        <div class="title-arts">
          <div class="art-badge b1"><span>Q</span>BLINK</div>
          <div class="art-badge b2"><span>E</span>BURST</div>
          <div class="art-badge b3"><span>R</span>ECLIPSE</div>
        </div>
        <button id="ov-start" class="cta-btn primary" type="button">PLAY</button>
      </div>
    `);
    document.getElementById('ov-start')?.addEventListener('click', () => this.startBattle(1, false));
  }

  showPause() {
    this.game.running = false;
    const isLite = this.game.liteMode;
    this._show(`
      <div class="game-modal compact">
        <div class="modal-kicker">TIER ${this.tier}</div>
        <h2 class="modal-head">PAUSED</h2>
        <div class="gfx-row">
          <button id="ov-gfx" class="pill-toggle" type="button">GFX · ${isLite ? 'LITE 60FPS' : 'HD BLOOM'}</button>
        </div>
        <div class="cta-row">
          <button id="ov-resume" class="cta-btn primary" type="button">RESUME</button>
          <button id="ov-restart" class="cta-btn ghost" type="button">RETRY</button>
        </div>
      </div>
    `);
    document.getElementById('ov-gfx')?.addEventListener('click', (e) => {
      const lite = this.game.toggleQuality();
      e.currentTarget.textContent = `GFX · ${lite ? 'LITE 60FPS' : 'HD BLOOM'}`;
    });
    document.getElementById('ov-resume')?.addEventListener('click', () => {
      this._hide();
      this.game.running = true;
    });
    document.getElementById('ov-restart')?.addEventListener('click', () => this.startBattle(1, false));
  }

  _onVictory() {
    const g = this.game;
    audio.ultShatter();
    g.vfx.triggerSlowMo(0.2, 0.85);
    g.vfx.triggerFlash(0.42, '#fde047');
    g.vfx.addRing(g.boss.x, 0.3, g.boss.z, 0.8, 12.0, 0xfde047, 0.72, 1.8);
    g.vfx.spawnShards(g.boss.x, 2.0, g.boss.z, 40, 0xfde047, 16);

    setTimeout(() => {
      g.running = false;
      const rank = g.stats.maxCombo >= 35 ? 'SSS' : g.stats.maxCombo >= 24 ? 'SS' : g.stats.maxCombo >= 14 ? 'S' : 'A';
      const cards = BLESSINGS.map(
        (b) => `
          <button class="sigil-card" data-bless="${b.id}" type="button" style="--sc:${b.color}">
            <div class="sigil-icon">${b.icon}</div>
            <div class="sigil-name">${b.title}</div>
            <div class="sigil-stat">${b.stat}</div>
          </button>`
      ).join('');

      this._show(`
        <div class="game-modal victory">
          <div class="modal-kicker gold">TIER ${this.tier} CLEAR</div>
          <h2 class="modal-head">VICTORY</h2>
          <div class="stat-pills">
            <div><b style="color:#fde047">${rank}</b><span>RANK</span></div>
            <div><b>${g.stats.fightTime.toFixed(1)}s</b><span>TIME</span></div>
            <div><b>${g.stats.maxCombo}</b><span>COMBO</span></div>
            <div><b>${g.stats.perfectDodges}</b><span>DODGE</span></div>
          </div>
          <div class="sigil-grid">${cards}</div>
        </div>
      `);

      document.querySelectorAll('[data-bless]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const b = BLESSINGS.find((x) => x.id === btn.dataset.bless);
          if (b) b.apply(g.player);
          this.startBattle(this.tier + 1, true);
        });
      });
    }, 900);
  }

  _onDefeat() {
    const g = this.game;
    g.running = false;
    const left = Math.round((g.boss.hp / g.boss.maxHp) * 100);
    this._show(`
      <div class="game-modal defeat">
        <div class="modal-kicker crimson">TIER ${this.tier}</div>
        <h2 class="modal-head">DEFEATED</h2>
        <div class="stat-pills">
          <div><b style="color:#fb7185">${left}%</b><span>BOSS</span></div>
          <div><b>${g.stats.fightTime.toFixed(1)}s</b><span>TIME</span></div>
          <div><b>${g.stats.maxCombo}</b><span>COMBO</span></div>
          <div><b>${g.stats.perfectDodges}</b><span>DODGE</span></div>
        </div>
        <div class="cta-row">
          <button id="ov-retry" class="cta-btn primary" type="button">REMATCH</button>
          <button id="ov-new" class="cta-btn ghost" type="button">RESET</button>
        </div>
      </div>
    `);
    document.getElementById('ov-retry')?.addEventListener('click', () => this.startBattle(this.tier, true));
    document.getElementById('ov-new')?.addEventListener('click', () => this.startBattle(1, false));
  }

  _show(html) {
    if (!this.overlay) return;
    this.overlay.innerHTML = html;
    this.overlay.classList.add('show');
  }

  _hide() {
    if (!this.overlay) return;
    this.overlay.classList.remove('show');
    this.overlay.innerHTML = '';
  }
}
