// Ember & Tide — browser shell: input, turn pacing, screen flow, and the
// deterministic screenshot stagings (?shot=title|table|win|loss&seed=N)
// that the entry's screenshots are rendered from. Rules live in engine.js,
// drawing in render.js, the card pool in cards.js, sound in sound.js.

import {
  aiChooseAttack, aiChoosePlay, attack, beginTurn, canPlay, createGame,
  legalTargets, logEvent, makeCreature, playCard, startDuel,
} from './engine.js';
import { CARD_BY_ID } from './cards.js';
import { STAGE_H, STAGE_W, draw, layout } from './render.js';
import { isMuted, setMuted, sfx } from './sound.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = STAGE_W;
canvas.height = STAGE_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

let game = createGame(seed);
let ui = freshUi();
let aiToken = 0;

function freshUi() {
  return {
    selectedHand: null,
    selectedAttacker: null,
    legalTargets: [],
    legalTargetHero: false,
    help: false,
    muted: isMuted(),
    banner: '',
  };
}

function announce(text) {
  ui.banner = text;
  status.textContent = text;
}

function newDuel(nextSeed) {
  aiToken += 1;
  game = createGame(nextSeed);
  ui = freshUi();
  startDuel(game);
  announce('Your move — click a hand card to play it.');
  sfx.turn();
}

function refreshTargets() {
  ui.legalTargets = ui.selectedAttacker != null ? legalTargets(game, 'player') : [];
  ui.legalTargetHero = ui.legalTargets.includes('hero');
}

function tryPlayHand(index) {
  const cardId = game.player.hand[index];
  if (!cardId || game.phase !== 'player' || game.winner) return;
  const def = CARD_BY_ID[cardId];
  if (game.player.board.length >= 5) {
    announce('Your row is full (5 creatures). Attack or end the turn.');
    ui.selectedHand = index;
    return;
  }
  if (def.cost > game.player.lanterns) {
    announce(`${def.name} costs ${def.cost} lanterns — you have ${game.player.lanterns}.`);
    ui.selectedHand = index;
    return;
  }
  const creature = playCard(game, 'player', index);
  ui.selectedHand = null;
  if (creature) {
    if (creature.ability.startsWith('spark')) sfx.spark();
    else if (creature.ability.startsWith('mend')) sfx.mend();
    else sfx.play();
    announce(game.winner
      ? 'The duel is decided!'
      : `${creature.name} joins your row${creature.ready ? ' — Swift, it can attack now!' : '.'}`);
  }
  afterPlayerAction();
}

function tryAttack(targetUid) {
  if (ui.selectedAttacker == null || game.phase !== 'player') return;
  const attacker = game.player.board.find((c) => c.uid === ui.selectedAttacker);
  if (!attacker) { ui.selectedAttacker = null; refreshTargets(); return; }
  if (!legalTargets(game, 'player').includes(targetUid)) {
    announce('A Guard stands in the way — attack the Guard first.');
    return;
  }
  attack(game, 'player', ui.selectedAttacker, targetUid);
  sfx.attack();
  ui.selectedAttacker = null;
  refreshTargets();
  announce(game.winner ? 'The duel is decided!' : 'Strike landed. Anything else, Keeper?');
  afterPlayerAction();
}

function afterPlayerAction() {
  if (game.winner) {
    if (game.winner === 'player') sfx.win(); else sfx.loss();
  }
}

function endPlayerTurn() {
  if (game.phase !== 'player' || game.winner) return;
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  refreshTargets();
  game.phase = 'ai';
  announce('Captain Sable considers her hand…');
  sfx.click();
  const token = ++aiToken;
  const step = (fn, delay) => setTimeout(() => { if (token === aiToken) fn(); }, delay);

  step(() => {
    beginTurn(game, 'foe');
    announce('Captain Sable\'s turn.');
    const aiStep = () => {
      if (token !== aiToken || game.winner) { afterPlayerAction(); return; }
      const playIndex = aiChoosePlay(game, 'foe');
      if (playIndex >= 0) {
        const creature = playCard(game, 'foe', playIndex);
        if (creature) announce(`Sable plays ${creature.name} (${creature.attack}/${creature.health}).`);
        sfx.play();
        step(aiStep, 780);
        return;
      }
      const move = aiChooseAttack(game, 'foe');
      if (move) {
        const attacker = game.foe.board.find((c) => c.uid === move.attackerUid);
        attack(game, 'foe', move.attackerUid, move.targetUid);
        announce(move.targetUid === 'hero'
          ? `${attacker?.name ?? 'A creature'} strikes you directly!`
          : `${attacker?.name ?? 'A creature'} attacks your row.`);
        sfx.hurt();
        step(aiStep, 820);
        return;
      }
      beginTurn(game, 'player');
      announce(`Turn ${game.turn} — your lanterns refill to ${game.player.maxLanterns}. Your move.`);
      sfx.turn();
      sfx.draw();
    };
    step(aiStep, 620);
  }, 480);
}

