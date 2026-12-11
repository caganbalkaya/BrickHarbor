import { Game, WORLD, LEVEL_NAMES } from './engine.js';
import type { GameEvent } from './engine.js';

const game = new Game();
const node = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing game element: ${id}`);
  return element;
};
const canvas = node('game') as HTMLCanvasElement;
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas 2D is not available.');
const ctx: CanvasRenderingContext2D = context;
const primary = node('primary') as HTMLButtonElement;
const pause = node('pause') as HTMLButtonElement;
const sound = node('sound') as HTMLButtonElement;
const help = node('help-dialog') as HTMLDialogElement;
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set<string>();
const colors = ['#f05454', '#f8a340', '#f7da4c', '#54cb63', '#55b5f7'];
const storageKey = 'brick-harbor.best.v1';
let best = 0;
try { const value = Number(localStorage.getItem(storageKey)); if (Number.isSafeInteger(value) && value >= 0 && value < 1e9) best = value; } catch { /* Storage can be unavailable in private browsing. */ }
let soundOn = false;
let audio: AudioContext | null = null;
let lastSound = 0;
let resumeAfterHelp = false;
let lastUi = '';
let lastTime = 0;
let view = { width: 960, height: 600, scale: 1, left: 0, top: 0, dpr: 1 };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };
let particles: Particle[] = [];


function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / WORLD.width, rect.height / WORLD.height);
  const dpr = 0.5 / Math.max(scale, 0.001);
  view = { width: rect.width, height: rect.height, scale, left: (rect.width - WORLD.width * scale) / 2, top: (rect.height - WORLD.height * scale) / 2, dpr };
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
}
new ResizeObserver(resize).observe(canvas);

function tone(event: GameEvent): void {
  if (!soundOn || !audio || audio.state !== 'running' || audio.currentTime - lastSound < 0.025) return;
  lastSound = audio.currentTime;
  const oscillator = audio.createOscillator(), gain = audio.createGain();
  const frequency = { brick: 640, paddle: 260, wall: 340, life: 115, level: 880, win: 1046 }[event.kind];
  oscillator.type = 'square'; oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.65, audio.currentTime + 0.09);
  gain.gain.setValueAtTime(0.018, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.11);
  oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.12);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

function handleEvents(): void {
  for (const event of game.events) {
    tone(event);
    if (motion.matches || event.kind !== 'brick') continue;
    for (let i = 0; i < 4 && particles.length < 160; i++) particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.6) * 180, life: 0.45, color: '#ffe04b' });
  }
}

function syncUi(): void {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(storageKey, String(best)); } catch { /* Play still works without persistence. */ }
  }
  const key = `${game.phase}/${game.score}/${game.level}/${game.lives}/${best}/${game.notice}`;
  if (key === lastUi) return;
  lastUi = key;
  node('score').textContent = String(game.score).padStart(5, '0');
  node('best').textContent = String(best).padStart(5, '0');
  node('level').textContent = `STAGE ${game.level + 1} / 3`;
  node('shore-name').textContent = (LEVEL_NAMES[game.level] ?? '').toUpperCase();
  node('lives').textContent = '▰ '.repeat(game.lives).trim() || '—';
  node('lives').setAttribute('aria-label', `${game.lives} lives`);
  pause.disabled = game.phase !== 'running' && game.phase !== 'paused';
  pause.textContent = game.phase === 'paused' ? 'RESUME' : 'PAUSE';
  node('curtain').hidden = game.phase === 'running';
  node('status').textContent = `STAGE ${game.level + 1} / ${game.lives} LIVES`;
  if (game.phase === 'running') return;
  const title = node('scene-title'), label = node('scene-label'), copy = node('scene-copy');
  node('launch-hint').textContent = 'PRESS SPACE';
  if (game.phase === 'paused') {
    label.textContent = 'TIME OUT'; title.textContent = 'PAUSED';
    copy.textContent = 'P / SPACE TO CONTINUE'; primary.textContent = 'RESUME';
    node('status').textContent = 'GAME PAUSED';
  } else if (game.phase === 'won' || game.phase === 'lost') {
    const won = game.phase === 'won';
    label.textContent = won ? 'ALL STAGES CLEAR' : 'NO LIVES LEFT';
    title.innerHTML = won ? 'YOU WIN!' : 'GAME<br>OVER';
    copy.textContent = `FINAL SCORE ${String(game.score).padStart(5, '0')}`;
    primary.textContent = 'PLAY AGAIN';
  } else if (game.level > 0 || game.lives < 3) {
    label.textContent = 'PLAYER 1 READY'; title.textContent = `STAGE ${game.level + 1}`;
    copy.textContent = `${game.lives} LIVES / CLEAR THE WALL`;
    primary.textContent = 'SERVE BALL';
  } else {
    label.textContent = '1 PLAYER / FREE PLAY'; title.innerHTML = 'BRICK<br>HARBOR';
    copy.textContent = 'CLEAR THE WALL. KEEP THE BALL.';
    primary.textContent = 'PUSH START';
  }
}

function start(): void {
  if (help.open) return;
  if (game.phase === 'lost' || game.phase === 'won') { game.reset(); particles = []; }
  if (game.phase === 'paused') game.resume(); else game.launch();
  lastTime = performance.now(); syncUi(); canvas.focus({ preventScroll: true });
}
function togglePause(): void { if (game.phase === 'running') game.pause(); else if (game.phase === 'paused') game.resume(); keys.clear(); syncUi(); }
function pauseSafely(): void { game.pause(); keys.clear(); syncUi(); }
primary.addEventListener('click', start);
pause.addEventListener('click', togglePause);
node('restart').addEventListener('click', () => { game.reset(); keys.clear(); particles = []; syncUi(); });
sound.addEventListener('click', async () => {
  soundOn = !soundOn;
  if (soundOn) {
    try { audio ??= new AudioContext(); await audio.resume(); } catch { soundOn = false; }
  }
  sound.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF'; sound.setAttribute('aria-pressed', String(soundOn));
  sound.setAttribute('aria-label', soundOn ? 'Mute sound' : 'Enable sound');
});
node('help').addEventListener('click', () => { resumeAfterHelp = game.phase === 'running'; pauseSafely(); help.showModal(); });
node('close-help').addEventListener('click', () => help.close());
help.addEventListener('close', () => { if (resumeAfterHelp && !document.hidden) game.resume(); resumeAfterHelp = false; lastTime = performance.now(); syncUi(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseSafely(); });
window.addEventListener('blur', pauseSafely);
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('keydown', e => {
  if (help.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
  if (e.code === 'Space' && e.target instanceof HTMLElement && e.target.closest('button, a')) return;
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) { e.preventDefault(); keys.add(e.code); }
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); if (game.phase === 'running') togglePause(); else start(); }
  if (e.code === 'KeyP') { e.preventDefault(); togglePause(); }
});
function pointer(e: PointerEvent): void {
  if (e.pointerType !== 'mouse' && e.buttons === 0) return;
  const rect = canvas.getBoundingClientRect();
  if (view.scale > 0) game.aim((e.clientX - rect.left - view.left) / view.scale);
}
canvas.addEventListener('pointermove', pointer);
canvas.addEventListener('pointerdown', e => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); const rect = canvas.getBoundingClientRect(); game.aim((e.clientX - rect.left - view.left) / view.scale); if (game.phase === 'ready') start(); });

function pixel(x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(w / 2) * 2, Math.round(h / 2) * 2);
}
function draw(dt: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050509'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(Math.round(view.left * view.dpr), Math.round(view.top * view.dpr));
  ctx.scale(0.5, 0.5); ctx.imageSmoothingEnabled = false;
  pixel(0, 0, WORLD.width, 6, '#8d8d98');
  pixel(0, 0, 6, WORLD.height, '#8d8d98');
  pixel(WORLD.width - 6, 0, 6, WORLD.height, '#8d8d98');
  for (const brick of game.bricks) {
    if (brick.hp <= 0) continue;
    pixel(brick.x, brick.y, brick.w, brick.h, colors[brick.row] ?? colors[0]!);
    pixel(brick.x, brick.y + brick.h - 4, brick.w, 4, '#00000066');
    pixel(brick.x + 2, brick.y, brick.w - 4, 2, '#ffffff55');
    if (brick.maxHp === 2) {
      pixel(brick.x + brick.w / 2 - 6, brick.y + 8, 4, 4, '#fff');
      if (brick.hp === 2) pixel(brick.x + brick.w / 2 + 2, brick.y + 8, 4, 4, '#fff');
    }
  }
  pixel(game.paddle, WORLD.paddleY, WORLD.paddleWidth, WORLD.paddleHeight, '#eeeeed');
  pixel(game.paddle, WORLD.paddleY + WORLD.paddleHeight - 4, WORLD.paddleWidth, 4, '#7f7f8b');
  pixel(game.paddle, WORLD.paddleY, 8, WORLD.paddleHeight, '#ef5454');
  pixel(game.paddle + WORLD.paddleWidth - 8, WORLD.paddleY, 8, WORLD.paddleHeight, '#ef5454');
  pixel(game.ball.x - WORLD.radius, game.ball.y - WORLD.radius, WORLD.radius * 2, WORLD.radius * 2, '#ffffff');
  if (!motion.matches) {
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      if (game.phase !== 'paused') { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt; }
      pixel(p.x, p.y, 4, 4, p.color);
    }
  } else particles = [];
  ctx.restore();
}
function frame(now: number): void {
  const dt = lastTime === 0 ? 0 : Math.max(0, Math.min((now - lastTime) / 1000, 0.05)); lastTime = now;
  const axis = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
  game.tick(dt, axis); handleEvents(); syncUi(); draw(dt); requestAnimationFrame(frame);
}
resize(); syncUi(); requestAnimationFrame(frame);
