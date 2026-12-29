// Gerçekçilik motoru: WebGL2 ile prosedürel yüzey "pişirme" (çimen, kum, asfalt, çakıl, toprak, kaya)
// ve gerçek zamanlı su (yükseklik alanı dalgaları + kırılma + kostik + güneş parlaması) ile akan lav.
// Sonuçlar oyunların 2B tuvaline drawImage ile çizilir. WebGL yoksa 2B yedek dokular kullanılır.
// Tamamen yerel ve çevrimdışıdır; dış dosya/ağ kullanmaz.
import { W, H, TAU } from './util.js';

// ------------------------------------------------------------------ WebGL bağlamı
let G = null;                 // null: denenmedi, false: yok, nesne: hazır
let quality = 1;              // çıktı pikseli / mantıksal piksel (sahne ölçeğine göre 1..2)
export function setQuality(q) { quality = Math.max(1, Math.min(2, Math.round((q || 1) * 4) / 4)); }
export const getQuality = () => quality;

function ctxGL() {
  if (G !== null) return G && !G.lost ? G : null;
  try {
    if (typeof document === 'undefined') { G = false; return null; }
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
    if (!gl) { G = false; return null; }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    G = { c, gl, progs: new Map(), lost: false, soft: false };
    try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; G.soft = /swiftshader|llvmpipe|software|basic render/i.test(r); G.renderer = r; } catch { }
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (G) G.lost = true; });
  } catch { G = false; }
  return G || null;
}
export function glInfo() { const g = ctxGL(); return g ? { ok: true, soft: g.soft, renderer: g.renderer || '' } : { ok: false }; }

const VS = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vUv;
void main(){ vUv = aP*.5+.5; gl_Position = vec4(aP, 0., 1.); }`;

// Ortak GLSL: karma, gradyan gürültü, fbm, Voronoi (Worley)
const LIB = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uT; uniform float uSeed; uniform float uQ;
float h1(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031 + uSeed*.0173); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec2 h2(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973) + uSeed*.0173); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz)*p3.zy); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);
  float a = h1(i)*6.2831853, b = h1(i+vec2(1,0))*6.2831853, c = h1(i+vec2(0,1))*6.2831853, d = h1(i+vec2(1,1))*6.2831853;
  float va = dot(vec2(cos(a),sin(a)), f), vb = dot(vec2(cos(b),sin(b)), f-vec2(1,0)), vc = dot(vec2(cos(c),sin(c)), f-vec2(0,1)), vd = dot(vec2(cos(d),sin(d)), f-vec2(1,1));
  return mix(mix(va,vb,u.x), mix(vc,vd,u.x), u.y)*.75+.5; }
float fbm(vec2 p, int oc){ float s=0., a=.5, n=0.; for(int i=0;i<8;i++){ if(i>=oc) break; s+=a*gn(p); n+=a; p = mat2(1.6,1.2,-1.2,1.6)*p + vec2(3.1,1.7); a*=.5; } return s/n; }
vec3 voro(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9., d2=9., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+h2(i+g)-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=h1(i+g+7.31); } else if(d<d2) d2=d; }
  return vec3(sqrt(d1), sqrt(d2), id); }
// en yakın noktaya vektör + kimlik
vec4 voroV(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9., id=0.; vec2 rv=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+h2(i+g)-f; float d=dot(r,r);
    if(d<d1){ d1=d; rv=r; id=h1(i+g+7.31); } }
  return vec4(-rv, sqrt(d1), id); }
vec2 PX(){ return vec2(vUv.x, 1.-vUv.y)*uRes/uQ; }   // tuval yönünde, mantıksal piksel
const vec3 SUN = normalize(vec3(-.48, -.6, .68));
`;

function compile(key, fs) {
  const g = ctxGL(); if (!g) return null;
  let p = g.progs.get(key); if (p) return p;
  const gl = g.gl;
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error('[realism] ' + key + ': ' + log); throw new Error('shader ' + key + ': ' + log); } return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, LIB + fs)); gl.bindAttribLocation(pr, 0, 'aP'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link ' + key + ': ' + gl.getProgramInfoLog(pr));
  p = { pr, loc: new Map() }; g.progs.set(key, p); return p;
}
function uni(gl, p, name, v) {
  let l = p.loc.get(name); if (l === undefined) { l = gl.getUniformLocation(p.pr, name); p.loc.set(name, l); }
  if (l === null) return;
  if (typeof v === 'number') gl.uniform1f(l, v);
  else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
  else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
  else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
}
// Tam ekran dörtgen çiz; w,h çıktı pikseli. textures: [[ad, WebGLTexture], ...]
function draw(key, fs, w, h, u = {}, textures = []) {
  const g = ctxGL(); if (!g) return null;
  const gl = g.gl, p = compile(key, fs); if (!p) return null;
  if (g.c.width !== w || g.c.height !== h) { g.c.width = w; g.c.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(p.pr);
  uni(gl, p, 'uRes', [w, h]); uni(gl, p, 'uQ', w / (u.__lw || W));
  for (const [k, v] of Object.entries(u)) if (!k.startsWith('__')) uni(gl, p, k, v);
  textures.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); let l = p.loc.get(name); if (l === undefined) { l = gl.getUniformLocation(p.pr, name); p.loc.set(name, l); } if (l) gl.uniform1i(l, i); });
  gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return g.c;
}
function newTex(gl, wrap = false, linear = true) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const f = linear ? gl.LINEAR : gl.NEAREST, wr = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return t;
}
function upload(gl, t, src, state) {   // tuval veya {w,h,data}
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const w = src.width ?? src.w, h = src.height ?? src.h, same = state && state.w === w && state.h === h;
  if (src.data) { if (same) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data); }
  else { if (same) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }
  if (state) { state.w = w; state.h = h; }
}

