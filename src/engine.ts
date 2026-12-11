export const WORLD = { width: 960, height: 600, paddleY: 550, paddleWidth: 132, paddleHeight: 14, radius: 8 } as const;
export type Phase = 'ready' | 'running' | 'paused' | 'lost' | 'won';
export type Brick = { x: number; y: number; w: number; h: number; hp: number; maxHp: number; row: number };
export type GameEvent = { kind: 'brick' | 'paddle' | 'wall' | 'life' | 'level' | 'win'; x: number; y: number };
export const LEVEL_NAMES = ['Open water', 'Cross current', 'Last light'] as const;

export function layout(level: number): Brick[] {
  const bricks: Brick[] = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 12; column++) {
      if (level === 1 && (row + column) % 4 === 0) continue;
      if (level === 2 && row === 2 && column > 2 && column < 9) continue;
      const hp = level > 0 && row < level ? 2 : 1;
      bricks.push({ x: 48 + column * 72, y: 84 + row * 32, w: 64, h: 23, hp, maxHp: hp, row });
    }
  }
  return bricks;
}

export class Game {
  phase: Phase = 'ready';
  score = 0;
  lives = 3;
  level = 0;
  paddle = (WORLD.width - WORLD.paddleWidth) / 2;
  ball = { x: WORLD.width / 2, y: WORLD.paddleY - WORLD.radius - 2, vx: 0, vy: 0 };
  bricks = layout(0);
  events: GameEvent[] = [];
  notice = 'Three lives. Three shores. One more try.';

  get speed(): number { return Math.min(620, 370 + this.level * 60 + Math.floor(this.score / 500) * 10); }
  get remaining(): number { return this.bricks.filter(b => b.hp > 0).length; }
  reset(): void {
    this.score = 0; this.lives = 3; this.level = 0; this.bricks = layout(0);
    this.phase = 'ready'; this.notice = 'Three lives. Three shores. One more try.'; this.events = [];
    this.paddle = (WORLD.width - WORLD.paddleWidth) / 2; this.attach();
  }
  private attach(): void {
    this.ball = { x: this.paddle + WORLD.paddleWidth / 2, y: WORLD.paddleY - WORLD.radius - 2, vx: 0, vy: 0 };
  }
  aim(x: number): void {
    if (!Number.isFinite(x) || (this.phase !== 'ready' && this.phase !== 'running')) return;
    this.paddle = Math.max(0, Math.min(WORLD.width - WORLD.paddleWidth, x - WORLD.paddleWidth / 2));
    if (this.phase === 'ready') this.attach();
  }
  launch(): void {
    if (this.phase !== 'ready') return;
    this.ball.vx = this.speed * 0.36; this.ball.vy = -Math.sqrt(this.speed ** 2 - this.ball.vx ** 2);
    this.phase = 'running'; this.notice = '';
  }
  pause(): void { if (this.phase === 'running') this.phase = 'paused'; }
  resume(): void { if (this.phase === 'paused') this.phase = 'running'; }

  tick(seconds: number, axis = 0): void {
    this.events = [];
    if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(axis)) return;
    const dt = Math.min(seconds, 0.05);
    if (this.phase !== 'running' && this.phase !== 'ready') return;
    this.paddle = Math.max(0, Math.min(WORLD.width - WORLD.paddleWidth, this.paddle + Math.max(-1, Math.min(1, axis)) * 650 * dt));
    if (this.phase === 'ready') { this.attach(); return; }
    const steps = Math.ceil(dt * 240);
    for (let i = 0; i < steps && this.phase === 'running'; i++) this.step(dt / steps);
  }

  private step(dt: number): void {
    const b = this.ball, r = WORLD.radius;
    const oldX = b.x, oldY = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < r || b.x > WORLD.width - r) {
      b.x = Math.max(r, Math.min(WORLD.width - r, b.x)); b.vx *= -1;
      this.events.push({ kind: 'wall', x: b.x, y: b.y });
    }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy); this.events.push({ kind: 'wall', x: b.x, y: b.y }); }
    if (b.vy > 0 && oldY + r <= WORLD.paddleY && b.y + r >= WORLD.paddleY && b.x + r >= this.paddle && b.x - r <= this.paddle + WORLD.paddleWidth) {
      const offset = Math.max(-1, Math.min(1, (b.x - this.paddle - WORLD.paddleWidth / 2) / (WORLD.paddleWidth / 2)));
      const angle = offset * 1.08;
      b.vx = Math.sin(angle) * this.speed; b.vy = -Math.cos(angle) * this.speed; b.y = WORLD.paddleY - r;
      this.events.push({ kind: 'paddle', x: b.x, y: b.y });
    }
    for (const brick of this.bricks) {
      if (brick.hp <= 0) continue;
      const nearX = Math.max(brick.x, Math.min(brick.x + brick.w, b.x));
      const nearY = Math.max(brick.y, Math.min(brick.y + brick.h, b.y));
      if ((b.x - nearX) ** 2 + (b.y - nearY) ** 2 > r ** 2) continue;
      brick.hp--; this.score += brick.hp === 0 ? 50 : 10;
      if (oldY + r <= brick.y || oldY - r >= brick.y + brick.h) { b.vy *= -1; b.y = oldY; }
      else if (oldX + r <= brick.x || oldX - r >= brick.x + brick.w) { b.vx *= -1; b.x = oldX; }
      else { b.vy *= -1; b.y = oldY; }
      this.events.push({ kind: 'brick', x: brick.x + brick.w / 2, y: brick.y + brick.h / 2 });
      break;
    }
    if (this.remaining === 0) {
      if (this.level === LEVEL_NAMES.length - 1) { this.phase = 'won'; this.notice = 'Every shore cleared. Beautifully played.'; this.events.push({ kind: 'win', x: b.x, y: b.y }); }
      else { this.level++; this.bricks = layout(this.level); this.phase = 'ready'; this.notice = `Next shore: ${LEVEL_NAMES[this.level]}.`; this.attach(); this.events.push({ kind: 'level', x: b.x, y: b.y }); }
      return;
    }
    if (b.y - r > WORLD.height) {
      this.lives--;
      this.events.push({ kind: 'life', x: b.x, y: WORLD.height - 10 });
      if (this.lives === 0) { this.phase = 'lost'; this.notice = 'The tide wins this time. Take another run.'; }
      else { this.phase = 'ready'; this.notice = `${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left. Find your rhythm.`; this.attach(); }
    }
  }
}
