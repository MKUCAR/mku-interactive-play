// Giriş yönlendirici: fare/dokunmatik, klavye ve kamera ayaklarını tek "temas" olayına çevirir.
// Kamera: ayak yere iner (land sayacı değişir) -> 'down'; yerde kayarak yeni bölgeye geçerse
// (slide eşiği) -> yeni 'down'; kalkarsa/kaybolursa -> 'up'. Sabit duran ayak tekrar tetiklemez.
export class InputRouter {
  constructor() {
    this.listeners = [];
    this.feet = new Map();      // id -> {x,y,player,grounded,land,trig:{x,y},down}
    this.persons = [];
    this.cameraOk = false;
    this.lastCameraAt = 0;
    this.slide = 70;            // oyun pikseli
    this.mouseSplit = false;    // iki kişilik oyunda fare: sol yarı P1, sağ yarı P2
    this.frozen = false;        // belirsiz kimlikte skor dondurma (aile oyunu)
  }
  on(fn) { this.listeners.push(fn); }
  emit(ev) { for (const fn of this.listeners) fn(ev); }
  pointer(kind, x, y, pid = 'mouse') {
    const player = this.mouseSplit ? (x < 640 ? 1 : 2) : 1;
    this.emit({ kind, x, y, id: pid, player, source: 'mouse' });
  }
  // Python'dan gelen izleme anlık görüntüsü (schema 2)
  camera(state, now = performance.now()) {
    this.lastCameraAt = now;
    this.cameraOk = !!state && state.camera_ok !== false;
    this.persons = state?.persons || [];
    this.frozen = this.persons.some(p => p.ambiguous);
    const seen = new Set();
    for (const f of state?.feet || []) {
      if (!f.game) continue;
      const [x, y] = f.game; seen.add(f.id);
      let s = this.feet.get(f.id);
      if (!s) { s = { x, y, player: f.player, grounded: false, land: f.land, trig: null, down: false }; this.feet.set(f.id, s); }
      s.x = x; s.y = y; s.player = f.player;
      const landed = f.grounded && (f.land !== s.land || !s.grounded);
      s.land = f.land;
      if (landed) { s.trig = { x, y }; s.down = true; this.emit({ kind: 'down', x, y, id: f.id, player: f.player, source: 'camera' }); }
      else if (f.grounded && s.trig && Math.hypot(x - s.trig.x, y - s.trig.y) > this.slide) { s.trig = { x, y }; this.emit({ kind: 'down', x, y, id: f.id, player: f.player, source: 'camera', slide: true }); }
      else if (!f.grounded && s.down) { s.down = false; this.emit({ kind: 'up', x, y, id: f.id, player: f.player, source: 'camera' }); }
      else if (f.grounded) this.emit({ kind: 'move', x, y, id: f.id, player: f.player, source: 'camera' });
      s.grounded = f.grounded;
    }
    for (const [id, s] of this.feet) if (!seen.has(id)) { if (s.down) this.emit({ kind: 'up', x: s.x, y: s.y, id, player: s.player, source: 'camera' }); this.feet.delete(id); }
  }
  releaseAll() { for (const [id, s] of this.feet) if (s.down) this.emit({ kind: 'up', x: s.x, y: s.y, id, player: s.player, source: 'camera' }); this.feet.clear(); this.persons = []; }
  footList() { return [...this.feet.values()]; }
  stale(now = performance.now(), ms = 500) { return now - this.lastCameraAt > ms; }
}