// ------------------------------------------------------------------ malzeme gölgelendiricileri
const FS = {};
// Çimen: dört katman ot yaprağı (kökten uca aydınlanan, kenar gölgeli), toprak, ton lekeleri, kuru bölgeler, biçme şeritleri
FS.grass = `
uniform vec3 uA, uB, uSoil; uniform float uStripe, uStripeW, uDry, uDensity;
vec4 blades(vec2 px, float cell, float L, float lmin, float lmax, float wid){
  vec2 c = floor(px/cell); vec4 acc = vec4(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 cc = c + vec2(i,j);
    for(int k=0;k<3;k++){
      float fk = float(k);
      vec2 root = (cc + h2(cc + fk*17.3 + L*31.7))*cell;
      float ang = h1(cc*1.7 + fk*5.1 + L*11.3)*6.2831853;
      float len = mix(lmin, lmax, h1(cc*2.3 + fk*3.7 + L*2.9));
      vec2 dir = vec2(cos(ang), sin(ang)), d = px - root;
      float t = clamp(dot(d, dir)/len, 0., 1.);
      vec2 pp = d - dir*t*len; float dist = length(pp), w = wid*(1. - t*.82);
      float cov = smoothstep(w + .8, w - .3, dist);
      if (cov > 0.) {
        vec3 bc = mix(uA, uB, h1(cc*3.1 + fk*9.7 + L*4.4));
        vec2 nrm = vec2(-dir.y, dir.x);
        bc *= (.7 + .48*t) * (1. + .16*dot(nrm, SUN.xy)*sign(dot(pp, nrm)));
        acc.rgb = mix(acc.rgb, bc, cov); acc.a = max(acc.a, cov);
      }
    }
  }
  return acc;
}
void main(){
  vec2 px = PX(), p = px/720.;
  float lo = fbm(p*2.3, 5), mi = fbm(p*7.1 + 3., 4);
  vec3 col = uSoil*(.65 + .55*fbm(px*.07, 3));
  float sh[4] = float[4](.46, .62, .8, 1.);
  for(int L=0; L<4; L++){
    float fl = float(L);
    vec4 b = blades(px + vec2(fl*7.3, fl*3.1), (9. + fl*1.6)/uDensity, fl, 9. + fl*2.5, 19. + fl*4.5, 1.15 + fl*.16);
    col = mix(col, b.rgb*sh[L], b.a);
  }
  col *= mix(.8, 1.14, smoothstep(.25, .75, lo));
  col = mix(col, col*vec3(1.1, 1.05, .78), smoothstep(.56, .82, mi)*.45);
  float dry = smoothstep(.6, .8, fbm(p*3.3 + 9., 4))*uDry;
  col = mix(col, vec3(.6, .56, .32)*(.75 + .35*mi), dry*.55);
  if (uStripe > 0.) col *= 1. + uStripe*(step(.5, fract(px.x/uStripeW)) - .5)*.2;
  o = vec4(col, 1.);
}`;
// Kum: rüzgâr dalgacıkları (asimetrik), ince taneler, koyu mineral ve parlak kuvars noktaları, ıslaklık
FS.sand = `
uniform vec3 uA, uB; uniform float uRipple, uWet, uRipDir;
float sh(vec2 px){ vec2 p = px/720.; float w = fbm(p*3., 4)*6.;
  float r = sin(dot(px, vec2(cos(uRipDir), sin(uRipDir)))*.085 + w)*.5 + .5;
  return pow(r, 1.7)*uRipple*.7 + fbm(p*1.5, 4)*1.2 + fbm(px*.05, 3)*.22; }
void main(){
  vec2 px = PX(); float e = 1.2;
  float h = sh(px), hx = sh(px + vec2(e, 0.)), hy = sh(px + vec2(0., e));
  vec3 n = normalize(vec3((h - hx)*7., (h - hy)*7., 1.));
  float dif = clamp(dot(n, SUN), 0., 1.);
  vec3 base = mix(uA, uB, uWet)*(.9 + .2*fbm(px/180., 4));
  float g = h1(floor(px*uQ)), g2 = h1(floor(px*uQ*.5) + 3.);
  base *= .92 + .15*g;
  base = mix(base, base*.5, step(.984, g2));
  base = mix(base, vec3(1.), step(.993, h1(floor(px*uQ) + 9.))*.45);
  o = vec4(base*(.6 + .52*dif), 1.);
}`;
// Asfalt: iki ölçek agrega, bitüm, çatlak ağı, lekeler, aşınma
FS.asphalt = `
uniform vec3 uA; uniform float uWear, uCrack;
void main(){
  vec2 px = PX(), p = px/720.;
  float lo = fbm(p*2.2, 5);
  vec3 col = uA*(.84 + .3*lo);
  vec4 v1 = voroV(px/5.2); float r1 = .32 + .14*v1.w; float st1 = smoothstep(r1 + .06, r1 - .04, v1.z);
  vec3 n1 = normalize(vec3(v1.xy*1.6, .9));
  col *= mix(.8, (.62 + .8*v1.w)*(.75 + .45*clamp(dot(n1, SUN), 0., 1.)), st1*.6);
  vec3 v2 = voro(px/2.4 + 11.); float st2 = smoothstep(.48, .26, v2.x);
  col *= mix(.92, .65 + .65*v2.z, st2*.32);
  vec2 q = p*2.6 + (vec2(fbm(p*6., 4), fbm(p*6. + 5., 4)) - .5)*.32;
  vec3 vc = voro(q*2.);
  float crack = smoothstep(.03, .0, vc.y - vc.x)*smoothstep(.56, .68, fbm(p*5. + 2., 4))*min(1., uCrack*1.6)*step(.3, uCrack + h1(floor(q*2.)));
  col *= 1. - crack*.6;
  col *= 1. - smoothstep(.64, .86, fbm(p*3.7 + 21., 5))*.22;
  col = mix(col, col*1.16 + .025, smoothstep(.5, .82, fbm(p*1.3 + 4., 4))*uWear);
  col *= .94 + .12*h1(floor(px*uQ));
  o = vec4(col, 1.);
}`;
// Çakıl yatağı (gölet / dere tabanı): yuvarlak çakıllar (kubbe ışığı, ortam gölgesi), kum, yosun
FS.pebbles = `
uniform vec3 uSand; uniform float uStretch, uSize, uAlgae, uFill;
vec3 pcol(float id){ return id < .28 ? vec3(.56,.54,.5) : id < .46 ? vec3(.7,.62,.5) : id < .6 ? vec3(.42,.38,.34) : id < .74 ? vec3(.78,.75,.7) : id < .86 ? vec3(.52,.43,.36) : vec3(.33,.33,.35); }
void main(){
  vec2 px = PX(), p = px/720.;
  vec3 col = uSand*(.78 + .32*fbm(p*6., 4))*(.92 + .1*h1(floor(px*uQ)));
  for(int k=0;k<3;k++){
    float fk = float(k), s = uSize*(k==0 ? 1. : k==1 ? .58 : .34);
    vec2 q = px/s; q.x /= uStretch;
    q += (vec2(fbm(p*8. + fk, 3), fbm(p*8. + 4. + fk, 3)) - .5)*.5;
    vec4 v = voroV(q + fk*13.);
    float R = .3 + .2*h1(vec2(v.w*91., fk));
    if (v.w > uFill) continue;
    float m = smoothstep(R + .035, R - .035, v.z);
    vec2 d = v.xy/R; float z = sqrt(max(0., 1. - dot(d, d)));
    vec3 n = normalize(vec3(d*.9, z + .15));
    vec3 pc = pcol(fract(v.w*7.3))*(.82 + .3*fbm(q*2. + v.w*9., 3));
    pc *= .42 + .75*clamp(dot(n, SUN), 0., 1.);
    pc += pow(clamp(dot(reflect(-SUN, n), vec3(0,0,1)), 0., 1.), 20.)*.12;
    col *= 1. - smoothstep(R + .12, R, v.z)*.28*(1. - m);
    col = mix(col, pc, m);
  }
  float al = smoothstep(.55, .82, fbm(p*2.7 + 7., 5))*uAlgae;
  col = mix(col, col*vec3(.55, .78, .36), al);
  o = vec4(col, 1.);
}`;
// Toprak: topaklar, kuru çatlaklar, küçük taşlar
FS.soil = `
uniform vec3 uA; uniform float uClump;
void main(){
  vec2 px = PX(), p = px/720.;
  vec3 col = uA*(.75 + .4*fbm(p*4., 5));
  vec4 v = voroV(px/(9.*uClump)); float m = smoothstep(.46, .3, v.z);
  vec3 n = normalize(vec3(v.xy*1.8, .8));
  col *= mix(.78, .75 + .5*clamp(dot(n, SUN), 0., 1.), m);
  vec4 s = voroV(px/16. + 3.); float st = smoothstep(.12, .07, s.z)*step(.8, s.w);
  col = mix(col, vec3(.55, .52, .47)*(.6 + .6*clamp(dot(normalize(vec3(s.xy*4., .6)), SUN), 0., 1.)), st);
  col *= .92 + .12*h1(floor(px*uQ));
  o = vec4(col, 1.);
}`;
// Kaya (saydam kenarlı sprite): düzensiz kenar, kubbe + fbm yükseklik, yosun, ıslak kenar, lav ısısı
FS.rock = `
uniform vec3 uA, uB; uniform float uMoss, uWet, uHot, uFlat, uRough, uRelief, uPits, uDome;
float R(vec2 q){ float th = atan(q.y, q.x); vec2 cs = vec2(cos(th), sin(th)); return .84*(1. + .34*(fbm(cs*1.25 + vec2(uSeed*.37, uSeed*.11), 3) - .5)); }
float pit(vec2 q){ return uPits > 0. ? smoothstep(.15, .05, voro(q*7.5 + uSeed*1.7).x) : 0.; }
float Hh(vec2 q){ float k = clamp(1. - length(q)/R(q), 0., 1.); float d = pow(k, .7);
  return d*uFlat + (fbm(q*3.1 + uSeed, 4) - .5)*.4*d*uRough + (fbm(q*9. + uSeed*2., 3) - .5)*.13*d*uRough - uPits*pit(q)*.07*d; }
void main(){
  vec2 q = vec2(vUv.x, 1. - vUv.y)*2. - 1.;
  float r = R(q), d = length(q), sd = d - r, aa = 2.5/uRes.x;
  float a = smoothstep(aa, -aa, sd);
  if (a <= 0.) { o = vec4(0.); return; }
  float e = 2./uRes.x, h = Hh(q);
  float rel = (uRelief > 0. ? uRelief : 1.)*.032;
  vec2 sl = vec2((h - Hh(q + vec2(e, 0.)))/e*rel, (h - Hh(q + vec2(0., e)))/e*rel);
  // uDome > 0: süper-elipsoit gövde (düz üst, yuvarlanan kenar) — taşa belirgin hacim verir
  if (uDome > 0.) { float rd = clamp(d/r, 0., .985); sl += (d > 1e-4 ? q/d : vec2(0.))*pow(rd, 3.)*pow(1. - pow(rd, 4.), -.75)*uDome; }
  vec3 n = normalize(vec3(sl, 1.));
  float k = clamp(-sd/r, 0., 1.);
  vec3 col = mix(uA, uB, fbm(q*2.4 + uSeed, 4));
  col *= .85 + .3*fbm(q*14. + uSeed, 3);
  col = mix(col, col*.78, step(.975, h1(floor(q*uRes.x*.3))));
  col *= 1. - pit(q)*.4*uPits;
  float moss = smoothstep(.52, .72, fbm(q*3.6 + 3. + uSeed, 4))*smoothstep(.35, .8, n.z)*smoothstep(.05, .3, k)*uMoss;
  col = mix(col, vec3(.25, .42, .12)*(.75 + .4*fbm(q*20., 3)), moss);
  float rim = smoothstep(.28, .0, k);
  col *= 1. - rim*uWet*.45;
  float dif = clamp(dot(n, SUN), 0., 1.);
  col *= .32 + .85*dif;
  col *= .78 + .22*smoothstep(0., .16, k);
  vec3 hv = normalize(SUN + vec3(0, 0, 1));
  col += pow(clamp(dot(n, hv), 0., 1.), 40.)*(.06 + uWet*.35*rim + uWet*.08);
  col += vec3(1., .38, .06)*pow(rim, 1.6)*uHot*(.8 + .4*fbm(q*6. + uT, 3));
  o = vec4(col*a, a);
}`;
// Köstebek tümseği (sprite): halka biçimli toprak tepesi + karanlık delik
FS.mound = `
uniform vec3 uA;
float Hm(vec2 q){ float r = length(q); float ring = exp(-pow((r - .56)/.26, 2.)); float hole = smoothstep(.36, .3, r);
  return ring*(.8 + .5*fbm(q*5. + uSeed, 4)) - hole*.9 + (fbm(q*14. + uSeed, 3) - .5)*.12; }
void main(){
  vec2 q = vec2(vUv.x, 1. - vUv.y)*2. - 1.;
  float r = length(q) + (fbm(q*2.5 + uSeed, 3) - .5)*.16;
  float a = smoothstep(.98, .78, r);
  if (a <= 0.) { o = vec4(0.); return; }
  float e = .01, h = Hm(q);
  vec3 n = normalize(vec3((h - Hm(q + vec2(e, 0.)))/e*.06, (h - Hm(q + vec2(0., e)))/e*.06, 1.));
  vec3 col = uA*(.75 + .45*fbm(q*7. + uSeed, 4));
  vec4 v = voroV(q*16. + uSeed); col *= mix(.85, 1.15, smoothstep(.45, .25, v.z));
  col *= .35 + .9*clamp(dot(n, SUN), 0., 1.);
  float hole = smoothstep(.4, .22, length(q));
  col = mix(col, vec3(.05, .035, .025), hole*.92);
  o = vec4(col*a, a);
}`;
// Benekli yaprak gölgesi (ağaç altı ışık oyunu), alfa maskesi
FS.leafshade = `
void main(){
  vec2 px = PX(), p = px/720.;
  vec3 v = voro(p*9. + (vec2(fbm(p*3., 4), fbm(p*3. + 7., 4)) - .5)*1.2);
  float leaves = smoothstep(.12, .34, v.x)*smoothstep(.35, .62, fbm(p*2.2 + 1., 5));
  float gaps = smoothstep(.62, .8, fbm(p*5. + 3., 4));
  float sh = clamp(leaves*1.1 - gaps*.6, 0., 1.);
  o = vec4(vec3(0.), sh);
}`;

