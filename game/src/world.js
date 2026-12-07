// Striker Showdown — the match itself: players, ball, physics, AI, goals
// and the clock. No drawing here, no DOM: createWorld builds a fresh match,
// stepWorld advances it one frame from the input state, and the renderer
// reads the same object. Phases: title -> countdown -> play -> goal ->
// countdown ... -> halftime -> countdown -> play -> end.

import { PITCH, GOAL, MATCH, PHYSICS, FORMATION } from './config.js';

const cx = PITCH.x + PITCH.w / 2;
const cy = PITCH.y + PITCH.h / 2;
const goalTop = cy - GOAL.mouth / 2;
const goalBot = cy + GOAL.mouth / 2;

export function createWorld() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (const spot of FORMATION) {
      const fx = team === 0 ? spot.x : 1 - spot.x;
      players.push({
        team, role: spot.role, num: spot.num,
        x: PITCH.x + fx * PITCH.w,
        y: PITCH.y + spot.y * PITCH.h,
        homeX: PITCH.x + fx * PITCH.w,
        homeY: PITCH.y + spot.y * PITCH.h,
        vx: 0, vy: 0,
        kickTimer: 0,
        hasBall: false,
      });
    }
  }
  return {
    phase: 'title',          // title | countdown | play | goal | halftime | end
    phaseTimer: 0,
    half: 1,
    clock: MATCH.halfSeconds,
    score: [0, 0],
    players,
    ball: { x: cx, y: cy, vx: 0, vy: 0, lastTouch: -1 },
    active: 4,               // index of the home player the human controls
    activeTarget: null,      // mouse click-to-run destination
    lastScorer: -1,
    goalFlash: 0,
    stats: { shots: [0, 0], saves: [0, 0] },
    time: 0,
    confetti: [],
  };
}

function resetPositions(w, kickoffTeam) {
  for (const p of w.players) { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.hasBall = false; }
  w.ball.x = cx; w.ball.y = cy; w.ball.vx = 0; w.ball.vy = 0; w.ball.lastTouch = -1;
  // The kickoff team starts a foot behind its striker, ball at their feet.
  const fw = w.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (fw) { fw.x = cx - (kickoffTeam === 0 ? 26 : -26); fw.y = cy; }
  w.activeTarget = null;
}

