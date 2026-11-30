// Keyboard and pointer input for two players on one keyboard, plus the one-shot actions
// (start, pause, restart, mute, CPU toggle) queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
//
// Player 1 — move A / D, jump W, block S, punch F, kick G, special H.
// Player 2 — move ← / →, jump ↑, block ↓, punch , (comma), kick . (period), special / (slash).
// Holding away from the opponent also blocks, fighting-game style.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_CPU = 16;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  punch: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
};
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  punch: new Set(['Comma']),
  kick: new Set(['Period']),
  special: new Set(['Slash']),
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const CPU = new Set(['KeyC']);

function emptyHeld() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput(target) {
  const held = [emptyHeld(), emptyHeld()];
  let actions = 0;
  // Edge-triggered attack presses: the loop takes them once, so holding a key never
  // auto-repeats an attack.
  const pressed = [emptyHeld(), emptyHeld()];

  function mark(map, code, value, isDown) {
    for (const [name, set] of Object.entries(map)) {
      if (!set.has(code)) continue;
      held[map === P1 ? 0 : 1][name] = value;
      if (isDown && (name === 'punch' || name === 'kick' || name === 'special' || name === 'jump')) {
        pressed[map === P1 ? 0 : 1][name] = true;
      }
      return true;
    }
    return false;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (CONFIRM.has(event.code) || PAUSE.has(event.code)) event.preventDefault();
      return;
    }
    if (mark(P1, event.code, true, true)) { event.preventDefault(); return; }
    if (mark(P2, event.code, true, true)) { event.preventDefault(); return; }
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (CPU.has(event.code)) actions |= ACTION_CPU;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    mark(P1, event.code, false, false);
    mark(P2, event.code, false, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held[0] = emptyHeld();
    held[1] = emptyHeld();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    held,
    /** The attack/jump presses since the last call, per player; taking clears them. */
    takePressed() {
      const taken = [pressed[0], pressed[1]];
      pressed[0] = emptyHeld();
      pressed[1] = emptyHeld();
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

/** A scripted input for the CPU opponent and for screenshot staging: same shape as held. */
export function botHeld() {
  return emptyHeld();
}
