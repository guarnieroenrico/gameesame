/* L'isola – scena di base per il gioco di maturità: isola con spiaggia, mare, palme, rocce, erba.
   Tutte le texture sono generate nel codice (nessun file da caricare). Gancio per il gioco: window.ISOLA */
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const $ = s => document.querySelector(s), QS = new URLSearchParams(location.search);
const LOW = QS.has('low') || /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = mul(2026), smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/* ---------- rumore (per la forma dell'isola) e rumore periodico (per le texture) ---------- */
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
const fbm = (x, y, o = 5) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; a *= .5; } return s; };
function noiseTile(N, seed) { const r = mul(seed), v = new Float32Array(N * N).map(() => r());
  return (x, y) => { x *= N; y *= N; const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy),
    a = v[(yi % N) * N + xi % N], b = v[(yi % N) * N + (xi + 1) % N], c = v[((yi + 1) % N) * N + xi % N], d = v[((yi + 1) % N) * N + (xi + 1) % N]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }; }

/* ---------- forma dell'isola: y = 0 è il livello del mare ---------- */
const R_ISLE = 150, SIZE = 520;   // R_ISLE = raggio dell'isola (m), SIZE = lato del terreno (m)
function baseH(x, z) {
  const shore = 1 - Math.hypot(x, z) / R_ISLE + (fbm(x * .012 + 5, z * .012 + 9, 4) - .5) * .55;   // > 0 = terra
  if (shore <= 0) return Math.max(-10, -Math.pow(-shore, .8) * 14);                                   // fondale che scende piano
  const beach = smooth(0, .16, shore), w = smooth(.14, .55, shore);
  const v = (fbm(x * .018 + 3, z * .018 + 7, 5) - .38) * 34 + Math.pow(1 - Math.abs(2 * fbm(x * .03 + 9, z * .03 + 2, 4) - 1), 2) * 10 + (fbm(x * .09, z * .09, 3) - .5) * 2.4 + shore * 5;   // colline, creste, pianure e conche
  return beach * 1.3 + w * (v > 0 ? v : v * .15) + (fbm(x * .15, z * .15, 3) - .5) * .25 * beach + (fbm(x * .2 + 11, z * .2 + 5, 2) - .5) * .35 * smooth(.05, .3, shore);
}
/* punto di risveglio, portale (lontano, in un punto poco inclinato) e sentiero che li collega */
const SP = (() => { const a = 1.1; for (let r = R_ISLE * 1.3; r > 0; r -= .5) if (baseH(Math.cos(a) * r, Math.sin(a) * r) > .5) return { x: Math.cos(a) * r, z: Math.sin(a) * r, a }; return { x: 0, z: 0, a }; })();
const a2 = SP.a + Math.PI + .35, slope = (x, z) => Math.max(Math.abs(baseH(x + 3, z) - baseH(x - 3, z)), Math.abs(baseH(x, z + 3) - baseH(x, z - 3))) / 6;
let PX = 0, PZ = 0, PY = 0, okP = false;
for (const o of [0, .25, -.25, .5, -.5, .75, -.75]) for (let r = 95; r > 15 && !okP; r -= 2) { const x = Math.cos(a2 + o) * r, z = Math.sin(a2 + o) * r, h = baseH(x, z); if (h > 1.8 && h < 8 && slope(x, z) < .1) { PX = x; PZ = z; PY = h; okP = true; } }
if (!okP) { PX = Math.cos(a2) * 60; PZ = Math.sin(a2) * 60; PY = baseH(PX, PZ); }
const PATH = []; { const dx = PX - SP.x, dz = PZ - SP.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
  for (let i = 0; i <= 48; i++) { const s = i / 48, k = Math.sin(s * Math.PI), lat = (Math.sin(s * 7.2 + .7) * 11 + (fbm(s * 5, 3, 3) - .5) * 8) * k; PATH.push([SP.x + dx * s + nx * lat, SP.z + dz * s + nz * lat]); } }
function pathDist(x, z) { let m = 1e9; for (let i = 0; i < 48; i++) { const [ax, az] = PATH[i], [qx, qz] = PATH[i + 1], vx = qx - ax, vz = qz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))), d = Math.hypot(x - ax - vx * t, z - az - vz * t); if (d < m) m = d; } return m; }
function height(x, z) { let h = baseH(x, z); const dp = Math.hypot(x - PX, z - PZ); if (dp < 20) h += (PY - h) * (1 - smooth(8, 20, dp));   // piazzale piatto attorno al portale
  if (h > .3) { const pd = pathDist(x, z); if (pd < 3) h -= (1 - smooth(1.2, 3, pd)) * .12; } return h; }

