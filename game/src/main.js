// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over. Player 2
// is human by default; C on the title screen hands Player 2 to a CPU bot instead.
//
// ?seed=N fixes the match. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_SPECIAL, PHASE_FIGHT, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_CPU, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { botPilot } from './shots.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const botRandom = createRandom(seed ^ 0x9e3779b9);

function readRecord() {
  try {
    return window.localStorage.getItem(RECORD_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(RECORD_KEY, value);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, false, readRecord(), 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let cpu = false;
  let record = readRecord();
  let wins = { sola: 0, tide: 0 };
  try {
    if (record) wins = JSON.parse(record);
  } catch { wins = { sola: 0, tide: 0 }; }
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    audio.click();
    world.reset();
    screen = SCREEN_PLAY;
    announce('Fight! Player 1 SOLA, Player 2 TIDE.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CPU && screen === SCREEN_TITLE) {
      cpu = !cpu;
      announce(cpu ? 'Player 2 is CPU.' : 'Player 2 is human.');
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startMatch();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const pressed = input.takePressed();
    const held = input.held;
    if (cpu && screen === SCREEN_PLAY && world.state.phase === PHASE_FIGHT) {
      const bot = botPilot(world, 1, botRandom, 1.0);
      held[1] = bot.held;
      pressed[1] = bot.pressed;
    }
    const events = world.step(STEP, held, pressed);
    if (events & EVENT_HIT) audio.punch();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_KO) {
      audio.ko();
      const w = world.state.winner;
      if (w >= 0) announce(`${world.state.fighters[w].name} takes the round.`);
    }
    if (events & EVENT_MATCH) {
      screen = SCREEN_OVER;
      const w = world.state.matchWinner;
      const name = world.state.fighters[w].name.toLowerCase();
      wins[name] = (wins[name] || 0) + 1;
      record = `SOLA ${wins.sola || 0} – ${wins.tide || 0} TIDE`;
      saveRecord(JSON.stringify(wins));
      announce(`${world.state.fighters[w].name} wins the match!`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, cpu, record, time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
