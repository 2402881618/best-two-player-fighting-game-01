// The fight itself: physics, rounds, the timer, blocking, hits, projectiles, meter,
// hitstop and the KO. No drawing and no browser in here — step() advances one fixed step
// and returns what happened as bit flags, so the caller can react (sound, shake, announce)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import { FIELD, GRAVITY, JUMP_VEL, POOL_SIZE, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import {
  ATTACK_STATES, STATE_BLOCK, STATE_BLOCKSTUN, STATE_CROUCH, STATE_HIT, STATE_IDLE,
  STATE_JUMP, STATE_KO, STATE_SPECIAL, STATE_WALK, STATE_WIN, attackHitbox, attackWindow, createFighter, startAttack,
} from './fighters.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SPECIAL = 16;
export const EVENT_MATCH = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_TIME = 1.1;
const ROUND_END_TIME = 2.4;
const HITSTOP_PUNCH = 0.055;
const HITSTOP_KICK = 0.085;
const HITSTOP_SPECIAL = 0.11;
const HITSTUN_PUNCH = 0.28;
const HITSTUN_KICK = 0.42;
const BLOCKSTUN = 0.16;
const START_X = [330, 1280 - 330 - 66];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.bottom < b.top && a.top > b.bottom;
}

function bodyBox(f) {
  return { x: f.x, width: f.width, bottom: f.y, top: f.y + f.height };
}