/* ---------- renderer, scena, luci ---------- */
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; document.body.prepend(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, .1, 3000);
const SUN = new T.Vector3(.2, .38, .9).normalize(), HOR = new T.Color().setRGB(.012, .026, .07);   // colori in lineare
scene.fog = new T.FogExp2(HOR, .0016);
const sun = new T.DirectionalLight(0x9db8ff, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
scene.add(new T.HemisphereLight(0x233866, 0x1c1a22, .85));

/* ---------- cielo di giorno: gradiente, sole, nuvole ---------- */
const sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { t: { value: 0 }, sunDir: { value: SUN } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float t; uniform vec3 sunDir; varying vec3 vD;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float hs3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
float stars(vec3 d,float sc,float th){ vec3 p=d*sc,i=floor(p),f=fract(p)-.5; float h=hs3(i); vec3 j=(vec3(hs3(i+1.),hs3(i+2.),hs3(i+3.))-.5)*.6;
 return step(th,h)*pow(fract(h*91.7),2.)*(.75+.25*sin(t*(2.+h*5.)+h*80.))*smoothstep(.3,0.,length(f-j)); }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
 vec3 c=mix(vec3(.012,.026,.07),vec3(.0015,.004,.016),pow(y,.5));
 float mw=exp(-pow(dot(d,normalize(vec3(.6,.55,-.58)))*3.2,2.)); c+=vec3(.035,.042,.065)*mw*(.35+fb(vec2(d.x*6.+d.z*4.,d.y*6.+d.z*3.))*1.3);
 c+=vec3(.85,.9,1.)*(stars(d,170.,.93)*1.6+stars(d,80.,.965)*3.2)*smoothstep(.0,.25,d.y)*(1.+mw*1.5);
 float s=max(dot(d,sunDir),0.), disc=smoothstep(.99955,.9997,s);
 c+=vec3(.95,.95,.88)*disc*(.75+.25*fb(d.xy*70.+d.z*30.))*1.6+vec3(.5,.6,.9)*(pow(s,120.)*.18+pow(s,12.)*.04);
 c=mix(c,vec3(.012,.026,.07),smoothstep(.0,-.08,d.y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

/* ---------- sabbia: colore + rilievo (increspature del vento + grani), senza giunzioni ---------- */
function makeSand() {
  const S = 512, n1 = noiseTile(6, 1), n2 = noiseTile(24, 2), n3 = noiseTile(96, 3), n4 = noiseTile(256, 4), H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, w = n1(u, v) * .5;
    H[y * S + x] = Math.pow(.5 + .5 * Math.sin(6.2832 * (10 * u + 4 * v + w * 3)), 1.6) * .22 + n2(u, v) * .2 + n3(u, v) * .25 + n4(u, v) * .33; }
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, col = mk(), nor = mk(), cg = col.getContext('2d'), ng = nor.getContext('2d'), ci = cg.createImageData(S, S), ni = ng.createImageData(S, S);
  const h = (x, y) => H[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), k = 2.2, l = Math.hypot(dx * k, dy * k, 1);
    ni.data[i] = (-dx * k / l * .5 + .5) * 255; ni.data[i + 1] = (dy * k / l * .5 + .5) * 255; ni.data[i + 2] = (1 / l * .5 + .5) * 255; ni.data[i + 3] = 255;
    const g = Math.min(255, 255 * (.62 + .55 * H[y * S + x] + (R() - .5) * .22)); ci.data[i] = g * .98; ci.data[i + 1] = g * .86; ci.data[i + 2] = g * .66; ci.data[i + 3] = 255; }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0);
  const t = (c, s) => { const x = new T.CanvasTexture(c); x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(SIZE / 3, SIZE / 3); x.anisotropy = LOW ? 2 : 8; if (s) x.colorSpace = T.SRGBColorSpace; return x; };
  return { map: t(col, true), normalMap: t(nor, false) };
}

/* ---------- terreno: sabbia asciutta, sabbia bagnata vicino all'acqua, erba nell'interno, roccia sui pendii ---------- */
const sand = makeSand(), SEG = LOW ? 200 : 340, tg = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
{ const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); tg.computeVertexNormals();
  const nr = tg.attributes.normal, sp = new Float32Array(p.count * 4), E = (s, i, k) => s.map((v, j) => j === i ? v + (1 - v) * k : v * (1 - k));   // pesi per vertice: [sabbia, erba, roccia, terra]
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = p.getY(i), v = fbm(x * .05, z * .05, 3) - .5; let s = [1, 0, 0, 0];
    s = E(s, 1, smooth(1.4, 3, h + v * 4));                                                          // erba nell'entroterra
    s = E(s, 3, smooth(.62, .8, fbm(x * .04 + 30, z * .04, 3)) * smooth(2, 4, h) * .7);               // chiazze di terra
    s = E(s, 2, Math.max(smooth(.15, .3, 1 - nr.getY(i)) * smooth(.2, 1.2, h), smooth(22, 31, h) * .55));   // roccia su pendii e cime
    if (h > .3) s = E(s, 3, (1 - smooth(1, 2.4, pathDist(x, z))) * .95);                              // sentiero
    s = E(s, 2, 1 - smooth(6.5, 9, Math.hypot(x - PX, z - PZ)));                                      // pietra attorno al portale
    sp.set(s, i * 4); }
  tg.setAttribute('splat', new T.BufferAttribute(sp, 4)); }
function tileTex(S, f) { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = f(x / S, y / S), i = (y * S + x) * 4; im.data[i] = q[0]; im.data[i + 1] = q[1]; im.data[i + 2] = q[2]; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = LOW ? 2 : 8; return t; }
const TS = LOW ? 256 : 512, N8 = noiseTile(8, 11), N32 = noiseTile(32, 12), N128 = noiseTile(128, 13), N256 = noiseTile(256, 14), cl255 = a => Math.max(0, Math.min(255, a)), lerp = (a, b, k) => a + (b - a) * k;
const gTex = tileTex(TS, (u, v) => { const a = N8(u, v), b = N32(u, v), c = N128(u, v), d = N256(u, v), l = .6 + .55 * c + .3 * d, dry = smooth(.6, .85, a) * .6;
  return [cl255(lerp(lerp(60, 118, b), 142, dry) * l), cl255(lerp(lerp(92, 148, b), 136, dry) * l), cl255(lerp(lerp(34, 54, b), 72, dry) * l)]; });
const rTex = tileTex(TS, (u, v) => { const a = N8(u, v), b = N32(u, v), c = N128(u, v), d = N256(u, v), r1 = 1 - Math.abs(2 * b - 1), r2 = 1 - Math.abs(2 * c - 1), crack = smooth(.93, 1, r1) * .5 + smooth(.94, 1, r2) * .3, l = (.5 + .4 * b + .25 * c + .2 * d) * (1 - crack) * 255 * .72;
  return [cl255(l * lerp(1, .9, a)), cl255(l * .95), cl255(l * lerp(.88, 1, a))]; });
const dTex = tileTex(TS, (u, v) => { const b = N32(u, v), c = N128(u, v), d = N256(u, v), peb = d > .93 ? .35 : 0, l = .55 + .4 * c + .3 * d + peb;
  return [cl255(lerp(104, 124, b) * l), cl255(lerp(78, 92, b) * l), cl255(lerp(48, 58, b) * l)]; });