// ------------------------------------------------------------------ pişirme (önbellekli)
const bakeCache = new Map();
/**
 * Prosedürel doku pişir. w,h mantıksal piksel; çıktı kaliteye göre büyütülür.
 * fallback(g2d,w,h): WebGL yoksa 2B ressam. Dönen tuval drawImage(tex, x, y, w, h) ile çizilir.
 */
export function bake(kind, w, h, u = {}, fallback = null, seed = 1) {
  const q = kind === 'rock' || kind === 'mound' ? Math.min(2, quality * 1.25) : quality;
  const key = kind + '|' + w + 'x' + h + '|' + q + '|' + seed + '|' + JSON.stringify(u);
  if (bakeCache.has(key)) return bakeCache.get(key);
  const out = document.createElement('canvas'); out.width = Math.round(w * q); out.height = Math.round(h * q);
  const o2 = out.getContext('2d');
  let ok = false;
  try {
    const src = draw('b_' + kind, FS[kind], out.width, out.height, { ...u, uSeed: seed, uT: 0, __lw: w });
    if (src) { o2.drawImage(src, 0, 0); ok = true; }
  } catch (e) { console.warn('[realism] pişirme başarısız', kind, e.message); }
  if (!ok) { o2.scale(q, q); (fallback || FALLBACK[kind] || FALLBACK.flat)(o2, w, h, u); }
  out.baked = ok;
  bakeCache.set(key, out); return out;
}
export function clearBakes() { bakeCache.clear(); }
const rgb = (a, k = 1) => `rgb(${a.map(v => Math.round(Math.min(1, v * k) * 255)).join(',')})`;
const FALLBACK = {
  flat: (g, w, h, u) => { g.fillStyle = rgb(u.uA || [.5, .5, .5]); g.fillRect(0, 0, w, h); },
  grass: (g, w, h, u) => { g.fillStyle = rgb(u.uA || [.2, .45, .15]); g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 40; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * TAU, l = 6 + Math.random() * 12; g.strokeStyle = rgb(u.uB || [.4, .7, .3], .7 + Math.random() * .5); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } },
  sand: (g, w, h, u) => { g.fillStyle = rgb(u.uA || [.85, .75, .55]); g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 30; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } },
  asphalt: (g, w, h, u) => { g.fillStyle = rgb(u.uA || [.4, .4, .41]); g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 12; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } },
  pebbles: (g, w, h, u) => { g.fillStyle = rgb(u.uSand || [.6, .55, .45]); g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 500; i++) { const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 10; const d = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); d.addColorStop(0, '#bdb5a8'); d.addColorStop(1, '#5d574f'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, r, r * .8, Math.random() * 3, 0, TAU); g.fill(); } },
  soil: (g, w, h, u) => { g.fillStyle = rgb(u.uA || [.4, .28, .18]); g.fillRect(0, 0, w, h); },
  rock: (g, w, h, u) => { const d = g.createRadialGradient(w * .4, h * .38, 2, w / 2, h / 2, w * .46); d.addColorStop(0, rgb(u.uB || [.6, .6, .6])); d.addColorStop(1, rgb(u.uA || [.3, .3, .3])); g.fillStyle = d; g.beginPath(); g.ellipse(w / 2, h / 2, w * .44, h * .42, 0, 0, TAU); g.fill(); },
  mound: (g, w, h, u) => { const d = g.createRadialGradient(w / 2, h / 2, w * .12, w / 2, h / 2, w * .48); d.addColorStop(0, '#0d0906'); d.addColorStop(.35, '#2a1c12'); d.addColorStop(.6, rgb(u.uA || [.45, .3, .2])); d.addColorStop(1, 'rgba(90,60,40,0)'); g.fillStyle = d; g.fillRect(0, 0, w, h); },
  leafshade: (g, w, h) => { for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, TAU); g.fill(); } },
};

