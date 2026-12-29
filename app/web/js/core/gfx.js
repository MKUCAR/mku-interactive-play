// 2B çizim yardımcıları: degrade, parlama, yumuşak gölge, metin, ikon ve dokular.
import { W, H, TAU, rng } from './util.js';

export const FONT = '"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif';

export function lg(g, x0, y0, x1, y1, stops) {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => Array.isArray(c) ? d.addColorStop(c[0], c[1]) : d.addColorStop(i / (stops.length - 1), c));
  return d;
}
export function rg(g, x, y, r0, x1, y1, r1, stops) {
  const d = g.createRadialGradient(x, y, r0, x1, y1, r1);
  stops.forEach((c, i) => Array.isArray(c) ? d.addColorStop(c[0], c[1]) : d.addColorStop(i / (stops.length - 1), c));
  return d;
}
export function circle(g, x, y, r, fill, stroke, lw = 2) {
  g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function ellipse(g, x, y, rx, ry, fill, rot = 0) {
  g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); g.fillStyle = fill; g.fill();
}
export function rrect(g, x, y, w, h, r, fill, stroke, lw = 2) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function poly(g, pts, fill, stroke, lw = 2) {
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function glow(g, x, y, r, color, alpha = 1) {
  g.save(); g.globalAlpha *= alpha; g.globalCompositeOperation = 'lighter';
  if (/^#[0-9a-f]{3}$/i.test(color)) color = '#' + [...color.slice(1)].map(c => c + c).join('');
  const d = g.createRadialGradient(x, y, 0, x, y, r);
  d.addColorStop(0, color); d.addColorStop(.35, color + '88'); d.addColorStop(1, color + '00');
  g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
export function shadow(g, x, y, rx, ry, alpha = .35) {
  g.save(); const d = g.createRadialGradient(x, y, 0, x, y, rx);
  d.addColorStop(0, `rgba(0,0,0,${alpha})`); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = d; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
}
export function text(g, s, x, y, size = 40, color = '#fff', opts = {}) {
  const { weight = 800, align = 'center', base = 'middle', stroke = 'rgba(5,10,30,.75)', sw = Math.max(3, size * .12), shadowBlur = 12, maxW } = opts;
  g.save(); g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = base;
  if (shadowBlur) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = shadowBlur; g.shadowOffsetY = size * .06; }
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = sw; g.strokeText(s, x, y, maxW); }
  g.shadowBlur = 0; g.fillStyle = color; g.fillText(s, x, y, maxW); g.restore();
}
export function star(g, x, y, r, fill, points = 5, inner = .48, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = rot + i * Math.PI / points, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = fill; g.fill();
}
export function heart(g, x, y, s, fill) {
  g.save(); g.translate(x, y); g.scale(s / 30, s / 30); g.beginPath();
  g.moveTo(0, 10); g.bezierCurveTo(-30, -12, -12, -32, 0, -16); g.bezierCurveTo(12, -32, 30, -12, 0, 10); g.fillStyle = fill; g.fill(); g.restore();
}
export function shape(g, kind, x, y, r, fill, stroke) {
  g.beginPath();
  if (kind === 0) g.arc(x, y, r, 0, TAU);
  else if (kind === 1) { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; g.lineTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12 + r * .12); } g.closePath(); }
  else if (kind === 2) g.roundRect(x - r * .86, y - r * .86, r * 1.72, r * 1.72, r * .16);
  else if (kind === 3) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .5 : r * 1.05; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
  else if (kind === 4) { g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); }
  else { g.save(); g.translate(x, y); g.moveTo(0, r * .75); g.bezierCurveTo(-r * 1.3, -r * .2, -r * .55, -r * 1.15, 0, -r * .45); g.bezierCurveTo(r * .55, -r * 1.15, r * 1.3, -r * .2, 0, r * .75); g.restore(); }
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = r * .1; g.lineJoin = 'round'; g.stroke(); }
}
export const SHAPE_NAMES = ['DAİRE', 'ÜÇGEN', 'KARE', 'YILDIZ', 'ELMAS', 'KALP'];

// Renk yardımcıları
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g2 = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((f - r) * p + r); g2 = Math.round((f - g2) * p + g2); b = Math.round((f - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g2 << 8) + b).toString(16).slice(1);
}
export function alpha(hex, a) { return hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0'); }

// Organik gürültü dokusu (önbellekli). Projektörde düşük kontrastlı yüzey zenginliği.
const texCache = new Map();
export function noiseTexture(key, w, h, base, amp = 40, seed = 7, scales = [4, 11, 29, 71]) {
  const id = key + w + 'x' + h; if (texCache.has(id)) return texCache.get(id);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const a = c.getContext('2d');
  const im = a.createImageData(w, h), r = rng(seed);
  const grids = scales.map(n => ({ n, v: Float32Array.from({ length: (n + 1) * (n + 1) }, r) }));
  const n2 = (gr, x, y) => { const n = gr.n, xx = x * n, yy = y * n, ix = Math.min(n - 1, xx | 0), iy = Math.min(n - 1, yy | 0); let fx = xx - ix, fy = yy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const z = iy * (n + 1) + ix, v = gr.v; return (v[z] * (1 - fx) + v[z + 1] * fx) * (1 - fy) + (v[z + n + 1] * (1 - fx) + v[z + n + 2] * fx) * fy; };
  const wts = [.5, .27, .15, .08];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0; grids.forEach((gr, i) => n += wts[i] * n2(gr, x / w, y / h));
    const l = (n - .5) * amt2(amp) + (r() - .5) * 8, i = (y * w + x) * 4;
    im.data[i] = base[0] + l; im.data[i + 1] = base[1] + l; im.data[i + 2] = base[2] + l; im.data[i + 3] = 255;
  }
  a.putImageData(im, 0, 0); texCache.set(id, c); return c;
}
const amt2 = a => a * 2;

// Önceden çizilmiş katman (statik arka plan) önbelleği
const layerCache = new Map();
export function layer(key, painter, w = W, h = H) {
  if (layerCache.has(key)) return layerCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; painter(c.getContext('2d'), w, h);
  layerCache.set(key, c); return c;
}
export function vignette(g, strength = .55, inner = 260) {
  const d = g.createRadialGradient(W / 2, H / 2, inner, W / 2, H / 2, 820);
  d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, `rgba(0,0,0,${strength})`); g.fillStyle = d; g.fillRect(0, 0, W, H);
}

// Büyük, kontrastlı yön oku (projeksiyonda okunur)
export function arrow(g, x, y, s, dir, fill, stroke = '#ffffff') {
  g.save(); g.translate(x, y); g.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir] || 0); g.scale(s / 100, s / 100);
  g.beginPath(); g.moveTo(-50, -22); g.lineTo(5, -22); g.lineTo(5, -50); g.lineTo(55, 0); g.lineTo(5, 50); g.lineTo(5, 22); g.lineTo(-50, 22); g.closePath();
  g.lineJoin = 'round'; g.fillStyle = fill; g.fill(); g.lineWidth = 8; g.strokeStyle = stroke; g.stroke(); g.restore();
}

// Ayak izi göstergesi (kamera girişi geri bildirimi)
export function footMarker(g, f, t) {
  const col = f.player === 2 ? '#ff9b3d' : '#3db8ff';
  const r = f.grounded ? 26 : 20;
  g.save(); g.globalAlpha = .85;
  circle(g, f.x, f.y, r + 6 + Math.sin(t * 8) * 2, null, col, 4);
  circle(g, f.x, f.y, r * .45, f.grounded ? col : col + '66');
  g.restore();
}
