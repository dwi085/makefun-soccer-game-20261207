// Striker Showdown — everything the eye sees, drawn on one canvas:
// the striped pitch, goals, players, ball, the scoreboard and clock, and
// the title / goal / half-time / full-time screens. Pure drawing: it reads
// the world and never changes it.

import { CANVAS, PITCH, GOAL, TEAMS, STRINGS } from './config.js';

const cx = PITCH.x + PITCH.w / 2;
const cy = PITCH.y + PITCH.h / 2;
const goalTop = cy - GOAL.mouth / 2;
const goalBot = cy + GOAL.mouth / 2;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowed stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 132), cy - 150, 132, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), cy - 88, 52, 176);
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, cy, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3,
      side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [x, y, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net, drawn as a light grid so the ball is visible inside it.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, goalTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= GOAL.depth; gx += 5) {
      ctx.beginPath(); ctx.moveTo(x0 + gx, goalTop); ctx.lineTo(x0 + gx, goalBot); ctx.stroke();
    }
    for (let gy = goalTop; gy <= goalBot; gy += 10) {
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + GOAL.depth, gy); ctx.stroke();
    }
    // Posts at the top and bottom of the mouth.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side === 0 ? PITCH.x - GOAL.post : PITCH.x + PITCH.w, goalTop - GOAL.post, GOAL.post, GOAL.post);
    ctx.fillRect(side === 0 ? PITCH.x - GOAL.post : PITCH.x + PITCH.w, goalBot, GOAL.post, GOAL.post);
  }
}

function drawScoreboard(ctx, w) {
  const bw = 560, bh = 64, bx = (CANVAS.w - bw) / 2, by = 12;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(TEAMS[0].name, bx + 130, by + 24);
  ctx.fillText(TEAMS[1].name, bx + bw - 130, by + 24);
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(`${w.score[0]}  —  ${w.score[1]}`, bx + bw / 2, by + 26);
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#c8e6c9';
  const half = w.phase === 'end' ? 'FT' : `HALF ${w.half}`;
  ctx.fillText(`⏱ ${fmtClock(w.clock)}   ·   ${half}`, bx + bw / 2, by + 52);
  // Team colour chips.
  ctx.fillStyle = TEAMS[0].color;
  ctx.beginPath(); ctx.arc(bx + 22, by + 24, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAMS[1].color;
  ctx.beginPath(); ctx.arc(bx + bw - 22, by + 24, 10, 0, Math.PI * 2); ctx.fill();
}

function drawPlayers(ctx, w) {
  for (const p of w.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Trim ring + number.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // The human-controlled player gets a gold ring and a marker.
    if (w.players[w.active] === p && (w.phase === 'play' || w.phase === 'countdown')) {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30);
      ctx.lineTo(p.x - 7, p.y - 21);
      ctx.lineTo(p.x + 7, p.y - 21);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Click-to-run destination marker.
  if (w.activeTarget) {
    ctx.strokeStyle = 'rgba(255,213,79,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.activeTarget.x, w.activeTarget.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w.activeTarget.x - 14, w.activeTarget.y);
    ctx.lineTo(w.activeTarget.x + 14, w.activeTarget.y);
    ctx.moveTo(w.activeTarget.x, w.activeTarget.y - 14);
    ctx.lineTo(w.activeTarget.x, w.activeTarget.y + 14);
    ctx.stroke();
  }
}

function drawBall(ctx, w) {
  const b = w.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 6, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagon spots, so it reads as a ball at a glance.
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x - 4.5, b.y - 3.5, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 4.5, b.y - 3.5, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x - 4, b.y + 4, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 4, b.y + 4, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawConfetti(ctx, w) {
  for (const c of w.confetti) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function banner(ctx, big, small, bigColor = '#ffd54f') {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, cy - 86, CANVAS.w, 172);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bigColor;
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(big, CANVAS.w / 2, cy - 28);
  if (small) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(small, CANVAS.w / 2, cy + 38);
  }
}

function drawTitle(ctx, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('⚽ ' + STRINGS.title, CANVAS.w / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(STRINGS.subtitle, CANVAS.w / 2, 260);
  ctx.fillStyle = '#c8e6c9';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('5-a-side  ·  two 60-second halves  ·  most goals wins', CANVAS.w / 2, 310);
  ctx.fillText(STRINGS.controls, CANVAS.w / 2, 348);
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  const blink = Math.floor(w.time * 2) % 2 === 0;
  if (blink) ctx.fillText(STRINGS.startHint, CANVAS.w / 2, 430);
}

export function drawWorld(ctx, w) {
  ctx.clearRect(0, 0, CANVAS.w, CANVAS.h);
  ctx.fillStyle = '#1b5e20';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, w);
  drawBall(ctx, w);
  drawConfetti(ctx, w);
  drawScoreboard(ctx, w);

  if (w.phase === 'title') drawTitle(ctx, w);
  if (w.phase === 'countdown') {
    const n = Math.ceil(w.phaseTimer);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', CANVAS.w / 2, cy);
  }
  if (w.phase === 'goal') {
    const name = w.lastScorer === 0 ? TEAMS[0].name : TEAMS[1].name;
    banner(ctx, STRINGS.goal, `${name}  —  ${w.score[0]} : ${w.score[1]}`);
  }
  if (w.phase === 'halftime') {
    banner(ctx, STRINGS.halftime, `${TEAMS[0].short} ${w.score[0]} : ${w.score[1]} ${TEAMS[1].short}  —  second half coming up`);
  }
  if (w.phase === 'end') {
    const result = w.score[0] > w.score[1] ? STRINGS.win : w.score[0] < w.score[1] ? STRINGS.lose : STRINGS.draw;
    const color = w.score[0] >= w.score[1] ? '#ffd54f' : '#90caf9';
    banner(ctx, STRINGS.fulltime, `${TEAMS[0].short} ${w.score[0]} : ${w.score[1]} ${TEAMS[1].short}   ·   ${result}`, color);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(STRINGS.restartHint, CANVAS.w / 2, cy + 74);
  }
  if (w.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(STRINGS.paused, CANVAS.w / 2, cy);
  }
}