// ------------------------------------------------------------------ gerçek zamanlı su
const WATER_FS = `
uniform sampler2D uBed, uHF, uDepth;
uniform vec2 uFlow, uHFOff; uniform vec3 uDeep, uShallow, uSkyA, uSkyB, uSpecC;
uniform float uRefract, uMurk, uCaus, uWind, uSpec, uFoamK;
float caus(vec2 px, float t){
  vec2 p = px*.0075;
  vec3 a = voro(p + vec2(t*.11, t*.08)), b = voro(p*1.31 + vec2(-t*.09, t*.12) + 4.);
  float ca = smoothstep(.28, .0, a.y - a.x), cb = smoothstep(.28, .0, b.y - b.x);
  return ca*.45 + cb*.35 + ca*cb*.7;
}
void main(){
  vec2 uv = vec2(vUv.x, 1. - vUv.y), px = uv*uRes/uQ;
  vec4 hf = texture(uHF, uv + uHFOff);
  vec2 sl = (hf.rg - .5)*2.;
  vec2 wp = px*.013 - uFlow*uT*.013, wq = px*.055 - uFlow*uT*.055; float e = .5;
  vec2 tt = vec2(uT*.3, uT*.19), tq = vec2(-uT*.9, uT*.7);
  float w0 = fbm(wp + tt, 3), wx = fbm(wp + vec2(e, 0.) + tt, 3), wy = fbm(wp + vec2(0., e) + tt, 3);
  float q0 = gn(wq + tq), qx = gn(wq + vec2(e, 0.) + tq), qy = gn(wq + vec2(0., e) + tq);
  sl += vec2(w0 - wx, w0 - wy)*uWind + vec2(q0 - qx, q0 - qy)*uWind*.35;
  float depth = texture(uDepth, uv).r;
  vec2 off = sl*uRefract*(.35 + .65*depth)/(uRes/uQ);
  vec2 bl = vec2(depth*2.2)/(uRes/uQ);
  vec3 bed = (texture(uBed, uv + off).rgb*2. + texture(uBed, uv + off + vec2(bl.x, 0.)).rgb + texture(uBed, uv + off - vec2(bl.x, 0.)).rgb
            + texture(uBed, uv + off + vec2(0., bl.y)).rgb + texture(uBed, uv + off - vec2(0., bl.y)).rgb)/6.;
  float c = caus(px - uFlow*uT*.5 + sl*40., uT);
  bed *= 1. + c*uCaus*(1. - depth*.55)*(.75 + .5*length(sl));
  vec3 wc = mix(uShallow, uDeep, depth);
  vec3 col = mix(bed, wc, clamp(.08 + depth*uMurk, 0., .95));
  vec3 N = normalize(vec3(-sl*1.25, 1.));
  vec3 R = reflect(vec3(0., 0., -1.), N);
  vec3 sky = mix(uSkyA, uSkyB, clamp(R.y*2. + .5, 0., 1.));
  sky = mix(sky, vec3(1.), smoothstep(.55, .82, fbm(R.xy*4. + uv*1.6 + vec2(uT*.012, 0.), 4))*.45);
  float fres = .04 + clamp((1. - N.z)*3., 0., .28);
  col = mix(col, sky, fres);
  vec3 hv = normalize(normalize(vec3(-.35, -.5, 1.)) + vec3(0., 0., 1.));
  float nh = max(dot(N, hv), 0.);
  col += (pow(nh, 1400.)*1.05 + pow(nh, 120.)*.08)*uSpec*uSpecC;
  col = mix(col, vec3(.94, .97, 1.), clamp(hf.a*uFoamK, 0., 1.)*.88);
  o = vec4(col, 1.);
}`;
/**
 * Yükseklik alanı su yüzeyi. Dalgalar CPU'da (ızgara ~4 piksel), ışık/kırılma GPU'da.
 * Akan suda (flow) benzetim su ile birlikte kayar: ayak dalgası akıntıyla sürüklenir.
 */