const tmat = new T.MeshStandardMaterial({ map: sand.map, normalMap: sand.normalMap, normalScale: new T.Vector2(1.3, 1.3), roughness: 1 });
tmat.onBeforeCompile = sh => { sh.uniforms.gT = { value: gTex }; sh.uniforms.rT = { value: rTex }; sh.uniforms.dT = { value: dTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 splat; varying vec4 vSplat; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat; vWP = (modelMatrix * vec4(position, 1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D gT, rT, dT; varying vec4 vSplat; varying vec3 vWP;
vec3 tx(sampler2D t, vec2 p, float sc){ vec3 a = texture2D(t, p / sc).rgb, b = texture2D(t, p / (sc * 5.3) + .37).rgb; return a * (.55 + .9 * dot(b, vec3(.333))); }`)
  .replace('#include <map_fragment>', `vec2 wq = vWP.xz; float dn = texture2D(rT, wq * .06).g;
vec4 w = vSplat * vec4(.8 + .4 * dn, .8 + .4 * (1. - dn), .8 + .4 * dn, .8 + .4 * (1. - dn)); w = pow(w, vec4(1.6)); w /= (w.x + w.y + w.z + w.w + 1e-4);
vec3 cs = texture2D(map, vMapUv).rgb * (.6 + .8 * texture2D(map, vMapUv * .19 + .3).r);
cs *= mix(1., .4, 1. - smoothstep(.1, .6, vWP.y)) * mix(.55, 1., smoothstep(-1.6, 0., vWP.y));
diffuseColor.rgb *= cs * w.x + tx(gT, wq, 2.8) * w.y + tx(rT, wq, 4.5) * w.z + tx(dT, wq, 2.2) * w.w;`)
  .replace('#include <normal_fragment_maps>', `vec3 geoN = normal;
#include <normal_fragment_maps>
normal = normalize(mix(geoN, normal, clamp(w.x + w.z * .6 + w.w * .5 + w.y * .2, 0., 1.)));`); };
const terrain = new T.Mesh(tg, tmat); terrain.receiveShadow = true; scene.add(terrain);

/* ---------- mare: onde, trasparenza (si vede il fondale), turchese vicino a riva, schiuma che sale e scende sulla sabbia ---------- */
const HN = 384, hd = new Uint16Array(HN * HN);   // mappa delle altezze: serve al mare per sapere quanto è profondo
for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hd[j * HN + i] = T.DataUtils.toHalfFloat((height(((i + .5) / HN - .5) * SIZE, ((j + .5) / HN - .5) * SIZE) + 10) / 20);
const hm = new T.DataTexture(hd, HN, HN, T.RedFormat, T.HalfFloatType); hm.minFilter = hm.magFilter = T.LinearFilter; hm.needsUpdate = true;
const WAVES = 'float wv(vec2 p,float t){return .18*sin(dot(vec2(.12,.05),p)+1.13*t)+.12*sin(dot(vec2(-.07,.11),p)+t);}';
const waterMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, hm: { value: hm }, sunDir: { value: SUN }, size: { value: SIZE } }]),
  vertexShader: `uniform float t; varying vec3 wp; ${WAVES}
#include <fog_pars_vertex>
void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y+=wv(w.xz,t); wp=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `#include <common>
uniform float t,size; uniform sampler2D hm; uniform vec3 sunDir; varying vec3 wp;
#include <fog_pars_fragment>
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
vec3 skyc(vec3 d){float y=clamp(d.y,0.,1.);vec3 c=mix(vec3(.012,.026,.07),vec3(.0015,.004,.016),pow(y,.5));float s=max(dot(d,sunDir),0.);return c+vec3(.9,.95,1.)*(pow(s,1200.)*40.+pow(s,200.)*1.5)+vec3(.5,.6,.9)*pow(s,12.)*.04;}
void main(){ vec2 p=wp.xz, uv=p/size+.5;
 float g=(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)?texture2D(hm,uv).r*20.-10.:-10., depth=-g;
 vec2 gr=.18*cos(dot(vec2(.12,.05),p)+1.13*t)*vec2(.12,.05)+.12*cos(dot(vec2(-.07,.11),p)+t)*vec2(-.07,.11);
 vec2 q=p*.9+vec2(t*.3,t*.1); float r=ns(q); gr+=vec2(ns(q+vec2(.07,0.))-r,ns(q+vec2(0.,.07))-r)/.07*.06;
 q=p*3.1-vec2(t*.4,0.); r=ns(q); gr+=vec2(ns(q+vec2(.07,0.))-r,ns(q+vec2(0.,.07))-r)/.07*.025;
 vec3 N=normalize(vec3(-gr.x,1.,-gr.y)), V=normalize(cameraPosition-wp), Rf=reflect(-V,N); Rf.y=abs(Rf.y);
 float F=.02+.98*pow(1.-max(dot(N,V),0.),5.), k=1.-exp(-max(depth,0.)*.45);
 vec3 col=mix(mix(vec3(.004,.05,.055),vec3(.0006,.004,.014),k),skyc(Rf),F);
 float d2=depth-(.2*sin(t*.8-g*2.5)+.22), lace=ns(p*1.7+vec2(t*.1,0.))*.55+ns(p*6.-t*.15)*.45;
 float foam=clamp(smoothstep(.45,0.,d2)*smoothstep(.22,.7,lace+.28)+smoothstep(.07,0.,abs(d2))*.7,0.,1.)*step(-.05,depth);
 col=mix(col,vec3(.2,.24,.3),foam*.6);
 float a=max(mix(.28,.96,1.-exp(-max(depth,0.)*.9)),foam*.9)*smoothstep(-.12,.06,depth);
 gl_FragColor=vec4(col,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` });
const wg = new T.PlaneGeometry(2600, 2600, 260, 260); wg.rotateX(-Math.PI / 2); const water = new T.Mesh(wg, waterMat); water.renderOrder = 1; water.frustumCulled = false; scene.add(water);

/* ---------- texture di palme, rocce, erba (disegnate al volo) ---------- */
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = LOW ? 2 : 4; return t; };
const frondTex = cv(512, 160, g => { g.lineCap = 'round';
  for (let i = 0; i < 92; i++) { const x = 8 + i * 5.45, L = 66 * Math.pow(Math.sin(Math.PI * (.08 + .92 * i / 91)), .65) + 8;
    for (const s of [-1, 1]) { g.strokeStyle = `hsl(${86 + R() * 26},${46 + R() * 18}%,${30 + R() * 22}%)`; g.lineWidth = 3.4 - i / 91 * 1.8; g.beginPath(); g.moveTo(x, 80); g.quadraticCurveTo(x + L * .1, 80 + s * L * .55, x + L * .5, 80 + s * L); g.stroke(); } }
  g.strokeStyle = '#59652c'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(0, 80); g.lineTo(508, 80); g.stroke(); });
const barkTex = cv(128, 256, (g, w, h) => { g.fillStyle = '#6e5f4c'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(30,22,14,.55)'; g.fillRect(0, y, w, 5); g.fillStyle = 'rgba(190,170,140,.18)'; g.fillRect(0, y + 8, w, 6); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() > .5 ? 255 : 0},${R() > .5 ? 235 : 0},${R() > .5 ? 200 : 0},.07)`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 5); } });
const rockTex = cv(256, 256, (g, w, h) => { g.fillStyle = '#85796c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) { const k = R(); g.fillStyle = `rgba(${k > .5 ? 255 : 20},${k > .5 ? 250 : 18},${k > .5 ? 240 : 14},${.04 + R() * .08})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 9, 0, 6.283); g.fill(); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(25,20,15,.25)'; g.lineWidth = 1 + R() * 2; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + R() * 60 - 30, y + R() * 60 - 30); g.stroke(); } });
const grassTex = cv(128, 128, g => { for (let i = 0; i < 46; i++) { const x = 64 + (R() - .5) * 100, hh = 50 + R() * 70, b = (R() - .5) * 34; g.strokeStyle = `hsl(${78 + R() * 40},${50 + R() * 20}%,${22 + R() * 26}%)`; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * .3, 128 - hh * .5, x + b, 128 - hh); g.stroke(); } });
grassTex.wrapS = grassTex.wrapT = T.ClampToEdgeWrapping;

