// Ortak, DOM'suz yardımcılar (Node testlerinde de çalışır).
export const W = 1280, H = 720, TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const easeOutElastic = t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Tohumlu rastgele sayı (mulberry32) — testlerde deterministik.
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  f.range = (a, b) => a + f() * (b - a);
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.shuffle = arr => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  return f;
}

/**
 * Güvenli doğma noktası bul.
 * - sınır içinde (yarıçap payı ile)
 * - diğer hedeflerle çakışmaz (r + r2 + gap)
 * - ayakların altında / çok yakınında değil (minFoot)
 * - önceki konumdan en az minPrev uzak (aynı yerde yeniden doğmaz)
 * - oyuncuya en yakın aday yürüme mesafesinde (maxFoot) tercih edilir
 */
export function findSpawn(opts) {
  const { random = Math.random, r = 70, bounds = { x0: 0, y0: 0, x1: W, y1: H }, others = [], feet = [],
    prev = null, minPrev = 260, minFoot = 190, maxFoot = Infinity, gap = 24, tries = 80, avoidZones = [] } = opts;
  const ok = (p, relax) => {
    if (p.x - r < bounds.x0 || p.x + r > bounds.x1 || p.y - r < bounds.y0 || p.y + r > bounds.y1) return false;
    for (const o of others) if (Math.hypot(p.x - o.x, p.y - o.y) < r + (o.r || r) + gap) return false;
    for (const f of feet) if (Math.hypot(p.x - f.x, p.y - f.y) < minFoot * relax + r * .3) return false;
    for (const z of avoidZones) if (p.x > z.x0 && p.x < z.x1 && p.y > z.y0 && p.y < z.y1) return false;
    if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < minPrev * relax) return false;
    return true;
  };
  for (const relax of [1, .8, .6]) {
    const cands = [];
    for (let i = 0; i < tries; i++) {
      const p = { x: bounds.x0 + r + random() * (bounds.x1 - bounds.x0 - 2 * r), y: bounds.y0 + r + random() * (bounds.y1 - bounds.y0 - 2 * r) };
      if (ok(p, relax)) cands.push(p);
      if (cands.length >= 8) break;
    }
    if (cands.length) {
      if (feet.length && Number.isFinite(maxFoot)) {
        const near = cands.filter(p => feet.some(f => Math.hypot(p.x - f.x, p.y - f.y) <= maxFoot));
        if (near.length) return near[Math.floor(random() * near.length)];
      }
      return cands[Math.floor(random() * cands.length)];
    }
  }
  return null;
}

export function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`; }

// Zemine basılarak oynanan oyunlar: varsayılan olarak 180° çevrilir. Böylece yazılar projektör tarafında
// kalır (oyuncunun gölgesi üstüne düşmez) ve projektöre dönük oynayan çocuk için düz okunur.
export const FLOOR_GAMES = ['bubbles', 'football', 'targets', 'piano', 'tiles', 'letters', 'animals', 'koi', 'hopscotch', 'river', 'lava', 'moles', 'snow', 'eggs', 'treasure', 'fireflies', 'leaves', 'puddles', 'dino', 'paint', 'garden', 'stars', 'fruits', 'traffic', 'drums', 'pizza', 'sea', 'homes', 'snowman', 'rocket', 'fishing', 'rainbow', 'train', 'shapes', 'weather', 'veggies', 'feed', 'teeth', 'fire', 'sounds', 'watering', 'sizes', 'count', 'parking', 'cake', 'babies', 'socks', 'feelings', 'planets', 'shells', 'butterfly', 'nest', 'market', 'stopgo', 'shadows', 'oddone', 'jigsaw', 'pattern', 'fireworks', 'vehicles', 'icecream', 'flies', 'tidy', 'cups', 'carwash', 'maze', 'robot', 'seasons', 'lights', 'mix', 'bridge', 'sandcastle', 'postman', 'turtle', 'hide', 'caterpillar', 'bowling', 'kites', 'juice', 'birds', 'ship', 'ripples', 'stardust', 'bloom', 'ballpit', 'sheep', 'apples', 'beach', 'domino', 'disco', 'soap', 'deepsea', 'cookies', 'clock', 'mirror', 'zen', 'tower', 'roads', 'scale', 'rain', 'aurora', 'missing', 'dice', 'ink', 'gravity', 'dots', 'hoops', 'soup', 'kaleido', 'tangram', 'race', 'chimes', 'bus', 'hotair', 'meadow', 'recycle', 'bearsays', 'torch', 'firstsound', 'measure', 'mosaic', 'keeper', 'laser', 'canal', 'numline', 'pinata', 'boats', 'syllable', 'climb', 'lanterns', 'sequence', 'bubblewrap'];

export const PROFILES = {
  toddler: { name: 'Minik', speed: .55, time: 0, lives: Infinity, sizeMul: 1.25, desc: 'Süre/can baskısı yok, yetişkin gözetiminde keşif' },
  child: { name: 'Çocuk', speed: 1, time: 1, lives: 5, sizeMul: 1, desc: 'Görevli aşamalar, 1–3 dk, toleranslı' },
  adult: { name: 'Yetişkin', speed: 1.4, time: .8, lives: 3, sizeMul: .85, desc: 'Artan hız ve karmaşıklık' },
};
