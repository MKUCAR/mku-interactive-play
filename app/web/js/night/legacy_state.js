// v0.5 gece durum modülü (değiştirilmeden korunur), ES modül sarmalayıcı.
const globalThis_ = {};

/* Night ambience state. No browser dependencies. */
(function (root) {
  'use strict';
  const SCENES = [
    {id:'castle', name:'Ay Işığı Şatosu', group:'Masal', detail:'Sisli göl · sıcak kule ışıkları', asset:'castle', effect:'mist', sound:'wind', accent:'#b9a4e9'},
    {id:'forest', name:'Ateşböceği Ormanı', group:'Doğa', detail:'Ay ışığı · usulca süzülen ışıklar', asset:'forest', effect:'fireflies', sound:'forest', accent:'#80cbb0'},
    {id:'ocean', name:'Sakin Koy', group:'Doğa', detail:'Akşam mavisi · suyun yansımaları', asset:'ocean', effect:'water', sound:'ocean', accent:'#8bc6d9'},
    {id:'snow', name:'Kar Masalı', group:'Masal', detail:'Şatonun üzerinde ağır ağır kar', asset:'castle', effect:'snow', sound:'wind', accent:'#c4d9e9'},
    {id:'rain', name:'Yağmurlu Orman', group:'Doğa', detail:'Camdaki damlalar · orman kulübesi', asset:'forest', effect:'rain', sound:'rain', accent:'#9bb9c4'},
    {id:'aurora', name:'Kuzey Işıkları', group:'Gökyüzü', detail:'Karlı dağlar · ipeksi ışık perdeleri', effect:'aurora', sound:'wind', accent:'#8cd8c5'},
    {id:'space', name:'Yıldız Yolculuğu', group:'Gökyüzü', detail:'Halkalı gezegen · derin uzay', effect:'space', sound:'space', accent:'#b5a6e5'},
    {id:'underwater', name:'Mavi Derinlik', group:'Doğa', detail:'Işık huzmeleri · sakin balık sürüsü', effect:'underwater', sound:'ocean', accent:'#74c4ca'},
    {id:'fireplace', name:'Şömine Başında', group:'Sıcak', detail:'Közler · yumuşak alevler', effect:'fireplace', sound:'fire', accent:'#e6b181'},
    {id:'city', name:'Yağmurlu Şehir', group:'Sıcak', detail:'Uzak şehir ışıkları · camda yağmur', effect:'city', sound:'rain', accent:'#b8a3d1'},
    {id:'lanterns', name:'Dilek Fenerleri', group:'Masal', detail:'Gecenin içine yükselen sıcak ışıklar', effect:'lanterns', sound:'wind', accent:'#e4bd8a'},
    {id:'sakura', name:'Ay Bahçesi', group:'Doğa', detail:'Kiraz çiçekleri · göle düşen yapraklar', effect:'sakura', sound:'forest', accent:'#e0b2ca'}
  ];
  const clamp = (v,a,b) => Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
  const DEFAULTS = {scene:'castle',brightness:80,motion:45,volume:25,frame:'arch',timer:0,rotate:0,favorites:[]};
  function normalize(v={}) {
    return {scene:SCENES.some(s=>s.id===v.scene)?v.scene:DEFAULTS.scene,
      brightness:clamp(v.brightness??80,10,100), motion:clamp(v.motion??45,0,100), volume:clamp(v.volume??25,0,80),
      frame:['none','classic','arch','round'].includes(v.frame)?v.frame:'arch',
      timer:[0,15,30,45,60,90,120].includes(v.timer)?v.timer:0,
      rotate:[0,5,10,20].includes(v.rotate)?v.rotate:0,
      favorites:Array.isArray(v.favorites)?[...new Set(v.favorites.filter(id=>SCENES.some(s=>s.id===id)))]:[]};
  }
  class Session {
    constructor(options={}) {this.options=normalize(options);this.active=false;this.paused=false;this.asleep=false;this.deadline=null;this.rotateAt=null;this.elapsed=0;this.previousTime=null;this.scene=this.options.scene;}
    start(now=Date.now()) {this.active=true;this.asleep=false;this.paused=false;this.previousTime=now;this.setTimer(this.options.timer,now);this.setRotate(this.options.rotate,now);}
    stop() {this.active=false;this.deadline=null;this.rotateAt=null;this.previousTime=null;}
    setTimer(minutes,now=Date.now()) {this.options.timer=minutes;this.deadline=this.active&&minutes>0?now+minutes*60000:null;this.asleep=false;}
    setRotate(minutes,now=Date.now()) {this.options.rotate=minutes;this.rotateAt=this.active&&minutes>0?now+minutes*60000:null;}
    remaining(now=Date.now()) {return this.deadline===null?null:Math.max(0,this.deadline-now);}
    fade(now=Date.now()) {const r=this.remaining(now);return this.asleep?0:r===null?1:Math.min(1,r/60000);}
    tick(now=Date.now()) {
      if(!this.active)return {ended:false,rotate:false};
      const delta=this.previousTime===null?0:Math.max(0,Math.min(250,now-this.previousTime))/1000;this.previousTime=now;
      if(!this.paused&&!this.asleep)this.elapsed+=delta*(this.options.motion/100);
      if(!this.asleep&&this.deadline!==null&&now>=this.deadline){this.asleep=true;return {ended:true,rotate:false};}
      if(!this.paused&&!this.asleep&&this.rotateAt!==null&&now>=this.rotateAt){this.rotateAt=now+this.options.rotate*60000;return {ended:false,rotate:true};}
      return {ended:false,rotate:false};
    }
    next(visible=SCENES.map(s=>s.id)) {if(!visible.length)return this.scene;const i=visible.indexOf(this.scene);this.scene=visible[(i+1)%visible.length];return this.scene;}
  }
  const api={SCENES,DEFAULTS,normalize,Session};
  root.NIGHT=api;
})(globalThis_);

export const NIGHT = globalThis_.NIGHT;