/* ---------- punti a caso sull'isola (altezza tra hmin e hmax) ---------- */
const COL = [];   // cerchi di collisione: alberi, rocce, oggetti di scena
function pick(hmin, hmax, tries = 80) { for (let k = 0; k < tries; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * R_ISLE * 1.25, x = Math.cos(a) * r, z = Math.sin(a) * r, h = height(x, z); if (h >= hmin && h <= hmax && pathDist(x, z) > 2.6 && Math.hypot(x - PX, z - PZ) > 10) return [x, z, h]; } return null; }

/* ---------- palme: tronco curvo con anelli + ciuffo di fronde ---------- */
const frondBase = (() => { const g = new T.PlaneGeometry(5.4, 3.1, 14, 1); g.rotateX(-Math.PI / 2); g.translate(2.7, 0, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -Math.pow(p.getX(i) / 5.4, 2) * 1.7 - Math.abs(p.getZ(i)) * .42); g.computeVertexNormals(); return g; })();
const barkMat = new T.MeshStandardMaterial({ map: barkTex, roughness: .95 }), frondMat = new T.MeshStandardMaterial({ map: frondTex, alphaTest: .45, side: T.DoubleSide, roughness: .7, emissive: 0x1d3a12 });
const frondDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: frondTex, alphaTest: .45 });   // l'ombra delle fronde segue la forma delle foglie
const nPalms = LOW ? 28 : 70;
for (let n = 0; n < nPalms; n++) { const s = pick(1.1, 9); if (!s) continue; const [x, z, gy] = s, h = 5.5 + R() * 4, lean = (R() * .18 + .05) * h, ld = Math.atan2(z, x) + (R() - .5) * 1.2;   // si piegano verso il mare
  const tr = new T.CylinderGeometry(.15, .26, h, 8, 10, true); tr.translate(0, h / 2, 0); const tp = tr.attributes.position, uv = tr.attributes.uv;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) / h; tp.setX(i, tp.getX(i) + Math.cos(ld) * lean * y * y); tp.setZ(i, tp.getZ(i) + Math.sin(ld) * lean * y * y); uv.setY(i, uv.getY(i) * h / 3); } tr.computeVertexNormals();
  const top = new T.Vector3(Math.cos(ld) * lean, h, Math.sin(ld) * lean), nf = LOW ? 9 : 14, fr = [];
  for (let k = 0; k < nf; k++) { const f = frondBase.clone(), sc = .9 + R() * .4; f.applyMatrix4(new T.Matrix4().compose(top, new T.Quaternion().setFromEuler(new T.Euler((R() - .5) * .5, k / nf * 6.283 + R() * .5, k % 3 ? .3 + R() * .55 : -.15 + R() * .2, 'YZX')), new T.Vector3(sc, sc, sc))); fr.push(f); }
  const tm = new T.Mesh(tr, barkMat), fm = new T.Mesh(mergeGeometries(fr), frondMat); fm.customDepthMaterial = frondDepth;
  COL.push({ x, z, r: .42 }); for (const m of [tm, fm]) { m.position.set(x, gy - .1, z); m.castShadow = m.receiveShadow = true; scene.add(m); } }

/* ---------- rocce: sfere deformate dal rumore, mezze affondate nella sabbia o nell'acqua ---------- */
const rockMat = new T.MeshStandardMaterial({ map: rockTex, roughness: .95 }), vv = new T.Vector3();
function makeRock(seed) { const g = mergeVertices(new T.IcosahedronGeometry(1, 4)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { vv.fromBufferAttribute(p, i); const r = .65 + fbm(vv.x * 1.4 + seed, vv.z * 1.4 + vv.y * 1.1) * .8; vv.multiplyScalar(r); vv.y *= .72; p.setXYZ(i, vv.x, vv.y, vv.z); } g.computeVertexNormals(); return g; }
for (let n = 0; n < (LOW ? 50 : 120); n++) { const big = n < 8, mid = n >= 8 && n < 28, s = pick(big ? -2.2 : mid ? 3 : -.8, big ? .4 : mid ? 16 : 14); if (!s) continue; const sc = big ? 1.8 + R() * 1.8 : mid ? 1 + R() * 1.6 : .25 + R() * R() * 1.4;
  const m = new T.Mesh(makeRock(R() * 90), rockMat); m.scale.set(sc * (.8 + R() * .5), sc, sc * (.8 + R() * .5)); m.position.set(s[0], s[2] - sc * .25, s[1]); m.rotation.y = R() * 6.283; if (sc > .5 && s[2] > -.3) COL.push({ x: s[0], z: s[1], r: sc * .85 }); m.castShadow = m.receiveShadow = true; scene.add(m); }

/* ---------- erba: ciuffi a croce (instancing) nell'entroterra ---------- */
{ const q = new T.PlaneGeometry(1.1, .8); q.translate(0, .4, 0); const q2 = q.clone(); q2.rotateY(Math.PI / 2); const GN = LOW ? 2200 : 7000;
  const gm = new T.InstancedMesh(mergeGeometries([q, q2]), new T.MeshStandardMaterial({ map: grassTex, alphaTest: .5, side: T.DoubleSide, roughness: 1 }), GN), M = new T.Matrix4(), col = new T.Color(); let c = 0;
  for (; c < GN;) { const s = pick(1.6, 12); if (!s) break; const sc = .7 + R() * .9; M.compose(new T.Vector3(s[0], s[2], s[1]), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), R() * 6.283), new T.Vector3(sc, sc * (.8 + R() * .6), sc));
    gm.setMatrixAt(c, M); gm.setColorAt(c, col.setHSL(.2 + R() * .07, .35, .28 + R() * .2)); c++; }
  gm.count = c; gm.receiveShadow = true; scene.add(gm); }

