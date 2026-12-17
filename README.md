# Astral Edge — 2.5D Top-Down Swordsman PvE Bossfight

A zero-dependency, mobile- and desktop-playable **2.5D top-down anime swordsman bossfight** built with pure HTML5 Canvas + synthesized Web Audio SFX, inspired by **Keqing** (*Genshin Impact*) and **Sword Art Online** sword arts.

## Playable Kit
- **4-Hit Fluid Sword Combo** (`LMB / Space / SLASH`): Diagonal Cleave → Reverse Spin Cut → SAO Tri-Thrust → 2.5D Airborne Rising Slam
- **Blink Dash & Phantom Dodge** (`Shift / RMB / DASH`): Invulnerable afterimage dash; dodging right before a boss attack triggers **Phantom Dodge** slow-mo + cooldown refund + lightning-charged counter!
- **Skill 1 — Stellar Blink (`Q / BLINK`)**: Two-part recast! Hurl a tethered Lightning Stiletto mark, then recast to teleport-blink along a jagged lightning bolt into an **X-Cross Electro Cleave** with 6s **Electro-Blade Infusion**.
- **Skill 2 — Starburst Waltz (`E / BURST`)**: Dual-wield spectral second blade for an **8-hit omnidirectional Star-Blitz** with ghost clones, finishing with a **Vorpal Spiral Lance** thrust right through the boss!
- **Skill 3 (Ult) — Starward Eclipse (`R / ECLIPSE`)**: Cosmic domain cut-in → **14 frozen dimensional slash cuts** with phantom clones → dramatic freeze → shattering overhead **Final Judgement Cleave**!

## Boss & Gameplay Loop
- **Aurelius, the Eclipse Sentinel**: Telegraphed Greatsword Cleaves, 2.5D Meteor Leap Slams + dodgeable shockwave rings, Crimson Blade Rush, Starfall Light Pillars, Guard Break vulnerability (`×1.55` DMG + Starlight Heal), and Phase II Crimson Awakening at 50% HP.
- **Ascension Boss Rush**: Vanquish Aurelius to draft 1 of 3 **Astral Blessings** and climb endlessly through higher Ascension Tiers.

## Build
```bash
npm run build
```
Bundles `src/*` cleanly into the standalone single-file `index.html`.
