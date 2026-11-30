// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The stage is a dusk sky-island arena; the fighters are original vector characters
// — SOLA, the lean ember dancer in orange, and TIDE, the bulky wave warden in teal —
// drawn in code, pose by pose, so no art file is ever loaded.

import { FIELD, FONT, PALETTE, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 680, line: 30 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawStage(time) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun and drifting embers.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 430, 74, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffd27a33';
    context.beginPath();
    context.arc(640, 430, 110, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.mountainsFar;
    context.beginPath();
    context.moveTo(0, 520);
    context.lineTo(180, 380); context.lineTo(360, 500); context.lineTo(560, 360);
    context.lineTo(760, 510); context.lineTo(960, 390); context.lineTo(1140, 500);
    context.lineTo(1280, 440); context.lineTo(1280, 612); context.lineTo(0, 612);
    context.closePath(); context.fill();
    context.fillStyle = PALETTE.mountainsNear;
    context.beginPath();
    context.moveTo(0, 560);
    context.lineTo(240, 470); context.lineTo(480, 560); context.lineTo(720, 460);
    context.lineTo(980, 560); context.lineTo(1280, 480); context.lineTo(1280, 612); context.lineTo(0, 612);
    context.closePath(); context.fill();
    // Stage floor.
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 14);
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY + 14, FIELD.width, FIELD.height - FIELD.groundY - 14);
    context.strokeStyle = '#ff7a3c55';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(60, FIELD.groundY + 7);
    context.lineTo(1220, FIELD.groundY + 7);
    context.stroke();
    // Corner pillars with swaying lanterns.
    for (const px of [70, 1210]) {
      context.fillStyle = PALETTE.pillar;
      context.fillRect(px - 14, FIELD.groundY - 190, 28, 190);
      const sway = Math.sin(time * 1.4 + px) * 5;
      context.strokeStyle = '#0a0614';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px, FIELD.groundY - 190);
      context.lineTo(px + sway, FIELD.groundY - 158);
      context.stroke();
      context.fillStyle = PALETTE.lantern;
      roundRect(context, px + sway - 13, FIELD.groundY - 158, 26, 34, 6);
      context.fill();
      context.fillStyle = '#ffe9a8';
      roundRect(context, px + sway - 7, FIELD.groundY - 150, 14, 18, 4);
      context.fill();
    }
    // Drifting embers.
    context.fillStyle = '#ffcf7a';
    for (let i = 0; i < 14; i += 1) {
      const ex = ((i * 173 + time * (12 + i * 2)) % 1300) - 10;
      const ey = 120 + ((i * 97) % 420) - Math.sin(time + i) * 12;
      context.globalAlpha = 0.35 + 0.3 * Math.sin(time * 2 + i);
      context.fillRect(ex, ey, 3, 3);
    }
    context.globalAlpha = 1;
  }

  function drawHealthBar(x, y, w, hp, hpShown, color, flip) {
    context.fillStyle = PALETTE.hpBack;
    roundRect(context, x, y, w, 26, 6);
    context.fill();
    const frac = Math.max(0, hpShown / 100);
    const lagW = w * frac;
    context.fillStyle = PALETTE.hpLag;
    if (flip) { roundRect(context, x + w - lagW, y, lagW, 26, 6); }
    else { roundRect(context, x, y, lagW, 26, 6); }
    context.fill();
    const hpW = w * Math.max(0, hp / 100);
    context.fillStyle = hp <= 25 ? '#ff3b30' : color;
    if (flip) { roundRect(context, x + w - hpW, y, hpW, 26, 6); }
    else { roundRect(context, x, y, hpW, 26, 6); }
    context.fill();
    context.strokeStyle = '#00000088';
    context.lineWidth = 2;
    roundRect(context, x, y, w, 26, 6);
    context.stroke();
  }

  function drawHud(state, time) {
    const [p1, p2] = state.fighters;
    const bw = 470;
    drawHealthBar(40, 26, bw, p1.hp, p1.hpShown, PALETTE.hpP1, false);
    drawHealthBar(FIELD.width - 40 - bw, 26, bw, p2.hp, p2.hpShown, PALETTE.hpP2, true);
    text(p1.name, 40, 84, 24, PALETTE.text, 'left', '700');
    text(p2.name, FIELD.width - 40, 84, 24, PALETTE.text, 'right', '700');
    text(p1.title, 40, 106, 14, PALETTE.muted, 'left');
    text(p2.title, FIELD.width - 40, 106, 14, PALETTE.muted, 'right');
    // Round pips.
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      context.fillStyle = i < p1.roundsWon ? PALETTE.hpP1 : '#ffffff22';
      context.beginPath(); context.arc(52 + i * 26, 122, 8, 0, Math.PI * 2); context.fill();
      context.fillStyle = i < p2.roundsWon ? PALETTE.hpP2 : '#ffffff22';
      context.beginPath(); context.arc(FIELD.width - 52 - i * 26, 122, 8, 0, Math.PI * 2); context.fill();
    }
    // Timer.
    context.fillStyle = '#171224ee';
    context.beginPath(); context.arc(FIELD.width / 2, 52, 34, 0, Math.PI * 2); context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath(); context.arc(FIELD.width / 2, 52, 34, 0, Math.PI * 2); context.stroke();
    const t = Math.ceil(state.timer);
    text(String(t), FIELD.width / 2, 63, 30, t <= 10 ? '#ff5a4d' : PALETTE.timer, 'center', '800');
    // Meter bars.
    const mw = 300;
    context.fillStyle = '#00000066';
    roundRect(context, 40, 138, mw, 10, 5); context.fill();
    context.fillStyle = PALETTE.meterP1;
    roundRect(context, 40, 138, mw * (p1.meter / 100), 10, 5); context.fill();
    context.fillStyle = '#00000066';
    roundRect(context, FIELD.width - 40 - mw, 138, mw, 10, 5); context.fill();
    context.fillStyle = PALETTE.meterP2;
    roundRect(context, FIELD.width - 40 - mw * (p2.meter / 100), 138, mw * (p2.meter / 100), 10, 5); context.fill();
    text('SPECIAL READY — press H', 40, 166, 13, p1.meter >= 50 ? '#ffe08a' : '#ffffff44', 'left', '700');
    text('SPECIAL READY — press /', FIELD.width - 40, 166, 13, p2.meter >= 50 ? '#ffe08a' : '#ffffff44', 'right', '700');
    if (state.phase === PHASE_INTRO || (state.phase === PHASE_FIGHT && state.fightT < 0.6)) {
      const big = state.phase === PHASE_INTRO ? state.banner : 'FIGHT!';
      const scale = 1 + Math.max(0, 0.25 - state.phaseT) * 0.6;
      context.save();
      context.translate(FIELD.width / 2, 330);
      context.scale(scale, scale);
      text(big, 0, 0, 72, '#fff3e0', 'center', '900');
      context.restore();
    }
  }

  function limb(ctx, x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /** One fighter, drawn from its state: idle bob, walk, jump, crouch, guard, strikes, hit, KO. */
  function drawFighter(f, time) {
    const ctx = context;
    const cx = f.x + f.width / 2;
    const feetY = FIELD.groundY - f.y;
    const h = f.height;
    const def = f.def;
    const bob = f.state === 'idle' || f.state === 'win' ? Math.sin(time * 3 + (f.defId === 'tide' ? 2 : 0)) * 3 : 0;
    const crouch = f.state === 'crouch' || f.state === 'block' ? 0.82 : 1;
    const flash = f.flash > 0;
    ctx.save();
    ctx.translate(cx, feetY);
    ctx.scale(f.facing, 1);
    if (f.state === 'ko') {
      // Fallen on the stage, facing up.
      ctx.rotate(-Math.PI / 2 * 0.92);
      ctx.translate(0, 6);
    }
    const topY = -h * crouch + bob;
    const hipY = -h * 0.52 * crouch + bob;
    const shoulderY = -h * 0.86 * crouch + bob;
    const headY = -h * 0.94 * crouch + bob;
    const legSpread = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : f.state === 'crouch' || f.state === 'block' ? 14 : 9;
    const legColor = def.dark;
    // Legs.
    limb(ctx, 0, hipY, -legSpread, 0, 11, legColor);
    limb(ctx, 0, hipY, legSpread, 0, 11, legColor);
    // Back arm.
    limb(ctx, 0, shoulderY, -16, shoulderY + 26, 9, def.dark);
    // Torso: SOLA lean sash, TIDE broad chest plate.
    ctx.fillStyle = flash ? '#ffffff' : def.color;
    if (def.id === 'tide') {
      roundRect(ctx, -24, shoulderY - 4, 48, hipY - shoulderY + 10, 10);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : def.light;
      roundRect(ctx, -24, shoulderY - 4, 48, 12, 6);
      ctx.fill();
    } else {
      roundRect(ctx, -17, shoulderY - 4, 34, hipY - shoulderY + 10, 10);
      ctx.fill();
      // Sash.
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-15, shoulderY + 2);
      ctx.lineTo(15, hipY - 4);
      ctx.stroke();
    }
    // Front arm: extended on a strike, guard up on a block, raised on a win.
    const armColor = flash ? '#ffffff' : def.color;
    if (f.state === 'punch') {
      limb(ctx, 6, shoulderY + 4, 58, shoulderY - 2, 10, armColor);
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(60, shoulderY - 2, 8, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'kick') {
      limb(ctx, 6, shoulderY + 4, 22, shoulderY + 22, 9, armColor);
      limb(ctx, 0, hipY, 62, hipY + 6, 12, legColor);
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(64, hipY + 6, 8, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'special') {
      limb(ctx, 6, shoulderY + 4, 34, shoulderY - 22, 10, armColor);
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(36, shoulderY - 24, 10, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'block' || f.state === 'blockstun') {
      limb(ctx, 6, shoulderY + 4, 26, shoulderY - 14, 10, armColor);
      limb(ctx, 6, shoulderY + 4, 24, shoulderY + 8, 9, def.dark);
    } else if (f.state === 'win') {
      limb(ctx, 6, shoulderY + 4, 26, shoulderY - 34, 9, armColor);
      limb(ctx, -6, shoulderY + 4, -24, shoulderY - 30, 9, def.dark);
    } else if (f.state === 'hit') {
      limb(ctx, 6, shoulderY + 4, -14, shoulderY - 6, 9, armColor);
    } else {
      const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(time * 3) * 3;
      limb(ctx, 6, shoulderY + 4, 20, shoulderY + 24 + swing, 9, armColor);
    }
    // Head.
    ctx.fillStyle = flash ? '#ffffff' : def.skin;
    ctx.beginPath(); ctx.arc(4, headY - 8, 15, 0, Math.PI * 2); ctx.fill();
    // Crest: SOLA a flame tuft, TIDE a wave fin.
    ctx.fillStyle = flash ? '#ffffff' : def.color;
    if (def.id === 'sola') {
      ctx.beginPath();
      ctx.moveTo(-8, headY - 18);
      ctx.lineTo(2, headY - 38);
      ctx.lineTo(10, headY - 20);
      ctx.lineTo(18, headY - 28);
      ctx.lineTo(16, headY - 14);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-10, headY - 14);
      ctx.quadraticCurveTo(6, headY - 36, 22, headY - 16);
      ctx.quadraticCurveTo(8, headY - 20, -10, headY - 14);
      ctx.closePath(); ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#1a1024';
    ctx.beginPath(); ctx.arc(12, headY - 10, 2.6, 0, Math.PI * 2); ctx.fill();
    // Scarf for SOLA, shoulder pads for TIDE.
    if (def.id === 'sola') {
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-4, shoulderY + 2);
      ctx.quadraticCurveTo(-26, shoulderY + 10 + Math.sin(time * 4) * 4, -34, shoulderY + 22);
      ctx.stroke();
    } else {
      ctx.fillStyle = flash ? '#ffffff' : def.dark;
      ctx.beginPath(); ctx.arc(-14, shoulderY + 2, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, shoulderY + 2, 11, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const owner = state.fighters[p.owner];
      const cx = p.x + 17;
      const cy = FIELD.groundY - p.y - 13;
      context.fillStyle = owner.def.accent;
      context.beginPath(); context.arc(cx, cy, 15, 0, Math.PI * 2); context.fill();
      context.fillStyle = owner.def.color;
      context.beginPath(); context.arc(cx, cy, 10, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath(); context.arc(cx - 3, cy - 3, 4, 0, Math.PI * 2); context.fill();
    }
  }

  function drawSparks(state) {
    for (const s of state.sparks) {
      if (!s.active) continue;
      context.globalAlpha = Math.max(0, s.life / s.max);
      context.fillStyle = s.color;
      context.fillRect(s.x - s.size / 2, FIELD.groundY - s.y - s.size / 2, s.size, s.size);
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / 0.8);
      text(f.text, f.x, FIELD.groundY - f.y, 22, f.color, 'center', '800');
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 150 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(context, x, y, PANEL.width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', '900');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, '#ffe08a', 'center', '700');
  }

  function drawTitle(state, cpu, record, time) {
    drawStage(time);
    // Fighters flank the panel, not behind it: draw them at the stage edges.
    const saved = state.fighters.map((f) => f.x);
    state.fighters[0].x = 150;
    state.fighters[1].x = FIELD.width - 150 - state.fighters[1].width;
    for (const f of state.fighters) drawFighter(f, time);
    state.fighters[0].x = saved[0];
    state.fighters[1].x = saved[1];
    context.fillStyle = '#0d0a1866';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('EMBER CLASH', FIELD.width / 2, 118, 84, '#fff3e0', 'center', '900');
    text('A two-player fighting game — one keyboard, one arena', FIELD.width / 2, 158, 22, '#ffc46b', 'center');
    const lines = [
      'P1  SOLA  —  A / D move · W jump · S block · F punch · G kick · H special',
      'P2  TIDE  —  ← / → move · ↑ jump · ↓ block · , punch · . kick · / special',
      'Hold away from your rival to block · Special costs half a meter · First to 2 rounds',
      `P2 is ${cpu ? 'CPU — press C for a human rival' : 'HUMAN — press C for a CPU rival'}`,
      record ? `Record this browser: ${record}` : 'No matches played yet in this browser',
    ];
    drawPanel('HOW TO FIGHT', lines, 'Press SPACE or click to fight  ·  P pause · M mute', '#ff7a3c');
  }

  function draw(state, screen, cpu, record, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, cpu, record, time);
      return;
    }
    drawStage(time);
    drawProjectiles(state);
    // The fighter further back draws first.
    const order = [...state.fighters].sort((a, b) => a.y - b.y);
    for (const f of order) drawFighter(f, time);
    drawSparks(state);
    drawHud(state, time);
    if (state.phase === PHASE_ROUND_END && state.phaseT > 0.9) {
      text(state.banner, FIELD.width / 2, 300, 84, state.banner === 'K.O.!' ? PALETTE.ko : PALETTE.text, 'center', '900');
      if (state.winner >= 0) text(`${state.fighters[state.winner].name} takes the round`, FIELD.width / 2, 348, 24, PALETTE.muted, 'center');
    }
    if (state.phase === PHASE_MATCH_END) {
      const w = state.fighters[state.matchWinner];
      drawPanel(`${w.name} WINS!`, [
        `${w.name} — ${w.title} — takes the match ${w.roundsWon} – ${state.fighters[1 - state.matchWinner].roundsWon}`,
        'P1: A/D move · W jump · S block · F punch · G kick · H special',
        'P2: ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special',
      ], 'Press SPACE for a rematch  ·  R to restart now', w.def.color);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The arena waits.', 'P1: A/D · W · S · F · G · H', 'P2: ←/→ · ↑ · ↓ · , · . · /'], 'Press P to resume');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

export { ROUND_TIME };