/* ---------- giocatore: cammina sull'isola, può entrare in acqua fino alla vita ---------- */
const P = { x: 0, z: 0, yaw: 0, pitch: -.05, eye: 2.4, ph: 0, y: 0, vx: 0, vz: 0, vy: 0, gnd: true, coy: 0, jbuf: 0, dip: 0 };
P.x = SP.x; P.z = SP.z; P.y = height(P.x, P.z); P.yaw = Math.atan2(-Math.cos(SP.a), -Math.sin(SP.a));
const intro = { on: false, t: 0 }, ui = { open: false }, keys = new Set(), joy = { x: 0, y: 0 }; let drag = null;
addEventListener('keydown', e => { const ae = document.activeElement; if (started && ae && ae !== document.body && ae.blur) ae.blur();   // i pulsanti non devono restare 'premibili' con Spazio/Invio
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (started && e.code === 'Enter')) e.preventDefault(); keys.add(e.code); if (intro.on && (e.code === 'Space' || e.code === 'Escape')) intro.t = Math.max(intro.t, 10.4); if (e.code === 'Space' && !e.repeat && !intro.on && !ui.open) P.jbuf = .14; }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); drag = null; }); document.addEventListener('visibilitychange', () => { keys.clear(); drag = null; });
addEventListener('pointerdown', e => { if (!intro.on && !ui.open && !e.target.closest('#joy, #panel, #end, #start')) drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!drag) return; P.yaw -= (e.clientX - drag.x) * .004; P.pitch = Math.min(1.2, Math.max(-1.2, P.pitch - (e.clientY - drag.y) * .004)); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => drag = null); addEventListener('pointercancel', () => drag = null);
{ const el = $('#joy'), kn = el.firstElementChild, set = e => { const b = el.getBoundingClientRect(); let dx = e.clientX - b.left - 55, dy = e.clientY - b.top - 55; const l = Math.hypot(dx, dy), m = 45; if (l > m) { dx *= m / l; dy *= m / l; } joy.x = dx / m; joy.y = dy / m; kn.style.transform = `translate(${dx}px,${dy}px)`; };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); set(e); }); el.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') set(e); });
  const end = () => { joy.x = joy.y = 0; kn.style.transform = ''; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = innerHeight > innerWidth ? 74 : 60; camera.updateProjectionMatrix(); }); dispatchEvent(new Event('resize'));

/* ---------- suoni: onde, vento e grilli generati dal browser (nessun file audio) ---------- */
function startAudio() { if (ISOLA.audio) return; const A = new (window.AudioContext || window.webkitAudioContext)(), M = A.createGain(); M.gain.value = 0; M.connect(A.destination); M.gain.linearRampToValueAtTime(.9, A.currentTime + 5);
  const nb = A.createBuffer(1, A.sampleRate * 4, A.sampleRate), d = nb.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; }
  const layer = (type, f, q, vol, lf, depth, out = M) => { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = A.createGain(); g.gain.value = vol;
    const o = A.createOscillator(), og = A.createGain(); o.frequency.value = lf; og.gain.value = depth; o.connect(og); og.connect(g.gain); s.connect(fl); fl.connect(g); g.connect(out); s.start(); o.start(); };
  layer('lowpass', 650, .7, .26, .11, .18); layer('lowpass', 1400, .5, .08, .17, .07); layer('bandpass', 420, .8, .1, .06, .07);   // onde che vanno e vengono, vento
  const c = A.createOscillator(), cg = A.createGain(), cl = A.createOscillator(), cm = A.createGain(); c.frequency.value = 4300; cg.gain.value = .004; cl.type = 'square'; cl.frequency.value = 14; cm.gain.value = .004; cl.connect(cm); cm.connect(cg.gain); c.connect(cg); cg.connect(M); c.start(); cl.start();   // grilli
  const ho = A.createOscillator(), hf = A.createBiquadFilter(), hg = A.createGain(); ho.type = 'sawtooth'; ho.frequency.value = 55; hf.type = 'lowpass'; hf.frequency.value = 220; hg.gain.value = 0; ho.connect(hf); hf.connect(hg); hg.connect(M); ho.start(); A.hum = hg;   // ronzio del portale
  A.M = M; const H = A.createGain(); H.gain.value = 0; H.connect(A.destination); A.H = H;   // strato sonoro dell'Inferno: bordone grave, vento, rombo
  [[41, 'sawtooth', .13], [43.4, 'sawtooth', .13], [82.5, 'sine', .18]].forEach(([f, ty, v]) => { const o = A.createOscillator(), fl = A.createBiquadFilter(), g = A.createGain(); o.type = ty; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 160; g.gain.value = v; o.connect(fl); fl.connect(g); g.connect(H); o.start(); });
  layer('bandpass', 300, .6, .3, .05, .2, H); layer('lowpass', 90, .7, .45, .07, .3, H);
  ISOLA.audio = A; }
/* ---------- risveglio: occhi che si aprono, sguardo alle stelle, poi ci si alza ---------- */
const $l1 = $('#l1'), $l2 = $('#l2'), $sub = $('#sub'), LINES = [[1.8, 'Silenzio…'], [4.2, 'Dove… sono?'], [7.6, 'Non ricordo come sono arrivato qui.']];
function runIntro(dt, want) { intro.t += dt; const u = intro.t, e = (a, b) => smooth(a, b, u);
  const o = u < .8 ? 0 : u < 2.2 ? .35 * e(.8, 2.2) : u < 3 ? .35 - .3 * e(2.2, 3) : .05 + .95 * e(3, 5.5);   // palpebre: si socchiudono, si richiudono, poi si aprono
  $l1.style.height = $l2.style.height = (1 - o) * 50 + '%';
  P.pitch = 1.1 - 1.15 * e(5, 8.5); P.yaw = P.yaw0 + .9 * (1 - e(4.5, 8)); const lie = height(P.x, P.z) + .3; P.eye = lie + (want - lie) * e(7, 10.5);   // da sdraiato gli occhi stanno 30 cm sopra la sabbia
  let tx = ''; for (const [t0, s] of LINES) if (u >= t0 && u < t0 + 2.6) tx = s; if ($sub.textContent !== tx) $sub.textContent = tx;
  if (u > 10.8) { intro.on = false; document.body.classList.add('play'); $l1.remove(); $l2.remove(); $sub.textContent = ''; } }
