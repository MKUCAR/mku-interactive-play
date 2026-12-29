// Neon Run — gerçek 3B (Three.js): 3 şerit, neon tünel / gece ormanı / uzay rotası, jeton,
// zıplama bariyeri, eğilme kemeri, blok; robot koşucu, takip kamerası, havuzlu nesneler.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Game, register } from '../core/game.js';
import { W, H, clamp, lerp } from '../core/util.js';
import { text, heart, rrect, arrow, glow } from '../core/gfx.js';
import * as audio from '../core/audio.js';
import { RunnerLogic, JUMP_TIME } from './runner_logic.js';

const LEN = 70, LANE = 2.4;
const RENDERERS = new WeakMap();
const THEMES = [
  { name: 'Neon Tünel', bg: 0x070418, fog: 0x12063a, a: 0x22e6ff, b: 0xff3bd4, ground: 'neon', music: 'drive' },
  { name: 'Gece Ormanı', bg: 0x03140e, fog: 0x0a2a1f, a: 0x7dff9a, b: 0xffe66b, ground: 'forest', music: 'happy' },
  { name: 'Uzay Yolu', bg: 0x02020c, fog: 0x0a0b2a, a: 0x8fa8ff, b: 0xffa84d, ground: 'space', music: 'space' },
];

function canvasTex(kind, a, b) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  if (kind === 'neon') {
    g.fillStyle = '#0a0620'; g.fillRect(0, 0, 256, 256);
    const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#120a35'); gr.addColorStop(.5, '#1b0f4a'); gr.addColorStop(1, '#120a35'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = hex(a); g.globalAlpha = .9; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 2); g.lineTo(256, 2); g.stroke();
    g.globalAlpha = .35; g.lineWidth = 2; for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    g.globalAlpha = .2; g.strokeStyle = hex(b); g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  } else if (kind === 'forest') {
    g.fillStyle = '#2a1f14'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = ['#3b2c1c', '#4a3824', '#22180f', '#5c4630'][i % 4]; g.globalAlpha = .6; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2 + Math.random() * 4); }
    g.globalAlpha = .5; for (let i = 0; i < 14; i++) { g.fillStyle = '#7a6040'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 10, 5 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
  } else {
    g.fillStyle = '#05061a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i++) { g.fillStyle = '#ffffff'; g.globalAlpha = Math.random() * .8; const s = Math.random() * 2; g.fillRect(Math.random() * 256, Math.random() * 256, s, s); }
    g.globalAlpha = .55; g.strokeStyle = hex(a); g.lineWidth = 2; g.strokeRect(1, 1, 254, 254); g.globalAlpha = .25; g.strokeRect(64, 64, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function glowSprite(color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.55)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  return m;
}

export class Runner3D extends Game {
  static meta = {
    id: 'runner', title: 'Neon Run', tagline: 'Gerçek 3B koşu: sağa-sola geç, zıpla, eğil; jetonları topla.', category: 'Macera',
    color: '#22e6ff', music: 'drive', bpm: 118,
    tutorial: [
      { text: 'Sağa ve sola adım at: koşucu şerit değiştirir.', say: 'Sağa ve sola adım at, koşucu şerit değiştirir.' },
      { text: 'Alçak bariyerde ZIPLA!', say: 'Alçak bariyer gelince zıpla!' },
      { text: 'Turuncu kemerde EĞİL!', say: 'Turuncu kemerin altından eğilerek geç!' },
      { text: 'Altın jetonları topla, üç etabı bitir.', say: 'Altın jetonları topla ve üç etabı tamamla.' },
    ],
  };
  get uses3D() { return true; }
  constructor(opts = {}) { super(opts); this.glCanvas = opts.gl; if (this.glCanvas && typeof document !== 'undefined') this.init3D(); }
  setup() {
    this.logic = new RunnerLogic(this.profile, this.random);
    this.stages = 3; this.lastJumpSeq = null; this.visLane = 0; this.hitFlash = 0; this.shake = 0; this.themeIdx = 0; this.themeBlend = 0;
    if (this.scene3) this.applyTheme(0, true);
  }
  get progress() { const L = this.logic; return this.profile === 'toddler' ? L.stageCoins / L.cfg.coinsPerStage : ((L.stage - 1) + L.stageCoins / L.cfg.coinsPerStage) / 3; }
  hudExtra() { return ''; }
  endSub() { return `${this.logic.coins} jeton · ${Math.round(this.logic.dist * LEN)} m`; }
  action(name, down = true) {
    if (this.status !== 'running') return;
    const before = this.logic.lane; this.logic.action(name, down);
    if (this.logic.lane !== before) audio.sfx.whoosh();
  }
  pose(persons) {
    const p = persons.find(q => q.calibrated) || persons[0]; if (!p || this.status !== 'running') { if (p) this.lastJumpSeq = p.jump_seq; return; }
    if (p.lane !== this.logic.lane) { this.logic.setLane(p.lane); audio.sfx.whoosh(); }
    this.logic.action('duck', !!p.duck);
    if (this.lastJumpSeq !== null && p.jump_seq !== this.lastJumpSeq) this.logic.action('jump', true);
    this.lastJumpSeq = p.jump_seq;
  }
  update(dt) {
    const L = this.logic; L.step(dt); this.stage = L.stage;
    for (const e of L.drain()) {
      if (e.type === 'coin') { this.score += 10 + Math.min(10, this.combo); this.combo++; this.hits++; audio.sfx.coin(1 + (this.combo % 5) * .05); this.coinFx = 1; }
      if (e.type === 'jump') audio.sfx.jump();
      if (e.type === 'clear') { this.score += 15; this.flash(e.obj === 'arch' ? 'GÜZEL EĞİLDİN!' : 'SÜPER ZIPLAMA!', '#9ff'); }
      if (e.type === 'hit') { this.combo = 0; this.hitFlash = 1; this.shake = .6; audio.sfx.hit(); this.flash('DİKKAT!', '#ff8a7a'); }
      if (e.type === 'stage') { this.applyTheme((e.stage - 1) % 3); this.showBanner(`ETAP ${e.stage}`, THEMES[(e.stage - 1) % 3].name); audio.sfx.good(); audio.say(`Etap ${e.stage}. ${THEMES[(e.stage - 1) % 3].name}!`); audio.startMusic(THEMES[(e.stage - 1) % 3].music, 112 + e.stage * 6); }
      if (e.type === 'win') this.finish(true, 'ROTA TAMAMLANDI!');
      if (e.type === 'over') this.finish(false, 'CANLAR BİTTİ');
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2); this.shake = Math.max(0, this.shake - dt * 2);
  }
  idle(dt) { if (this.logic) { this.logic.time += dt; this.logic.dist += .08 * dt; } }

  // ------------------------------------------------------------------ 3B kurulum
  init3D() {
    // Aynı tuvalde bağlam yeniden yaratılamaz: oluşturucu tuval başına bir kez kurulur ve paylaşılır.
    const r = this.renderer = RENDERERS.get(this.glCanvas) || new THREE.WebGLRenderer({ canvas: this.glCanvas, antialias: true, powerPreference: 'high-performance' });
    RENDERERS.set(this.glCanvas, r);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene3 = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, W / H, .1, 260);
    s.fog = new THREE.FogExp2(0x12063a, .022);
    this.hemi = new THREE.HemisphereLight(0x9bbcff, 0x1a0b2a, 1.1); s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(4, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); s.add(sun); s.add(sun.target);
    // zemin
    this.groundTex = [canvasTex('neon', THEMES[0].a, THEMES[0].b), canvasTex('forest', THEMES[1].a, THEMES[1].b), canvasTex('space', THEMES[2].a, THEMES[2].b)];
    this.groundTex.forEach(t => t.repeat.set(3, 40));
    this.groundMat = new THREE.MeshStandardMaterial({ map: this.groundTex[0], roughness: .55, metalness: .25, emissive: 0xffffff, emissiveMap: this.groundTex[0], emissiveIntensity: .55 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + .6, 200), this.groundMat); ground.rotation.x = -Math.PI / 2; ground.position.z = -90; ground.receiveShadow = true; s.add(ground);
    const sideMat = this.sideMat = new THREE.MeshStandardMaterial({ color: 0x0b0820, roughness: .9 });
    const side = new THREE.Mesh(new THREE.PlaneGeometry(120, 200), sideMat); side.rotation.x = -Math.PI / 2; side.position.set(0, -.05, -90); s.add(side);
    // şerit çizgileri
    this.laneLines = [];
    for (const x of [-LANE / 2, LANE / 2, -LANE * 1.5 - .3, LANE * 1.5 + .3]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(.08, .04, 200), new THREE.MeshBasicMaterial({ color: THEMES[0].a })); m.position.set(x, .03, -90); s.add(m); this.laneLines.push(m);
    }
    // dekor havuzları
    this.decor = new THREE.Group(); s.add(this.decor);
    this.buildDecor();
    // yıldız akışı
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 120; pos[i * 3 + 1] = Math.random() * 50 + 2; pos[i * 3 + 2] = -Math.random() * 200; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: glowSprite(0xffffff).map, blending: THREE.AdditiveBlending, color: 0xffffff, size: .6, sizeAttenuation: true, transparent: true, opacity: .8, depthWrite: false })); s.add(this.stars);
    // oyuncu
    this.player = this.buildRobot(); s.add(this.player.root);
    // nesne geometrileri
    this.geo = {
      coin: new THREE.CylinderGeometry(.48, .48, .12, 32), coinRim: new THREE.TorusGeometry(.48, .07, 12, 40),
      barrier: new THREE.BoxGeometry(LANE * .86, .7, .45), stripe: new THREE.BoxGeometry(LANE * .88, .12, .47),
      post: new THREE.BoxGeometry(.22, 2.2, .3), bar: new THREE.BoxGeometry(LANE * .95, .45, .35),
      block: new THREE.BoxGeometry(LANE * .82, 2.4, 1.2),
    };
    this.mat = {
      coin: new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xb86e00, emissiveIntensity: .9, metalness: .9, roughness: .25 }),
      barrier: new THREE.MeshStandardMaterial({ color: 0xff3654, emissive: 0x9a0820, emissiveIntensity: .9, roughness: .4, metalness: .2 }),
      stripe: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      arch: new THREE.MeshStandardMaterial({ color: 0xff9a2e, emissive: 0xb84a00, emissiveIntensity: 1.1, roughness: .35 }),
      post: new THREE.MeshStandardMaterial({ color: 0x5d6680, metalness: .7, roughness: .35 }),
      block: new THREE.MeshStandardMaterial({ color: 0x5b2bd6, emissive: 0x2a0a7a, emissiveIntensity: .8, metalness: .3, roughness: .35 }),
    };
    this.coinGlow = glowSprite(0xffd24a); this.redGlow = glowSprite(0xff4060);
    this.pool = new Map(); this.live = new Map();
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(s, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .75, .5, .72); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.applyTheme(0, true);
  }
  buildRobot() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const white = new THREE.MeshStandardMaterial({ color: 0xb9c6dc, metalness: .45, roughness: .4 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xff3bd4, emissive: 0x7a0a62, emissiveIntensity: .6, metalness: .3, roughness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b2240, metalness: .6, roughness: .35 });
    const neon = new THREE.MeshStandardMaterial({ color: 0x22e6ff, emissive: 0x22e6ff, emissiveIntensity: 2.2 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.42, .55, 8, 16), white); torso.position.y = 1.35; torso.castShadow = true; body.add(torso);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.43, .05, 8, 32), neon); belt.rotation.x = Math.PI / 2; belt.position.y = 1.12; body.add(belt);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.38, 24, 18), white); head.position.y = 2.18; head.castShadow = true; body.add(head);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(.30, 24, 12, -Math.PI * .45, Math.PI * .9, Math.PI * .35, Math.PI * .3), neon); visor.position.set(0, 2.2, -.12); visor.rotation.y = Math.PI; body.add(visor);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(.5, .55, .25), accent); pack.position.set(0, 1.45, .42); body.add(pack);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .2, 12), neon); jet.position.set(0, 1.15, .5); body.add(jet);
    const limb = (len, rad, mat) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 6, 12), mat); m.position.y = -len / 2 - rad; m.castShadow = true; g.add(m); return g; };
    const armL = limb(.5, .11, white), armR = limb(.5, .11, white); armL.position.set(-.55, 1.7, 0); armR.position.set(.55, 1.7, 0); body.add(armL, armR);
    const legL = limb(.55, .14, accent), legR = limb(.55, .14, accent);
    for (const sx of [-1, 1]) { const shoe = new THREE.Mesh(new THREE.BoxGeometry(.26, .16, .42), neon); shoe.position.set(0, -.86, -.06); (sx < 0 ? legL : legR).add(shoe); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.08, .5, .02), neon); stripe.position.set(0, 1.42, .43); body.add(stripe); legL.position.set(-.22, .95, 0); legR.position.set(.22, .95, 0); body.add(legL, legR);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.7, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02; root.add(shadow);
    const trail = new THREE.Sprite(glowSprite(0x22e6ff)); trail.scale.set(1.2, 1.2, 1); trail.position.set(0, 1.15, .7); body.add(trail);
    root.rotation.y = Math.PI; // kameradan uzağa koşar
    return { root, body, armL, armR, legL, legR, shadow, neon, trail };
  }
  buildDecor() {
    // neon halkalar, orman ağaçları, uzay kristalleri: z boyunca tekrar eden ve kayan öğeler
    this.decorItems = [];
    const ringGeo = new THREE.TorusGeometry(6.2, .12, 10, 64, Math.PI);
    const treeGeo = new THREE.ConeGeometry(1.4, 4.5, 9), trunkGeo = new THREE.CylinderGeometry(.18, .25, 1.4, 8), mushGeo = new THREE.SphereGeometry(.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const rockGeo = new THREE.IcosahedronGeometry(1, 0), planetGeo = new THREE.SphereGeometry(8, 32, 24);
    for (let i = 0; i < 26; i++) {
      const z = -i * 8;
      const ringMat = new THREE.MeshBasicMaterial({ color: i % 2 ? THEMES[0].a : THEMES[0].b });
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(0, 0, z); ring.userData = { theme: 0, z0: z, spin: 0 };
      this.decor.add(ring); this.decorItems.push(ring);
      for (const sx of [-1, 1]) {
        const tree = new THREE.Group(); const tm = new THREE.MeshStandardMaterial({ color: 0x0f3d2a, roughness: .9, emissive: 0x032015 });
        const cone = new THREE.Mesh(treeGeo, tm); cone.position.y = 3; const cone2 = new THREE.Mesh(treeGeo, tm); cone2.position.y = 4.6; cone2.scale.setScalar(.7);
        const tr = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x3a2716 })); tr.position.y = .7; tree.add(cone, cone2, tr);
        if (i % 3 === 0) { const mush = new THREE.Mesh(mushGeo, new THREE.MeshStandardMaterial({ color: 0xffe66b, emissive: 0xffc040, emissiveIntensity: 1.6 })); mush.position.set(-sx * 1.3, 0, .5); tree.add(mush); }
        const sc = .8 + ((i * 7 + (sx + 1) * 3) % 5) * .15; tree.scale.setScalar(sc);
        tree.position.set(sx * (6.5 + (i % 3) * 1.6), 0, z - 4); tree.userData = { theme: 1, z0: z - 4 }; this.decor.add(tree); this.decorItems.push(tree);
        const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x6f7dff, emissive: 0x2533aa, emissiveIntensity: .7, flatShading: true, metalness: .4, roughness: .3 }));
        rock.position.set(sx * (7 + (i % 4) * 2), 1 + (i % 5) * 1.3, z - 2); rock.scale.setScalar(.6 + (i % 3) * .5); rock.userData = { theme: 2, z0: z - 2, spin: .3 + (i % 4) * .2 }; this.decor.add(rock); this.decorItems.push(rock);
      }
    }
    const planet = new THREE.Mesh(planetGeo, new THREE.MeshStandardMaterial({ color: 0xff8a4d, emissive: 0x5a1a08, roughness: .8 })); planet.position.set(-30, 22, -150); planet.userData = { theme: 2, fixed: true };
    const ringP = new THREE.Mesh(new THREE.TorusGeometry(13, .8, 4, 80), new THREE.MeshBasicMaterial({ color: 0xffd29a, transparent: true, opacity: .6 })); ringP.rotation.x = 1.2; planet.add(ringP);
    this.decor.add(planet); this.decorItems.push(planet);
  }
  applyTheme(i, instant = false) {
    if (!this.scene3) return; this.themeIdx = i; const th = THEMES[i];
    this.scene3.background = new THREE.Color(th.bg); this.scene3.fog.color.set(th.fog);
    this.groundMat.map = this.groundMat.emissiveMap = this.groundTex[i]; this.groundMat.emissiveIntensity = i === 1 ? .12 : .6; this.groundMat.needsUpdate = true;
    this.sideMat.color.set(i === 1 ? 0x0d2b1c : i === 2 ? 0x04051a : 0x0b0820);
    this.laneLines.forEach(m => m.material.color.set(i === 1 ? 0xb8ff8a : th.a));
    this.hemi.color.set(i === 1 ? 0x9fffcf : i === 2 ? 0x9aa8ff : 0x9bbcff);
    this.player.neon.color.set(th.a); this.player.neon.emissive.set(th.a);
    for (const d of this.decorItems) d.visible = d.userData.theme === i;
    this.stars.material.opacity = i === 1 ? .35 : .85;
  }
  getMesh(o) {
    const list = this.pool.get(o.type) || []; let m = list.pop();
    if (!m) {
      m = new THREE.Group();
      if (o.type === 'coin') { const c = new THREE.Mesh(this.geo.coin, this.mat.coin); c.rotation.x = Math.PI / 2; const rim = new THREE.Mesh(this.geo.coinRim, this.mat.coin); c.castShadow = true; m.add(c, rim); const sp = new THREE.Sprite(this.coinGlow); sp.scale.set(2.2, 2.2, 1); m.add(sp); m.userData.spin = true; m.position.y = 1.1; }
      if (o.type === 'barrier') { const b = new THREE.Mesh(this.geo.barrier, this.mat.barrier); b.position.y = .35; b.castShadow = true; m.add(b); for (const y of [.22, .5]) { const s = new THREE.Mesh(this.geo.stripe, this.mat.stripe); s.position.y = y; m.add(s); } const sp = new THREE.Sprite(this.redGlow); sp.scale.set(3, 1.2, 1); sp.position.y = .7; m.add(sp); }
      if (o.type === 'arch') { for (const sx of [-1, 1]) { const p = new THREE.Mesh(this.geo.post, this.mat.post); p.position.set(sx * LANE * .45, 1.1, 0); m.add(p); } const bar = new THREE.Mesh(this.geo.bar, this.mat.arch); bar.position.y = 1.55; bar.castShadow = true; m.add(bar); const sp = new THREE.Sprite(glowSprite(0xff9a2e)); sp.scale.set(3.2, 1.2, 1); sp.position.y = 1.55; m.add(sp); }
      if (o.type === 'block') { const b = new THREE.Mesh(this.geo.block, this.mat.block); b.position.y = 1.2; b.castShadow = true; m.add(b); const e = new THREE.LineSegments(new THREE.EdgesGeometry(this.geo.block), new THREE.LineBasicMaterial({ color: 0xc9b4ff })); e.position.y = 1.2; m.add(e); }
      m.userData.type = o.type;
    }
    this.scene3.add(m); return m;
  }
  sync3D(t) {
    const L = this.logic, seen = new Set();
    for (const o of L.objects) {
      if (o.done && o.type === 'coin') continue;
      let m = this.live.get(o.id); if (!m) { m = this.getMesh(o); this.live.set(o.id, m); }
      seen.add(o.id);
      m.position.x = o.lane * LANE; m.position.z = -o.z * LEN;
      if (m.userData.spin) { m.rotation.y = t * 3 + o.id; m.position.y = 1.1 + Math.sin(t * 4 + o.id) * .12; }
    }
    for (const [id, m] of this.live) if (!seen.has(id)) { this.scene3.remove(m); const k = m.userData.type; if (!this.pool.has(k)) this.pool.set(k, []); this.pool.get(k).push(m); this.live.delete(id); }
  }
  render3D(t, dt) {
    if (!this.renderer) return;
    const L = this.logic, P = this.player, run = this.status === 'running';
    this.visLane = lerp(this.visLane, L.lane, Math.min(1, dt * 12));
    const scroll = L.dist * LEN;
    this.groundTex[this.themeIdx].offset.y = scroll / 5;
    for (const d of this.decorItems) { if (d.userData.fixed || !d.visible) continue; let z = d.userData.z0 + (scroll % 208); if (z > 12) z -= 208; d.position.z = z; if (d.userData.spin) { d.rotation.x += dt * d.userData.spin; d.rotation.y += dt * d.userData.spin * .7; } }
    const sp = this.stars.geometry.attributes.position; for (let i = 0; i < sp.count; i++) { let z = sp.getZ(i) + dt * L.speed * LEN * .6; if (z > 10) z -= 200; sp.setZ(i, z); } sp.needsUpdate = true;
    // oyuncu animasyonu
    const ph = L.jumpPhase, jumpY = ph > 0 ? Math.sin(ph * Math.PI) * 1.9 : 0, cyc = L.time * 11 * (run ? 1 : .4);
    P.root.position.set(this.visLane * LANE, jumpY, 0);
    P.body.rotation.z = (L.lane - this.visLane) * .35; P.body.scale.y = lerp(P.body.scale.y, L.duck ? .55 : 1, Math.min(1, dt * 16)); P.body.position.y = 0;
    const sw = ph > 0 ? .9 : Math.sin(cyc) * .9;
    P.armL.rotation.x = sw; P.armR.rotation.x = -sw; P.legL.rotation.x = ph > 0 ? -.8 : -Math.sin(cyc) * .8; P.legR.rotation.x = ph > 0 ? .4 : Math.sin(cyc) * .8;
    P.body.position.y = ph > 0 ? 0 : Math.abs(Math.sin(cyc)) * .08;
    P.shadow.scale.setScalar(1 - jumpY * .25); P.shadow.position.y = .02 - jumpY;
    P.root.visible = !(this.logic.invuln > 0 && Math.floor(t * 12) % 2 === 0);
    this.sync3D(t);
    // kamera
    const shk = this.shake * .25;
    this.cam.position.set(this.visLane * LANE * .55 + (Math.random() - .5) * shk, 3.6 + jumpY * .25 + (Math.random() - .5) * shk, 7.2);
    this.cam.lookAt(this.visLane * LANE * .45, 1.3, -12);
    this.cam.fov = lerp(this.cam.fov, 60 + (L.stage - 1) * 3 + (this.coinFx || 0) * 1.5, .08); this.cam.updateProjectionMatrix(); this.coinFx = Math.max(0, (this.coinFx || 0) - dt * 3);
    this.sun.position.set(this.visLane * LANE + 4, 12, 6); this.sun.target.position.set(this.visLane * LANE, 0, -4);
    if (this.composer && this.quality !== 'low') this.composer.render(); else this.renderer.render(this.scene3, this.cam);
  }
  onResize(cw, ch, dpr) { if (!this.renderer) return; this.renderer.setPixelRatio(dpr); this.renderer.setSize(cw, ch, false); this.composer?.setPixelRatio(dpr); this.composer?.setSize(cw, ch); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); }
  render(g, t) {
    const dt = this._lt ? Math.min(.05, t - this._lt) : .016; this._lt = t;
    this.render3D(t, dt);
    super.render(g, t);
  }
  draw(g, t) {
    // 2B üst katman: can kalpleri, vuruş kızarıklığı, öğreticide yön okları
    if (this.hitFlash > 0) { const d = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 760); d.addColorStop(0, 'rgba(255,0,40,0)'); d.addColorStop(1, `rgba(255,30,60,${.55 * this.hitFlash})`); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    if (['running', 'paused'].includes(this.status) && Number.isFinite(this.logic.lives)) for (let i = 0; i < this.logic.cfg.lives; i++) heart(g, 1120 - (this.status === 'running' && this.timeLeft !== null ? 0 : 0) + (i - this.logic.cfg.lives + 1) * 44 + 120, 108, 34, i < this.logic.lives ? '#ff4f6d' : '#ffffff33');
    if (['running', 'paused', 'countdown'].includes(this.status)) text(g, `◉ ${this.logic.coins}`, W - 90, 50, 34, '#ffd24a');
  }
  drawTutorial(g, t, i, k) {
    const x = 640 + (i === 0 ? Math.sin(k * Math.PI * 2) * 220 : 0);
    if (i === 0) { arrow(g, 360, 330, 120, 'left', '#22e6ff'); arrow(g, 920, 330, 120, 'right', '#22e6ff'); }
    if (i === 1) arrow(g, 640, 300 - Math.abs(Math.sin(k * Math.PI * 3)) * 60, 140, 'up', '#ff3654');
    if (i === 2) arrow(g, 640, 300 + Math.abs(Math.sin(k * Math.PI * 3)) * 40, 140, 'down', '#ff9a2e');
    if (i === 3) { glow(g, 640, 300, 120, '#ffd24a', .8); text(g, '◉', 640, 300, 120, '#ffd24a'); }
    if (this.renderer) { if (i === 1 && k > .4 && k < .45 && this.logic.jump <= 0) this.logic.action('jump'); if (i === 2) this.logic.duck = k > .3 && k < .8; if (i === 0) this.logic.lane = Math.round(Math.sin(k * Math.PI * 2)); if (i === 3) this.logic.lane = 0; }
  }
  tutorialStep(dt) { this.logic.jump = Math.max(0, this.logic.jump - dt); this.logic.time += dt; this.logic.dist += .15 * dt; }
  drawIcon(g, x, y, s, t) { glow(g, x, y, s, '#22e6ff', .7); text(g, '🏃', x, y, s, '#fff', { stroke: null }); }
  dispose() {
    if (!this.renderer) return;
    this.scene3.traverse(o => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose?.(); m.dispose?.(); }); });
    this.composer?.dispose?.(); this.renderer.renderLists.dispose(); this.renderer.clear(); this.renderer = null;   // oluşturucu paylaşımlı kalır
  }
}
register(Runner3D);
