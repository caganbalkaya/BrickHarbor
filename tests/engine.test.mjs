import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, WORLD, layout } from '../dist/engine.js';

test('each shore has valid, distinct bricks inside the playfield', () => {
  const counts = [];
  for (let level = 0; level < 3; level++) {
    const bricks = layout(level); counts.push(bricks.length);
    assert.ok(bricks.length > 30);
    assert.equal(new Set(bricks.map(b => `${b.x}/${b.y}`)).size, bricks.length);
    for (const b of bricks) { assert.ok(b.x >= 0 && b.x + b.w <= WORLD.width && b.y + b.h < WORLD.paddleY); assert.ok(b.hp === 1 || b.hp === 2); }
  }
  assert.equal(new Set(counts).size, 3);
});
test('ready state attaches ball; launch is repeat-safe', () => {
  const g = new Game(); g.aim(200); assert.equal(g.ball.x, 200); g.launch(); const before = { ...g.ball }; g.launch(); assert.deepEqual(g.ball, before); assert.equal(g.phase, 'running'); assert.ok(g.ball.vy < 0);
});
test('paddle respects both boundaries and ignores nonfinite input', () => {
  const g = new Game(); g.aim(-1e6); assert.equal(g.paddle, 0); g.aim(1e6); assert.equal(g.paddle, WORLD.width - WORLD.paddleWidth); const x = g.paddle; g.aim(NaN); assert.equal(g.paddle, x);
});
test('paused simulation and aiming preserve the entire run', () => {
  const g = new Game(); g.launch(); g.pause(); const snapshot = JSON.stringify(g); g.tick(.04, 1); g.aim(0); assert.equal(JSON.stringify(g), snapshot); g.resume(); g.tick(.01); assert.equal(g.phase, 'running'); assert.ok(g.ball.y < WORLD.paddleY - WORLD.radius - 2);
});
test('wall and ceiling reflect without escaping', () => {
  const g = new Game(); g.launch(); g.ball = { x: 9, y: 10, vx: -250, vy: -250 }; g.tick(.02); assert.ok(g.ball.vx > 0 && g.ball.vy > 0); assert.ok(g.ball.x >= WORLD.radius && g.ball.y >= WORLD.radius);
});
test('center paddle return is upwards; edge return creates an angle', () => {
  for (const offset of [0, 50]) {
    const g = new Game(); g.launch(); g.ball = { x: g.paddle + WORLD.paddleWidth / 2 + offset, y: WORLD.paddleY - WORLD.radius - 1, vx: 0, vy: 400 }; g.tick(.01);
    assert.ok(g.ball.vy < 0); if (offset === 0) assert.ok(Math.abs(g.ball.vx) < .001); else assert.ok(g.ball.vx > 0);
  }
});
test('a miss loses exactly one life and waits for a new launch', () => {
  const g = new Game(); g.launch(); g.ball = { x: 50, y: WORLD.height + 7, vx: 0, vy: 400 }; g.tick(.02); assert.equal(g.lives, 2); assert.equal(g.phase, 'ready'); g.tick(.05); assert.equal(g.lives, 2);
});
test('last miss ends the run; reset restores a fresh game', () => {
  const g = new Game(); g.lives = 1; g.score = 500; g.launch(); g.ball = { x: 30, y: 610, vx: 0, vy: 400 }; g.tick(.01); assert.equal(g.phase, 'lost'); assert.equal(g.lives, 0); g.reset(); assert.equal(g.phase, 'ready'); assert.equal(g.lives, 3); assert.equal(g.score, 0);
});
test('brick collision scores once and removes the brick', () => {
  const g = new Game(); const target = g.bricks[48]; g.launch(); g.ball = { x: target.x + 25, y: target.y + target.h + 9, vx: 0, vy: -400 }; g.tick(.01); assert.equal(target.hp, 0); assert.equal(g.score, 50); assert.ok(g.ball.vy > 0);
});
test('armored brick requires two independent hits', () => {
  const g = new Game(); g.level = 1; g.bricks = layout(1); const target = g.bricks.find(b => b.hp === 2); g.bricks = [target]; g.launch();
  for (const expectedHp of [1, 0]) { g.ball = { x: target.x + 24, y: target.y + target.h + 9, vx: 0, vy: -400 }; g.tick(.01); assert.equal(target.hp, expectedHp); }
  assert.equal(g.score, 60);
});
test('cleared shore advances without losing score or lives', () => {
  const g = new Game(); g.launch(); g.score = 3000; g.bricks.forEach(b => b.hp = 0); g.tick(.005); assert.equal(g.level, 1); assert.equal(g.phase, 'ready'); assert.equal(g.score, 3000); assert.equal(g.lives, 3); assert.ok(g.remaining > 0);
});
test('third cleared shore wins without creating another level', () => {
  const g = new Game(); g.level = 2; g.bricks = layout(2); g.launch(); g.bricks.forEach(b => b.hp = 0); g.tick(.005); assert.equal(g.phase, 'won'); assert.equal(g.level, 2);
});
test('long frame is bounded and invalid durations do not mutate position', () => {
  const a = new Game(), b = new Game(); a.launch(); b.launch(); a.tick(5); b.tick(.05); assert.deepEqual(a.ball, b.ball); const snapshot = JSON.stringify(a); a.tick(NaN); a.tick(-1); assert.equal(JSON.stringify(a), snapshot);
});
test('fixed-step replay is deterministic', () => {
  const a = new Game(), b = new Game(); a.launch(); b.launch();
  for (let i = 0; i < 800; i++) { const axis = Math.sin(i / 70); a.tick(1 / 120, axis); b.tick(1 / 120, axis); }
  assert.deepEqual(a, b);
});
