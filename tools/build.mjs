import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'src');

const jsOrder = [
  'math.js',
  'audio.js',
  'vfx.js',
  'arena.js',
  'player.js',
  'skills.js',
  'boss.js',
  'bossAI.js',
  'controls.js',
  'loop.js',
  'game.js',
];

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const scripts = jsOrder
  .filter((f) => fs.existsSync(path.join(srcDir, f)))
  .map((f) => `/* === ${f} === */\n(() => {\n${fs.readFileSync(path.join(srcDir, f), 'utf8')}\n})();`)
  .join('\n\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <title>Astral Edge — 2.5D Swordsman Bossfight</title>
  <style>
${css}
  </style>
</head>
<body>
  <canvas id="game-canvas"></canvas>

  <div id="hud">
    <div class="desktop-hint">WASD Move · LMB/Space Slash · Shift Dash · Q Blink · E Starburst · R Eclipse</div>

    <div class="boss-bar-wrap">
      <div class="boss-header">
        <div class="boss-title-row">
          <span id="boss-name">AURELIUS, ECLIPSE SENTINEL</span>
          <span id="boss-phase-badge">PHASE I</span>
        </div>
        <span id="boss-hp-text">2400 / 2400</span>
      </div>
      <div class="boss-hp-track">
        <div id="boss-hp-lag"></div>
        <div id="boss-hp-fill"></div>
      </div>
      <div class="boss-stagger-track">
        <div id="boss-stagger-fill"></div>
      </div>
    </div>

    <div class="top-right-tools">
      <div class="tool-btn-row">
        <button id="btn-pause" type="button">PAUSE</button>
        <button id="btn-mute" type="button">SFX ON</button>
      </div>
      <div id="combo-box">
        <div id="combo-rank">S</div>
        <div class="combo-sub"><span id="combo-num">0</span> HIT</div>
      </div>
    </div>

    <div class="player-vitals">
      <div id="buff-pills" class="buff-pills"></div>
      <div class="vital-row">
        <div id="player-hp-fill"></div>
        <span id="player-hp-text">100 / 100</span>
      </div>
      <div class="ult-row">
        <div id="ult-fill"></div>
      </div>
    </div>

    <div id="joy-zone">
      <div id="joy-base">
        <div id="joy-knob"></div>
      </div>
    </div>

    <div class="action-cluster">
      <button id="btn-s1" class="act-btn" type="button" aria-label="Skill 1 Stellar Blink">
        <span class="key-hint">Q</span>
        <span class="btn-label">BLINK</span>
        <span id="s1-sub" class="btn-sub">MARK</span>
        <span id="cd-s1" class="cd-mask"></span>
      </button>
      <button id="btn-s2" class="act-btn" type="button" aria-label="Skill 2 Starburst Waltz">
        <span class="key-hint">E</span>
        <span class="btn-label">BURST</span>
        <span class="btn-sub">FLURRY</span>
        <span id="cd-s2" class="cd-mask"></span>
      </button>
      <button id="btn-s3" class="act-btn" type="button" aria-label="Skill 3 Starward Eclipse">
        <span class="key-hint">R</span>
        <span class="btn-label">ECLIPSE</span>
        <span class="btn-sub">ULT</span>
        <span id="cd-s3" class="cd-mask"></span>
      </button>
      <button id="btn-dash" class="act-btn" type="button" aria-label="Dash">
        <span class="key-hint">⇧</span>
        <span class="btn-label">DASH</span>
        <span id="cd-dash" class="cd-mask"></span>
      </button>
      <button id="btn-atk" class="act-btn" type="button" aria-label="Slash">
        <span class="key-hint">␣</span>
        <span class="btn-label">SLASH</span>
        <span class="btn-sub">COMBO</span>
      </button>
    </div>
  </div>

  <div id="overlay"></div>

  <script>
${scripts}
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'index.html'), html, 'utf8');
console.log('Built index.html (' + (html.length / 1024).toFixed(1) + ' KB)');