// ---- input -------------------------------------------------------------------
function stagePoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (STAGE_W / rect.width),
    y: (event.clientY - rect.top) * (STAGE_H / rect.height),
  };
}
const inside = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

canvas.addEventListener('pointerdown', (event) => {
  const p = stagePoint(event);
  const rects = layout(game, ui);
  if (ui.help) { ui.help = false; return; }
  if (game.screen === 'title') {
    if (inside(rects.playButton, p)) newDuel(seed + Math.floor(Math.random() * 100000));
    return;
  }
  if (game.screen === 'win' || game.screen === 'loss') {
    if (inside(rects.againButton, p)) newDuel(seed + Math.floor(Math.random() * 100000));
    return;
  }
  if (inside(rects.helpButton, p)) { ui.help = true; sfx.click(); return; }
  if (inside(rects.muteButton, p)) {
    setMuted(!isMuted());
    ui.muted = isMuted();
    return;
  }
  if (game.phase !== 'player' || game.winner) return;
  if (inside(rects.endTurn, p)) { endPlayerTurn(); return; }

  const handHit = rects.hand.find((r) => inside(r, p));
  if (handHit) { tryPlayHand(handHit.index); return; }

  const ownHit = rects.playerBoard.find((r) => inside(r, p));
  if (ownHit) {
    const creature = game.player.board.find((c) => c.uid === ownHit.uid);
    if (creature?.ready) {
      ui.selectedAttacker = ui.selectedAttacker === creature.uid ? null : creature.uid;
      refreshTargets();
      announce(ui.selectedAttacker
        ? `${creature.name} ready — click a highlighted target${ui.legalTargetHero ? ' or Sable herself' : ''}.`
        : 'Attack cancelled.');
      sfx.click();
    } else if (creature) {
      announce(`${creature.name} ${creature.justArrived ? 'just arrived — it attacks next turn (Swift aside).' : 'has already attacked this turn.'}`);
    }
    return;
  }

  const foeHit = rects.foeBoard.find((r) => inside(r, p));
  if (foeHit && ui.selectedAttacker != null) { tryAttack(foeHit.uid); return; }
  if (inside(rects.foeHero, p) && ui.selectedAttacker != null) { tryAttack('hero'); return; }

  ui.selectedAttacker = null;
  ui.selectedHand = null;
  refreshTargets();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.help = !ui.help; return; }
  if (key === 'm') { setMuted(!isMuted()); ui.muted = isMuted(); return; }
  if (key === 'r') { newDuel(seed + Math.floor(Math.random() * 100000)); return; }
  if (game.screen === 'title' && (key === 'enter' || key === ' ')) {
    newDuel(seed + Math.floor(Math.random() * 100000));
    return;
  }
  if ((game.screen === 'win' || game.screen === 'loss') && key === 'enter') {
    newDuel(seed + Math.floor(Math.random() * 100000));
    return;
  }
  if (game.phase !== 'player' || game.winner) return;
  if (key === 'e') { endPlayerTurn(); return; }
  if (key === 'escape') {
    ui.selectedAttacker = null; ui.selectedHand = null; refreshTargets(); return;
  }
  const digit = Number(key);
  if (digit >= 1 && digit <= game.player.hand.length) {
    ui.selectedHand = digit - 1;
    const def = CARD_BY_ID[game.player.hand[digit - 1]];
    announce(`${def.name} — ${def.cost} lanterns, ${def.attack}/${def.health}. Enter to play.`);
    return;
  }
  if (key === 'enter' && ui.selectedHand != null) tryPlayHand(ui.selectedHand);
});

