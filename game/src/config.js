// Striker Showdown — tuning constants. One place for every number the
// pitch, the players, the ball and the match clock use, so the game can be
// balanced without hunting through the physics or the renderer.

export const CANVAS = { w: 1024, h: 640 };

// The pitch sits below the scoreboard strip.
export const PITCH = {
  x: 40, y: 92, w: 944, h: 508,
  line: '#e8f5e9',
  stripeA: '#2f9e44',
  stripeB: '#2b8f3e',
};

// Goal mouths on the left and right edges, centred vertically.
export const GOAL = { mouth: 150, depth: 20, post: 6 };

export const MATCH = {
  halfSeconds: 60, // two 60-second halves
  halves: 2,
  kickoffCountdown: 1.2,
  goalCelebration: 2.6,
  halftimeBreak: 3.0,
};

export const PHYSICS = {
  playerRadius: 13,
  playerSpeed: 265,      // px per second for the human player
  aiSpeed: 232,          // AI runs a touch slower, so skill wins
  keeperSpeed: 300,
  accel: 2400,           // how fast players reach top speed
  ballRadius: 8,
  ballFriction: 0.55,    // exponential damping per second
  ballBounce: 0.62,      // sideline bounce keeps the ball in play
  ballMaxSpeed: 900,
  shootPower: 640,
  passPower: 430,
  kickCooldown: 0.35,
  tackleRange: 24,
};

// Home attacks to the right, away attacks to the left.
export const TEAMS = [
  { name: 'GARUDA FC', short: 'GRD', color: '#e53935', dark: '#8e1414', trim: '#ffffff' },
  { name: 'KOMODO FC', short: 'KMD', color: '#1e88e5', dark: '#0d47a1', trim: '#ffea00' },
];

// Formation spots, as fractions of the pitch (0..1 across, 0..1 down),
// written for the home team attacking right; away mirrors them.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, num: 1 },
  { role: 'DF', x: 0.24, y: 0.26, num: 2 },
  { role: 'DF', x: 0.24, y: 0.74, num: 3 },
  { role: 'MF', x: 0.46, y: 0.50, num: 8 },
  { role: 'FW', x: 0.68, y: 0.50, num: 9 },
];

export const STRINGS = {
  title: 'STRIKER SHOWDOWN',
  subtitle: 'GARUDA FC  vs  KOMODO FC',
  startHint: 'Press ENTER or click to kick off',
  controls: 'WASD / Arrows — move    SPACE — shoot    CLICK — shoot / run there',
  goal: 'GOOOAL!',
  halftime: 'HALF TIME',
  fulltime: 'FULL TIME',
  win: 'GARUDA FC WIN!',
  lose: 'KOMODO FC WIN!',
  draw: "IT'S A DRAW!",
  restartHint: 'Press ENTER or click to play again',
  paused: 'PAUSED — press P to resume',
};
