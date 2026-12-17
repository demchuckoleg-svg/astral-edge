# Astral Edge — 3D WebGL Anime Swordsman Bossfight

A mobile- and desktop-playable **3D top-down anime swordsman PvE bossfight** built with **Three.js**, custom **GLSL slash & rift shaders**, selective **Unreal Bloom** (`ACESFilmicToneMapping`), and synthesized Web Audio SFX — inspired by **Genshin Impact** (Keqing, Raiden Shogun, Arlecchino) and **Sword Art Online**.

## Highlights
- **True 3D Articulated Character & Boss Rigs**: Hierarchical 3D skeletal Swordsman with live world-space 3D katana ribbon trails, 3D flowing hair/coat-tails/scarves, Fresnel 3D hologram afterimages, and sculpted 3D **Aurelius, Eclipse Sentinel** with dual counter-rotating Astrolabe Halo & 3D shader ground telegraphs.
- **Custom GLSL Anime Slash Shaders**: Curved 3D slash ribbon meshes with UV-scrolling noise erosion, dark-ink borders, saturated neon mid-bodies, and HDR bloom cores + single-draw-call `InstancedMesh` 3D sparks & tumbling crystal shards.
- **3 Signature Sword Arts + 5-Beat Genshin-Style 3D Ultimate Cutscene**:
  - **Q · Stellar Blink**: 2-part recast — hurl a spinning 3D Electro-Stiletto with a live 3D lightning tether, then blink through a forked lightning bolt into crossed 3D X-slashes & 6s Electro-Blade infusion.
  - **E · Starburst Waltz**: Summon a second spectral crimson-azure blade for an 8-hit 3D omnidirectional Star-Blitz with Fresnel hologram clones, ending in a 3D corkscrew **Vorpal Spiral Drill**.
  - **R · Starward Eclipse (5-Beat 3D Cutscene)**: 2.35:1 cinematic letterbox bars → low-angle 3D hero close-up with unfolding Celestial Halo Crest & eye-glint flare → 75° orbital blade-draw → 16 3D Spatial Rift planes + airborne clones → high-contrast **Sakuga Impact Frame** → overhead shattering Judgement Cleave!
- **Mobile-First Performance & Icon-Driven HUD**: Adaptive DPR, half-res selective bloom, shader pre-compilation, `HD / LITE` toggle in Pause, floating left thumbstick, and zero-clutter sculpted SVG emblem buttons with circular radial cooldown & Ult energy rings.

## Development & Build
```bash
npm install
npm run dev
npm run build   # Outputs production bundle to docs/ for GitHub Pages
```
