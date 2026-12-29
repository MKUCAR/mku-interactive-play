// Neon Run oyun mantığı (DOM/Three.js'siz, test edilebilir).
// v0.5 Runner semantiği korunur: nesneler z=1.12'de doğar, z<=0 geçişinde AYNI karede
// şerit eşleşmesine göre toplama/çarpışma. Eklenenler: 3 etap, dokunulmazlık (haksız hasar yok),
// her satırda en az bir güvenli şerit, eğilme/zıplama zaman pencereleri.
export const MODES = {
  toddler: { speed: .20, interval: 2.4, lives: Infinity, coinsPerStage: 8, obstacles: false },
  child: { speed: .30, interval: 1.75, lives: 5, coinsPerStage: 10, obstacles: true },
  adult: { speed: .42, interval: 1.3, lives: 3, coinsPerStage: 12, obstacles: true },
};
export const JUMP_TIME = .78;        // saniye, havada kalma
export const JUMP_SAFE = [.10, .70]; // bu aralıkta engel üstünden geçilir

export class RunnerLogic {
  constructor(mode = 'child', random = Math.random) { this.random = random; this.reset(mode); }
  reset(mode = this.mode) {
    this.mode = MODES[mode] ? mode : 'child'; this.cfg = MODES[this.mode];
    this.lane = 0; this.jump = 0; this.duck = false; this.lives = this.cfg.lives; this.coins = 0; this.stageCoins = 0; this.stage = 1;
    this.time = 0; this.dist = 0; this.spawnIn = 1.0; this.objects = []; this.id = 0; this.invuln = 0; this.events = []; this.done = false; this.lastRowObstacles = 0;
  }
  get speed() { return this.cfg.speed * (1 + (this.stage - 1) * .16); }
  get airborne() { return this.jump > 0 && (JUMP_TIME - this.jump) > JUMP_SAFE[0] && (JUMP_TIME - this.jump) < JUMP_SAFE[1]; }
  get jumpPhase() { return this.jump > 0 ? (JUMP_TIME - this.jump) / JUMP_TIME : 0; }
  action(name, down = true) {
    if (name === 'left' && down) this.lane = Math.max(-1, this.lane - 1);
    if (name === 'right' && down) this.lane = Math.min(1, this.lane + 1);
    if (name === 'jump' && down && this.jump <= 0 && !this.duck) { this.jump = JUMP_TIME; this.events.push({ type: 'jump' }); }
    if (name === 'duck') this.duck = !!down && this.jump <= 0;
  }
  setLane(l) { this.lane = Math.max(-1, Math.min(1, Math.round(l))); }
  spawnRow() {
    const r = this.random();
    const lanes = [-1, 0, 1];
    if (!this.cfg.obstacles) { const l = lanes[Math.floor(this.random() * 3)]; for (let k = 0; k < 3; k++) this.objects.push({ id: ++this.id, lane: l, type: 'coin', z: 1.12 + k * .05 }); return; }
    // engel türü etaba göre: 1: bariyer/blok, 2: + kemer, 3: iki engel aynı satırda (biri hep boş)
    const types = this.stage === 1 ? ['barrier', 'block'] : ['barrier', 'arch', 'block'];
    const nObs = this.stage === 3 && r < .45 ? 2 : (r < .25 ? 0 : 1);
    const order = lanes.slice().sort(() => this.random() - .5);
    const obsLanes = order.slice(0, nObs), free = order.slice(nObs);
    for (const l of obsLanes) { const type = types[Math.floor(this.random() * types.length)]; this.objects.push({ id: ++this.id, lane: l, type, z: 1.12 }); }
    // jeton rotası her zaman güvenli bir şeritte (alternatif rota)
    const cl = free[Math.floor(this.random() * free.length)];
    for (let k = 0; k < 3; k++) this.objects.push({ id: ++this.id, lane: cl, type: 'coin', z: 1.12 + k * .05 });
    this.lastRowObstacles = nObs;
  }
  step(dt) {
    if (this.done) return;
    dt = Math.max(0, Math.min(.1, dt)); this.time += dt; this.dist += this.speed * dt;
    this.jump = Math.max(0, this.jump - dt); this.invuln = Math.max(0, this.invuln - dt);
    this.spawnIn -= dt; if (this.spawnIn <= 0) { this.spawnRow(); this.spawnIn = Math.max(.85, this.cfg.interval * (1 - (this.stage - 1) * .1)); }
    const v = this.speed;
    for (const o of this.objects) {
      const old = o.z; o.z -= v * dt;
      if (old > 0 && o.z <= 0 && o.lane === this.lane && !o.done) {
        o.done = true;
        if (o.type === 'coin') this.collect(o);
        else {
          const cleared = (o.type === 'barrier' && this.airborne) || (o.type === 'arch' && this.duck);
          if (cleared) this.events.push({ type: 'clear', obj: o.type });
          else if (this.invuln <= 0) { this.lives--; this.invuln = 1.2; this.events.push({ type: 'hit', obj: o.type }); if (this.lives <= 0) { this.done = true; this.events.push({ type: 'over' }); } }
        }
      }
    }
    this.objects = this.objects.filter(o => o.z > -.2);
  }
  collect(o) {
    this.coins++; this.stageCoins++; this.events.push({ type: 'coin' });
    if (this.stageCoins >= this.cfg.coinsPerStage) {
      if (this.mode === 'toddler') { this.stageCoins = 0; this.stage = this.stage % 3 + 1; this.events.push({ type: 'stage', stage: this.stage }); return; }
      if (this.stage >= 3) { this.done = true; this.events.push({ type: 'win' }); return; }
      this.stage++; this.stageCoins = 0; this.events.push({ type: 'stage', stage: this.stage });
    }
  }
  drain() { const e = this.events; this.events = []; return e; }
}
