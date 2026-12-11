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
const colors = ['#a9ded3', '#75bfc0', '#e7d7a7', '#efa480', '#d97f75'];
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
let trail: { x: number; y: number }[] = [];

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(rect.width / WORLD.width, rect.height / WORLD.height);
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
  oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.65, audio.currentTime + 0.09);
  gain.gain.setValueAtTime(0.045, audio.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.11);
  oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + 0.12);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

function handleEvents(): void {
  for (const event of game.events) {
    tone(event);
    if (motion.matches || event.kind !== 'brick') continue;
    for (let i = 0; i < 7 && particles.length < 160; i++) particles.push({ x: event.x, y: event.y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.6) * 180, life: 0.45, color: '#ffb194' });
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
  node('level').textContent = `SHORE ${game.level + 1} / 3`;
  node('shore-name').textContent = LEVEL_NAMES[game.level] ?? '';
  node('lives').textContent = '● '.repeat(game.lives).trim() || '—';
  node('lives').setAttribute('aria-label', `${game.lives} lives`);
  pause.disabled = game.phase !== 'running' && game.phase !== 'paused';
  pause.textContent = game.phase === 'paused' ? 'Resume' : 'Pause';
  node('curtain').hidden = game.phase === 'running';
  if (game.phase === 'running') {
    node('status').textContent = 'Find the angle. Keep it moving.';
    return;
  }
  trail = [];
  const title = node('scene-title'), label = node('scene-label'), copy = node('scene-copy');
  node('launch-hint').textContent = game.phase === 'paused' ? 'or press P / Space' : 'or press Space';
  if (game.phase === 'paused') {
    label.textContent = 'TAKE A BREATHER'; title.innerHTML = 'A little<br><em>pause.</em>';
    copy.textContent = 'The harbor can wait. Pick up where you left off.'; primary.textContent = 'Resume game';
    node('status').textContent = 'Paused. Your run is waiting for you.';
  } else if (game.phase === 'won') {
    label.textContent = 'ALL THREE SHORES CLEARED'; title.innerHTML = 'What a<br><em>beautiful run.</em>';
    copy.textContent = `You made it home with ${game.score.toLocaleString()} points.`; primary.textContent = 'Play again'; node('status').textContent = game.notice;
  } else if (game.phase === 'lost') {
    label.textContent = 'EVERY RUN TEACHES YOU SOMETHING'; title.innerHTML = 'One more<br><em>try?</em>';
    copy.textContent = `A good run: ${game.score.toLocaleString()} points. The next bounce is yours.`; primary.textContent = 'Try again'; node('status').textContent = game.notice;
  } else if (game.level > 0 || game.lives < 3) {
    label.textContent = game.level > 0 ? `SHORE ${game.level + 1} · ${LEVEL_NAMES[game.level]?.toUpperCase()}` : 'BACK TO THE BOUNCE';
    title.innerHTML = game.lives < 3 ? 'You have<br><em>this.</em>' : 'A new<br><em>horizon.</em>';
    copy.textContent = game.notice; primary.textContent = 'Launch ball'; node('status').textContent = game.notice;
  } else {
    label.textContent = 'THE HARBOR IS YOURS'; title.innerHTML = 'Find your<br><em>rhythm.</em>';
    copy.innerHTML = 'Clear the bricks. Catch the bounce.<br>A familiar game, a fresh little escape.'; primary.innerHTML = 'Start game <span aria-hidden="true">✦</span>';
    node('status').textContent = game.notice;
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
  sound.textContent = soundOn ? 'Sound on' : 'Sound off'; sound.setAttribute('aria-pressed', String(soundOn));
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

function rounded(x: number, y: number, w: number, h: number, radius: number, fill: string): void {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
}
function draw(dt: number): void {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#102732'; ctx.fillRect(0, 0, view.width, view.height);
  ctx.save(); ctx.translate(view.left, view.top); ctx.scale(view.scale, view.scale);
  ctx.strokeStyle = '#25414c'; ctx.lineWidth = 1;
  for (let x = 24; x < WORLD.width; x += 32) for (let y = 18; y < WORLD.height; y += 32) { ctx.fillStyle = '#29414b'; ctx.fillRect(x, y, 1, 1); }
  ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.moveTo(24, 30); ctx.lineTo(24, 18); ctx.lineTo(36, 18); ctx.moveTo(924, 18); ctx.lineTo(936, 18); ctx.lineTo(936, 30); ctx.stroke();
  ctx.font = '11px Consolas, monospace'; ctx.letterSpacing = '2px'; ctx.fillStyle = '#73909a'; ctx.textAlign = 'center'; ctx.fillText('A GOOD BOUNCE CHANGES EVERYTHING', 480, 45); ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
  for (const brick of game.bricks) {
    if (brick.hp <= 0) continue;
    const color = colors[brick.row] ?? colors[0]!;
    rounded(brick.x, brick.y + 4, brick.w, brick.h, 5, '#061921');
    rounded(brick.x, brick.y, brick.w, brick.h, 5, color);
    rounded(brick.x + 5, brick.y + 3, brick.w - 10, 2, 1, '#ffffff30');
    if (brick.maxHp === 2) {
      ctx.fillStyle = brick.hp === 2 ? '#17364099' : '#ffffffaa';
      ctx.fillRect(brick.x + brick.w / 2 - 6, brick.y + 9, 4, 4); ctx.fillRect(brick.x + brick.w / 2 + 2, brick.y + 9, 4, 4);
    }
  }
  if (!motion.matches && game.phase === 'running') {
    trail.push({ x: game.ball.x, y: game.ball.y }); if (trail.length > 9) trail.shift();
    trail.forEach((point, index) => { ctx.globalAlpha = index / 65; ctx.fillStyle = '#ffe0ab'; ctx.beginPath(); ctx.arc(point.x, point.y, WORLD.radius * index / 9, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
  }
  rounded(game.paddle, WORLD.paddleY + 5, WORLD.paddleWidth, WORLD.paddleHeight, 7, '#06151d');
  rounded(game.paddle, WORLD.paddleY, WORLD.paddleWidth, WORLD.paddleHeight, 7, '#ff9a7a');
  rounded(game.paddle + 13, WORLD.paddleY + 3, WORLD.paddleWidth - 26, 2, 1, '#ffd6bc');
  ctx.shadowColor = '#ffe3ac'; ctx.shadowBlur = motion.matches ? 0 : 12;
  ctx.fillStyle = '#fff0cf'; ctx.beginPath(); ctx.arc(game.ball.x, game.ball.y, WORLD.radius, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  if (!motion.matches) {
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) { if (game.phase !== 'paused') { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 150 * dt; } ctx.globalAlpha = Math.max(0, p.life / 0.45); rounded(p.x, p.y, 4, 4, 1, p.color); }
    ctx.globalAlpha = 1;
  } else { particles = []; trail = []; }
  ctx.restore();
}
function frame(now: number): void {
  const dt = lastTime === 0 ? 0 : Math.max(0, Math.min((now - lastTime) / 1000, 0.05)); lastTime = now;
  const axis = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
  game.tick(dt, axis); handleEvents(); syncUi(); draw(dt); requestAnimationFrame(frame);
}
resize(); syncUi(); requestAnimationFrame(frame);
