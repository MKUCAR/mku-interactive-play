// Sinematik gece katmanı: WebGL parça gölgelendirici (fbm sis, kutup ışığı perdesi, bulutsu,
// su altı kostikleri, ışık huzmeleri, bokeh). Ekran harmanlamasıyla v0.5 sahnelerinin üstüne biner.
// Tamamen prosedürel ve çevrimdışı. WebGL yoksa sessizce devre dışı kalır.
const SCENE_IDS = { castle: 0, forest: 1, ocean: 2, snow: 3, rain: 4, aurora: 5, space: 6, underwater: 7, fireplace: 8, city: 9, lanterns: 10, sakura: 11 };

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const FS = `precision highp float; varying vec2 uv; uniform float t; uniform int sc; uniform float motion;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n2(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return v; }
float stars(vec2 p, float dens, float tw){ vec2 g=floor(p*dens), f=fract(p*dens); float r=h21(g); if(r<.92) return 0.; vec2 c=vec2(h21(g+3.1),h21(g+7.7)); float d=length(f-c); float s=smoothstep(.06,.0,d)*(.55+.45*sin(t*tw*(1.+r*3.)+r*40.)); return s; }
vec3 aurora(vec2 q){ vec3 col=vec3(0.); for(int i=0;i<3;i++){ float fi=float(i); float y=.62+.07*fi+.06*sin(q.x*3.1+t*.10+fi)+.04*fbm(vec2(q.x*2.+t*.05,fi)); float band=exp(-pow((q.y-y)*9.,2.)) * (.55+.45*fbm(vec2(q.x*8.-t*.15,fi*3.))); float curtain=smoothstep(y-.25,y,q.y)*smoothstep(y+.03,y-.01,q.y)*fbm(vec2(q.x*14.+t*.2,q.y*2.)); vec3 c=mix(vec3(.15,.95,.6),vec3(.55,.4,1.),fi*.45); col+=c*(band*.8+curtain*.5); } return col; }
void main(){
  vec2 q=uv; vec2 p=vec2(q.x*16./9.,q.y); float m=motion; float T=t;
  vec3 col=vec3(0.); float a=0.;
  if(sc==0||sc==3||sc==11){ // şato/kar/bahçe: kayan sis + gökyüzü pırıltısı
    float fog=fbm(vec2(p.x*1.6+T*.035,p.y*3.)+fbm(p*2.+T*.02)); float band=smoothstep(.15,.45,q.y)*smoothstep(.62,.38,q.y);
    col+=vec3(.55,.55,.75)*pow(fog,2.2)*band*.55; col+=vec3(.9,.92,1.)*stars(p+vec2(0.,0.),70.,1.5)*smoothstep(.7,.85,q.y)*.9;
    if(sc==0||sc==11){ float w=smoothstep(.35,.0,q.y); col+=vec3(.9,.8,.6)*pow(n2(vec2(p.x*60.,p.y*8.-T*.4)),18.)*w*1.2; }
    if(sc==3){ col+=vec3(.8,.85,1.)*stars(p+vec2(T*.01,T*.03),120.,4.)*.6; }
  } else if(sc==1||sc==4){ // orman: ışık huzmesi + sis
    float rays=pow(max(0.,sin((p.x+p.y*.4)*9.+fbm(vec2(p.x*2.,T*.05))*3.)),6.)*smoothstep(.2,1.,q.y)*.18;
    float fog=fbm(vec2(p.x*2.+T*.03,p.y*4.)); col+=vec3(.55,.75,.65)*rays*(sc==1?1.:.5)+vec3(.45,.55,.6)*pow(fog,2.5)*smoothstep(.55,.1,q.y)*.5;
  } else if(sc==2){ // koy: su ışıltısı + yıldızlar
    float w=smoothstep(.5,.0,q.y); col+=vec3(.75,.85,1.)*pow(n2(vec2(p.x*45.+sin(p.y*30.+T)*.4,p.y*12.-T*.25)),14.)*w*1.4; col+=vec3(1.)*stars(p,80.,1.3)*smoothstep(.55,.8,q.y);
  } else if(sc==5){ // kutup ışıkları
    col+=aurora(q)*1.1; col+=vec3(1.)*stars(p,90.,1.2)*smoothstep(.35,.7,q.y)*.9; col+=vec3(.2,.9,.6)*aurora(vec2(q.x,1.18-q.y)).g*.12*smoothstep(.3,.0,q.y);
  } else if(sc==6){ // uzay: bulutsu
    float n=fbm(p*2.+vec2(T*.01,0.)); float n3=fbm(p*4.-n*1.5+vec2(0.,T*.008));
    col+=mix(vec3(.25,.1,.45),vec3(.1,.45,.65),n3)*pow(n,2.5)*1.3+vec3(.9,.4,.6)*pow(n3,5.)*.8; col+=vec3(1.,.95,.9)*(stars(p,60.,1.)+stars(p+5.,140.,2.)*.6);
  } else if(sc==7){ // su altı kostikleri + huzme
    vec2 c=p*6.; float k=0.; for(int i=0;i<3;i++){ float fi=float(i); c+=vec2(sin(T*.3+fi+c.y*.7),cos(T*.25+fi*1.3+c.x*.6))*.35; k+=1./(1.+20.*abs(sin(c.x)+sin(c.y))); }
    col+=vec3(.35,.85,.9)*pow(k/3.,2.)*.45*smoothstep(.0,.9,q.y); col+=vec3(.4,.8,.9)*pow(max(0.,sin(p.x*7.+T*.1)),10.)*smoothstep(.3,1.,q.y)*.15;
  } else if(sc==8){ // şömine: sıcak titreşim
    float fl=fbm(vec2(p.x*3.,p.y*6.-T*1.2)); col+=vec3(1.,.5,.15)*pow(fl,3.)*smoothstep(.55,.12,q.y)*smoothstep(.2,.45,q.x)*smoothstep(.8,.55,q.x)*.6; col+=vec3(1.,.55,.2)*.05*(.8+.2*sin(T*6.+fl*6.));
  } else if(sc==9){ // şehir: bokeh ışıkları
    for(int i=0;i<18;i++){ float fi=float(i); vec2 c=vec2(h21(vec2(fi,1.))*1.78, .05+h21(vec2(fi,2.))*.45); float r=.025+.04*h21(vec2(fi,3.)); float d=length(p-c); float b=smoothstep(r,r*.7,d)*(.25+.15*sin(T*.5+fi)); col+=mix(vec3(1.,.7,.4),vec3(.6,.7,1.),h21(vec2(fi,4.)))*b; }
    col+=vec3(.5,.45,.65)*pow(fbm(vec2(p.x*2.+T*.02,p.y*3.)),3.)*.35;
  } else if(sc==10){ // fenerler: sıcak pus
    col+=vec3(1.,.65,.3)*pow(fbm(vec2(p.x*2.,p.y*2.-T*.04)),3.)*.35*smoothstep(1.,.2,q.y); col+=vec3(1.)*stars(p,80.,1.)*smoothstep(.6,.9,q.y)*.7;
  }
  col*= (0.75+0.25*m);
  gl_FragColor=vec4(col,1.);
}`;

export class Cinematic {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = 640; this.canvas.height = 360;
    this.ok = false;
    try {
      const gl = this.canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
      if (!gl) return;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.gl = gl; this.u = { t: gl.getUniformLocation(pr, 't'), sc: gl.getUniformLocation(pr, 'sc'), motion: gl.getUniformLocation(pr, 'motion') };
      this.ok = true;
    } catch (e) { console.warn('Sinematik katman kapalı:', e); this.ok = false; }
    this.lastT = -1;
  }
  overlay(g, id, t, o) {
    if (!this.ok || !(id in SCENE_IDS)) return;
    const gl = this.gl;
    if (Math.abs(t - this.lastT) > 1 / 40 || this.lastId !== id) {
      gl.viewport(0, 0, 640, 360); gl.uniform1f(this.u.t, t); gl.uniform1i(this.u.sc, SCENE_IDS[id]); gl.uniform1f(this.u.motion, (o?.motion ?? 45) / 100);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.lastT = t; this.lastId = id;
    }
    g.save(); g.globalCompositeOperation = 'screen'; g.imageSmoothingQuality = 'high';
    g.drawImage(this.canvas, 0, 0, 1280, 720); g.restore();
  }
}
