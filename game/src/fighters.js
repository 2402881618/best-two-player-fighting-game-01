// The two fighters: their definitions, their runtime state, and the shape of every move.
// No drawing and no rules about the other fighter live here — world.js owns the fight;
// this file only says what a fighter is and what each of its attacks does.

import { FIGHTERS } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_PUNCH = 'punch';
export const STATE_KICK = 'kick';
export const STATE_SPECIAL = 'special';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** Attack states: the ones that carry a startup / active / recovery window. */
export const ATTACK_STATES = new Set([STATE_PUNCH, STATE_KICK, STATE_SPECIAL]);

export function createFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    defId,
    def,
    name: def.name,
    title: def.title,
    x,
    y: 0, // height above the ground; 0 is standing on it
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    width: def.width,
    height: def.height,
    hp: def.hp,
    hpShown: def.hp, // lagging health-bar value, chases hp
    meter: 0,
    roundsWon: 0,
    state: STATE_IDLE,
    stateT: 0,
    attack: null, // { kind, def, hasHit, fired }
    blocking: false,
    onGround: true,
    walkPhase: 0,
    flash: 0, // white hit-flash timer
  };
}

/** Start an attack if the fighter is free to act; returns true when it started. */
export function startAttack(fighter, kind) {
  const busy = ATTACK_STATES.has(fighter.state)
    || fighter.state === STATE_HIT
    || fighter.state === STATE_BLOCKSTUN
    || fighter.state === STATE_KO
    || fighter.state === STATE_WIN;
  if (busy || !fighter.onGround) return false;
  if (kind === 'special' && fighter.meter < fighter.def.special.cost) return false;
  if (kind === 'special') fighter.meter -= fighter.def.special.cost;
  fighter.state = kind === 'punch' ? STATE_PUNCH : kind === 'kick' ? STATE_KICK : STATE_SPECIAL;
  fighter.stateT = 0;
  fighter.attack = { kind, def: fighter.def[kind], hasHit: false, fired: false };
  fighter.vx = 0;
  return true;
}

/** Which window of its attack the fighter is in: 'startup' | 'active' | 'recover' | null. */
export function attackWindow(fighter) {
  if (!fighter.attack) return null;
  const { startup, active, recover } = fighter.attack.def;
  const t = fighter.stateT;
  if (t < startup) return 'startup';
  if (t < startup + active) return 'active';
  if (t < startup + active + recover) return 'recover';
  return null;
}

/** The attack's hitbox in world coordinates, or null when it is not in its active window. */
export function attackHitbox(fighter) {
  if (attackWindow(fighter) !== 'active') return null;
  const { range } = fighter.attack.def;
  const dir = fighter.facing;
  const front = fighter.x + (dir === 1 ? fighter.width : 0);
  // bottom/top are heights above the ground: strikes cover shin to head height.
  return {
    x: dir === 1 ? front : front - range,
    width: range,
    bottom: 18,
    top: fighter.height + 18,
  };
}