function startCountdown(w, seconds = MATCH.kickoffCountdown) {
  w.phase = 'countdown';
  w.phaseTimer = seconds;
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function nearestTeammate(w, team, x, y, outfieldOnly) {
  let best = null, bestD = Infinity;
  for (const p of w.players) {
    if (p.team !== team) continue;
    if (outfieldOnly && p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// The human always controls the home outfield player closest to the ball.
function pickActive(w) {
  const p = nearestTeammate(w, 0, w.ball.x, w.ball.y, true);
  if (p) w.active = w.players.indexOf(p);
}

function kickBall(w, p, tx, ty, power) {
  const dx = tx - w.ball.x, dy = ty - w.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  w.ball.vx = (dx / d) * power;
  w.ball.vy = (dy / d) * power;
  w.ball.lastTouch = p.team;
  p.kickTimer = PHYSICS.kickCooldown;
  if (p.team === 0) w.stats.shots[0] += power >= PHYSICS.shootPower ? 1 : 0;
  else w.stats.shots[1] += power >= PHYSICS.shootPower ? 1 : 0;
}

function goalMouthY() { return { top: goalTop, bot: goalBot }; }

function checkGoal(w, events) {
  const { top, bot } = goalMouthY();
  const b = w.ball;
  if (b.x < PITCH.x - GOAL.depth * 0.4 && b.y > top && b.y < bot) return 1; // away scores, left goal
  if (b.x > PITCH.x + PITCH.w + GOAL.depth * 0.4 && b.y > top && b.y < bot) return 0; // home scores
  return -1;
}

function celebrateGoal(w, scorer, events) {
  w.score[scorer] += 1;
  w.lastScorer = scorer;
  w.phase = 'goal';
  w.phaseTimer = MATCH.goalCelebration;
  w.goalFlash = 1;
  events.push({ type: 'goal', team: scorer });
  // Confetti burst from the scoring goal.
  w.confetti = [];
  const gx = scorer === 0 ? PITCH.x + PITCH.w : PITCH.x;
  for (let i = 0; i < 90; i++) {
    w.confetti.push({
      x: gx, y: cy + (Math.random() - 0.5) * GOAL.mouth,
      vx: (Math.random() - 0.5) * 420 + (scorer === 0 ? -160 : 160),
      vy: (Math.random() - 0.5) * 420 - 120,
      color: ['#ffd54f', '#ffffff', '#ff7043', '#66bb6a'][i % 4],
      size: 3 + Math.random() * 4, life: 1.4 + Math.random(),
    });
  }
}

function endHalf(w, events) {
  if (w.half === 1) {
    w.phase = 'halftime';
    w.phaseTimer = MATCH.halftimeBreak;
    w.half = 2;
    w.clock = MATCH.halfSeconds;
    events.push({ type: 'halftime' });
  } else {
    w.phase = 'end';
    w.phaseTimer = 0;
    events.push({ type: 'fulltime' });
  }
}

// --- AI ----------------------------------------------------------------
// Each AI player picks a target every frame: chase the ball if it is the
// closest of its team, hold its formation spot (shading toward the ball)
// otherwise, and the keeper guards the goal line. With the ball, the AI
// dribbles upfield and shoots when it is in range.
function aiTarget(w, p) {
  const b = w.ball;
  const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const myGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const closest = nearestTeammate(w, p.team, b.x, b.y, p.role !== 'GK');
  const iAmClosest = closest === p;

  if (p.role === 'GK') {
    const danger = Math.abs(b.x - myGoalX) < 260;
    return {
      x: myGoalX + (p.team === 0 ? 26 : -26),
      y: danger ? cy + (b.y - cy) * 0.55 : cy + (b.y - cy) * 0.15,
      chase: danger && dist(p.x, p.y, b.x, b.y) < 90,
    };
  }
  if (iAmClosest && dist(p.x, p.y, b.x, b.y) < 420) {
    return { x: b.x, y: b.y, chase: true };
  }
  // Hold shape, leaning toward the ball so the team shifts as a unit.
  const lean = 0.18;
  return {
    x: p.homeX + (b.x - cx) * lean * (p.team === 0 ? 1 : 1),
    y: p.homeY + (b.y - cy) * 0.25,
    chase: false,
  };
}

function aiAct(w, p, dt, events) {
  const b = w.ball;
  const t = aiTarget(w, p);
  const speed = p.role === 'GK' ? PHYSICS.keeperSpeed : PHYSICS.aiSpeed;
  moveToward(p, t.x, t.y, speed, dt);
  const dBall = dist(p.x, p.y, b.x, b.y);
  if (dBall < PHYSICS.tackleRange + PHYSICS.ballRadius && p.kickTimer <= 0) {
    const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = cy + (Math.random() - 0.5) * 60;
    const range = dist(p.x, p.y, goalX, cy);
    if (p.role !== 'GK' && range < 300) {
      kickBall(w, p, goalX, goalY, PHYSICS.shootPower);
      events.push({ type: 'kick', hard: true });
    } else if (p.role === 'GK') {
      // Keeper clears upfield, away from danger.
      kickBall(w, p, p.team === 0 ? PITCH.x + PITCH.w * 0.6 : PITCH.x + PITCH.w * 0.4,
        cy + (Math.random() - 0.5) * 200, PHYSICS.passPower);
      events.push({ type: 'kick', hard: false });
      w.stats.saves[p.team] += 1;
    } else {
      // Dribble: nudge the ball toward the opponent goal.
      kickBall(w, p, goalX, cy + (Math.random() - 0.5) * 120, PHYSICS.passPower * 0.55);
      events.push({ type: 'kick', hard: false });
    }
  }
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(speed, (d / dt) * 0.5 + speed * 0.4);
  const txv = (dx / d) * want, tyv = (dy / d) * want;
  p.vx += (txv - p.vx) * Math.min(1, PHYSICS.accel * dt / speed);
  p.vy += (tyv - p.vy) * Math.min(1, PHYSICS.accel * dt / speed);
}

// --- Human control ------------------------------------------------------
function humanAct(w, p, input, dt, events) {
  const mv = input.moveVector();
  if (mv.x !== 0 || mv.y !== 0) {
    w.activeTarget = null;
    p.vx += (mv.x * PHYSICS.playerSpeed - p.vx) * Math.min(1, PHYSICS.accel * dt / PHYSICS.playerSpeed);
    p.vy += (mv.y * PHYSICS.playerSpeed - p.vy) * Math.min(1, PHYSICS.accel * dt / PHYSICS.playerSpeed);
  } else if (w.activeTarget) {
    moveToward(p, w.activeTarget.x, w.activeTarget.y, PHYSICS.playerSpeed, dt);
    if (dist(p.x, p.y, w.activeTarget.x, w.activeTarget.y) < 8) w.activeTarget = null;
  } else {
    p.vx *= 0.86; p.vy *= 0.86;
  }
  const dBall = dist(p.x, p.y, w.ball.x, w.ball.y);
  const inRange = dBall < PHYSICS.tackleRange + PHYSICS.ballRadius;
  if (input.pressed('Space') && inRange && p.kickTimer <= 0) {
    const goalX = PITCH.x + PITCH.w;
    kickBall(w, p, goalX, cy + (Math.random() - 0.5) * 50, PHYSICS.shootPower);
    events.push({ type: 'kick', hard: true });
  }
  const click = input.takeClick();
  if (click && click.y > PITCH.y - 4) {
    if (inRange && p.kickTimer <= 0) {
      // Click near the ball: shoot toward the clicked spot.
      kickBall(w, p, click.x, click.y, PHYSICS.shootPower * 0.92);
      events.push({ type: 'kick', hard: true });
    } else {
      // Click elsewhere: run there.
      w.activeTarget = { x: Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, click.x)),
        y: Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, click.y)) };
    }
  }
}

