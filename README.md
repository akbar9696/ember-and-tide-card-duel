# 🏮 Ember & Tide — Duel of the Lantern Fleet

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/akbar9696/ember-and-tide-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/akbar9696/ember-and-tide-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original card duel built for the
[make.fun "best card game" bounty](https://make.fun/bounty/best-card-game-20261218-0000).

You keep the South Lantern. Captain Sable keeps the North. Both heroes start
at **30 life**; the first lantern to go dark loses.

## The duel

- **24 original cards, 4 elements.** Ember burns Grove, Grove roots Storm,
  Storm splits Tide, Tide quenches Ember. Attacking a creature your element
  beats deals **+1 damage** — the ring is a combat decision, not just paint.
- **Lanterns are energy.** They refill each turn and grow by one, up to ten.
  A card costs the number in its blue orb.
- **Abilities:** Guard (must be attacked first), Swift (attacks immediately),
  Spark (arrival damage), Mend (heal your hero), Draw, and Surge (+1 lantern).
- **Captain Sable's AI** plays her most expensive affordable cards, takes
  lethal, clears Guards, and makes favourable trades using the element edge.
  She draws an extra card to compensate for moving second.
- An empty deck burns you for growing **fatigue** damage, so no duel stalls.
- Score, turn counter, harbour log, generated WebAudio sound (no audio
  files), victory and defeat screens with full duel stats.

Balance was checked headlessly: 200 AI-vs-AI duels through the same engine
all terminated (median 7 turns), with the first player winning 136 — a
human edge against Sable's greedy brain, not a walkover.

## How to play

- **Mouse / touch:** click a hand card to play it; click a glowing creature,
  then its target (or Sable herself). END TURN when you're done.
- **Keyboard:** `1`–`8` select a hand card, `Enter` plays it, `E` ends the
  turn, `H` help, `M` mute, `R` restart, `Esc` cancels.

## Run it

Static files, no build step, no network: serve `game/` with any static
server and open `index.html` in a desktop browser.

The make.fun entrypoint is `main.ts` (Node 22+): it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` library.

## Layout

- `game/index.html` — the page shell (canvas + aria status line)
- `game/src/cards.js` — the 24-card pool, elements, ability text, deck list
- `game/src/engine.js` — pure rules: turns, combat, Guard/Swift/element
  edge, fatigue, and Captain Sable's AI (DOM-free, unit-testable)
- `game/src/render.js` — canvas table, parchment cards with drawn totems,
  hero portraits, title / victory / defeat screens
- `game/src/main.js` — input, AI turn pacing, screenshot staging
- `game/src/sound.js` — generated WebAudio cues, no audio files
- `screenshots/` — title, mid-duel table, victory, defeat (real renders)
- `vendor/makefun-game.ts` — the kit's library, unchanged

MIT licensed. Original cards, names, art, and code — no borrowed assets.