// ---- screenshot staging --------------------------------------------------------
// Real game states built through the engine's own constructors, frozen at a
// fixed animation time so the entry screenshots are honest renders.
function stagedCreature(cardId, { health = null, ready = false } = {}) {
  const creature = makeCreature(cardId);
  if (health != null) creature.health = health;
  creature.ready = ready;
  creature.justArrived = !ready;
  return creature;
}

function stageTable() {
  game = createGame(seed);
  startDuel(game);
  game.turn = 6;
  game.score = 640;
  game.player.life = 24;
  game.foe.life = 18;
  game.player.maxLanterns = 6;
  game.player.lanterns = 4;
  game.foe.maxLanterns = 6;
  game.foe.lanterns = 2;
  game.player.deck = game.player.deck.slice(0, 17);
  game.foe.deck = game.foe.deck.slice(0, 18);
  game.player.hand = ['cinder-koi', 'mist-heron', 'gale-falcon', 'lantern-frog', 'magma-eel', 'forge-turtle'];
  game.foe.hand = ['static-ray', 'harbour-seal', 'petal-crane', 'moss-stag', 'zephyr-hare'];
  game.player.board = [
    stagedCreature('kiln-crab', { health: 3, ready: true }),
    stagedCreature('petal-crane', { ready: true }),
    stagedCreature('moss-stag', { health: 6, ready: false }),
  ];
  game.foe.board = [
    stagedCreature('briar-badger', { health: 2, ready: false }),
    stagedCreature('thunder-cat', { ready: false }),
    stagedCreature('moon-jelly', { health: 5, ready: false }),
  ];
  game.stats = { played: 7, attacks: 6, damageDealt: 21, creaturesLost: 2, creaturesSlain: 4 };
  game.log = [];
  logEvent(game, 'Sable plays Thunder Cat (5/4).');
  logEvent(game, 'Thunder Cat sparks Kiln Crab for 2.');
  logEvent(game, 'You play Petal Crane (5/3).');
  logEvent(game, 'Kiln Crab trades blows with Briar Badger.');
  logEvent(game, 'Your move: Sable is at 18 life.');
  ui = freshUi();
  ui.selectedHand = 2;
  announce('Your move — Gale Falcon is Swift, and Storm splits Tide (+1).');
}

function stageEnd(won) {
  stageTable();
  if (won) {
    game.foe.life = 0;
    game.player.life = 17;
    game.score = 1840;
    game.turn = 9;
    game.foe.board = [stagedCreature('moon-jelly', { health: 2 })];
    game.player.board = [
      stagedCreature('kiln-crab', { health: 3, ready: false }),
      stagedCreature('petal-crane', { health: 2, ready: false }),
      stagedCreature('magma-eel', { health: 4, ready: false }),
      stagedCreature('gale-falcon', { health: 3, ready: false }),
    ];
    game.stats = { played: 13, attacks: 15, damageDealt: 38, creaturesLost: 5, creaturesSlain: 9 };
    game.winner = 'player';
    game.screen = 'win';
  } else {
    game.player.life = 0;
    game.foe.life = 9;
    game.score = 720;
    game.turn = 10;
    game.player.board = [stagedCreature('lantern-frog', { health: 1 })];
    game.foe.board = [
      stagedCreature('root-serpent', { health: 5 }),
      stagedCreature('tempest-owl', { health: 8 }),
      stagedCreature('thunder-cat', { health: 2 }),
    ];
    game.stats = { played: 12, attacks: 11, damageDealt: 24, creaturesLost: 9, creaturesSlain: 6 };
    game.winner = 'foe';
    game.screen = 'loss';
  }
  game.phase = 'over';
  ui.selectedHand = null;
  ui.banner = '';
}

if (shot === 'table') stageTable();
else if (shot === 'win') stageEnd(true);
else if (shot === 'loss') stageEnd(false);
else if (shot === 'title') { game = createGame(seed); ui = freshUi(); }

// ---- frame loop ------------------------------------------------------------------
function frame(now) {
  draw(ctx, game, ui, shot ? 1400 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless playtests (not used by the game itself).
window.__emberTide = { get game() { return game; }, canPlay, newDuel, endPlayerTurn };
