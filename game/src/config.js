// Aurora Ridge Rally — configuration: track shape, cars, race rules.
// One job: every tunable number lives here, so the track and the cars
// can be rebalanced without touching physics, AI or rendering.

export const GAME_TITLE = 'AURORA RIDGE RALLY';
export const GAME_SUBTITLE = 'Night rally on the ridge — 3 laps, 6 cars, one winner';

export const WORLD = { width: 5440, height: 3840 };
export const TRACK_HALF_WIDTH = 140;
export const TOTAL_LAPS = 3;
export const RACE_CARS = 6;

// The ridge circuit, clockwise. A closed loop with a hairpin (east),
// a fast top straight, a tight west hairpin and an S-bend home.
// Control points are smoothed into a Catmull-Rom spline in track.js.
export const TRACK_POINTS = [
  [1280, 3120],
  [2400, 3120],
  [3680, 3168],
  [4400, 2800],
  [4720, 2080],
  [4400, 1440],
  [3760, 992],
  [2880, 768],
  [1920, 752],
  [1040, 896],
  [672, 1520],
  [768, 2240],
  [1040, 2800],
];

// Boost pads: [progress 0..1 along the lap, length in px]. Long straights only.
export const BOOST_PADS = [
  { progress: 0.10, length: 420 },
  { progress: 0.58, length: 420 },
];

// Player car choices: same chassis, three different characters.
export const PLAYER_CARS = [
  {
    id: 'kestrel',
    name: 'KESTREL',
    blurb: 'Balanced — quick everywhere',
    color: '#ffcf3f',
    dark: '#c78d12',
    topSpeed: 640,
    accel: 430,
    grip: 3.4,
  },
  {
    id: 'comet',
    name: 'COMET',
    blurb: 'Top speed — wild in corners',
    color: '#39c6ff',
    dark: '#1277c7',
    topSpeed: 700,
    accel: 360,
    grip: 2.9,
  },
  {
    id: 'badger',
    name: 'BADGER',
    blurb: 'Grip + launch — slower flat out',
    color: '#ff5d7a',
    dark: '#b81f3d',
    topSpeed: 590,
    accel: 520,
    grip: 4.1,
  },
];

// The five rivals: distinct silhouettes and temperaments.
export const RIVALS = [
  { name: 'VEGA', color: '#b06bff', dark: '#6d28c9', skill: 0.99, shape: 'coupe' },
  { name: 'ORIN', color: '#ff8a2a', dark: '#b3540a', skill: 0.96, shape: 'hatch' },
  { name: 'MIRA', color: '#2ee6a8', dark: '#0a8a5f', skill: 0.93, shape: 'coupe' },
  { name: 'JUNO', color: '#ff7ad9', dark: '#b32a86', skill: 0.90, shape: 'wagon' },
  { name: 'BRAM', color: '#a8e02e', dark: '#5f8a0a', skill: 0.86, shape: 'hatch' },
];

export const PHYSICS = {
  brake: 760,
  reverseTop: 210,
  offTrackDrag: 1.9, // extra drag multiplier on grass/rock
  offTrackTop: 300, // speed cap off the asphalt
  steerAtSpeed: 2.6, // radians per second at full lock, scaled down as speed rises
  driftSteerBonus: 1.55,
  driftDrag: 0.55,
  boostAccel: 620,
  boostTop: 820,
  boostSeconds: 1.6,
  collidePush: 26,
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  drift: ['Space'],
  restart: ['KeyR'],
  pause: ['KeyP'],
  mute: ['KeyM'],
};
