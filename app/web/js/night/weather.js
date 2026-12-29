// Hava katmanı: "Kar Masalı" ve yağmurlu sahnelere (orman, şehir) kendi kimliğini veren 2B efektler.
// v0.5 sahneleri aynı fotoğrafı paylaşıyordu (kar = şato, yağmur = orman); bu katman renk tonu,
// birikmiş kar, buzlu cam, ön plan bokeh taneleri ve camdan süzülen damlalar ekler.
// Gece modu uyku amaçlı olduğu için ani parlama (şimşek) yoktur; tüm hareketler yavaştır.
const W = 1280, H = 720, TAU = Math.PI * 2;

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

function frostTexture() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(7);
  // kenarlardan içe doğru buzlanma: kenar maskesi × kristal dokusu
  for (let i = 0; i < 2600; i++) {
    const edge = r(), side = Math.floor(r() * 4), along = r();
    const d = Math.pow(edge, 2.4) * 210;                      // kenara yakın yoğun
    let x, y; if (side === 0) { x = along * W; y = d; } else if (side === 1) { x = along * W; y = H - d; } else if (side === 2) { x = d; y = along * H; } else { x = W - d; y = along * H; }
    const len = 4 + r() * 18, a = r() * TAU;
    g.strokeStyle = `rgba(225,238,255,${0.05 + (1 - edge) * 0.16})`; g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    for (let k = 0; k < 2; k++) { const b = a + (r() - .5) * 1.6; g.moveTo(x + Math.cos(a) * len * .5, y + Math.sin(a) * len * .5); g.lineTo(x + Math.cos(a) * len * .5 + Math.cos(b) * len * .5, y + Math.sin(a) * len * .5 + Math.sin(b) * len * .5); }
    g.stroke();
  }
  const v = g.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 760); v.addColorStop(0, 'rgba(220,235,255,0)'); v.addColorStop(1, 'rgba(220,235,255,.22)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  return c;
}

function snowBank() {
  const c = document.createElement('canvas'); c.width = W; c.height = 160; const g = c.getContext('2d'), r = rng(31);
  g.beginPath(); g.moveTo(0, 160);
  g.filter = 'blur(2px)';
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 92 + Math.sin(x * .006) * 10 + Math.sin(x * .023) * 5 + Math.sin(x * .071) * 2);
  g.lineTo(W, 160); g.closePath();
  const gr = g.createLinearGradient(0, 50, 0, 160); gr.addColorStop(0, 'rgba(232,240,255,.92)'); gr.addColorStop(.35, 'rgba(196,212,240,.9)'); gr.addColorStop(1, 'rgba(120,140,185,.95)');
  g.fillStyle = gr; g.fill();
  g.filter = 'none';
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.25 + r() * .6})`; g.fillRect(r() * W, 80 + r() * 70, 1.2, 1.2); } // pırıltı
  return c;
}

export class Weather {
  constructor() {
    const r = rng(1234);
    this.flakes = Array.from({ length: 260 }, () => ({ x: r() * W, y: r() * H, z: r(), p: r() * TAU }));
    this.drops = Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * H, s: 2 + r() * 6, p: r(), v: 0, next: r() * 20 }));
    this.streaks = Array.from({ length: 160 }, () => ({ x: r() * W, y: r() * H, z: r() }));
    this.cache = {};
  }
  get frost() { return this.cache.frost || (this.cache.frost = frostTexture()); }
  get bank() { return this.cache.bank || (this.cache.bank = snowBank()); }

  overlay(g, id, t, o) {
    const m = 0.35 + 0.65 * ((o?.motion ?? 45) / 100);
    if (id === 'snow') this.snow(g, t, m);
    else if (id === 'rain') this.rain(g, t, m, false);
    else if (id === 'city') this.rain(g, t, m, true);
  }

  snow(g, t, m) {
    g.save();
    // soğuk ton: şato fotoğrafını kış gecesine çevir
    g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.55)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(120,160,230,.55)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, 'rgba(190,210,245,.10)'); sky.addColorStop(.6, 'rgba(190,210,245,.05)'); sky.addColorStop(1, 'rgba(230,240,255,.16)');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // arka ve orta plan kar taneleri
    for (const f of this.flakes) {
      const sp = (10 + f.z * 38) * m, x = (f.x + Math.sin(t * .25 + f.p) * (14 + f.z * 26) + t * 6 * m) % (W + 20) - 10, y = (f.y + t * sp) % (H + 20) - 10;
      const s = 1 + f.z * f.z * 3.6; g.globalAlpha = .4 + f.z * .55; g.fillStyle = '#f2f6ff';
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    // ön plan bokeh taneleri (yakın, büyük, bulanık)
    for (let i = 0; i < 14; i++) {
      const f = this.flakes[i], x = (f.x * 1.3 + Math.sin(t * .15 + f.p) * 50 + t * 9 * m) % (W + 120) - 60, y = (f.y * 1.1 + t * (22 + f.z * 18) * m) % (H + 120) - 60, r = 9 + f.z * 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(245,248,255,.38)'); gr.addColorStop(.6, 'rgba(235,242,255,.16)'); gr.addColorStop(1, 'rgba(235,242,255,0)');
      g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // pencere önünde birikmiş kar ve buzlu cam
    g.globalAlpha = 1; g.drawImage(this.bank, 0, H - 165, W, 160);
    g.globalAlpha = .9; g.drawImage(this.frost, 0, 0);
    g.restore();
  }

  rain(g, t, m, city) {
    g.save();
    if (!city) { // fırtınalı orman tonu: daha koyu, yeşil-mavi
      g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(120,140,160,1)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.35)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
      const fog = g.createLinearGradient(0, H * .35, 0, H); fog.addColorStop(0, 'rgba(150,175,190,0)'); fog.addColorStop(1, 'rgba(150,175,190,.18)');
      g.fillStyle = fog; g.fillRect(0, 0, W, H);
      // eğik yağmur çizgileri (arka plan)
      g.strokeStyle = 'rgba(205,225,240,.28)'; g.lineWidth = 1;
      g.beginPath();
      for (const s of this.streaks) { const x = (s.x + t * (60 + s.z * 80) * m * .25) % W, y = (s.y + t * (380 + s.z * 420) * m) % (H + 40) - 20, l = 10 + s.z * 26; g.moveTo(x, y); g.lineTo(x - l * .18, y + l); }
      g.stroke();
    }
    // camda damlalar: duran damlalar ara sıra büyüyüp aşağı süzülür, arkasında iz bırakır
    for (const d of this.drops) {
      if (d.v === 0 && t > d.next) d.v = 40 + d.s * 14;
      if (d.v > 0) {
        const dt = Math.min(.1, t - (d.lt ?? t)); d.y += d.v * dt * m; d.x += Math.sin(t * 3 + d.p * 10) * .15;
        if (d.y > H + 10) { d.y = -10 - d.p * 200; d.x = (d.x + 397) % W; d.v = 0; d.next = t + 6 + d.p * 18; }
        g.strokeStyle = 'rgba(210,230,245,.10)'; g.lineWidth = d.s * .7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(d.x, d.y - 60 - d.s * 8); g.lineTo(d.x, d.y); g.stroke();
      }
      d.lt = t;
      const r = d.s;
      const gr = g.createRadialGradient(d.x - r * .3, d.y - r * .4, r * .1, d.x, d.y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(.35, 'rgba(200,220,240,.22)'); gr.addColorStop(.85, 'rgba(10,20,35,.35)'); gr.addColorStop(1, 'rgba(20,30,45,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(d.x, d.y, r * .85, r, 0, 0, TAU); g.fill();
    }
    g.restore();
  }
}
