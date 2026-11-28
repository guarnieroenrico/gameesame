/* inferno.js – Primo universo: l'Inferno di Dante. Selva oscura → Porta → Acheronte (Caronte) → Minosse → portale d'uscita.
   Ogni universo è un modulo come questo: costruisce la sua scena e restituisce { scene, world, enter, leave, update }. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function buildInferno(C) {
  const { T, P, ui, $, cv, fbm, smooth, LOW } = C, scene = new T.Scene(); let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const COL = [], things = [], braz = [], follow = [], flags = { dante: false, virgil: false, gate: false, river: false, minos: false }; let active = false, frag = 0, trig = false, near = null, cur = null, lastObj = '', act = 0;
  /* ---- la valle: discesa lungo -Z, pareti di roccia, trincea del fiume, piazzole piane (spawn, porta, Minosse, uscita) ---- */
  const FLAT = [[0, 6, 6, 14], [0, -82, 10, 22], [0, -175, 10, 24], [0, -262, 8, 20]];
  const hF = (x, z) => { const wall = smooth(24, 42, Math.abs(x) + (fbm(z * .03, 5, 3) - .5) * 14);
    let h = z * .05 + wall * (18 + fbm(x * .05, z * .05, 4) * 26) + (fbm(x * .12 + 4, z * .12, 3) - .5) * 1.6 * (1 - wall * .5) - (1 - smooth(5, 13, Math.abs(z + 118))) * 3.2;
    for (const [cx, cz, r0, r1] of FLAT) h += (cz * .05 - h) * (1 - smooth(r0, r1, Math.hypot(x - cx, z - cz))); return h; };
  const tg = new T.PlaneGeometry(150, 320, LOW ? 110 : 160, LOW ? 230 : 320); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -140);
  { const p = tg.attributes.position, cl = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hF(x, z));
      const wl = smooth(24, 42, Math.abs(x)), br = 1 - smooth(5, 13, Math.abs(z + 118)), k = .7 + fbm(x * .08, z * .08, 3) * .6;
      cl.set([(.36 - .1 * wl - .18 * br) * k, (.21 - .04 * wl - .1 * br) * k, (.16 - .02 * wl - .07 * br) * k], i * 3); }
    tg.setAttribute('color', new T.BufferAttribute(cl, 3)); tg.computeVertexNormals(); }
  const rt = C.rTex.clone(); rt.repeat.set(40, 85); rt.needsUpdate = true; scene.add(new T.Mesh(tg, new T.MeshStandardMaterial({ map: rt, bumpMap: rt, bumpScale: 3, vertexColors: true, roughness: 1 })));
  /* ---- cielo rosso e fumoso, nebbia, luci ---- */
  const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t; varying vec3 vD;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(vec3(.3,.06,.02),vec3(.012,.003,.004),pow(y,.45));
 float k=fb(d.xz/(d.y+.25)*1.2+vec2(t*.02,0.)); c+=vec3(.5,.1,.03)*pow(k,2.2)*(.2+.8*smoothstep(0.,.5,y))*1.1; c=mix(c,vec3(.3,.06,.02),smoothstep(0.,-.08,d.y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}` });
  const sky = new T.Mesh(new T.SphereGeometry(800, 24, 16), skyM); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  scene.fog = new T.FogExp2(0x2a0a06, .012); scene.add(new T.HemisphereLight(0x6a2a1c, 0x140606, .8)); const dl = new T.DirectionalLight(0xff6a3a, .9); dl.position.set(-30, 60, 20); scene.add(dl);
  const LT = Array.from({ length: 4 }, () => { const l = new T.PointLight(0xff7a30, 0, 30, 1.6); scene.add(l); return l; });
  /* ---- bracieri con fiamme ---- */
  const flameTex = cv(64, 64, (g, w, h) => { const q = g.createRadialGradient(32, 40, 2, 32, 36, 30); q.addColorStop(0, 'rgba(255,240,170,1)'); q.addColorStop(.35, 'rgba(255,140,40,.8)'); q.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  const iron = new T.MeshStandardMaterial({ color: 0x1c1512, roughness: .7, metalness: .5 });
  for (const [x, z] of [[4, 0], [-5, -14], [5, -30], [-5, -46], [5, -62], [-9, -78], [9, -78], [-6, -96], [6, -108], [-6, -134], [5, -146], [-5, -164], [8, -178], [-8, -178], [5, -200], [-5, -222], [5, -240], [-6, -256], [6, -256]]) {
    const y = hF(x, z), g = new T.Group(); g.position.set(x, y, z); const bowl = new T.Mesh(new T.CylinderGeometry(.55, .3, .6, 8), iron); bowl.position.y = .9; const leg = new T.Mesh(new T.CylinderGeometry(.08, .12, .9, 6), iron); leg.position.y = .45;
    const fl = new T.Sprite(new T.SpriteMaterial({ map: flameTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); fl.position.y = 1.7; g.add(bowl, leg, fl); scene.add(g); braz.push({ x, z, y: y + 1.6, fl }); COL.push({ x, z, r: .5 }); }
  /* ---- selva oscura: alberi contorti, e stalagmiti di roccia ---- */
  { const tr = new T.CylinderGeometry(.18, .45, 5, 6, 5, true); tr.translate(0, 2.5, 0); const tp = tr.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.sin(y * .9) * .35); tp.setZ(i, tp.getZ(i) + Math.cos(y * .7) * .3); }
    const parts = [tr]; for (let k = 0; k < 6; k++) { const b = new T.CylinderGeometry(.03, .12, 2.4, 5, 2, true); b.translate(0, 1.2, 0); b.rotateZ(.9 + R() * .7); b.rotateY(k * 1.1 + R()); b.translate(0, 2 + R() * 2.4, 0); parts.push(b); }
    const NT = LOW ? 45 : 85, bark = new T.MeshStandardMaterial({ color: 0x3c2c26, map: C.barkTex, roughness: 1 }), m = new T.InstancedMesh(mergeGeometries(parts), bark, NT), M = new T.Matrix4();
    for (let i = 0; i < NT; i++) { const x = (R() < .5 ? -1 : 1) * (4.5 + R() * 34), z = -4 - R() * 72, s = .9 + R() * 1.3; M.compose(new T.Vector3(x, hF(x, z) - .2, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), R() * 6.28), new T.Vector3(s, s * (.9 + R() * .6), s)); m.setMatrixAt(i, M); COL.push({ x, z, r: .5 * s }); }
    scene.add(m);
    const NS = LOW ? 60 : 120, sp = new T.InstancedMesh(new T.ConeGeometry(.7, 3, 5), new T.MeshStandardMaterial({ map: rt, color: 0x6a5a55, roughness: 1 }), NS);
    for (let i = 0; i < NS; i++) { const x = (R() < .5 ? -1 : 1) * (7 + R() * 38), z = -R() * 280, s = .6 + R() * 1.8; M.compose(new T.Vector3(x, hF(x, z) + s, z), new T.Quaternion().setFromEuler(new T.Euler((R() - .5) * .3, R() * 6, (R() - .5) * .3)), new T.Vector3(s, s * (1 + R()), s)); sp.setMatrixAt(i, M); } scene.add(sp); }
  /* ---- personaggi (costruiti con forme semplici) ---- */
  const mt = c => new T.MeshStandardMaterial({ color: c, roughness: .9 });
  function human(robe, hood, laurel, sc = 1) { const g = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(.22, .52, 1.45, 10), mt(robe)); body.position.y = .72; const head = new T.Mesh(new T.SphereGeometry(.2, 12, 10), mt(0xd9b8a0)); head.position.y = 1.62;
    const cap = new T.Mesh(new T.SphereGeometry(.235, 12, 8, 0, 6.283, 0, 1.75), mt(hood)); cap.position.y = 1.66; g.add(body, head, cap);
    for (const s of [-1, 1]) { const a = new T.Mesh(new T.CylinderGeometry(.07, .09, .85, 6), mt(robe)); a.position.set(.34 * s, 1.1, .05); a.rotation.z = .35 * s; g.add(a); }
    if (laurel) { const l = new T.Mesh(new T.TorusGeometry(.2, .035, 6, 14), mt(0x4a7a2a)); l.position.y = 1.78; l.rotation.x = Math.PI / 2; g.add(l); } g.scale.setScalar(sc); return g; }
  const place = (g, x, z, ry = 0) => { g.position.set(x, hF(x, z), z); g.rotation.y = ry; scene.add(g); const c = { x, z, r: .5 * (g.scale.x || 1) }; COL.push(c); g.userData.col = c; return g; };
  const dante = place(human(0x8a1c1c, 0x8a1c1c, true), -2.6, -7, .5), virgil = place(human(0x3e4452, 0x2e3340, true), 3, -20, -.4); virgil.visible = false;
  const caronte = (() => { const g = human(0x141414, 0x0c0c0c, false, 1.25), oar = new T.Mesh(new T.CylinderGeometry(.04, .04, 3.2, 6), mt(0x5a4630)); oar.position.set(.7, 1.6, .1); oar.rotation.z = -.15; const lamp = new T.Mesh(new T.SphereGeometry(.1, 8, 8), new T.MeshBasicMaterial({ color: 0xffb060 })); lamp.position.set(-.55, 1.0, .35); g.add(oar, lamp); return place(g, 0, -110.2, 0); })();
  const minosse = (() => { const g = human(0x5a0f0f, 0x2a0606, false, 1.8); for (const s of [-1, 1]) { const h = new T.Mesh(new T.ConeGeometry(.06, .4, 6), mt(0x201010)); h.position.set(.14 * s, 1.95, 0); h.rotation.z = -.4 * s; g.add(h); } return place(g, 0, -178, 0); })();
  const boat = new T.Mesh(new T.CylinderGeometry(1.1, .6, 4.2, 8, 1, false, 0, 3.14), mt(0x2e2218)); boat.rotation.set(0, 0, Math.PI / 2); boat.rotation.order = 'YXZ'; boat.rotation.y = Math.PI / 2; boat.position.set(3, -7.6, -113); scene.add(boat);
  follow.push({ g: virgil, d: 2.4 }, { g: dante, d: 4.2 });
  /* ---- la Porta dell'Inferno ---- */
  const gy = hF(0, -82), stoneM = new T.MeshStandardMaterial({ map: rt, color: 0x7a6a66, roughness: 1 });
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(2.6, 13, 2.6), stoneM); p.position.set(8 * s, gy + 6.5, -82); scene.add(p); COL.push({ x: 8 * s, z: -82, r: 1.6 }); }
  const lin = new T.Mesh(new T.BoxGeometry(19.6, 2.8, 2.8), stoneM); lin.position.set(0, gy + 12.4, -82); scene.add(lin);
  const insTex = cv(1024, 190, (g, w, h) => { g.fillStyle = '#241512'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8b890'; g.font = 'bold 31px Georgia'; g.textAlign = 'center';
    ['PER ME SI VA NE LA CITTÀ DOLENTE,', 'PER ME SI VA NE L\'ETTERNO DOLORE,', 'PER ME SI VA TRA LA PERDUTA GENTE.', 'LASCIATE OGNE SPERANZA, VOI CH\'INTRATE'].forEach((s, i) => g.fillText(s, w / 2, 40 + i * 44)); });
  const ins = new T.Mesh(new T.PlaneGeometry(13, 2.4), new T.MeshStandardMaterial({ map: insTex, emissive: 0xffffff, emissiveMap: insTex, emissiveIntensity: .6 })); ins.position.set(0, gy + 12.4, -80.58); scene.add(ins);
  const barrier = new T.Mesh(new T.PlaneGeometry(11.4, 11), new T.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); barrier.position.set(0, gy + 5.5, -82); scene.add(barrier);
  const gateCols = []; for (let x = -5; x <= 5; x += 1.25) { const c = { x, z: -82, r: .9 }; gateCols.push(c); COL.push(c); }
  /* ---- Acheronte: fiume scuro che scorre ---- */
  const wt = rt.clone(); wt.repeat.set(30, 4); wt.needsUpdate = true; const river = new T.Mesh(new T.PlaneGeometry(150, 24), new T.MeshStandardMaterial({ color: 0x161c24, roughness: .2, metalness: .3, bumpMap: wt, bumpScale: 1.2, emissive: 0x120806 })); river.rotation.x = -Math.PI / 2; river.position.set(0, -7.6, -118); scene.add(river);
  const riverCols = []; for (let x = -45; x <= 45; x += 1.3) { const c = { x, z: -113.2, r: .9 }; riverCols.push(c); COL.push(c); }
  /* ---- frammenti del poema da raccogliere ---- */
  const PAGES = [[9, -50, 'Inferno, canto I', 'Nel mezzo del cammin di nostra vita<br>mi ritrovai per una selva oscura,<br>ché la diritta via era smarrita.'], [-9, -150, 'Inferno, canto V', 'Amor, ch\'a nullo amato amar perdona,<br>mi prese del costui piacer sì forte,<br>che, come vedi, ancor non m\'abbandona.'], [7, -196, 'Inferno, canto XXXIV', 'E quindi uscimmo a riveder le stelle.']];
  const pageTex = cv(128, 160, (g, w, h) => { g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a4a2a'; for (let i = 0; i < 9; i++) g.fillRect(14, 22 + i * 14, 70 + (i * 37 % 40), 3); });
  PAGES.forEach(([x, z, title, text], i) => { const g = new T.Group(), pg = new T.Mesh(new T.PlaneGeometry(.5, .64), new T.MeshStandardMaterial({ map: pageTex, emissive: 0xffd89a, emissiveMap: pageTex, emissiveIntensity: .35, side: T.DoubleSide })), gl = new T.Sprite(new T.SpriteMaterial({ map: flameTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffe0a0 })); gl.scale.set(2.2, 2.2, 1); g.add(pg, gl); g.position.set(x, hF(x, z) + 1.1, z); scene.add(g);
    things.push({ x, z, r: 1, label: 'RACCOGLI', on: () => g.visible, fn: () => { g.visible = false; frag++; say({ who: `Frammento ${frag} / 3 · ${title}`, text: `<i>${text}</i>` }); } }); braz.push({ x: 0, z: 0, y: 0, fl: null, page: g, y0: g.position.y, ph: i }); });
  /* ---- dialoghi e quiz ---- */
  const $p = $('#panel'), $pr = $('#prompt');
  function close() { $p.classList.remove('on'); ui.open = false; cur = null; }
  function say(n) { cur = n; ui.open = true; $p.classList.add('on'); $p.innerHTML = `<h2>${n.who}</h2><p>${n.text}</p>` + (n.opts ? n.opts.map((o, i) => `<p><button class="opt" data-i="${i}">${i + 1}. ${o.t}</button></p>`).join('') : '<p class="cl">[ E ] CONTINUA</p>'); }
  const go = x => { if (typeof x === 'function') x(); else if (x) say(x); else close(); }, choose = i => { if (cur && cur.opts && cur.opts[i]) go(cur.opts[i].go); };
  $p.addEventListener('click', e => { const b = e.target.closest('.opt'); if (b && active) choose(+b.dataset.i); });
  addEventListener('keydown', e => { if (!active) return; if (cur) { if (/^Digit[1-9]$/.test(e.code)) choose(+e.code.slice(5) - 1); else if (e.code === 'KeyE' && !cur.opts) go(cur.next); return; } if (e.code === 'KeyE' && near && !ui.open) near.fn(); });
  function quiz(who, intro, qs, done) { let i = 0; const ask = pre => { const q = qs[i]; say({ who, text: (pre ? pre + '<br><br>' : '') + q.q, opts: q.o.map(o => ({ t: o[0], go: () => { if (o[1]) { if (++i >= qs.length) done(); else ask(o[2]); } else ask(o[2]); } })) }); }; say({ who, text: intro, next: () => ask('') }); }
  const tp = (g, x, z) => { g.position.set(x, hF(x, z), z); g.userData.col.x = x; g.userData.col.z = z; };
  function crossRiver() { const fl = $('#flash'); fl.style.background = '#000'; fl.classList.add('on'); setTimeout(() => { P.x = 0; P.z = -133; P.y = hF(0, -133); P.vx = P.vz = P.vy = 0; P.gnd = true; P.yaw = 0; tp(virgil, 2, -136); tp(dante, -2, -138); for (const c of riverCols) COL.splice(COL.indexOf(c), 1); flags.river = true; close(); fl.classList.remove('on'); setTimeout(() => fl.style.background = '', 1000); }, 1100); }
  things.push({ get x() { return dante.position.x; }, get z() { return dante.position.z; }, r: 1.5, label: 'PARLA', on: () => true, fn: () => { if (flags.dante) return say({ who: 'Dante', text: 'Seguiamo Virgilio: lui conosce la strada.' });
      say({ who: 'Dante', text: 'Chi sei tu, che compari in questa selva oscura? Anch\'io mi smarrii: la diritta via era perduta.', opts: [{ t: 'Sono uno studente: non so come sono arrivato qui.', go: next1 }, { t: 'Dove siamo?', go: { who: 'Dante', text: 'Nella selva oscura, all\'inizio del cammino. «Nel mezzo del cammin di nostra vita mi ritrovai per una selva oscura».', next: next1 } }] }); } });
  function next1() { flags.dante = true; virgil.visible = true; say({ who: 'Dante', text: 'Strano viaggio, il tuo… Ma guarda: un\'ombra viene verso di noi. Parla con lei.' }); }
  things.push({ get x() { return virgil.position.x; }, get z() { return virgil.position.z; }, r: 1.5, label: 'PARLA', on: () => virgil.visible, fn: () => { const v = () => ({ who: 'Virgilio' });
      if (!flags.virgil) return say({ who: 'Virgilio', text: '«Poeta fui», e cantai il giusto figlio di Anchise. Io sarò la tua guida: per questo luogo eterno ti porterò. Ma non si va oltre senza conoscere le colpe e le pene: cerca le tre pagine perdute del poema, sparse per questo regno. Ora, seguimi alla Porta.', next: () => { flags.virgil = true; flags.gate = true; for (const c of gateCols) COL.splice(COL.indexOf(c), 1); close(); } });
      say({ who: 'Virgilio', text: !flags.river ? 'Alla riva dell\'Acheronte troveremo Caronte. Lascia parlare me… ma le risposte, amico mio, dovrai darle tu.' : !flags.minos ? 'Minosse giudica all\'ingresso del secondo cerchio. Rispondigli con ciò che hai studiato.' : frag < 3 ? `Cerca le pagine perdute: ne hai ${frag} su 3.` : 'Il portale ti aspetta. «E quindi uscimmo a riveder le stelle.»' }); } });
  things.push({ x: 0, z: -110.2, r: 2, label: 'PARLA', on: () => true, fn: () => flags.river ? say({ who: 'Caronte', text: 'Va\', e non voltarti.' }) : quiz('Caronte', '«Guai a voi, anime prave! Non isperate mai veder lo cielo.» Tu sei vivo, e non dovresti salire sulla mia barca. Rispondi, e forse ti porterò all\'altra riva.', [{ q: 'Come si chiama il fiume che le anime attraversano per entrare nell\'Inferno?', o: [['Il Lete', 0, 'No: il Lete è il fiume dell\'oblio, nel Paradiso terrestre.'], ['L\'Acheronte', 1, 'Sì. Sali, e in silenzio.'], ['Il Flegetonte', 0, 'No: il Flegetonte è il fiume di sangue bollente dei violenti.']] }], crossRiver) });
  things.push({ x: 0, z: -178, r: 2.6, label: 'PARLA', on: () => true, fn: () => flags.minos ? say({ who: 'Minosse', text: 'Va\'. Non temere più la mia coda.' }) : quiz('Minosse', '«Stavvi Minòs orribilmente, e ringhia»: esamino le colpe e avvolgo la coda attorno al corpo, tante volte quanti sono i gradi che l\'anima deve scendere. Dimostrami di conoscere le pene.', [
    { q: 'Paolo e Francesca (canto V, lussuriosi): quale pena subiscono?', o: [['Sono immersi nel sangue bollente', 0, 'No: quella è la pena dei violenti.'], ['Una bufera infernale li trascina senza sosta', 1, 'Giusto: travolti dalla passione, travolti dal vento. Avanti.'], ['Sono confitti nel ghiaccio', 0, 'No: il ghiaccio è dei traditori.']] },
    { q: 'I golosi (canto VI), sorvegliati da Cerbero: sotto quale pioggia giacciono?', o: [['Una pioggia di fuoco', 0, 'No: la pioggia di fuoco è dei violenti contro Dio.'], ['Una pioggia eterna, fredda e fangosa', 1, 'Esatto. Un\'altra.'], ['Una pioggia di sassi', 0, 'No, riprova.']] },
    { q: 'I traditori (canto XXXIV): in che cosa sono immersi?', o: [['Nel ghiaccio del lago Cocito', 1, ''], ['In una palude di fango (Stige)', 0, 'No: nello Stige stanno gli iracondi.'], ['In fiumi di lava', 0, 'No, riprova.']] }],
    () => { flags.minos = true; say({ who: 'Minosse', text: 'Hai conosciuto il contrappasso: a ogni colpa, una pena che ne è lo specchio. Passa.', next: close }); }) });
  things.push({ x: 0, z: -82, r: 3, label: 'LEGGI', on: () => true, fn: () => say({ who: 'La Porta dell\'Inferno', text: '<i>Per me si va ne la città dolente,<br>per me si va ne l\'etterno dolore,<br>per me si va tra la perduta gente.<br>… Lasciate ogne speranza, voi ch\'intrate.</i><br><br>Dante, Inferno, canto III.' }) });
  /* ---- portale d'uscita (copia di quello dell'isola) ---- */
  const exitP = C.portal.clone(true), eY = hF(0, -262); exitP.position.set(0, eY, -262); exitP.rotation.y = 0; scene.add(exitP); let exL = null; exitP.traverse(o => { if (o.isPointLight) exL = o; });
  for (const k of [-1, 1]) COL.push({ x: 3.1 * k, z: -262, r: .5 });
  /* ---- braci che salgono ---- */
  const EN = LOW ? 250 : 600, eo = new Float32Array(EN * 3).map((_, i) => i % 3 === 1 ? R() * 14 : (R() - .5) * 36), ep = new Float32Array(EN * 3);
  const embers = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(ep, 3)), new T.PointsMaterial({ map: flameTex, color: 0xff8a3a, size: .35, alphaTest: .02, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); embers.frustumCulled = false; scene.add(embers);
  const obj = () => !flags.dante ? 'PARLA CON DANTE' : !flags.virgil ? 'PARLA CON VIRGILIO' : P.z > -84 ? 'OLTREPASSA LA PORTA' : !flags.river ? 'ATTRAVERSA L\'ACHERONTE' : !flags.minos ? 'AFFRONTA MINOSSE' : frag < 3 ? 'RACCOGLI LE PAGINE' : 'RAGGIUNGI IL PORTALE';
  function update(dt, t) {
    skyM.uniforms.t.value = t; sky.position.set(P.x, P.y, P.z);
    near = null; if (!ui.open) { let b = 9; for (const th of things) { if (!th.on()) continue; const d = Math.hypot(P.x - th.x, P.z - th.z) - th.r; if (d < b && d < 2.2) { b = d; near = th; } } }
    $pr.textContent = near ? '[ E ] ' + near.label : $pr.textContent; $pr.classList.toggle('on', !!near);
    const bs = braz.filter(b => b.fl).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); LT.forEach((l, i) => { const b = bs[i]; l.position.set(b.x, b.y, b.z); l.intensity = 70 + Math.sin(t * 9 + i * 2) * 14 + Math.sin(t * 23 + i) * 8; });
    braz.forEach((b, i) => { if (b.fl) b.fl.scale.set(1.5 + .25 * Math.sin(t * 9 + i), 2.1 + .3 * Math.sin(t * 11 + i * 2), 1); else { b.page.position.y = b.y0 + Math.sin(t * 2 + b.ph) * .12; b.page.rotation.y = t * .8; } });
    for (let i = 0; i < EN; i++) { eo[i * 3 + 1] += dt * (.6 + (i % 7) * .15); eo[i * 3] += Math.sin(t + i) * dt * .4; if (eo[i * 3 + 1] > 14) eo[i * 3 + 1] = -1.5; ep[i * 3] = P.x + eo[i * 3]; ep[i * 3 + 1] = P.y + eo[i * 3 + 1]; ep[i * 3 + 2] = P.z + eo[i * 3 + 2]; } embers.geometry.attributes.position.needsUpdate = true;
    for (const f of follow) { if (!f.g.visible || (!flags.virgil && f.g === dante)) continue; const dx = P.x - f.g.position.x, dz = P.z - f.g.position.z, d = Math.hypot(dx, dz); if (d > f.d + .4) { const s = Math.min(5, (d - f.d) * 3) * dt; f.g.position.x += dx / d * s; f.g.position.z += dz / d * s; } f.g.position.y = hF(f.g.position.x, f.g.position.z); f.g.rotation.y = Math.atan2(dx, dz); f.g.userData.col.x = f.g.position.x; f.g.userData.col.z = f.g.position.z; }
    barrier.visible = !flags.gate; barrier.material.opacity = .26 + .1 * Math.sin(t * 6); wt.offset.x += dt * .01;
    const de = Math.hypot(P.x, P.z + 262), ready = flags.minos && frag >= 3; act += ((ready && de < 32 ? 1 : 0) - act) * Math.min(1, dt * 1.4); C.setPortalAct(act, t); if (exL) exL.intensity = act * 70;
    if (ready && act > .85 && de < 1.7 && !trig) { trig = true; C.showEnd('Fine del Primo Universo', '«E quindi uscimmo a riveder le stelle.» L\'Inferno è alle spalle: il viaggio nel multiverso continua.'); }
    const o = obj() + `  ·  PAGINE ${frag} / 3`; if (o !== lastObj) { lastObj = o; $('#count').textContent = o; } }
  return { debug: { flags, setFrag: n => { frag = n; } }, scene, world: { height: hF, COL, minH: -1e9 }, update,
    enter() { active = true; document.body.classList.add('hell'); trig = false; P.x = 0; P.z = 6; P.y = hF(0, 6); P.yaw = 0; P.pitch = 0; P.vx = P.vz = P.vy = 0; P.gnd = true; lastObj = ''; },
    leave() { active = false; document.body.classList.remove('hell'); close(); $pr.textContent = '[ E ] ESAMINA'; } };
}