export function createWorld(random) {
  const fighters = [createFighter('sola', START_X[0], 1), createFighter('tide', START_X[1], -1)];
  const projectiles = [];
  for (let i = 0; i < 8; i += 1) {
    projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0 });
  }
  const sparks = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: '#ffe08a' });
  }
  const floats = [];
  for (let i = 0; i < 16; i += 1) {
    floats.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#fff3e0' });
  }
  const state = {
    fighters, projectiles, sparks, floats,
    phase: PHASE_INTRO,
    phaseT: 0,
    fightT: 0,
    round: 1,
    timer: ROUND_TIME,
    hitstop: 0,
    shake: 0,
    winner: -1,
    matchWinner: -1,
    banner: 'ROUND 1',
    slowmo: 0,
  };

  function freeSpark() {
    for (const s of sparks) if (!s.active) return s;
    return sparks[0];
  }
  function spawnSparks(x, y, n, color) {
    for (let i = 0; i < n; i += 1) {
      const s = freeSpark();
      s.active = true;
      s.x = x; s.y = y;
      const a = random() * Math.PI * 2;
      const sp = 120 + random() * 380;
      s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp + 120;
      s.max = 0.22 + random() * 0.22; s.life = s.max;
      s.size = 3 + random() * 5; s.color = color;
    }
  }
  function freeFloat() {
    for (const f of floats) if (!f.active) return f;
    return floats[0];
  }
  function spawnFloat(x, y, text, color) {
    const f = freeFloat();
    f.active = true; f.x = x; f.y = y; f.life = 0.8; f.text = text; f.color = color;
  }

  function resetFighters() {
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      const fresh = createFighter(f.defId, START_X[i], i === 0 ? 1 : -1);
      fresh.roundsWon = f.roundsWon;
      fighters[i] = fresh;
    }
    for (const p of projectiles) p.active = false;
    for (const s of sparks) s.active = false;
    for (const f of floats) f.active = false;
    state.timer = ROUND_TIME;
    state.fightT = 0;
    state.hitstop = 0;
    state.shake = 0;
    state.slowmo = 0;
    state.winner = -1;
  }

  function reset() {
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    state.round = 1;
    state.matchWinner = -1;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.banner = 'ROUND 1';
    resetFighters();
  }

  function startRound() {
    state.banner = `ROUND ${state.round}`;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    resetFighters();
  }

  function endRound(winner) {
    state.winner = winner;
    if (winner >= 0) fighters[winner].roundsWon += 1;
    const loser = winner >= 0 ? 1 - winner : -1;
    if (loser >= 0) {
      fighters[loser].state = STATE_KO;
      fighters[loser].stateT = 0;
      fighters[loser].attack = null;
    }
    if (winner >= 0) {
      fighters[winner].state = STATE_WIN;
      fighters[winner].stateT = 0;
      fighters[winner].attack = null;
    }
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    state.banner = winner < 0 ? 'DRAW' : 'K.O.!';
    state.slowmo = 0.35;
    return EVENT_KO | EVENT_ROUND;
  }

  function applyHit(attacker, defender, damage, knockback, hitstop, stun, isSpecial) {
    const blocked = defender.blocking && defender.onGround && defender.state !== STATE_HIT;
    const dealt = blocked ? 1 : damage;
    defender.hp = Math.max(0, defender.hp - dealt);
    defender.meter = Math.min(100, defender.meter + (blocked ? 6 : 4));
    attacker.meter = Math.min(100, attacker.meter + (attacker.attack ? attacker.attack.def.meter : 8));
    const hx = defender.x + defender.width / 2;
    const hy = defender.y + defender.height * 0.62;
    if (blocked) {
      defender.state = STATE_BLOCKSTUN;
      defender.stateT = 0;
      defender.attack = null;
      defender.vx = defender.facing * -knockback * 0.35;
      spawnSparks(hx, hy, 6, '#9fd8ff');
      spawnFloat(hx, hy + 40, 'BLOCK', '#9fd8ff');
      state.hitstop = Math.max(state.hitstop, 0.03);
      return EVENT_BLOCK;
    }
    defender.state = STATE_HIT;
    defender.stateT = 0;
    defender.attack = null;
    defender.vx = defender.facing * -knockback;
    defender.flash = 0.12;
    spawnSparks(hx, hy, isSpecial ? 16 : 10, isSpecial ? attacker.def.accent : '#ffe08a');
    spawnFloat(hx, hy + 44, `-${dealt}`, '#ffd27a');
    state.hitstop = Math.max(state.hitstop, hitstop);
    state.shake = Math.max(state.shake, isSpecial ? 9 : 5);
    return EVENT_HIT;
  }

  function tryMelee(attacker, defender) {
    const box = attackHitbox(attacker);
    if (!box || attacker.attack.hasHit) return 0;
    if (!overlaps(box, bodyBox(defender))) return 0;
    attacker.attack.hasHit = true;
    const def = attacker.attack.def;
    const kind = attacker.attack.kind;
    const stun = kind === 'kick' ? HITSTUN_KICK : HITSTUN_PUNCH;
    const stop = kind === 'kick' ? HITSTOP_KICK : HITSTOP_PUNCH;
    let events = applyHit(attacker, defender, def.damage, def.knockback, stop, stun, false);
    defender.stateT = 0;
    if (defender.state === STATE_HIT) defender._stun = stun;
    if (defender.hp <= 0) events |= endRound(fighters.indexOf(attacker));
    return events;
  }

  function fireSpecial(fighter, index) {
    const p = projectiles.find((q) => !q.active);
    if (!p) return;
    const dir = fighter.facing;
    p.active = true;
    p.owner = index;
    p.x = fighter.x + (dir === 1 ? fighter.width : -PROJECTILE.width);
    p.y = fighter.y + fighter.height * 0.55;
    p.vx = dir * fighter.def.special.speed;
    p.life = PROJECTILE.life;
    spawnSparks(p.x + PROJECTILE.width / 2, p.y + 14, 8, fighter.def.accent);
  }

  function stepFighter(f, foe, held, pressed, index, dt) {
    if (f.state === STATE_KO || f.state === STATE_WIN) {
      f.stateT += dt;
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
      return;
    }
    f.stateT += dt;
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);

    // Face the opponent while free to act.
    const free = !ATTACK_STATES.has(f.state) && f.state !== STATE_HIT && f.state !== STATE_BLOCKSTUN;
    if (free && f.onGround) f.facing = foe.x + foe.width / 2 >= f.x + f.width / 2 ? 1 : -1;

    // Blocking: holding down, or holding away from the opponent, on the ground.
    const away = (f.facing === 1 && held.left) || (f.facing === -1 && held.right);
    f.blocking = free && f.onGround && (held.block || away);

    if (f.state === STATE_HIT) {
      if (f.stateT >= (f._stun ?? HITSTUN_PUNCH)) { f.state = STATE_IDLE; f.stateT = 0; }
    } else if (f.state === STATE_BLOCKSTUN) {
      if (f.stateT >= BLOCKSTUN) { f.state = STATE_IDLE; f.stateT = 0; }
    } else if (ATTACK_STATES.has(f.state)) {
      const w = attackWindow(f);
      if (f.state === STATE_SPECIAL && w === 'active' && !f.attack.fired) {
        f.attack.fired = true;
        fireSpecial(f, index);
      }
      if (w === null) { f.state = STATE_IDLE; f.stateT = 0; f.attack = null; }
    } else if (free) {
      if (pressed.punch) startAttack(f, 'punch');
      else if (pressed.kick) startAttack(f, 'kick');
      else if (pressed.special) {
        if (startAttack(f, 'special')) return;
      } else if (!f.onGround) {
        f.state = STATE_JUMP;
      } else if (pressed.jump && f.onGround) {
        f.vy = JUMP_VEL;
        f.onGround = false;
        f.state = STATE_JUMP;
      } else if (f.blocking) {
        f.state = STATE_BLOCK;
      } else if (held.left || held.right) {
        f.state = STATE_WALK;
        const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        f.vx = dir * f.def.walkSpeed;
        f.walkPhase += dt * 11;
      } else {
        f.state = STATE_IDLE;
        f.vx = 0;
      }
    }

    // Gravity and ground.
    if (!f.onGround) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) { f.y = 0; f.vy = 0; f.onGround = true; if (f.state === STATE_JUMP) { f.state = STATE_IDLE; f.stateT = 0; } }
    }
    // Horizontal motion, with knockback decay.
    if (f.state === STATE_HIT || f.state === STATE_BLOCKSTUN) {
      f.x += f.vx * dt;
      f.vx *= 0.86;
      if (Math.abs(f.vx) < 8) f.vx = 0;
    } else if (f.state === STATE_WALK) {
      f.x += f.vx * dt;
    }
    // Stay on stage and don't walk through the opponent.
    f.x = Math.max(24, Math.min(FIELD.width - 24 - f.width, f.x));
    const gap = 6;
    if (f.x < foe.x + foe.width + gap && f.x + f.width + gap > foe.x && Math.abs(f.y - foe.y) < 80) {
      if (f.x + f.width / 2 < foe.x + foe.width / 2) f.x = Math.min(f.x, foe.x - f.width - gap);
      else f.x = Math.max(f.x, foe.x + foe.width + gap);
    }
    // Health-bar lag chases real health.
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 34 * dt);
    else f.hpShown = f.hp;
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -60 || p.x > FIELD.width + 60) { p.active = false; continue; }
      const target = fighters[1 - p.owner];
      const box = { x: p.x, width: PROJECTILE.width, bottom: p.y, top: p.y + PROJECTILE.height };
      if (overlaps(box, bodyBox(target))) {
        p.active = false;
        const attacker = fighters[p.owner];
        events |= applyHit(attacker, target, attacker.def.special.damage, 200, HITSTOP_SPECIAL, HITSTUN_KICK, true);
        if (target.hp <= 0) events |= endRound(p.owner);
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (const s of sparks) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) { s.active = false; continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy -= 500 * dt;
    }
    for (const f of floats) {
      if (!f.active) continue;
      f.life -= dt;
      f.y += 46 * dt;
      if (f.life <= 0) f.active = false;
    }
  }

  /**
   * One fixed step. `held`/`pressed` are per-player input shapes from input.js (or a bot).
   * During hitstop the world freezes except the timers that end the freeze.
   */
  function step(dt, held, pressed) {
    let events = 0;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      stepParticles(dt * 0.4);
      return 0;
    }
    if (state.slowmo > 0) state.slowmo -= dt;
    const scaled = state.slowmo > 0 ? dt * 0.45 : dt;

    if (state.phase === PHASE_INTRO) {
      state.phaseT += scaled;
      for (let i = 0; i < 2; i += 1) {
        fighters[i].stateT += scaled;
        fighters[i].walkPhase += scaled * 2;
      }
      stepParticles(scaled);
      if (state.phaseT >= INTRO_TIME) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
        state.fightT = 0;
        state.banner = 'FIGHT!';
      }
      return 0;
    }

    if (state.phase === PHASE_ROUND_END || state.phase === PHASE_MATCH_END) {
      state.phaseT += scaled;
      for (const f of fighters) {
        f.stateT += scaled;
        if (f.flash > 0) f.flash = Math.max(0, f.flash - scaled);
        if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 34 * scaled);
      }
      stepParticles(scaled);
      if (state.phase === PHASE_ROUND_END && state.phaseT >= ROUND_END_TIME) {
        if (fighters[0].roundsWon >= ROUNDS_TO_WIN || fighters[1].roundsWon >= ROUNDS_TO_WIN) {
          state.matchWinner = fighters[0].roundsWon >= ROUNDS_TO_WIN ? 0 : 1;
          state.phase = PHASE_MATCH_END;
          state.phaseT = 0;
          state.banner = `${fighters[state.matchWinner].name} WINS!`;
          events |= EVENT_MATCH;
        } else {
          state.round += 1;
          startRound();
        }
      }
      return events;
    }

    // PHASE_FIGHT
    state.fightT += scaled;
    state.timer -= scaled;
    if (state.timer <= 0) {
      state.timer = 0;
      const a = fighters[0].hp;
      const b = fighters[1].hp;
      events |= endRound(a === b ? -1 : a > b ? 0 : 1);
      return events;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * scaled);

    const projectilesBefore = projectiles.filter((p) => p.active).length;
    for (let i = 0; i < 2; i += 1) {
      stepFighter(fighters[i], fighters[1 - i], held[i], pressed[i], i, scaled);
    }
    if (projectiles.filter((p) => p.active).length > projectilesBefore) events |= EVENT_SPECIAL;
    events |= tryMelee(fighters[0], fighters[1]);
    if (state.phase !== PHASE_FIGHT) return events; // a KO ended the round mid-step
    events |= tryMelee(fighters[1], fighters[0]);
    if (state.phase !== PHASE_FIGHT) return events;
    events |= stepProjectiles(scaled);
    stepParticles(scaled);
    return events;
  }

  reset();
  return { state, reset, step, startRound };
}

export { STEP };