export class Water {
  constructor(o = {}) {
    this.gw = o.gw || 320; this.gh = o.gh || 180; const n = this.gw * this.gh;
    this.a = new Float32Array(n); this.b = new Float32Array(n); this.foam = new Float32Array(n);
    this.px = new Uint8Array(n * 4); this.damp = o.damp ?? .985; this.flow = o.flow || [0, 0]; this.wrap = !!(this.flow[0] || this.flow[1]);
    this.shift = [0, 0]; this.acc = 0; this.t = 0; this.tex = null; this.st = {};
    this.o = { deep: [.04, .2, .27], shallow: [.22, .5, .5], skyA: [.5, .66, .78], skyB: [.86, .93, 1], specC: [1, .97, .9], refract: 28, murk: .75, caus: .32, wind: .5, spec: 1, foamK: 1, ...o };
    const L = new Int32Array(n), R = new Int32Array(n), U = new Int32Array(n), D = new Int32Array(n), gw = this.gw, gh = this.gh;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x, w = this.wrap;
      L[i] = x > 0 ? i - 1 : w ? i + gw - 1 : -1; R[i] = x < gw - 1 ? i + 1 : w ? i - gw + 1 : -1;
      U[i] = y > 0 ? i - gw : w ? i + (gh - 1) * gw : -1; D[i] = y < gh - 1 ? i + gw : w ? i - (gh - 1) * gw : -1;
    }
    this.N = { L, R, U, D };
  }
  // oyun koordinatında dalga: r yarıçap (px), s şiddet, foam köpük
  disturb(x, y, r = 26, s = 1, foam = 0) {
    const gx = (x + this.shift[0]) / W * this.gw, gy = (y + this.shift[1]) / H * this.gh, gr = Math.max(1.5, r / W * this.gw);
    const x0 = Math.floor(gx - gr), x1 = Math.ceil(gx + gr), y0 = Math.floor(gy - gr), y1 = Math.ceil(gy + gr);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      let cx = xx, cy = yy;
      if (this.wrap) { cx = ((cx % this.gw) + this.gw) % this.gw; cy = ((cy % this.gh) + this.gh) % this.gh; } else if (cx < 1 || cy < 1 || cx >= this.gw - 1 || cy >= this.gh - 1) continue;
      const d = Math.hypot(xx - gx, yy - gy) / gr; if (d >= 1) continue;
      const k = .5 + .5 * Math.cos(d * Math.PI), i = cy * this.gw + cx;
      this.a[i] -= s * k; if (foam) this.foam[i] = Math.min(1.4, this.foam[i] + foam * k);
    }
  }
  step(dt) {
    this.t += dt; this.acc = Math.min(.1, this.acc + dt);
    this.shift[0] = (this.shift[0] + this.flow[0] * dt) % W; this.shift[1] = (this.shift[1] + this.flow[1] * dt) % H;
    const { L, R, U, D } = this.N, n = this.a.length, dmp = this.damp, fd = .955;
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      const a = this.a, b = this.b;
      for (let i = 0; i < n; i++) {
        const l = L[i], r = R[i], u = U[i], d = D[i];
        if (l < 0 || r < 0 || u < 0 || d < 0) { b[i] = 0; continue; }
        b[i] = ((a[l] + a[r] + a[u] + a[d]) * .5 - b[i]) * dmp;
      }
      this.a = b; this.b = a;
      const f = this.foam; for (let i = 0; i < n; i++) f[i] *= fd;
    }
  }
  pack() {
    const { L, R, U, D } = this.N, a = this.a, f = this.foam, px = this.px, n = a.length, K = 230, K2 = 90;
    for (let i = 0; i < n; i++) {
      const l = L[i] < 0 ? i : L[i], r = R[i] < 0 ? i : R[i], u = U[i] < 0 ? i : U[i], d = D[i] < 0 ? i : D[i], j = i * 4;
      const dx = (a[r] - a[l]) * K, dy = (a[d] - a[u]) * K, h = a[i] * K2;
      px[j] = dx > 127 ? 255 : dx < -128 ? 0 : 128 + dx; px[j + 1] = dy > 127 ? 255 : dy < -128 ? 0 : 128 + dy;
      px[j + 2] = h > 127 ? 255 : h < -128 ? 0 : 128 + h; px[j + 3] = f[i] > 1 ? 255 : f[i] * 255;
    }
  }
  energy() { let s = 0; for (let i = 0; i < this.a.length; i += 7) s += Math.abs(this.a[i]); return s; }
  /** bed: zemin tuvali (oyun ölçüsünde, kırılır), depth: gri derinlik tuvali (beyaz=derin, bir kez yüklenir) */
  render(bed, depth, t = this.t) {
    const g = ctxGL(); if (!g) return null;
    const gl = g.gl;
    try {
      if (!this.tex) { this.tex = { hf: newTex(gl, this.wrap), bed: newTex(gl), depth: newTex(gl) }; }
      this.pack(); upload(gl, this.tex.hf, { w: this.gw, h: this.gh, data: this.px }, this.st.hf ||= {});
      upload(gl, this.tex.bed, bed, this.st.bed ||= {});
      if (this.st.depthSrc !== depth) { upload(gl, this.tex.depth, depth, this.st.depth ||= {}); this.st.depthSrc = depth; }
      const o = this.o, q = g.soft ? .5 : quality;
      return draw('water', WATER_FS, Math.round(W * q), Math.round(H * q), {
        uT: t, uSeed: 3, uFlow: this.flow, uHFOff: [this.shift[0] / W, this.shift[1] / H], uDeep: o.deep, uShallow: o.shallow, uSkyA: o.skyA, uSkyB: o.skyB, uSpecC: o.specC,
        uRefract: o.refract, uMurk: o.murk, uCaus: o.caus, uWind: o.wind, uSpec: o.spec, uFoamK: o.foamK,
      }, [['uBed', this.tex.bed], ['uHF', this.tex.hf], ['uDepth', this.tex.depth]]);
    } catch (e) { console.warn('[realism] su çizimi başarısız', e.message); return null; }
  }
  dispose() { const g = ctxGL(); if (g && this.tex) for (const t of Object.values(this.tex)) g.gl.deleteTexture(t); this.tex = null; this.st = {}; }
}

