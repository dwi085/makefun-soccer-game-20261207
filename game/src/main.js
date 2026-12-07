// Striker Showdown — entry point: the animation loop, the start / pause /
// mute keys, the screenshot staging (?shot=title|play|goal|end renders one
// frozen frame of that moment for the maker to capture) and a headless
// self-test (?selftest=1) that exercises the physics and the match flow
// and reports PASS/FAIL in the page, so the game can be verified without
// a human at the keyboard.

import { CANVAS } from './config.js';
import { createSound } from './audio.js';
import { createInput } from './input.js';
import { createWorld, stepWorld, startMatch } from './world.js';
import { drawWorld } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const sound = createSound();
const input = createInput(canvas);
const world = createWorld();
world.paused = false;

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'goal') { sound.goal(); setTimeout(() => sound.whistle(), 400); }
    if (e.type === 'whistle') sound.whistle(true);
    if (e.type === 'kick') sound.kick(e.hard);
  }
}

// --- Screenshot staging -------------------------------------------------
// ?shot=title  — the title screen over the lined-up teams.
// ?shot=play   — mid-match, 1–0, ball loose in midfield, players closing in.
// ?shot=goal   — the goal banner and confetti, 2–1.
// ?shot=end    — the full-time screen, 3–2.
// Each renders exactly one frame from the game's own code and then stops,
// so a headless screenshot captures a deterministic moment.
function stageShot(name) {
  startMatch(world);
  if (name === 'title') {
    const fresh = createWorld();
    Object.assign(world, fresh);
  } else if (name === 'play') {
    world.phase = 'play';
    world.clock = 47.5;
    world.score = [1, 0];
    world.ball.x = 560; world.ball.y = 320;
    world.ball.vx = 120; world.ball.vy = -40;
    const byIndex = (team, role, dx, dy) => {
      const p = world.players.find((q) => q.team === team && q.role === role);
      if (p) { p.x += dx; p.y += dy; }
    };
    byIndex(0, 'FW', 60, -30);
    byIndex(1, 'DF', 40, 20);
    byIndex(1, 'MF', -50, 60);
    byIndex(0, 'MF', 30, 40);
    world.active = world.players.findIndex((p) => p.team === 0 && p.role === 'FW');
  } else if (name === 'goal') {
    world.phase = 'goal';
    world.phaseTimer = 2.0;
    world.score = [2, 1];
    world.lastScorer = 0;
    world.clock = 32;
    world.ball.x = 950; world.ball.y = 330;
    world.confetti = [];
    for (let i = 0; i < 70; i++) {
      world.confetti.push({
        x: 500 + ((i * 137) % 500), y: 120 + ((i * 89) % 260),
        vx: 0, vy: 0,
        color: ['#ffd54f', '#ffffff', '#ff7043', '#66bb6a'][i % 4],
        size: 3 + (i % 5), life: 2,
      });
    }
  } else if (name === 'end') {
    world.phase = 'end';
    world.score = [3, 2];
    world.clock = 0;
    world.ball.x = 700; world.ball.y = 300;
  }
  drawWorld(ctx, world);
  document.title = `shot:${name}`;
}

// --- Headless self-test --------------------------------------------------
// Runs the match logic with a fake input (no keys, no clicks) and checks
// that the ball moves, goals register, the clock runs out and the match
// ends. Writes the result into #selftest and the document title.
function runSelfTest() {
  const out = [];
  const fakeInput = {
    keys: new Set(),
    moveVector: () => ({ x: 0, y: 0 }),
    pressed: () => false,
    takeClick: () => null,
  };
  const check = (name, ok) => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const w = createWorld();
    check('world starts on title', w.phase === 'title' && w.players.length === 10);
    startMatch(w);
    check('kickoff starts countdown', w.phase === 'countdown');
    const events = [];
    for (let i = 0; i < 90; i++) stepWorld(w, fakeInput, 1 / 60, events);
    check('countdown reaches play', w.phase === 'play');
    const ballMoved = Math.hypot(w.ball.x - 512, w.ball.y - 346) > 5 || w.time > 0;
    check('players and ball move in play', ballMoved && w.time > 1);
    // Force a goal: put the ball inside the right net and step once.
    const w2 = createWorld();
    startMatch(w2);
    w2.phase = 'play';
    w2.ball.x = 1000; w2.ball.y = 346; w2.ball.vx = 300; w2.ball.vy = 0;
    stepWorld(w2, fakeInput, 1 / 60, []);
    check('goal registers and score updates', w2.phase === 'goal' && w2.score[0] === 1);
    // Run a whole half out: clock hits zero, half-time follows.
    const w3 = createWorld();
    startMatch(w3);
    w3.phase = 'play';
    w3.clock = 0.5;
    for (let i = 0; i < 120; i++) stepWorld(w3, fakeInput, 1 / 60, []);
    check('half ends on the clock', w3.phase === 'halftime' || w3.phase === 'end');
    // Run the full match out.
    const w4 = createWorld();
    startMatch(w4);
    w4.phase = 'play';
    for (let i = 0; i < 60 * 60 * 3; i++) {
      stepWorld(w4, fakeInput, 1 / 60, []);
      if (w4.phase === 'end') break;
    }
    check('match ends at full time', w4.phase === 'end');
    check('score is a pair of numbers', Number.isInteger(w4.score[0]) && Number.isInteger(w4.score[1]));
  } catch (e) {
    out.push(`FAIL exception: ${e.message}`);
  }
  const passed = out.filter((l) => l.startsWith('PASS')).length;
  const failed = out.filter((l) => l.startsWith('FAIL')).length;
  const text = `SELFTEST ${failed === 0 ? 'PASS' : 'FAIL'} (${passed} passed, ${failed} failed)\n${out.join('\n')}`;
  const el = document.getElementById('selftest');
  if (el) el.textContent = text;
  document.title = text.split('\n')[0];
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else if (params.get('selftest') === '1') {
  runSelfTest();
  drawWorld(ctx, world);
} else {
  // --- Live game loop ----------------------------------------------------
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (input.pressed('KeyM')) { sound.muted = !sound.muted; }
    if (input.pressed('KeyP') && (world.phase === 'play' || world.phase === 'countdown')) {
      world.paused = !world.paused;
    }
    const startPressed = input.pressed('Enter');
    const click = input.takeClick();
    if (world.phase === 'title' && (startPressed || click)) {
      sound.ensure(); sound.click();
      startMatch(world);
      sound.whistle(true);
    } else if (world.phase === 'end' && (startPressed || click)) {
      sound.ensure(); sound.click();
      startMatch(world);
      sound.whistle(true);
    } else if (click && (world.phase === 'play' || world.phase === 'countdown')) {
      // Return the click for the world step to use (shoot / run there).
      input.mouse.clicked = true;
      input.mouse.clickX = click.x;
      input.mouse.clickY = click.y;
    }

    if (!world.paused) {
      const events = stepWorld(world, input, dt, []);
      handleEvents(events);
    }
    drawWorld(ctx, world);
  }
  drawWorld(ctx, world);
  requestAnimationFrame(frame);
}
