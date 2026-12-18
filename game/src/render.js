// Ember & Tide — canvas renderer. One 1280x720 stage, scaled to fit the
// window. Everything is drawn in code: the night-harbour table, parchment
// cards with element totems, hero portraits, lantern energy pips, and the
// title / victory / defeat screens. No image files, no network.

import { ABILITY_TEXT, CARD_BY_ID, ELEMENTS } from './cards.js';
import { BOARD_LIMIT, HAND_LIMIT } from './engine.js';

export const STAGE_W = 1280;
export const STAGE_H = 720;

const INK = '#12222e';
const PARCHMENT = '#f7ecd2';
const BRASS = '#e8b34b';
const CREAM = '#fdf6e3';

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function centred(ctx, text, x, y) {
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

// ---- layout: the single source of truth for hit rectangles ----------------
export function layout(game, ui = {}) {
  const centreX = 644;
  const handW = 124; const handH = 178;
  const handCount = game.player.hand.length;
  const handStep = handCount > 6 ? 112 : handCount > 5 ? 124 : 132;
  const handStartX = centreX - ((handCount - 1) * handStep + handW) / 2;
  const hand = game.player.hand.map((cardId, index) => ({
    kind: 'hand', index, cardId,
    x: handStartX + index * handStep,
    y: 528 - (ui.selectedHand === index ? 22 : 0),
    w: handW, h: handH,
  }));

  const boardRow = (creatures, y) => {
    const w = 106; const h = 148; const step = 118;
    const startX = centreX - ((BOARD_LIMIT - 1) * step + w) / 2;
    return creatures.map((creature, index) => ({
      kind: 'board', uid: creature.uid, index,
      x: startX + index * step, y, w, h,
    }));
  };

  return {
    hand,
    playerBoard: boardRow(game.player.board, 360),
    foeBoard: boardRow(game.foe.board, 172),
    foeHero: { kind: 'foeHero', x: 20, y: 62, w: 218, h: 112 },
    playerHero: { kind: 'playerHero', x: 20, y: 540, w: 218, h: 150 },
    endTurn: { kind: 'endTurn', x: 1064, y: 360, w: 196, h: 58 },
    playButton: { kind: 'play', x: 490, y: 596, w: 300, h: 64 },
    againButton: { kind: 'again', x: 490, y: 540, w: 300, h: 62 },
    helpButton: { kind: 'help', x: 1064, y: 620, w: 92, h: 44 },
    muteButton: { kind: 'mute', x: 1168, y: 620, w: 92, h: 44 },
  };
}

// ---- backdrop --------------------------------------------------------------
function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  sky.addColorStop(0, '#0a1c2c');
  sky.addColorStop(0.55, '#0d2f3a');
  sky.addColorStop(1, '#08222e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Distant harbour lanterns, gently bobbing.
  for (let i = 0; i < 46; i++) {
    const x = hash(`lx${i}`) * STAGE_W;
    const y = 24 + hash(`ly${i}`) * 300;
    const bob = Math.sin(time / 900 + i * 1.7) * 3;
    const r = 2 + hash(`lr${i}`) * 4;
    const glow = ctx.createRadialGradient(x, y + bob, 0, x, y + bob, r * 5);
    glow.addColorStop(0, 'rgba(255,196,92,0.85)');
    glow.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y + bob, r * 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(x, y + bob, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }

  // The table: a broad teal oval with a brass rim.
  const table = ctx.createRadialGradient(644, 380, 120, 644, 380, 620);
  table.addColorStop(0, '#17605a');
  table.addColorStop(0.7, '#0f4548');
  table.addColorStop(1, '#0a3038');
  ctx.fillStyle = table;
  ctx.beginPath(); ctx.ellipse(644, 388, 560, 330, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(644, 388, 560, 330, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(253,246,227,0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(644, 388, 516, 296, 0, 0, Math.PI * 2); ctx.stroke();

  // Wave stitching across the felt.
  ctx.strokeStyle = 'rgba(140,220,210,0.13)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    ctx.beginPath();
    for (let x = 150; x <= 1140; x += 14) {
      const y = 210 + row * 92 + Math.sin(x / 46 + row * 1.9) * 7;
      if (x === 150) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

// ---- element glyphs & creature totems --------------------------------------
function drawGlyph(ctx, glyph, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  const s = size;
  if (glyph === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.55, 0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.62, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
  } else if (glyph === 'leaf') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.7);
    ctx.bezierCurveTo(-s * 0.7, -s * 0.55, s * 0.25, -s * 0.85, s * 0.8, -s * 0.8);
    ctx.bezierCurveTo(s * 0.75, s * 0.35, -s * 0.1, s * 0.75, -s * 0.7, s * 0.7);
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, s * 0.14);
    ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.6); ctx.lineTo(s * 0.62, -s * 0.62); ctx.stroke();
  } else if (glyph === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(s * 0.25, -s);
    ctx.lineTo(-s * 0.55, s * 0.18);
    ctx.lineTo(-s * 0.02, s * 0.18);
    ctx.lineTo(-s * 0.3, s);
    ctx.lineTo(s * 0.62, -s * 0.22);
    ctx.lineTo(s * 0.05, -s * 0.22);
    ctx.closePath(); ctx.fill();
  } else { // wave
    ctx.lineWidth = Math.max(2, s * 0.3);
    ctx.lineCap = 'round';
    for (const dy of [-s * 0.38, s * 0.28]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, dy);
      ctx.bezierCurveTo(-s * 0.4, dy - s * 0.55, s * 0.05, dy + s * 0.4, s * 0.45, dy - s * 0.1);
      ctx.bezierCurveTo(s * 0.65, dy - s * 0.35, s * 0.8, dy - s * 0.3, s * 0.88, dy - s * 0.05);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A stylised totem silhouette per body family, painted in element colours.
// The name hash varies spots / crest / horns so siblings still differ.
function drawTotem(ctx, card, x, y, w, h) {
  const el = ELEMENTS[card.element];
  const seed = hash(card.name);
  const cx = x + w / 2;
  const cy = y + h / 2 + 4;
  const u = Math.min(w, h) / 100;
  ctx.save();
  // art window
  const art = ctx.createLinearGradient(x, y, x, y + h);
  art.addColorStop(0, el.colour);
  art.addColorStop(1, el.deep);
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = art; ctx.fill();
  ctx.clip();
  // sun/moon disc behind the creature
  ctx.fillStyle = 'rgba(253,246,227,0.30)';
  ctx.beginPath(); ctx.arc(cx + (seed - 0.5) * 26 * u, cy - 16 * u, 27 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(18,34,46,0.16)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(x + hash(card.name + i) * w, y + h - 6 - i * 7 * u, w * 0.62, 7 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const body = '#17303e';
  const belly = 'rgba(253,246,227,0.85)';
  ctx.fillStyle = body;
  ctx.strokeStyle = body;
  const eye = (ex, ey) => {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(ex, ey, 3.1 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body;
  };

  if (card.body === 'beast') {
    ctx.beginPath(); ctx.ellipse(cx - 4 * u, cy + 8 * u, 30 * u, 19 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 24 * u, cy - 8 * u, 15 * u, 0, Math.PI * 2); ctx.fill();
    for (const dx of [14, 30]) { // ears
      ctx.beginPath();
      ctx.moveTo(cx + dx * u, cy - 20 * u);
      ctx.lineTo(cx + (dx + 5) * u, cy - 34 * u);
      ctx.lineTo(cx + (dx + 10) * u, cy - 19 * u);
      ctx.closePath(); ctx.fill();
    }
    ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 32 * u, cy + 2 * u);
    ctx.quadraticCurveTo(cx - 46 * u, cy - 14 * u, cx - 38 * u, cy - 26 * u); ctx.stroke();
    for (const dx of [-22, -8, 12, 24]) ctx.fillRect(cx + dx * u - 3 * u, cy + 20 * u, 6 * u, 14 * u);
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(cx + 2 * u, cy + 14 * u, 17 * u, 9 * u, 0, 0, Math.PI * 2); ctx.fill();
    eye(cx + 28 * u, cy - 11 * u);
  } else if (card.body === 'bird') {
    ctx.beginPath(); ctx.ellipse(cx, cy + 6 * u, 20 * u, 27 * u, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 16 * u, cy - 22 * u, 12 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = BRASS; // beak
    ctx.beginPath();
    ctx.moveTo(cx + 26 * u, cy - 24 * u); ctx.lineTo(cx + 42 * u, cy - 18 * u); ctx.lineTo(cx + 25 * u, cy - 14 * u);
    ctx.closePath(); ctx.fill(); ctx.fillStyle = body;
    ctx.beginPath(); // crest
    ctx.moveTo(cx + 8 * u, cy - 32 * u); ctx.lineTo(cx + 2 * u, cy - 46 * u); ctx.lineTo(cx + 16 * u, cy - 34 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(253,246,227,0.35)'; // wing
    ctx.beginPath(); ctx.ellipse(cx - 6 * u, cy + 4 * u, 11 * u, 20 * u, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); // tail fan
    ctx.moveTo(cx - 14 * u, cy + 26 * u); ctx.lineTo(cx - 34 * u, cy + 44 * u); ctx.lineTo(cx - 4 * u, cy + 38 * u);
    ctx.closePath(); ctx.fill();
    eye(cx + 19 * u, cy - 25 * u);
  } else if (card.body === 'fish') {
    ctx.beginPath(); ctx.ellipse(cx + 2 * u, cy + 4 * u, 34 * u, 18 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); // tail
    ctx.moveTo(cx - 30 * u, cy + 4 * u); ctx.lineTo(cx - 50 * u, cy - 14 * u); ctx.lineTo(cx - 48 * u, cy + 22 * u);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); // dorsal fin
    ctx.moveTo(cx - 8 * u, cy - 12 * u); ctx.lineTo(cx + 4 * u, cy - 28 * u); ctx.lineTo(cx + 14 * u, cy - 11 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(cx + 8 * u, cy + 12 * u, 20 * u, 8 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(253,246,227,0.5)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(cx - 6 * u + i * 12 * u, cy - 2 * u + (i % 2) * 7 * u, 3.4 * u, 0, Math.PI * 2); ctx.fill();
    }
    eye(cx + 24 * u, cy - 2 * u);
  } else if (card.body === 'serpent') {
    ctx.lineWidth = 13 * u; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = cx - 40 * u + i * 3.4 * u;
      const py = cy + 16 * u + Math.sin(i / 3.4) * 13 * u - i * 0.9 * u;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 40 * u, cy - 16 * u, 12 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 2.4 * u;
    ctx.beginPath(); ctx.moveTo(cx + 51 * u, cy - 14 * u); ctx.lineTo(cx + 60 * u, cy - 11 * u); ctx.stroke();
    ctx.fillStyle = 'rgba(253,246,227,0.55)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(cx - 28 * u + i * 17 * u, cy + 12 * u + Math.sin(i * 1.4) * 9 * u, 3 * u, 0, Math.PI * 2); ctx.fill();
    }
    eye(cx + 43 * u, cy - 19 * u);
  } else if (card.body === 'insect') {
    ctx.fillStyle = 'rgba(253,246,227,0.45)'; // wings
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 24 * u, cy - 12 * u, 24 * u, 11 * u, side * -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + side * 20 * u, cy + 8 * u, 18 * u, 9 * u, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(cx, cy + 8 * u, 13 * u, 24 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - 20 * u, 10 * u, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.6 * u; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx + side * 5 * u, cy - 28 * u);
      ctx.quadraticCurveTo(cx + side * 16 * u, cy - 42 * u, cx + side * 24 * u, cy - 40 * u); ctx.stroke();
    }
    ctx.fillStyle = BRASS;
    ctx.beginPath(); ctx.arc(cx, cy + 16 * u, 6 * u, 0, Math.PI * 2); ctx.fill();
    eye(cx - 4 * u, cy - 22 * u); eye(cx + 4 * u, cy - 22 * u);
  } else { // shell
    ctx.beginPath(); ctx.arc(cx - 2 * u, cy + 16 * u, 32 * u, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(253,246,227,0.5)'; ctx.lineWidth = 2.6 * u;
    for (const r of [12, 21, 29]) {
      ctx.beginPath(); ctx.arc(cx - 2 * u, cy + 16 * u, r * u, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(cx + 34 * u, cy + 8 * u, 10 * u, 0, Math.PI * 2); ctx.fill();
    for (const dx of [-26, -10, 8]) ctx.fillRect(cx + dx * u, cy + 16 * u, 7 * u, 12 * u);
    // claw
    ctx.beginPath(); ctx.arc(cx + 30 * u, cy - 12 * u, 9 * u, 0, Math.PI * 2); ctx.fill();
    eye(cx + 37 * u, cy + 5 * u);
  }
  ctx.restore();
}

// ---- one card ---------------------------------------------------------------
const ABILITY_SHORT = {
  guard: 'GUARD', swift: 'SWIFT', spark2: 'SPARK 2', spark3: 'SPARK 3',
  mend3: 'MEND 3', mend5: 'MEND 5', draw1: 'DRAW', surge1: 'SURGE', none: '',
};

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const el = ELEMENTS[card.element];
  ctx.save();
  if (opts.rotation) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.rotation);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  // shadow + parchment body
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  const face = ctx.createLinearGradient(x, y, x, y + h);
  face.addColorStop(0, '#fdf6e3');
  face.addColorStop(1, PARCHMENT);
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = face; ctx.fill();
  ctx.lineWidth = opts.selected ? 4 : 2;
  ctx.strokeStyle = opts.selected ? BRASS : el.deep;
  ctx.stroke();
  if (opts.ready) {
    ctx.strokeStyle = 'rgba(120,255,170,0.9)';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 14); ctx.stroke();
  }
  if (opts.dimmed) { ctx.fillStyle = 'rgba(10,25,35,0.45)'; roundRect(ctx, x, y, w, h, 12); ctx.fill(); }

  // name banner
  ctx.fillStyle = el.deep;
  roundRect(ctx, x + 5, y + 5, w - 10, h * 0.155, 7); ctx.fill();
  ctx.fillStyle = CREAM;
  let nameSize = Math.max(11, w * 0.108);
  ctx.font = `bold ${nameSize}px Georgia, serif`;
  while (ctx.measureText(card.name).width > w - 54 && nameSize > 9) {
    nameSize -= 0.5;
    ctx.font = `bold ${nameSize}px Georgia, serif`;
  }
  centred(ctx, card.name, x + w / 2 + 4, y + h * 0.105);

  // art window
  const artY = y + h * 0.185;
  const artH = h * 0.40;
  drawTotem(ctx, card, x + 7, artY, w - 14, artH);
  drawGlyph(ctx, el.glyph, x + w - 17, artY + 15, 9, 'rgba(253,246,227,0.95)');

  // element + ability pill
  const pillY = artY + artH + 5;
  ctx.fillStyle = el.colour;
  roundRect(ctx, x + 7, pillY, w - 14, h * 0.105, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(9.5, w * 0.082)}px Verdana, sans-serif`;
  const pill = ABILITY_SHORT[card.ability]
    ? `${el.label.toUpperCase()} · ${ABILITY_SHORT[card.ability]}`
    : el.label.toUpperCase();
  centred(ctx, pill, x + w / 2, pillY + h * 0.078);

  // rules text (hand cards) or flavour (board cards keep it short)
  ctx.fillStyle = INK;
  if (opts.fullText) {
    ctx.font = `${Math.max(9, w * 0.076)}px Verdana, sans-serif`;
    const lines = ABILITY_TEXT[card.ability].split('\n').slice(0, 2);
    lines.forEach((line, i) => centred(ctx, line, x + w / 2, pillY + h * 0.175 + i * w * 0.105));
  }

  // cost orb (top-left), attack sword (bottom-left), health heart (bottom-right)
  const orb = (ox, oy, r, fill, label, fontScale = 1) => {
    ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = CREAM; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${r * 1.15 * fontScale}px Verdana, sans-serif`;
    centred(ctx, String(label), ox, oy + r * 0.42);
  };
  orb(x + 15, y + 15, Math.max(12, w * 0.115), '#2456a6', card.cost);
  const statR = Math.max(13, w * 0.125);
  orb(x + 16, y + h - 16, statR, '#b23a2e', card.attack);
  const hurt = card.health < (card.maxHealth ?? card.health);
  orb(x + w - 16, y + h - 16, statR, hurt ? '#c0392b' : '#2e7d4f', card.health);
  ctx.fillStyle = 'rgba(18,34,46,0.75)';
  ctx.font = `bold ${Math.max(8, w * 0.062)}px Verdana, sans-serif`;
  centred(ctx, 'ATK', x + 16 + statR + 11, y + h - 12);
  centred(ctx, 'HP', x + w - 16 - statR - 9, y + h - 12);

  if (opts.sleeping) {
    ctx.fillStyle = 'rgba(253,246,227,0.95)';
    ctx.font = `bold ${w * 0.16}px Georgia, serif`;
    centred(ctx, 'z z', x + w - 24, y + h * 0.34);
  }
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h, rotation = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rotation);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -w / 2 + 3, -h / 2 + 5, w, h, 10); ctx.fill();
  const back = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  back.addColorStop(0, '#274b63');
  back.addColorStop(1, '#122c3f');
  roundRect(ctx, -w / 2, -h / 2, w, h, 10);
  ctx.fillStyle = back; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = BRASS; ctx.stroke();
  ctx.strokeStyle = 'rgba(232,179,75,0.6)';
  roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 7); ctx.stroke();
  // lantern emblem
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.20, h * 0.20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8f2d12';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.10, h * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -h * 0.20); ctx.lineTo(0, -h * 0.32); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w * 0.14, h * 0.28); ctx.lineTo(w * 0.14, h * 0.28); ctx.stroke();
  ctx.restore();
}

// ---- hero panels -------------------------------------------------------------
function drawPortrait(ctx, side, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  const bg = ctx.createLinearGradient(x, y - r, x, y + r);
  if (side === 'foe') { bg.addColorStop(0, '#5b2a3a'); bg.addColorStop(1, '#2c1420'); }
  else { bg.addColorStop(0, '#1d5c57'); bg.addColorStop(1, '#0e3532'); }
  ctx.fillStyle = bg; ctx.fill();
  ctx.clip();
  // shoulders / coat
  ctx.fillStyle = side === 'foe' ? '#3a1f2b' : '#14403d';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.78, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.moveTo(x - r * 0.16, y + r * 0.42); ctx.lineTo(x + r * 0.16, y + r * 0.42); ctx.lineTo(x, y + r * 0.78); ctx.closePath(); ctx.fill();
  // face
  ctx.fillStyle = side === 'foe' ? '#e8b48f' : '#f0c49c';
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.08, r * 0.42, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  // hair / hood
  ctx.fillStyle = side === 'foe' ? '#241722' : '#0f2e2b';
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.42, r * 0.5, r * 0.34, 0, Math.PI, 0); ctx.fill();
  if (side === 'foe') { // captain's hat
    ctx.fillStyle = '#1c2430';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.52, r * 0.72, r * 0.20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.66, r * 0.44, r * 0.30, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = BRASS;
    ctx.beginPath(); ctx.arc(x, y - r * 0.62, r * 0.10, 0, Math.PI * 2); ctx.fill();
  } else { // lantern keeper's hood point + scarf
    ctx.fillStyle = '#0f2e2b';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r * 0.3); ctx.lineTo(x + r * 0.1, y - r * 1.02); ctx.lineTo(x + r * 0.5, y - r * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.36, r * 0.4, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
  // eyes + mouth
  ctx.fillStyle = INK;
  for (const dx of [-0.16, 0.16]) {
    ctx.beginPath(); ctx.arc(x + dx * r, y - r * 0.10, r * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, r * 0.04); ctx.lineCap = 'round';
  ctx.beginPath();
  if (side === 'foe') { ctx.moveTo(x - r * 0.14, y + r * 0.20); ctx.quadraticCurveTo(x, y + r * 0.13, x + r * 0.16, y + r * 0.18); }
  else { ctx.moveTo(x - r * 0.13, y + r * 0.16); ctx.quadraticCurveTo(x, y + r * 0.26, x + r * 0.13, y + r * 0.16); }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = BRASS; ctx.stroke();
}

function drawLanternPips(ctx, who, x, y) {
  for (let i = 0; i < Math.max(who.maxLanterns, 1); i++) {
    const px = x + i * 21;
    const lit = i < who.lanterns;
    ctx.beginPath(); ctx.ellipse(px, y, 7.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ffb84d' : 'rgba(253,246,227,0.16)';
    ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = lit ? '#ffe1a1' : 'rgba(253,246,227,0.35)'; ctx.stroke();
    if (lit) drawGlyph(ctx, 'flame', px, y + 1, 4.6, '#8f2d12');
  }
}

function drawHeroPanel(ctx, game, side, rect, ui) {
  const who = game[side];
  const targetable = ui.legalTargetHero && side === 'foe';
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.88)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14); ctx.fill();
  ctx.lineWidth = targetable ? 4 : 2;
  ctx.strokeStyle = targetable ? '#ff7a59' : 'rgba(232,179,75,0.75)';
  ctx.stroke();
  drawPortrait(ctx, side, rect.x + 44, rect.y + 46, 34);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(who.name, rect.x + 88, rect.y + 36);
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(253,246,227,0.75)';
  wrapText(ctx, who.title, 122).slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, rect.x + 88, rect.y + 54 + i * 14);
  });
  // life heart
  const hx = rect.x + 44; const hy = rect.y + rect.h - 30;
  ctx.fillStyle = who.life <= 8 ? '#ff5a4e' : '#e23b3b';
  ctx.beginPath();
  ctx.moveTo(hx, hy + 16);
  ctx.bezierCurveTo(hx - 24, hy - 2, hx - 13, hy - 20, hx, hy - 8);
  ctx.bezierCurveTo(hx + 13, hy - 20, hx + 24, hy - 2, hx, hy + 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Verdana, sans-serif';
  centred(ctx, String(Math.max(0, who.life)), hx, hy + 5);
  ctx.fillStyle = 'rgba(253,246,227,0.85)';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText(`LIFE ${Math.max(0, who.life)}/${who.maxLife}`, rect.x + 76, hy + 5);
  if (side === 'player') {
    ctx.fillStyle = 'rgba(253,246,227,0.85)';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillText(`LANTERNS ${who.lanterns}/${who.maxLanterns}`, rect.x + 76, hy + 24);
  } else {
    ctx.fillText(`Deck ${who.deck.length} · Hand ${who.hand.length}`, rect.x + 76, hy + 24);
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, opts = {}) {
  ctx.save();
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (opts.disabled) { grad.addColorStop(0, '#4a5a63'); grad.addColorStop(1, '#33414a'); }
  else if (opts.primary) { grad.addColorStop(0, '#f0a63c'); grad.addColorStop(1, '#c96a1e'); }
  else { grad.addColorStop(0, '#1d5c57'); grad.addColorStop(1, '#123f3c'); }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, rect.x + 3, rect.y + 5, rect.w, rect.h, 14); ctx.fill();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = opts.disabled ? '#6b7c86' : BRASS; ctx.stroke();
  ctx.fillStyle = opts.disabled ? 'rgba(253,246,227,0.55)' : '#ffffff';
  ctx.font = `bold ${opts.fontSize ?? 21}px Georgia, serif`;
  centred(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (opts.fontSize ?? 21) * 0.36);
  ctx.restore();
}

function drawElementRing(ctx, x, y, r) {
  const order = ['ember', 'grove', 'storm', 'tide'];
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.82)';
  roundRect(ctx, x - r - 14, y - r - 30, (r + 14) * 2, (r + 14) * 2 + 8, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 12.5px Verdana, sans-serif';
  centred(ctx, 'ELEMENT EDGE +1', x, y - r - 10);
  order.forEach((key, i) => {
    const angle = -Math.PI / 2 + i * (Math.PI / 2);
    const px = x + Math.cos(angle) * r * 0.72;
    const py = y + Math.sin(angle) * r * 0.72;
    ctx.beginPath(); ctx.arc(px, py, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENTS[key].colour; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = CREAM; ctx.stroke();
    drawGlyph(ctx, ELEMENTS[key].glyph, px, py, r * 0.20, '#ffffff');
    // arrow to the element it beats (next in the ring)
    const mid = angle + Math.PI / 4;
    const mx = x + Math.cos(mid) * r * 0.72;
    const my = y + Math.sin(mid) * r * 0.72;
    ctx.fillStyle = BRASS;
    ctx.font = 'bold 15px Verdana, sans-serif';
    centred(ctx, '›', mx, my + 5);
  });
  ctx.fillStyle = 'rgba(253,246,227,0.85)';
  ctx.font = '9px Verdana, sans-serif';
  centred(ctx, 'Ember›Grove›Storm›Tide›Ember', x, y + r + 22);
  ctx.restore();
}

// ---- screens ------------------------------------------------------------------
export function drawTitle(ctx, game, ui, time) {
  drawBackdrop(ctx, time);
  const rects = layout(game, ui);
  // fanned showcase cards
  const showcase = ['magma-eel', 'abyss-whale', 'root-serpent', 'tempest-owl', 'forge-turtle'];
  showcase.forEach((id, i) => {
    const def = CARD_BY_ID[id];
    const card = { ...def, maxHealth: def.health };
    drawCard(ctx, card, 640 - 62 + (i - 2) * 118, 318 + Math.abs(i - 2) * 16, 124, 178,
      { rotation: (i - 2) * 0.13, fullText: true });
  });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('EMBER & TIDE', 644, 128);
  const titleGrad = ctx.createLinearGradient(0, 40, 0, 140);
  titleGrad.addColorStop(0, '#ffe9b0');
  titleGrad.addColorStop(0.55, '#f0a63c');
  titleGrad.addColorStop(1, '#c94f1e');
  ctx.fillStyle = titleGrad;
  ctx.fillText('EMBER & TIDE', 640, 124);
  ctx.fillStyle = CREAM;
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Duel of the Lantern Fleet', 640, 172);
  ctx.font = '17px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(253,246,227,0.92)';
  ctx.fillText('Out-duel Captain Sable: play creatures, spend lanterns,', 640, 212);
  ctx.fillText('strike with the element edge, and darken her lantern first.', 640, 238);
  ctx.restore();

  drawElementRing(ctx, 128, 430, 62);
  // how-to panel, right
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.88)';
  roundRect(ctx, 992, 330, 268, 228, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('How to duel', 1016, 362);
  ctx.fillStyle = CREAM;
  ctx.font = '14.5px Verdana, sans-serif';
  const lines = [
    '• Click a hand card to play it',
    '  (cost = lanterns, top-left).',
    '• Click a glowing creature,',
    '  then its target. GUARD first!',
    '• SWIFT attacks at once; others',
    '  wait a turn. Element edge +1.',
    '• Both heroes: 30 life. First',
    '  lantern to go dark loses.',
    '• Keys: 1–8, Enter, E end turn,',
    '  H help, M mute, R restart.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 1016, 388 + i * 18));
  ctx.restore();

  drawButton(ctx, rects.playButton, '▶  LIGHT THE LANTERNS', { primary: true, fontSize: 23 });
  ctx.fillStyle = 'rgba(253,246,227,0.8)';
  ctx.font = '14px Verdana, sans-serif';
  centred(ctx, '24 original cards · 4 elements · one very smug captain', 640, 694);
  return rects;
}

export function drawTable(ctx, game, ui, time) {
  drawBackdrop(ctx, time);
  const rects = layout(game, ui);

  // top bar
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,28,0.92)';
  ctx.fillRect(0, 0, STAGE_W, 50);
  ctx.fillStyle = BRASS;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('EMBER & TIDE', 22, 34);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 17px Verdana, sans-serif';
  centred(ctx, `TURN ${Math.max(1, game.turn)}`, 560, 33);
  centred(ctx, game.phase === 'ai' ? 'CAPTAIN SABLE MOVES…' : 'YOUR MOVE', 700, 33);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe1a1';
  ctx.fillText(`SCORE ${game.score}`, 1256, 33);
  ctx.textAlign = 'left';
  ctx.restore();

  drawHeroPanel(ctx, game, 'foe', rects.foeHero, ui);
  drawHeroPanel(ctx, game, 'player', rects.playerHero, ui);
  drawElementRing(ctx, 129, 300, 56);

  // foe hand: card backs across the top
  const foeHand = game.foe.hand.length;
  foeHand && game.foe.hand.forEach((_, i) => {
    const step = foeHand > 5 ? 52 : 66;
    const startX = 644 - ((foeHand - 1) * step + 60) / 2;
    drawCardBack(ctx, startX + i * step, 60, 60, 86, (i - (foeHand - 1) / 2) * 0.05);
  });
  ctx.fillStyle = 'rgba(253,246,227,0.85)';
  ctx.font = 'bold 12px Verdana, sans-serif';
  centred(ctx, `CAPTAIN SABLE'S HAND · ${foeHand}`, 644, 162);

  // empty board slots
  const slotRow = (y, count) => {
    for (let i = count; i < BOARD_LIMIT; i++) {
      const step = 118;
      const startX = 644 - ((BOARD_LIMIT - 1) * step + 106) / 2 + i * step;
      if (count === 0 && i > 0) break;
      ctx.save();
      ctx.strokeStyle = 'rgba(253,246,227,0.22)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.6;
      roundRect(ctx, startX, y, 106, 148, 12); ctx.stroke();
      ctx.restore();
      if (count === 0) {
        ctx.fillStyle = 'rgba(253,246,227,0.4)';
        ctx.font = '13px Verdana, sans-serif';
        centred(ctx, 'no creatures yet', 644, y + 78);
      }
    }
  };
  slotRow(172, game.foe.board.length);
  slotRow(360, game.player.board.length);

  // boards
  game.foe.board.forEach((creature, i) => {
    const r = rects.foeBoard[i];
    drawCard(ctx, creature, r.x, r.y, r.w, r.h, {
      selected: ui.legalTargets?.includes(creature.uid),
      sleeping: false,
    });
  });
  game.player.board.forEach((creature, i) => {
    const r = rects.playerBoard[i];
    drawCard(ctx, creature, r.x, r.y, r.w, r.h, {
      selected: ui.selectedAttacker === creature.uid,
      ready: creature.ready && game.phase === 'player',
      sleeping: !creature.ready && game.phase === 'player',
      dimmed: game.phase === 'player' && !creature.ready && ui.selectedAttacker != null,
    });
  });

  // centre banner
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.88)';
  roundRect(ctx, 330, 326, 628, 30, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 16.5px Verdana, sans-serif';
  centred(ctx, ui.banner || game.banner || '', 644, 347);
  ctx.restore();

  // log panel (right rail)
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.86)';
  roundRect(ctx, 1064, 62, 196, 284, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('Harbour log', 1082, 90);
  ctx.fillStyle = 'rgba(253,246,227,0.92)';
  ctx.font = '11.5px Verdana, sans-serif';
  let ly = 114;
  for (const entry of game.log.slice(-9)) {
    for (const line of wrapText(ctx, entry, 166).slice(0, 2)) {
      ctx.fillText(line, 1082, ly);
      ly += 15;
    }
    ly += 3;
    if (ly > 336) break;
  }
  ctx.restore();

  drawButton(ctx, rects.endTurn,
    game.phase === 'ai' ? 'SABLE MOVES…' : 'END TURN  ⏎',
    { primary: game.phase === 'player', disabled: game.phase !== 'player', fontSize: 20 });

  // your lanterns / deck summary under End Turn
  ctx.save();
  ctx.fillStyle = 'rgba(8,28,38,0.86)';
  roundRect(ctx, 1064, 432, 196, 168, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.fillText(`Lanterns ${game.player.lanterns}/${game.player.maxLanterns}`, 1082, 460);
  drawLanternPips(ctx, game.player, 1090, 484);
  ctx.fillStyle = CREAM;
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText(`Your deck: ${game.player.deck.length}`, 1082, 518);
  ctx.fillText(`Hand: ${game.player.hand.length}/${HAND_LIMIT}`, 1082, 540);
  ctx.fillText(`Felled: ${game.stats.creaturesSlain} · Lost: ${game.stats.creaturesLost}`, 1082, 562);
  ctx.fillStyle = 'rgba(253,246,227,0.7)';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText('Click card = play · glowing', 1082, 584);
  ctx.fillText('creature = attack · E = end', 1082, 598);
  ctx.restore();

  drawButton(ctx, rects.helpButton, 'HELP', { fontSize: 15 });
  drawButton(ctx, rects.muteButton, ui.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 13 });

  // player hand (drawn last, on top)
  rects.hand.forEach((r, i) => {
    const def = CARD_BY_ID[r.cardId];
    const card = { ...def, maxHealth: def.health };
    const affordable = def.cost <= game.player.lanterns && game.phase === 'player';
    drawCard(ctx, card, r.x, r.y, r.w, r.h, {
      fullText: true,
      selected: ui.selectedHand === i,
      dimmed: game.phase === 'player' && !affordable,
    });
    ctx.fillStyle = 'rgba(8,28,38,0.85)';
    ctx.beginPath(); ctx.arc(r.x + r.w - 13, r.y + 13, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 12px Verdana, sans-serif';
    centred(ctx, String(i + 1), r.x + r.w - 13, r.y + 17);
  });

  if (ui.help) drawHelp(ctx);
  return rects;
}

function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,14,20,0.72)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.fillStyle = '#0d2b36';
  roundRect(ctx, 340, 110, 600, 500, 18); ctx.fill();
  ctx.strokeStyle = BRASS; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.font = 'bold 30px Georgia, serif';
  centred(ctx, 'How to duel', 640, 162);
  ctx.fillStyle = CREAM;
  ctx.font = '16.5px Verdana, sans-serif';
  const lines = [
    'Goal: reduce Captain Sable from 30 life to 0',
    'before she does the same to you.',
    '',
    'Each turn your lanterns refill and grow by 1',
    '(up to 10). A card costs the number in its',
    'blue orb. Your row holds at most 5 creatures.',
    '',
    'Creatures attack from the turn after they',
    'arrive — SWIFT ones attack immediately.',
    'GUARD creatures must be attacked first.',
    'Attacking a creature your element beats',
    '(Ember›Grove›Storm›Tide›Ember) deals +1.',
    'Defenders strike back. An empty deck burns',
    'you for growing fatigue damage.',
    '',
    'Mouse: click hand card to play; click a glowing',
    'creature, then a target or Sable herself.',
    'Keys: 1–8 select · Enter play · E end turn ·',
    'H help · M mute · R restart · Esc cancel.',
  ];
  lines.forEach((line, i) => centred(ctx, line, 640, 202 + i * 23));
  ctx.fillStyle = 'rgba(253,246,227,0.75)';
  ctx.font = '13px Verdana, sans-serif';
  centred(ctx, 'Click anywhere or press H to close', 640, 588);
  ctx.restore();
}

export function drawEnd(ctx, game, ui, time) {
  const rects = drawTable(ctx, game, { ...ui, help: false }, time);
  const won = game.screen === 'win';
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20,26,8,0.55)' : 'rgba(10,10,26,0.62)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // rising lanterns on a win, sinking embers on a loss
  for (let i = 0; i < 26; i++) {
    const x = 180 + hash(`end${i}`) * 920;
    const drift = ((time / 26 + i * 47) % 560);
    const y = won ? 640 - drift : 80 + drift;
    ctx.fillStyle = won ? 'rgba(255,196,92,0.9)' : 'rgba(150,170,200,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = won ? '#8f2d12' : '#22303e';
    ctx.beginPath(); ctx.ellipse(x, y, 3.4, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  const panel = { x: 390, y: 128, w: 500, h: 478 };
  ctx.fillStyle = 'rgba(8,28,38,0.94)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 20); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = won ? BRASS : '#7d8aa0';
  ctx.stroke();
  drawPortrait(ctx, won ? 'player' : 'foe', 640, 222, 52);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = won ? '#ffd98a' : '#c7d2e4';
  ctx.fillText(won ? 'VICTORY' : 'DEFEAT', 640, 338);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(won
    ? 'Captain Sable\'s lantern goes dark. The harbour is yours.'
    : 'Your lantern goes dark. Sable keeps the harbour.', 640, 374);
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillStyle = '#ffe1a1';
  ctx.fillText(`FINAL SCORE  ${game.score}`, 640, 418);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(253,246,227,0.92)';
  const rows = [
    `Your life ${Math.max(0, game.player.life)}/30   ·   Sable's life ${Math.max(0, game.foe.life)}/30`,
    `Turns ${Math.max(1, game.turn)}   ·   Cards played ${game.stats.played}   ·   Attacks ${game.stats.attacks}`,
    `Damage dealt ${game.stats.damageDealt}   ·   Creatures felled ${game.stats.creaturesSlain}   ·   Lost ${game.stats.creaturesLost}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, 640, 452 + i * 27));
  ctx.textAlign = 'left';
  ctx.restore();
  drawButton(ctx, rects.againButton, won ? '▶  DUEL AGAIN' : '▶  TRY AGAIN', { primary: true, fontSize: 23 });
  return rects;
}

export function draw(ctx, game, ui, time) {
  if (game.screen === 'title') return drawTitle(ctx, game, ui, time);
  if (game.screen === 'win' || game.screen === 'loss') return drawEnd(ctx, game, ui, time);
  return drawTable(ctx, game, ui, time);
}