// --- Physics ------------------------------------------------------------
function stepBall(w, dt) {
  const b = w.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const damp = Math.exp(-PHYSICS.ballFriction * dt);
  b.vx *= damp; b.vy *= damp;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > PHYSICS.ballMaxSpeed) { b.vx *= PHYSICS.ballMaxSpeed / sp; b.vy *= PHYSICS.ballMaxSpeed / sp; }
  const { top, bot } = goalMouthY();
  const inMouth = b.y > top && b.y < bot;
  // Top and bottom walls always bounce; the end walls bounce except
  // inside the goal mouth, where the ball flies into the net.
  if (b.y < PITCH.y + PHYSICS.ballRadius) { b.y = PITCH.y + PHYSICS.ballRadius; b.vy = Math.abs(b.vy) * PHYSICS.ballBounce; }
  if (b.y > PITCH.y + PITCH.h - PHYSICS.ballRadius) { b.y = PITCH.y + PITCH.h - PHYSICS.ballRadius; b.vy = -Math.abs(b.vy) * PHYSICS.ballBounce; }
  if (!inMouth) {
    if (b.x < PITCH.x + PHYSICS.ballRadius) { b.x = PITCH.x + PHYSICS.ballRadius; b.vx = Math.abs(b.vx) * PHYSICS.ballBounce; }
    if (b.x > PITCH.x + PITCH.w - PHYSICS.ballRadius) { b.x = PITCH.x + PITCH.w - PHYSICS.ballRadius; b.vx = -Math.abs(b.vx) * PHYSICS.ballBounce; }
  }
}

function collidePlayers(w, events) {
  const b = w.ball;
  for (const p of w.players) {
    const dx = b.x - p.x, dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PHYSICS.playerRadius + PHYSICS.ballRadius;
    if (d > 0 && d < min) {
      const nx = dx / d, ny = dy / d;
      b.x = p.x + nx * min; b.y = p.y + ny * min;
      const push = Math.hypot(p.vx, p.vy) * 0.9 + 60;
      b.vx += nx * push; b.vy += ny * push;
      b.lastTouch = p.team;
    }
    p.kickTimer = Math.max(0, p.kickTimer - 1 / 60);
  }
}

function clampPlayer(p) {
  p.x = Math.max(PITCH.x + PHYSICS.playerRadius, Math.min(PITCH.x + PITCH.w - PHYSICS.playerRadius, p.x));
  p.y = Math.max(PITCH.y + PHYSICS.playerRadius, Math.min(PITCH.y + PITCH.h - PHYSICS.playerRadius, p.y));
}

// Separate overlapping players so the teams never pile into one spot.
function separatePlayers(w) {
  const ps = w.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PHYSICS.playerRadius * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// --- Main step ----------------------------------------------------------
export function stepWorld(w, input, dt, events = []) {
  w.time += dt;
  if (w.goalFlash > 0) w.goalFlash = Math.max(0, w.goalFlash - dt * 1.5);
  for (const c of w.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 300 * dt; c.life -= dt;
  }
  w.confetti = w.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.h + 30);

  if (w.phase === 'countdown') {
    w.phaseTimer -= dt;
    if (w.phaseTimer <= 0) { w.phase = 'play'; events.push({ type: 'whistle' }); }
    return events;
  }
  if (w.phase === 'goal') {
    w.phaseTimer -= dt;
    stepBall(w, dt);
    if (w.phaseTimer <= 0) {
      if (w.clock <= 0) endHalf(w, events);
      else { resetPositions(w, w.lastScorer === 0 ? 1 : 0); startCountdown(w, 0.9); }
    }
    return events;
  }
  if (w.phase === 'halftime') {
    w.phaseTimer -= dt;
    if (w.phaseTimer <= 0) {
      // Second half: teams swap ends.
      for (const p of w.players) { p.homeX = PITCH.x + PITCH.w - (p.homeX - PITCH.x); }
      resetPositions(w, 0);
      startCountdown(w);
      events.push({ type: 'whistle' });
    }
    return events;
  }
  if (w.phase !== 'play') return events;

  // The match clock only runs while the ball is live.
  w.clock -= dt;
  if (w.clock <= 0) {
    w.clock = 0;
    const scorer = checkGoal(w, events);
    if (scorer >= 0) celebrateGoal(w, scorer, events);
    else endHalf(w, events);
    return events;
  }

  pickActive(w);
  const human = w.players[w.active];
  w.players.forEach((p) => {
    if (p === human) humanAct(w, p, input, dt, events);
    else aiAct(w, p, dt, events);
  });
  for (const p of w.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampPlayer(p);
  }
  separatePlayers(w);
  collidePlayers(w, events);
  stepBall(w, dt);

  const scorer = checkGoal(w, events);
  if (scorer >= 0) celebrateGoal(w, scorer, events);
  return events;
}

export function startMatch(w) {
  const fresh = createWorld();
  Object.assign(w, fresh);
  resetPositions(w, 0);
  startCountdown(w, MATCH.kickoffCountdown);
}

export function resultText(w) {
  if (w.score[0] > w.score[1]) return 'win';
  if (w.score[0] < w.score[1]) return 'lose';
  return 'draw';
}