// ------------------------------------------------------------------ gerçek zamanlı lav
const LAVA_FS = `
uniform float uHeat;
void main(){
  vec2 px = PX(), p = px/330.; float t = uT;
  vec2 w = vec2(fbm(p*.8 + vec2(t*.03, -t*.02), 4), fbm(p*.8 + vec2(5.2 - t*.025, 1.3 + t*.02), 4));
  vec2 q = p + (w - .5)*1.25 + vec2(t*.018, t*.009);
  vec3 v = voro(q*2.1);
  float edge = v.y - v.x;
  float crack = smoothstep(.15, .0, edge), halo = smoothstep(.42, .0, edge);
  float hot = smoothstep(.5, .86, fbm(q*1.35 + vec2(0., t*.05), 5));
  float pulse = .5 + .5*sin(t*1.6 + v.z*6.28);
  float T = clamp(crack*(.72 + .28*pulse) + hot*.95 + uHeat*.4 + halo*.18, 0., 1.5);
  vec3 crust = vec3(.1, .065, .06)*(.65 + .7*fbm(q*6., 4));
  crust *= .8 + .4*clamp(dot(normalize(vec3((vec2(fbm(q*6.+.05,3), fbm(q*6.+vec2(0.,.05),3)) - fbm(q*6.,3))*-14., 1.)), SUN), 0., 1.);
  vec3 ramp = T < .5 ? mix(vec3(.3, .02, .0), vec3(.98, .27, .02), T*2.) : mix(vec3(.98, .27, .02), vec3(1., .9, .45), clamp((T - .5)*1.3, 0., 1.));
  vec3 col = mix(crust, ramp, smoothstep(.05, .38, T));
  col += vec3(1., .42, .1)*halo*.16;
  o = vec4(col, 1.);
}`;
export function renderLava(t, heat = 0) {
  const g = ctxGL(); if (!g) return null;
  try { const q = g.soft ? .5 : quality; return draw('lava', LAVA_FS, Math.round(W * q), Math.round(H * q), { uT: t, uSeed: 5, uHeat: heat }); }
  catch (e) { console.warn('[realism] lav çizimi başarısız', e.message); return null; }
}

