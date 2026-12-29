// Gece Modu denetleyicisi (projeksiyon tarafı). Kamera kullanmaz; menü/UI çizmez.
// v0.5 oturum (zamanlayıcı/rotasyon/favori) ve sahne çizeri korunur; sinematik katman eklenir.
import { NIGHT } from './legacy_state.js';
import { NIGHT_ART } from './legacy_art.js';
import { NIGHT_AUDIO } from './legacy_audio.js';
import { Cinematic } from './cinematic.js';
import { Weather } from './weather.js';

export class Night {
  constructor() {
    this.session = new NIGHT.Session({});
    this.active = false; this.media = null; this.mediaInfo = null; this.prev = null; this.prevAt = 0;
    this.trans = document.createElement('canvas'); this.trans.width = 1280; this.trans.height = 720;
    this.sleepHandled = false; this.loaded = false; this.quality = 'high';
    this.cine = new Cinematic();
    NIGHT_ART.load(() => { this.loaded = true; });
    setInterval(() => this.clock(Date.now()), 1000);
  }
  get options() { return this.session.options; }
  apply(o) {
    const before = { ...this.session.options };
    const merged = NIGHT.normalize({ ...this.session.options, ...o });
    const changedScene = o.scene && o.scene !== this.session.scene;
    Object.assign(this.session.options, merged);
    if (o.timer !== undefined && o.timer !== before.timer) { this.session.setTimer(merged.timer); this.sleepHandled = false; }
    if (o.rotate !== undefined && o.rotate !== before.rotate) this.session.setRotate(merged.rotate);
    if (o.quality) this.quality = o.quality;
    if (o.media !== undefined) this.setMedia(o.media);
    if (changedScene || (o.scene && o.scene === 'custom')) this.choose(o.scene === 'custom' ? 'custom' : merged.scene);
    if (o.sound !== undefined) NIGHT_AUDIO.toggle(!!o.sound);
    NIGHT_AUDIO.setVolume(this.session.options.volume);
    this.syncAudio();
  }
  setMedia(m) {
    if (this.media?.tagName === 'VIDEO') { this.media.pause(); this.media.src = ''; }
    this.media = null; this.mediaInfo = null; if (!m) { if (this.session.scene === 'custom') this.choose(this.session.options.scene); return; }
    const isVideo = /\.(mp4|webm|m4v|mov)$/i.test(m.name || m.url);
    const el = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) { el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto'; }
    el.onerror = () => { this.mediaInfo = { ...m, error: 'Dosya açılamadı (biçim desteklenmiyor veya silinmiş)' }; this.media = null; if (this.session.scene === 'custom') this.choose(this.session.options.scene); };
    el.src = m.url; this.media = el; this.mediaInfo = { ...m, video: isVideo, fit: m.fit || 'fill' };
    if (isVideo) el.play().catch(() => { });
  }
  crossfade(g) { const c = this.trans.getContext('2d'); c.drawImage(document.getElementById('ui'), 0, 0, 1280, 720); this.prev = this.trans; this.prevAt = performance.now(); }
  choose(id) {
    if (this.active) this.crossfade();
    this.session.scene = id;
    if (id !== 'custom') this.session.options.scene = id;
    if (this.session.asleep) { this.session.start(); this.sleepHandled = false; }
    this.syncAudio();
  }
  start() { this.active = true; this.session.start(); this.sleepHandled = false; this.syncAudio(); }
  stop() { if (!this.active) return; this.active = false; this.session.stop(); NIGHT_AUDIO.stop(); if (this.media?.tagName === 'VIDEO') this.media.pause(); }
  pause(on) { if (on === undefined) on = !this.session.paused; this.session.paused = !!on; this.syncAudio(); }
  togglePause() { if (this.session.asleep) { this.session.start(); this.sleepHandled = false; } else this.pause(); }
  action(name, cmd = {}) {
    if (name === 'next') { const ids = this.session.options.favorites.length && cmd.favoritesOnly ? this.session.options.favorites : NIGHT.SCENES.map(s => s.id); this.choose(this.session.next(ids)); }
    if (name === 'wake') { this.session.start(); this.sleepHandled = false; this.syncAudio(); }
    if (name === 'togglePause') this.togglePause();
    if (name === 'sleepNow') { this.session.asleep = true; NIGHT_AUDIO.stop(); }
    if (name === 'testFastTimer') { this.session.deadline = Date.now() + (cmd.ms || 5000); this.sleepHandled = false; }
  }
  syncAudio() {
    const s = this.current();
    const video = this.session.scene === 'custom' && this.media?.tagName === 'VIDEO' ? this.media : null;
    NIGHT_AUDIO.setScene(s.sound || 'wind', video);
    if (video) { video.playbackRate = Math.max(.25, this.session.options.motion / 100); if (this.active && !this.session.paused && !this.session.asleep) video.play().catch(() => { }); else video.pause(); }
  }
  current() { return this.session.scene === 'custom' ? { id: 'custom', name: this.mediaInfo?.name || 'Kendi sahneniz', sound: 'wind' } : NIGHT.SCENES.find(s => s.id === this.session.scene) || NIGHT.SCENES[0]; }
  clock(now) {
    if (!this.active) return;
    const q = this.session.tick(now);
    if (q.ended && !this.sleepHandled) { this.sleepHandled = true; NIGHT_AUDIO.stop(); if (this.media?.tagName === 'VIDEO') this.media.pause(); }
    if (q.rotate) { const ids = this.session.options.favorites.length ? this.session.options.favorites : NIGHT.SCENES.map(s => s.id); this.choose(this.session.next(ids)); }
    NIGHT_AUDIO.setFade(this.session.paused ? 0 : this.session.fade(now));
  }
  status() {
    if (!this.active) return null;
    const rem = this.session.remaining(Date.now());
    return { scene: this.session.scene, name: this.current().name, paused: this.session.paused, asleep: this.session.asleep, remaining_s: rem === null ? null : Math.round(rem / 1000), fade: +this.session.fade(Date.now()).toFixed(3), options: this.session.options, media: this.mediaInfo, sound: NIGHT_AUDIO.isEnabled() };
  }
  render(g, n) {
    const now = Date.now(); this.clock(now);
    if (this.session.asleep) { g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 720); return; }
    const o = this.session.options, fade = this.session.fade(now);
    const media = this.session.scene === 'custom' ? this.media : null;
    if (media && this.mediaInfo?.fit === 'fit') {
      g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 720);
    }
    NIGHT_ART.hooks.fit = this.mediaInfo?.fit || 'fill';
    NIGHT_ART.hooks.extra = (!media && this.quality !== 'low') ? (gg, id, t) => { this.cine.overlay(gg, id, t, o); (this.weather ||= new Weather()).overlay(gg, id, t, o); } : null;
    NIGHT_ART.render(g, { id: this.session.scene, t: this.session.elapsed, frame: o.frame, brightness: o.brightness, fade, media, fit: this.mediaInfo?.fit });
    if (this.prev) { const a = 1 - (n - this.prevAt) / 1600; if (a > 0) { g.save(); g.globalAlpha = a; g.drawImage(this.prev, 0, 0, 1280, 720); g.restore(); } else this.prev = null; }
  }
}
