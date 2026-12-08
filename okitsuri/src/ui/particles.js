// 演出用の透明Canvas。粒がなくなったら描画ループを止める。
const canvas = () => document.getElementById('fx');
let ctx = null;
let parts = [];
let running = false;
let frozenUntil = 0;

function resize() {
  const c = canvas(); const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
  ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// 画面座標(clientX/Y) → canvas 内座標
function toLocal(x, y) { const r = canvas().getBoundingClientRect(); return [x - r.left, y - r.top]; }

export function freeze(ms) { frozenUntil = performance.now() + ms; }

export function burst(clientX, clientY, { count = 10, colors = ['#c08a4a', '#e0b070', '#8a5a2a'], speed = 5, size = [3, 7], gravity = 0.35, life = 50, shape = 'chip' } = {}) {
  if (!ctx) resize();
  const [x, y] = toLocal(clientX, clientY);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2; const v = speed * (0.4 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, rot: Math.random() * 6, vr: (Math.random() - .5) * .5,
      s: size[0] + Math.random() * (size[1] - size[0]), c: colors[i % colors.length], life, max: life, g: gravity, shape });
  }
  start();
}

export function ring(clientX, clientY, color = 'rgba(255,240,200,.9)') {
  if (!ctx) resize();
  const [x, y] = toLocal(clientX, clientY);
  parts.push({ x, y, ring: true, r: 10, life: 24, max: 24, c: color });
  start();
}

function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

function loop(t) {
  const c = canvas();
  if (c.width !== Math.round(c.clientWidth * (window.devicePixelRatio || 1))) resize();
  const frozen = t < frozenUntil;
  ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    if (!frozen) { p.life--; if (!p.ring) { p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= .98; p.rot += p.vr; } else p.r += 9; }
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    if (p.ring) { ctx.strokeStyle = p.c; ctx.lineWidth = 6 * a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke(); continue; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
    if (p.shape === 'spark') { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.s, -p.s / 3, p.s * 2, p.s * 0.66);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(loop); else { running = false; ctx.clearRect(0, 0, c.clientWidth, c.clientHeight); }
}

window.addEventListener('resize', () => { if (ctx) resize(); });