let started = false;
$('#go').addEventListener('click', e => { if (started) return; started = true; e.target.blur(); const st = $('#start'); st.inert = true; setTimeout(() => st.remove(), 3000); document.body.classList.add('go'); P.yaw0 = P.yaw; P.pitch = 1.1; intro.on = true; intro.t = 0; startAudio(); });
/* ---------- il portale: lontano dalla spiaggia, nell'entroterra; si accende quando ti avvicini ---------- */
const spawn = SP;
const portal = new T.Group(); portal.position.set(PX, PY, PZ); portal.rotation.y = Math.atan2(spawn.x - PX, spawn.z - PZ); scene.add(portal);
const stone = new T.MeshStandardMaterial({ map: rockTex, color: 0x9a9fb0, roughness: .9 }), runeMat = new T.MeshStandardMaterial({ color: 0x221a40, emissive: 0x8f7bff, emissiveIntensity: .2 });
const PR = 3.1, CY = PR + .3, pbase = new T.Mesh(new T.CylinderGeometry(6, 6.6, .4, 28), stone); pbase.position.y = -.14; const ring = new T.Mesh(new T.TorusGeometry(PR, .4, 16, 56), stone); ring.position.y = CY; portal.add(pbase, ring); for (const k of [-1, 1]) COL.push({ x: PX + Math.cos(portal.rotation.y) * PR * k, z: PZ - Math.sin(portal.rotation.y) * PR * k, r: .5 });
for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = new T.Mesh(new T.BoxGeometry(.5, .12, .25), runeMat); r.position.set(Math.cos(a) * PR, CY + Math.sin(a) * PR, .42); r.rotation.z = a; portal.add(r); }
const GLSL_N = 'float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';
const FIN = '#include <tonemapping_fragment>\n#include <colorspace_fragment>', addMat = (vs, fs) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, uniforms: { t: { value: 0 }, act: { value: 0 } }, vertexShader: vs, fragmentShader: fs });
const swirl = new T.Mesh(new T.CircleGeometry(PR - .4, 48), addMat('varying vec2 v; void main(){ v=position.xy/2.7; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  `uniform float t,act; varying vec2 v; ${GLSL_N}
void main(){ float r=length(v), a=atan(v.y,v.x), sw=sin(a*4.+r*12.-t*2.2+ns(v*3.+t*.2)*4.)*.5+.5, s2=sin(a*7.-r*20.+t*3.)*.5+.5;
 vec3 c=mix(vec3(.25,.12,.8),vec3(.35,.8,1.),sw*(1.-r*.6))+vec3(1.)*pow(1.-r,3.)*1.6; c*=.55+.45*s2; float e=smoothstep(1.,.85,r);
 gl_FragColor=vec4(c,e*act*(.55+.45*sw)+e*.05);
${FIN}
}`)); swirl.position.y = CY; portal.add(swirl);
const beam = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 140, 16, 1, true), addMat('varying float vy; void main(){ vy=(position.y+70.)/140.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  `uniform float act; varying float vy; void main(){ float a=pow(1.-vy,1.5)*(.3+act*.5)*smoothstep(.02,.14,vy); gl_FragColor=vec4(vec3(.5,.45,1.)*a,a);
${FIN}
}`)); beam.position.y = CY + 70; portal.add(beam);   // colonna di luce: si vede da lontano
const pLight = new T.PointLight(0x8a7cff, 0, 60, 1.5); pLight.position.set(0, CY, 1.5); portal.add(pLight);
const PN = 150, pPos = new Float32Array(PN * 3), pSeed = Array.from({ length: PN }, () => [R() * 6.283, PR - .5 + R() * 1.0, .15 + R() * .5, R() * 2 - 1]);
const parts = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pPos, 3)), new T.PointsMaterial({ size: .13, color: 0xcfc6ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); parts.frustumCulled = false; parts.position.y = CY; portal.add(parts);
/* ---------- oggetti di scena: foto di classe e cose che anticipano la storia (E per esaminare) ---------- */
const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .8, ...o }), bx = (w, h, d, c, x, y, z, o) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y, z); return m; }, grp = (...a) => { const g = new T.Group(); g.add(...a); return g; };
const img = f => `<img src="foto/${f}" onerror="this.outerHTML='<div class=ph>Metti qui la tua foto:<br>foto/${f}</div>'">`, items = []; let near = null, found = 0, act = 0, ended = false;
function polaroid(url, label) { const pm = new T.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: .35, roughness: .6 }), set = tx => { tx.colorSpace = T.SRGBColorSpace; pm.map = pm.emissiveMap = tx; pm.needsUpdate = true; };
  set(cv(128, 128, (g, w, h) => { g.fillStyle = '#6b7488'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6dcec'; g.font = '15px Georgia'; g.textAlign = 'center'; g.fillText(label, 64, 62); g.fillText('(foto)', 64, 82); }));
  new T.TextureLoader().load(url, set, undefined, () => {}); const ph = new T.Mesh(new T.PlaneGeometry(.24, .24), pm); ph.rotation.x = -Math.PI / 2; ph.position.set(0, .016, -.02); const g = grp(bx(.3, .012, .36, 0xf2efe6, 0, .006, 0, { emissive: 0x555555 }), ph); g.userData.flat = true; return g; }
function addItem(x, z, mesh, title, html) { const y = height(x, z); mesh.position.set(x, y, z); mesh.rotation.y = R() * 6.283; mesh.traverse(m => { m.castShadow = true; }); scene.add(mesh); if (!mesh.userData.flat) COL.push({ x, z, r: .38 }); items.push({ x, z, title, html, seen: false }); }
const ddx = PX - spawn.x, ddz = PZ - spawn.z, dl = Math.hypot(ddx, ddz), at = (s, k) => { const f = s * 48, i = Math.min(47, Math.floor(f)), u = f - i, [ax, az] = PATH[i], [qx, qz] = PATH[i + 1], tx = qx - ax, tz = qz - az, l = Math.hypot(tx, tz); return [ax + tx * u - tz / l * k, az + tz * u + tx / l * k]; };   // punti lungo il sentiero
addItem(...at(.012, 2.2), polaroid('foto/classe1.jpg', 'La mia classe'), 'Foto di classe', `${img('classe1.jpg')}<p>Siete tutti lì, sorridenti, davanti all'ITIS Matese. Sul retro, a penna: «Non dimenticare da dove sei partito.»</p>`);
{ const bag = grp(bx(.42, .52, .2, 0x24407a, 0, .26, 0), bx(.34, .2, .06, 0x1a2f5c, 0, .2, .13), bx(.06, .5, .02, 0x111111, .15, .26, -.11), bx(.06, .5, .02, 0x111111, -.15, .26, -.11)); bag.rotation.z = .5;
  addItem(...at(.10, -3), bag, 'Lo zaino', `<p>Dentro: un quaderno di Informatica, un cavo USB e la <b>Divina Commedia</b> con un segnalibro al primo canto.</p><p><i>«Nel mezzo del cammin di nostra vita mi ritrovai per una selva oscura…»</i></p><p>Qualcuno ha sottolineato la parola <b>oscura</b>.</p>`); }
addItem(...at(.26, 3.5), grp(bx(.28, .05, .38, 0x5a3a1e, 0, .025, 0), bx(.24, .03, .34, 0xe8dcc0, .01, .06, 0)), 'Pagina di diario', `<p><i>«Giorno ?. Il portale non è uno solo. Ognuno porta in un universo diverso, e in ognuno c'è una porta per andare avanti. Il primo è buio e pieno di fuoco: un posto che conosco dai libri di scuola.»</i></p>`);
{ const scr = new T.Mesh(new T.PlaneGeometry(.5, .32), new T.MeshBasicMaterial({ map: cv(256, 160, (g, w, h) => { g.fillStyle = '#04101e'; g.fillRect(0, 0, w, h); g.fillStyle = '#5dffa8'; g.font = '13px monospace'; ["universi = [", "  'INFERNO',", "  '???', '???' ]", "", "while (vivo) {", "  portale.apri();", "  universo++; }"].forEach((t, i) => g.fillText(t, 10, 22 + i * 19)); }) })); scr.position.set(0, .22, -.2); scr.rotation.x = -.25;
  addItem(...at(.45, -2.5), grp(bx(.52, .03, .36, 0x2a2d35, 0, .02, 0), bx(.52, .34, .02, 0x2a2d35, 0, .2, -.2), scr), 'Un portatile ancora acceso', `<p>Sullo schermo, un programma in esecuzione: una lista di universi. Solo il primo è leggibile: <b>INFERNO</b>. Gli altri sono ancora «???».</p><p>Il ciclo non si ferma mai: <code>universo++</code>.</p>`); }
{ const b = grp(new T.Mesh(new T.CylinderGeometry(.06, .06, .3, 12), mat(0x9fd8c8, { transparent: true, opacity: .5, roughness: .1 })), bx(.03, .22, .03, 0xe8dcc0, 0, 0, 0)); b.children.forEach(c => c.rotation.z = Math.PI / 2); b.children[0].position.y = .06; b.children[1].position.y = .06;
  addItem(...at(.62, 3), b, 'Messaggio in bottiglia', `<p><i>«Se leggi questo, sei sveglio. Cerca una guida: un poeta ha già percorso quella strada e ti aspetta. Non fidarti di chi ha tre teste.»</i></p>`); }
addItem(...at(.8, -3), polaroid('foto/classe2.jpg', 'Il laboratorio'), 'Il laboratorio di informatica', `${img('classe2.jpg')}<p>Il laboratorio di informatica. Sulla lavagna, dietro, qualcuno ha scritto: <i>«Per ogni porta chiusa c'è un enigma.»</i></p>`);
{ const sg = cv(256, 96, (g, w, h) => { g.fillStyle = '#4a3320'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9c9a0'; g.font = 'bold 19px Georgia'; g.textAlign = 'center'; g.fillText('LASCIATE OGNE SPERANZA,', 128, 40); g.fillText("VOI CH'INTRATE", 128, 68); }), board = new T.Mesh(new T.PlaneGeometry(1.7, .64), new T.MeshStandardMaterial({ map: sg })); board.position.set(0, 1.7, .05);
  const sign = grp(bx(.14, 2.1, .14, 0x3a2916, 0, 1.05, 0), bx(1.8, .72, .08, 0x2c1f10, 0, 1.7, 0), board); const [sx, sz] = at(.955, -4); addItem(sx, sz, sign, 'Il cartello', `<p><b>«Lasciate ogne speranza, voi ch'intrate.»</b></p><p>È la scritta sulla porta dell'Inferno (Dante, <i>Inferno</i>, canto III). Il portale è qui davanti.</p>`); sign.rotation.y = portal.rotation.y; }
$('#count').textContent = `OGGETTI  0 / ${items.length}`;
const $pr = $('#prompt'), $pn = $('#panel'), $fl = $('#flash'), $en = $('#end');
addEventListener('keydown', e => { if (level === 'isola' && (e.code === 'KeyE' || (ui.open && e.code === 'Escape' && !ended))) { if ($pn.classList.contains('on')) { $pn.classList.remove('on'); ui.open = false; } else if (near && e.code === 'KeyE' && !intro.on) { ui.open = true; $pn.innerHTML = `<h2>${near.title}</h2>${near.html}<p class="cl">[ E ] CHIUDI</p>`; $pn.classList.add('on'); if (!near.seen) { near.seen = true; $('#count').textContent = `OGGETTI  ${++found} / ${items.length}`; } } } });
$('#back').addEventListener('click', e => { e.target.blur(); returnToIsland(); });
function updateWorld(dt, t) { const d = Math.hypot(P.x - PX, P.z - PZ); act += ((d < 32 ? 1 : 0) - act) * Math.min(1, dt * 1.4);
  setPortalAct(act, t);
  for (let i = 0; i < PN; i++) { const q = pSeed[i]; q[0] += dt * q[2]; pPos[i * 3] = Math.cos(q[0]) * q[1]; pPos[i * 3 + 1] = Math.sin(q[0]) * q[1]; pPos[i * 3 + 2] = Math.sin(t * .7 + i) * .35 * q[3]; } parts.geometry.attributes.position.needsUpdate = true;
  if (ISOLA.audio && ISOLA.audio.hum) ISOLA.audio.hum.gain.value = act * .05;
  if (!ended && act > .85 && d < 1.7 && !intro.on) { ended = true; ui.open = true; startLevel('inferno'); if (ISOLA.onPortal) ISOLA.onPortal(); }
  near = null; if (!intro.on && !ui.open) { let best = 2.8; for (const it of items) { const k = Math.hypot(P.x - it.x, P.z - it.z); if (k < best) { best = k; near = it; } } } $pr.classList.toggle('on', !!near); }
/* ---------- livelli (universi): l'isola e l'Inferno di Dante (inferno.js) ---------- */
let level = 'isola', INF = null; const ISLAND_W = { height, COL, minH: -1.3 }; let W = ISLAND_W;
function setPortalAct(a, t) { swirl.material.uniforms.t.value = t; swirl.material.uniforms.act.value = beam.material.uniforms.act.value = a; pLight.intensity = a * 70; runeMat.emissiveIntensity = .2 + a * 2.2; parts.material.opacity = a; }
function showEnd(title, text) { $en.querySelector('h2').textContent = title; $en.querySelector('p').textContent = text; ended = true; ui.open = true; $fl.classList.add('on'); setTimeout(() => { $en.classList.add('on'); $fl.classList.remove('on'); }, 1300); }   // il lampo bianco svanisce e resta la schermata
function setAudio(hell) { const A = ISOLA.audio; if (!A || !A.M) return; const n = A.currentTime; for (const [g, v] of [[A.M.gain, hell ? 0 : .9], [A.H.gain, hell ? .9 : 0]]) { g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(v, n + 2.5); } }
async function startLevel(name) { ui.open = true; $fl.classList.add('on'); await new Promise(r => setTimeout(r, 1000));
  if (!INF) { const m = await import('./inferno.js'); INF = m.buildInferno({ T, P, ui, $, cv, fbm, smooth, LOW, rTex, barkTex, portal, setPortalAct, showEnd }); }
  level = 'inferno'; W = INF.world; INF.enter(); renderer.toneMappingExposure = 1.05; setAudio(true); ended = false; ui.open = false; $fl.classList.remove('on'); }
function returnToIsland() { level = 'isola'; W = ISLAND_W; if (INF) INF.leave(); renderer.toneMappingExposure = 1.15; setAudio(false); const k = 8 / dl; P.x = PX - ddx * k; P.z = PZ - ddz * k; P.y = height(P.x, P.z); P.vx = P.vz = P.vy = 0; P.gnd = true; P.yaw = Math.atan2(ddx, ddz) + Math.PI;
  $en.classList.remove('on'); $fl.classList.remove('on'); ui.open = false; ended = false; $('#count').textContent = `OGGETTI  ${found} / ${items.length}`; }
const clock = new T.Clock(); let t = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(.05, clock.getDelta()); t += dt;
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y, s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x;
  const l = intro.on || ui.open ? 0 : Math.hypot(f, s), run = keys.has('ShiftLeft') || keys.has('ShiftRight'), g0 = W.height(P.x, P.z);
  let tvx = 0, tvz = 0; if (l > .05) { const sp = (run ? 5 : 2.4) * (g0 < -.1 && level === 'isola' ? .55 : 1) * Math.min(1, l) / l; tvx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * sp; tvz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * sp; }
  const ac = Math.min(1, (P.gnd ? 12 : 2.2) * dt); P.vx += (tvx - P.vx) * ac; P.vz += (tvz - P.vz) * ac;   // inerzia: a terra reagisce subito, in aria poco
  if (!intro.on) {
    const ok = (nx, nz) => { const hn = W.height(nx, nz); return hn > W.minH && !(P.gnd && (hn - g0) / Math.max(1e-4, Math.hypot(nx - P.x, nz - P.z)) > 1.05); };   // acqua profonda e pendii oltre 45° bloccano
    const dx = P.vx * dt, dz = P.vz * dt;
    if (Math.abs(dx) + Math.abs(dz) > 1e-6) { if (ok(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; } else if (ok(P.x + dx, P.z)) { P.x += dx; P.vz *= .3; } else if (ok(P.x, P.z + dz)) { P.z += dz; P.vx *= .3; } else { P.vx *= .3; P.vz *= .3; } }
    for (const c of W.COL) { const ox = P.x - c.x, oz = P.z - c.z, d = Math.hypot(ox, oz), m = c.r + .32; if (d < m && d > 1e-4) { P.x = c.x + ox / d * m; P.z = c.z + oz / d * m; } }   // alberi, rocce e oggetti sono solidi
    const gh = W.height(P.x, P.z); P.jbuf = Math.max(0, P.jbuf - dt);
    if (P.gnd) { P.coy = .1; if (gh < P.y - .35) P.gnd = false; else P.y = gh; } else P.coy = Math.max(0, P.coy - dt);          // se il terreno sparisce sotto i piedi si cade
    if (P.jbuf > 0 && P.coy > 0) { P.vy = 6.4; P.gnd = false; P.coy = 0; P.jbuf = 0; }                                         // salto (anche premuto un attimo prima o dopo il bordo)
    if (!P.gnd) { P.vy -= 20 * dt; P.y += P.vy * dt; if (P.y <= gh && P.vy <= 0) { P.dip = Math.min(.28, -P.vy * .035); P.y = gh; P.vy = 0; P.gnd = true; } }   // gravità e atterraggio
    P.dip *= Math.max(0, 1 - dt * 9); if (P.gnd && Math.hypot(P.vx, P.vz) > .3) P.ph += dt * Math.hypot(P.vx, P.vz) * 2.6;
  }
  const mv = P.gnd && Math.hypot(P.vx, P.vz) > .3, want = (level === 'isola' ? Math.max(P.y, -.9) : P.y) + 1.65 + (mv ? Math.sin(P.ph) * .03 : 0) - P.dip;
  if (intro.on) runIntro(dt, want); else P.eye += (want - P.eye) * Math.min(1, dt * (P.gnd ? 14 : 40));
  camera.position.set(P.x, P.eye, P.z); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  sky.position.copy(camera.position); sky.material.uniforms.t.value = t; waterMat.uniforms.t.value = t;
  sun.position.set(P.x, 0, P.z).addScaledVector(SUN, 90); sun.target.position.set(P.x, 0, P.z);
  if (level === 'inferno') INF.update(dt, t); else updateWorld(dt, t);
  renderer.render(level === 'inferno' ? INF.scene : scene, camera);
});
window.ISOLA = { T, scene, camera, renderer, height, player: P, intro, COL, startLevel, inferno: () => INF, items, portalPos: [PX, PY, PZ], R_ISLE };   // gancio per il gioco (oggetti, regole, punteggio…)
setTimeout(() => { document.body.classList.add('ready'); $('#status').remove(); }, 400);
