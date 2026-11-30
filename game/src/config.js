// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the fighter with more health left when it hits zero takes it. */
export const ROUND_TIME = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2600;
export const WALK = { sola: 330, tide: 275 };
export const JUMP_VEL = -980;

export const FIGHTERS = {
  sola: {
    id: 'sola',
    name: 'SOLA',
    title: 'Ember Dancer',
    color: '#ff7a3c',
    dark: '#c73e1d',
    light: '#ffc46b',
    accent: '#ffe08a',
    skin: '#f2b28c',
    height: 132,
    width: 54,
    walkSpeed: 330,
    hp: 100,
    // Fast hands, short reach.
    punch: { startup: 0.07, active: 0.07, recover: 0.13, damage: 6, range: 66, reach: 46, knockback: 140, meter: 9 },
    kick: { startup: 0.13, active: 0.09, recover: 0.20, damage: 10, range: 92, reach: 58, knockback: 280, meter: 13 },
    special: { startup: 0.20, active: 0.06, recover: 0.26, damage: 12, cost: 50, speed: 560, meter: 0 },
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'Wave Warden',
    color: '#2fb3c9',
    dark: '#14607a',
    light: '#7fe3f0',
    accent: '#b8f4ff',
    skin: '#c9a184',
    height: 148,
    width: 66,
    walkSpeed: 275,
    hp: 100,
    // Slow hands, long reach, heavier hits.
    punch: { startup: 0.10, active: 0.08, recover: 0.16, damage: 7, range: 82, reach: 52, knockback: 170, meter: 9 },
    kick: { startup: 0.17, active: 0.10, recover: 0.26, damage: 12, range: 112, reach: 66, knockback: 330, meter: 14 },
    special: { startup: 0.24, active: 0.06, recover: 0.30, damage: 13, cost: 50, speed: 470, meter: 0 },
  },
};

export const PROJECTILE = { width: 34, height: 26, life: 1.6 };

/** How many sparks / floating texts can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#0d0a18',
  skyTop: '#2b1a4d',
  skyMid: '#7a2e4d',
  skyLow: '#e8634a',
  sun: '#ffd27a',
  mountainsFar: '#4a2a5e',
  mountainsNear: '#2e1a3e',
  ground: '#241a2e',
  groundTop: '#3d2b4a',
  pillar: '#1c1426',
  lantern: '#ffb347',
  panel: '#171224ee',
  panelEdge: '#ff7a3c',
  text: '#fff3e0',
  muted: '#c9b8d4',
  hpBack: '#3a2b3f',
  hpP1: '#ffcf3f',
  hpP2: '#3fd2ff',
  hpLag: '#ffffff',
  meterP1: '#ff7a3c',
  meterP2: '#2fb3c9',
  timer: '#fff3e0',
  ko: '#ff3b30',
  spark: '#ffe08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
