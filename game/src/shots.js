// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by simple bots (close in, strike
// in range, block sometimes, spend meter on a special), so the frame is what a real match
// looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { botHeld } from './input.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 16;
const END_LIMIT_SECONDS = 120;

/** A bot that plays one fighter: approach, attack in range, block now and then, special at full meter. */
export function botPilot(world, index, random, aggression) {
  const me = world.state.fighters[index];
  const foe = world.state.fighters[1 - index];
  const held = botHeld();
  const pressed = botHeld();
  const dist = Math.abs((foe.x + foe.width / 2) - (me.x + me.width / 2));
  const toward = (foe.x + foe.width / 2) > (me.x + me.width / 2) ? 'right' : 'left';
  const r = random();
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko') return { held, pressed };
  if (r < 0.10 * aggression) {
    held.block = true;
  } else if (dist > 130) {
    held[toward] = true;
    if (r < 0.04) pressed.jump = true;
  } else if (dist < 200) {
    if (me.meter >= 50 && r < 0.25) pressed.special = true;
    else if (r < 0.45 * aggression) pressed.kick = true;
    else if (r < 0.8 * aggression) pressed.punch = true;
    else held[toward === 'right' ? 'left' : 'right'] = true; // step back, blocking
  }
  return { held, pressed };
}

/** Run the world forward with both bots for `seconds`, or until the phase changes. */
function playFor(world, random, seconds, aggression) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase === PHASE_ROUND_END || world.state.phase === PHASE_MATCH_END) break;
    const a = botPilot(world, 0, random, aggression);
    const b = botPilot(world, 1, random, aggression);
    world.step(STEP, [a.held, b.held], [a.pressed, b.pressed]);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, [botHeld(), botHeld()], [botHeld(), botHeld()]);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    playFor(world, random, PLAY_SECONDS, 1.0);
    // If the bots ended a round mid-scene, play through the banner and the next round's
    // intro so the frame is a clean mid-fight shot, not the instant of a KO.
    if (world.state.phase === PHASE_ROUND_END || world.state.phase === PHASE_MATCH_END) {
      for (let i = 0; i < Math.floor(10 / STEP); i += 1) {
        if (world.state.phase === PHASE_MATCH_END) {
          world.reset();
          playFor(world, random, 8, 1.0);
          break;
        }
        if (world.state.phase === 'fight' && world.state.fightT > 2) break;
        const a = botPilot(world, 0, random, 1.0);
        const b = botPilot(world, 1, random, 1.0);
        world.step(STEP, [a.held, b.held], [a.pressed, b.pressed]);
      }
    }
    return { screen: SCREEN_PLAY };
  }
  // end: bots fight until a round ends in a KO, then let the round-end banner settle.
  playFor(world, random, END_LIMIT_SECONDS, 1.3);
  for (let i = 0; i < Math.floor(1.2 / STEP); i += 1) {
    world.step(STEP, [botHeld(), botHeld()], [botHeld(), botHeld()]);
  }
  return { screen: world.state.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_PLAY };
}