// ------------------------------------------------------------------ 2B yardımcılar
// Tebeşir çizgisi: titrek, tozlu çok katmanlı vuruş (asfalt üstünde gerçekçi tebeşir)
export function chalkPath(g, pts, color = '#f4f1ea', width = 9, seed = 1, closed = false) {
  let s = seed * 9301 + 49297; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 5; pass++) {
    g.globalAlpha = [.32, .26, .22, .18, .5][pass]; g.strokeStyle = color; g.lineWidth = width * [1.25, 1, .8, .6, .35][pass];
    g.beginPath();
    const P = closed ? [...pts, pts[0]] : pts;
    for (let i = 0; i < P.length - 1; i++) {
      const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(L / 14));
      for (let k = 0; k <= n; k++) { const t = k / n, j = (r() - .5) * width * .45; const x = x0 + (x1 - x0) * t + j, y = y0 + (y1 - y0) * t + (r() - .5) * width * .45; (i === 0 && k === 0) ? g.moveTo(x, y) : g.lineTo(x, y); }
    }
    g.stroke();
  }
  // toz: kenarlarda tanecikler
  g.globalAlpha = .35; g.fillStyle = color;
  const P = closed ? [...pts, pts[0]] : pts;
  for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0); for (let k = 0; k < L / 2.2; k++) { const t = r(), x = x0 + (x1 - x0) * t + (r() - .5) * width * 2.2, y = y0 + (y1 - y0) * t + (r() - .5) * width * 2.2; g.fillRect(x, y, 1.6, 1.6); } }
  g.restore();
}
// Tebeşirle yazı: harfleri titrek, kenarları aşınmış
export function chalkText(g, s, x, y, size, color = '#f4f1ea', seed = 3) {
  g.save(); g.font = `800 ${size}px "Segoe Print","Segoe UI",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  let q = seed; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) { g.globalAlpha = .28; g.fillStyle = color; g.fillText(s, x + (r() - .5) * 3, y + (r() - .5) * 3); }
  g.globalAlpha = .55; g.lineWidth = 2; g.strokeStyle = color; g.strokeText(s, x, y);
  g.restore();
}
// Alfa maskeli yumuşak gölge (yerdeki temas gölgesi + yönlü gölge): ışık sol üstten
export function softShadow(g, x, y, rx, ry, a = .4, dx = 10, dy = 12) {
  g.save();
  let d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rx * 1.15); d.addColorStop(0, `rgba(0,0,0,${a * .7})`); d.addColorStop(.6, `rgba(0,0,0,${a * .35})`); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.translate(x + dx, y + dy); g.scale(1, ry / rx); g.translate(-(x + dx), -(y + dy)); g.fillStyle = d; g.beginPath(); g.arc(x + dx, y + dy, rx * 1.15, 0, TAU); g.fill(); g.restore();
  g.save(); d = g.createRadialGradient(x, y, 0, x, y, rx * .8); d.addColorStop(0, `rgba(0,0,0,${a})`); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.translate(x, y); g.scale(1, ry / rx * .8); g.translate(-x, -y); g.fillStyle = d; g.beginPath(); g.arc(x, y, rx * .8, 0, TAU); g.fill(); g.restore();
}
// Basit derinlik haritası (gri tuval): şekil fonksiyonu (x,y)->0..1
export function depthMap(fn, w = 320, h = 180) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.max(0, Math.min(1, fn((x + .5) / w * W, (y + .5) / h * H))) * 255, i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
