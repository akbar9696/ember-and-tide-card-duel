// Ember & Tide — rules engine. Pure state transitions, no DOM, so the same
// code that runs the browser game can be driven headlessly by tests and by
// the AI-vs-AI balance simulation.
//
// A duel: two heroes at 30 life. Each turn your lanterns (energy) refill
// and grow by one, up to ten. Play creatures from hand onto your row (max
// five), then attack with creatures that arrived on an earlier turn — or
// immediately, if they are Swift. Guard creatures must be attacked first.
// Reduce the enemy hero to zero life to win; an empty deck burns you for
// growing fatigue damage so no duel can stall forever.

import { CARD_BY_ID, deckList, elementBeats } from './cards.js';

export const HERO_LIFE = 30;
export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const MAX_LANTERNS = 10;

// Deterministic RNG (mulberry32): a seed fully decides both shuffles, which
// keeps screenshot staging and balance tests reproducible.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rng) {
  const pile = [...ids];
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

let nextUid = 1;
export function makeCreature(cardId) {
  const def = CARD_BY_ID[cardId];
  return {
    uid: nextUid++,
    cardId,
    name: def.name,
    element: def.element,
    cost: def.cost,
    attack: def.attack,
    health: def.health,
    maxHealth: def.health,
    ability: def.ability,
    body: def.body,
    ready: false,
    justArrived: true,
  };
}

function makePlayer(name, title, rng) {
  return {
    name,
    title,
    life: HERO_LIFE,
    maxLife: HERO_LIFE,
    lanterns: 0,
    maxLanterns: 0,
    deck: shuffled(deckList(), rng),
    hand: [],
    board: [],
    discard: [],
    fatigue: 0,
    turnsTaken: 0,
  };
}

export function createGame(seed = 1) {
  const rng = makeRng(seed);
  const game = {
    seed,
    screen: 'title', // title | play | win | loss
    turn: 0,
    active: 'player', // whose turn it is
    phase: 'idle', // idle | player | ai | over
    player: makePlayer('You', 'Keeper of the South Lantern', rng),
    foe: makePlayer('Captain Sable', 'Keeper of the North Lantern', rng),
    log: [],
    banner: '',
    score: 0,
    stats: { played: 0, attacks: 0, damageDealt: 0, creaturesLost: 0, creaturesSlain: 0 },
    winner: null,
  };
  drawCards(game, game.player, 4);
  drawCards(game, game.foe, 5); // Sable's compensation for moving second: an extra card
  return game;
}

export function logEvent(game, text) {
  game.log.push(text);
  if (game.log.length > 7) game.log.shift();
}

export function drawCards(game, who, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (who.deck.length === 0) {
      who.fatigue += 1;
      who.life -= who.fatigue;
      logEvent(game, `${who.name} burns for ${who.fatigue} fatigue.`);
      checkForWinner(game);
      continue;
    }
    const cardId = who.deck.pop();
    if (who.hand.length >= HAND_LIMIT) {
      who.discard.push(cardId);
      logEvent(game, `${who.name}'s hand is full — a card drifts away.`);
    } else {
      who.hand.push(cardId);
      drawn.push(cardId);
    }
  }
  return drawn;
}

export function startDuel(game) {
  game.screen = 'play';
  game.turn = 1;
  beginTurn(game, 'player', { opening: true });
  game.banner = 'Your move — play a card, then attack.';
  logEvent(game, 'The lanterns are lit. Your move.');
  return game;
}

export function beginTurn(game, side, { opening = false } = {}) {
  const who = game[side];
  game.active = side;
  game.phase = side === 'player' ? 'player' : 'ai';
  who.turnsTaken += 1;
  who.maxLanterns = Math.min(MAX_LANTERNS, who.maxLanterns + 1);
  who.lanterns = who.maxLanterns;
  for (const creature of who.board) {
    creature.ready = true;
    creature.justArrived = false;
  }
  if (!opening) drawCards(game, who, 1);
  if (side === 'player' && !opening) game.turn += 1;
}

export function canPlay(game, side, handIndex) {
  const who = game[side];
  const cardId = who.hand[handIndex];
  if (!cardId || game.winner) return false;
  if (who.board.length >= BOARD_LIMIT) return false;
  return CARD_BY_ID[cardId].cost <= who.lanterns;
}

export function playCard(game, side, handIndex) {
  const who = game[side];
  const other = side === 'player' ? game.foe : game.player;
  if (!canPlay(game, side, handIndex)) return null;
  const [cardId] = who.hand.splice(handIndex, 1);
  const creature = makeCreature(cardId);
  who.lanterns -= creature.cost;
  creature.ready = creature.ability === 'swift';
  who.board.push(creature);
  if (side === 'player') {
    game.stats.played += 1;
    game.score += 10 + creature.cost * 5;
  }
  logEvent(game, `${who.name} ${who.name === 'You' ? 'play' : 'plays'} ${creature.name} (${creature.attack}/${creature.health}).`);
  resolveArrival(game, side, who, other, creature);
  checkForWinner(game);
  return creature;
}

function resolveArrival(game, side, who, other, creature) {
  switch (creature.ability) {
    case 'spark2':
    case 'spark3': {
      const amount = creature.ability === 'spark2' ? 2 : 3;
      const weakest = [...other.board].sort((a, b) => a.health - b.health)[0];
      if (weakest) {
        damageCreature(game, other, weakest, amount, creature.name);
        logEvent(game, `${creature.name} sparks ${weakest.name} for ${amount}.`);
      } else {
        other.life -= amount;
        if (side === 'player') { game.score += amount * 15; game.stats.damageDealt += amount; }
        logEvent(game, `${creature.name} sparks ${other.name} for ${amount}.`);
      }
      break;
    }
    case 'mend3':
    case 'mend5': {
      const amount = creature.ability === 'mend3' ? 3 : 5;
      who.life = Math.min(who.maxLife, who.life + amount);
      logEvent(game, `${creature.name} mends ${who.name} for ${amount}.`);
      break;
    }
    case 'draw1':
      drawCards(game, who, 1);
      logEvent(game, `${creature.name} draws a card for ${who.name}.`);
      break;
    case 'surge1':
      who.lanterns += 1;
      logEvent(game, `${creature.name} lights an extra lantern.`);
      break;
    default:
      break;
  }
}

export function guardsOf(who) {
  return who.board.filter((creature) => creature.ability === 'guard');
}

// Legal targets for an attacker: Guard creatures only, while any stand;
// otherwise every enemy creature plus the enemy hero ('hero').
export function legalTargets(game, side) {
  const other = side === 'player' ? game.foe : game.player;
  const guards = guardsOf(other);
  if (guards.length > 0) return guards.map((creature) => creature.uid);
  return [...other.board.map((creature) => creature.uid), 'hero'];
}

export function attack(game, side, attackerUid, targetUid) {
  const who = game[side];
  const other = side === 'player' ? game.foe : game.player;
  const attacker = who.board.find((creature) => creature.uid === attackerUid);
  if (!attacker || !attacker.ready || game.winner) return false;
  if (!legalTargets(game, side).includes(targetUid)) return false;
  attacker.ready = false;
  if (side === 'player') { game.stats.attacks += 1; game.score += 5; }

  if (targetUid === 'hero') {
    other.life -= attacker.attack;
    if (side === 'player') { game.score += attacker.attack * 15; game.stats.damageDealt += attacker.attack; }
    logEvent(game, `${attacker.name} strikes ${other.name} for ${attacker.attack}.`);
  } else {
    const defender = other.board.find((creature) => creature.uid === targetUid);
    if (!defender) return false;
    const bonus = elementBeats(attacker.element, defender.element) ? 1 : 0;
    const dealt = attacker.attack + bonus;
    logEvent(game, bonus
      ? `${attacker.name} hits ${defender.name} for ${dealt} (element edge +1).`
      : `${attacker.name} hits ${defender.name} for ${dealt}.`);
    damageCreature(game, other, defender, dealt, attacker.name);
    if (side === 'player') game.score += dealt * 8;
    // The defender strikes back with its own attack value.
    if (defender.health > 0 || other.board.includes(defender)) {
      damageCreature(game, who, attacker, defender.attack, defender.name);
    }
  }
  sweepDead(game);
  checkForWinner(game);
  return true;
}

function damageCreature(game, owner, creature, amount, sourceName) {
  creature.health -= amount;
  if (creature.health <= 0) {
    logEvent(game, `${creature.name} falls to ${sourceName}.`);
  }
}

export function sweepDead(game) {
  for (const side of ['player', 'foe']) {
    const who = game[side];
    const dead = who.board.filter((creature) => creature.health <= 0);
    who.board = who.board.filter((creature) => creature.health > 0);
    for (const creature of dead) {
      who.discard.push(creature.cardId);
      if (side === 'player') game.stats.creaturesLost += 1;
      else { game.stats.creaturesSlain += 1; game.score += 40 + creature.cost * 10; }
    }
  }
}

export function checkForWinner(game) {
  if (game.winner) return game.winner;
  if (game.foe.life <= 0 && game.player.life > 0) game.winner = 'player';
  else if (game.player.life <= 0) game.winner = 'foe';
  if (game.winner) {
    game.phase = 'over';
    game.screen = game.winner === 'player' ? 'win' : 'loss';
    if (game.winner === 'player') game.score += 300 + Math.max(0, game.player.life) * 10;
    logEvent(game, game.winner === 'player' ? 'Captain Sable\'s lantern goes dark.' : 'Your lantern goes dark.');
  }
  return game.winner;
}

// ---- Captain Sable's brain -------------------------------------------------
// Greedy but not suicidal: play the most expensive affordable cards first,
// take lethal, clear Guards, make favourable trades (kill without dying,
// using the element edge), and otherwise go for the hero.

export function aiChoosePlay(game, side = 'foe') {
  const who = game[side];
  let best = -1;
  let bestCost = -1;
  who.hand.forEach((cardId, index) => {
    const def = CARD_BY_ID[cardId];
    if (def.cost <= who.lanterns && who.board.length < BOARD_LIMIT && def.cost > bestCost) {
      best = index;
      bestCost = def.cost;
    }
  });
  return best;
}

export function aiChooseAttack(game, side = 'foe') {
  const who = game[side];
  const other = side === 'player' ? game.foe : game.player;
  const ready = who.board.filter((creature) => creature.ready);
  if (ready.length === 0) return null;
  const targets = legalTargets(game, side);
  const faceDamage = ready.reduce((sum, creature) => sum + creature.attack, 0);

  for (const attacker of ready) {
    // Lethal on the hero, now or as part of a full face push.
    if (targets.includes('hero') && (attacker.attack >= other.life || faceDamage >= other.life)) {
      return { attackerUid: attacker.uid, targetUid: 'hero' };
    }
    // Favourable trade: kill a creature and survive the strike-back.
    const killable = other.board
      .filter((defender) => targets.includes(defender.uid))
      .filter((defender) => attacker.attack + (elementBeats(attacker.element, defender.element) ? 1 : 0) >= defender.health)
      .filter((defender) => defender.attack < attacker.health || defender.ability === 'guard')
      .sort((a, b) => b.attack - a.attack)[0];
    if (killable) return { attackerUid: attacker.uid, targetUid: killable.uid };
  }
  // No good trade: hit the hero if allowed, else chip the biggest Guard.
  const attacker = ready.sort((a, b) => b.attack - a.attack)[0];
  if (targets.includes('hero')) return { attackerUid: attacker.uid, targetUid: 'hero' };
  const guard = other.board
    .filter((creature) => targets.includes(creature.uid))
    .sort((a, b) => a.health - b.health)[0];
  return guard ? { attackerUid: attacker.uid, targetUid: guard.uid } : null;
}

// One full AI turn, synchronously. The browser paces the same steps with
// timers for readability; tests and balance sims call this directly.
export function aiTakeTurn(game, side = 'foe') {
  beginTurn(game, side);
  let guard = 0;
  while (!game.winner && guard++ < 40) {
    const playIndex = aiChoosePlay(game, side);
    if (playIndex >= 0) { playCard(game, side, playIndex); continue; }
    const move = aiChooseAttack(game, side);
    if (move) { attack(game, side, move.attackerUid, move.targetUid); continue; }
    break;
  }
  return game;
}
