// Construction de la maison (originale) : rez-de-chaussée, grenier et cave.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import * as art from './art.js?v=house2';

export function buildWorld(scene) {
  const colliders = [], doors = {}, refs = {};
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .88, ...o });
  // Grain procédural partagé : relief subtil sur béton, bois, tissu et métal peint.
  const grainCanvas = document.createElement('canvas'); grainCanvas.width = grainCanvas.height = 128;
  const grainCtx = grainCanvas.getContext('2d'), grainImage = grainCtx.createImageData(128, 128);
  let grainSeed = 9173;
  for (let i = 0; i < grainImage.data.length; i += 4) {
    grainSeed = (grainSeed * 1664525 + 1013904223) >>> 0;
    const n = 92 + (grainSeed >>> 24);
    grainImage.data[i] = grainImage.data[i + 1] = grainImage.data[i + 2] = n;
    grainImage.data[i + 3] = 255;
  }
  grainCtx.putImageData(grainImage, 0, 0);
  const grainTexture = new THREE.CanvasTexture(grainCanvas);
  grainTexture.wrapS = grainTexture.wrapT = THREE.RepeatWrapping;
  grainTexture.repeat.set(3, 3); grainTexture.colorSpace = THREE.NoColorSpace;
  const flat = (color, rough = .85, metal = 0) => std({
    color, roughness: rough, metalness: metal, bumpMap: grainTexture,
    bumpScale: metal > .3 ? .012 : .028
  });
  const M = {
    hall: std({ map: art.wallpaper('#59513f', '#3b3b2c') }), salon: std({ map: art.wallpaper('#5a3633', '#3e2525') }),
    kitchen: std({ map: art.wallpaper('#59604f', '#495241') }), study: std({ map: art.wallpaper('#33473f', '#283a33') }),
    bedroom: std({ map: art.wallpaper('#4a5060', '#39404e') }), floor: std({ map: art.planks('#4c3424', '#412b1e'), roughness: .7 }),
    tiles: std({ map: art.tiles('#8d877a', '#2e302c'), roughness: .55 }), ceil: std({ map: art.wallpaper('#47443b', '#45423a') }),
    attic: std({ map: art.planks('#5a4330', '#4b3727') }), stone: std({ map: art.stone(), roughness: 1 }),
    wood: std({ map: art.planks('#5b3a27', '#54331f'), roughness: .6 }), dark: flat(0x1b120d, .6), black: flat(0x0b0b0b, .5),
    cloth: flat(0x54262a, 1), sheet: flat(0x8d897c, 1), brass: flat(0x9b7a45, .35, .7), white: flat(0xb9b4a4, .6),
    green: flat(0x2d4034, 1), blue: flat(0x25364e, 1), glass: new THREE.MeshStandardMaterial({ color: 0x2b3d55, emissive: 0x1b2b45, roughness: .15 }),
  };

  // Les UV suivent la taille réelle pour que les textures ne soient jamais étirées.
  function boxGeo(sx, sy, sz) {
    const g = new THREE.BoxGeometry(sx, sy, sz), uv = g.attributes.uv;
    const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 2, uv.getY(i) * Math.max(dims[f][1] / 3, dims[f][1] < .5 ? .2 : 0));
    }
    return g;
  }
  function box(x, y, z, sx, sy, sz, m, parent = scene) {
    const o = new THREE.Mesh(boxGeo(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }
  function cyl(x, y, z, r, h, m, parent = scene, r2 = r, seg = 14) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, seg), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  }
  const collide = (x, z, sx, sz, open) => colliders.push({ x1: x - sx / 2, x2: x + sx / 2, z1: z - sz / 2, z2: z + sz / 2, open });
  function solid(x, y, z, sx, sy, sz, m, parent) { collide(x, z, sx, sz); return box(x, y, z, sx, sy, sz, m, parent); }
  function group(x, y, z, ry = 0, act) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (act) g.userData.act = act; scene.add(g); return g; }
  function panel(x, y, z, w, h, map, ry = 0, parent = scene, opt = {}) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, ...opt })); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o;
  }

  // Décalcomanies de sang très contrastées : fond transparent, coulures épaisses et gouttes.
  function bloodStain(x, y, z, ry, w = .9, h = 1.15, seed = 1) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 384;
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    let n = seed * 17;
    const rand = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
    g.fillStyle = 'rgba(92,0,5,.96)';
    g.beginPath(); g.ellipse(128, 72, 48 + rand() * 32, 35 + rand() * 18, rand() * .5, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 13; i++) {
      const sx = 55 + rand() * 145, sy = 85 + rand() * 24, len = 70 + rand() * 230;
      g.strokeStyle = `rgba(${105 + Math.floor(rand()*35)},${2 + Math.floor(rand()*5)},${7 + Math.floor(rand()*5)},.96)`;
      g.lineWidth = 5 + rand() * 13; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx, sy); g.bezierCurveTo(sx - 8, sy + len*.3, sx + 10, sy + len*.7, sx + (rand()-.5)*18, sy + len); g.stroke();
      g.beginPath(); g.arc(sx, sy + len, g.lineWidth*.55, 0, Math.PI*2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .025, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false });
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    stain.position.set(x, y, z); stain.rotation.y = ry; stain.renderOrder = 4; scene.add(stain);
  }
  function bloodPool(x, z, sx = 1.1, sz = .65, seed = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = 'rgba(75,0,5,.92)';
    g.beginPath(); g.ellipse(64, 64, 45, 28, seed * .31, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 28 + (i % 3) * 8; g.beginPath(); g.arc(64 + Math.cos(a)*r, 64 + Math.sin(a)*r, 3 + i%4, 0, Math.PI*2); g.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), m); p.rotation.x = -Math.PI/2; p.position.set(x, .018, z); p.renderOrder = 3; scene.add(p);
  }
  function remainsOnChair(x, z, ry = 0) {
    const g = group(x, 0, z, ry);
    box(0, .48, 0, .52, .08, .5, M.wood, g); box(0, .88, -.22, .52, .82, .07, M.wood, g);
    for (const s of [-1, 1]) {
      cyl(s*.13, .92, .02, .105, .32, M.cloth, g, .14);
      cyl(s*.2, .38, .08, .07, .58, M.sheet, g, .045);
      cyl(s*.36, .12, .12, .055, .28, M.cloth, g, .04);
    }
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), M.sheet); skull.position.set(.03, 1.48, -.04); g.add(skull);
    const shadow = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), M.dark); shadow.scale.set(1, .6, .65); shadow.position.set(.03, 1.49, .08); g.add(shadow);
    for (let i = 0; i < 3; i++) box(-.22 + i*.2, .16, .42 + i*.08, .12, .08, .12, M.cloth, g);
  }
  function hangingFigure(x, z, ry = 0) {
    const g = group(x, 0, z, ry);
    cyl(0, 2.48, 0, .018, .95, M.dark, g);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(.14, .025, 6, 14), M.dark); rope.position.set(0, 2.02, 0); g.add(rope);
    const body = new THREE.Mesh(new THREE.ConeGeometry(.34, 1.25, 8), M.cloth); body.position.set(0, 1.15, 0); body.rotation.z = Math.PI; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.19, 12, 10), M.sheet); head.position.set(0, 1.88, 0); g.add(head);
    for (const s of [-1, 1]) { const arm = cyl(s*.35, 1.35, 0, .055, .8, M.cloth, g, .045); arm.rotation.z = s*.5; const leg = cyl(s*.12, .42, 0, .065, .7, M.dark, g, .05); leg.rotation.z = s*.08; }
  }

  // ───── Murs : une paroi par face pour que chaque pièce ait son papier peint ─────
  function wallX(x, z1, z2, west, east) { // mur orienté nord-sud
    const len = z2 - z1, zc = (z1 + z2) / 2;
    if (west) box(x - .05, 1.5, zc, .1, 3, len, west);
    if (east) box(x + .05, 1.5, zc, .1, 3, len, east);
    collide(x, zc, .22, len);
  }
  function wallZ(z, x1, x2, north, south) { // mur orienté est-ouest
    const len = x2 - x1, xc = (x1 + x2) / 2;
    if (north) box(xc, 1.5, z - .05, len, 3, .1, north);
    if (south) box(xc, 1.5, z + .05, len, 3, .1, south);
    collide(xc, z, len, .22);
  }

  // Sols et plafonds
  box(0, -.1, 0, 3.4, .2, 16, M.floor);
  box(-4.85, -.1, 4, 6.3, .2, 8, M.floor); box(-4.85, -.1, -4, 6.3, .2, 8, M.tiles);
  box(4.85, -.1, 4, 6.3, .2, 8, M.floor); box(4.85, -.1, -4, 6.3, .2, 8, M.floor);
  box(0, 3.1, 0, 16.2, .2, 16.2, M.ceil);
  // Tapis de l'entrée
  box(0, .012, 0, 1.5, .012, 14, M.cloth);

  wallX(-8, 0, 8, null, M.salon); wallX(-8, -8, 0, null, M.kitchen);
  wallX(8, 0, 8, M.study, null); wallX(8, -8, 0, M.bedroom, null);
  wallZ(8, -8, -1.7, M.salon, null); wallZ(8, -1.7, -.7, M.hall, null); wallZ(8, .7, 1.7, M.hall, null); wallZ(8, 1.7, 8, M.study, null);
  wallZ(-8, -8, -1.7, null, M.kitchen); wallZ(-8, -1.7, -.7, null, M.hall); wallZ(-8, .7, 1.7, null, M.hall); wallZ(-8, 1.7, 8, null, M.bedroom);
  wallZ(0, -8, -1.7, M.kitchen, M.salon); wallZ(0, 1.7, 8, M.bedroom, M.study);
  for (const [x, z1, z2, w, e] of [[-1.7, 0, 8, M.salon, M.hall], [-1.7, -8, 0, M.kitchen, M.hall], [1.7, 0, 8, M.hall, M.study], [1.7, -8, 0, M.hall, M.bedroom]]) {
    const dz = (z1 + z2) / 2;
    wallX(x, z1, dz - .65, w, e); wallX(x, dz + .65, z2, w, e);
    box(x, 2.7, dz, .2, .6, 1.3, M.hall);
  }

  // Quelques marques dans les pièces et le couloir, à hauteur des yeux.
  bloodStain(-7.89, 1.35, 2.8, Math.PI / 2, .95, 1.3, 2);
  bloodStain(-7.89, 1.5, -5.2, Math.PI / 2, .8, 1.15, 4);
  bloodStain(7.89, 1.45, 5.1, -Math.PI / 2, .95, 1.3, 6);
  bloodStain(7.89, 1.35, -5.6, -Math.PI / 2, 1.05, 1.35, 8);
  bloodStain(-.9, 1.35, 7.89, 0, .9, 1.1, 10);
  bloodStain(2.9, 1.4, 7.89, 0, .8, 1.0, 12);
  bloodStain(-4.2, 1.45, -7.89, Math.PI, 1.0, 1.25, 14);
  bloodStain(5.8, 1.45, -7.89, Math.PI, .9, 1.15, 16);
  bloodPool(-6.2, -1.7, 1.5, .95, 3); bloodPool(5.8, -3.4, 1.2, .8, 7);
  // Les deux pièces qui racontent ce qui s'est passé : une chaise abandonnée, une silhouette suspendue.
  remainsOnChair(-6.2, -1.5, Math.PI / 2);
  hangingFigure(6.1, -2.7, Math.PI / 2);
  bloodStain(7.89, 1.55, -2.8, -Math.PI / 2, .95, 1.35, 21);
  bloodPool(6.1, -2.7, 1.8, 1.15, 9);

  // Portes (pivotent sur leurs gonds)
  function door(id, x, z, ry, swing) {
    const g = group(x, 0, z, ry, id), hinge = new THREE.Group(); hinge.position.x = -.65; g.add(hinge);
    box(.65, 1.2, 0, 1.28, 2.4, .1, M.wood, hinge);
    for (const y of [.6, 1.7]) for (const s of [-1, 1]) box(.65, y, s * .06, .9, .8, .02, M.dark, hinge);
    for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), M.brass); k.position.set(1.12, 1.1, s * .11); hinge.add(k); }
    for (const s of [-1, 1]) box(s * .7, 1.22, 0, .1, 2.44, .26, M.dark, g);
    box(0, 2.45, 0, 1.5, .1, .26, M.dark, g);
    const d = doors[id] = { g, hinge, swing, open: false };
    collide(x, z, ry ? .2 : 1.3, ry ? 1.3 : .2, () => d.open);
    return d;
  }
  door('salon', -1.7, 4, Math.PI / 2, 1); door('kitchen', -1.7, -4, Math.PI / 2, 1);
  door('study', 1.7, 4, -Math.PI / 2, 1); door('bedroom', 1.7, -4, -Math.PI / 2, 1);
  door('front', 0, 8, Math.PI, -1); door('cellar', 0, -8, 0, 1);

  // Plinthes, fenêtres sous la pluie
  function windowAt(x, z, ry) {
    const g = group(x, 1.75, z, ry);
    box(0, 0, 0, 1.5, 1.5, .04, M.glass, g);
    for (const s of [-1, 0, 1]) { box(s * .75, 0, .03, .08, 1.6, .06, M.dark, g); box(0, s * .75, .03, 1.6, .08, .06, M.dark, g); }
    for (const s of [-1, 1]) box(s * 1, -.1, .1, .42, 1.9, .08, M.cloth, g);
    return g;
  }
  windowAt(-7.88, 4, Math.PI / 2); windowAt(-7.88, -4.6, Math.PI / 2); windowAt(7.88, 4, -Math.PI / 2); windowAt(7.88, -4, -Math.PI / 2);
  refs.windowFace = panel(-7.82, 1.75, 4, .9, .9, art.sheet(256, 256, art.drawFace), Math.PI / 2, scene, { transparent: true, emissive: 0x333333 });
  refs.windowFace.visible = false;

  function table(x, z, w, d, m = M.wood) {
    solid(x, .78, z, w, .08, d, m);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * (w / 2 - .08), .38, z + b * (d / 2 - .08), .09, .76, .09, M.dark);
  }
  function chair(x, z, ry) {
    const g = group(x, 0, z, ry); box(0, .46, 0, .46, .07, .46, M.wood, g); box(0, .83, -.21, .46, .7, .05, M.wood, g);
    for (const a of [-.19, .19]) for (const b of [-.19, .19]) box(a, .22, b, .05, .45, .05, M.dark, g);
    collide(x, z, .4, .4);
  }
  function shelf(x, z, ry) {
    const g = group(x, 0, z, ry);
    box(0, 1.15, -.16, 1.6, 2.3, .06, M.dark, g);
    for (const s of [-.8, .8]) box(s, 1.15, 0, .07, 2.3, .38, M.wood, g);
    const cols = [0x5a2a22, 0x2a3f35, 0x2c3250, 0x6b5a38, 0x3a2a3a].map(c => flat(c));
    for (let r = 0; r < 5; r++) {
      box(0, .05 + r * .52, 0, 1.55, .05, .36, M.wood, g);
      if (r < 4) for (let bx = -.7, i = r; bx < .7; i++) { const w = .05 + (i * 7 % 5) * .015, h = .3 + (i * 3 % 4) * .04; box(bx + w / 2, .08 + r * .52 + h / 2, 0, w, h, .25, cols[i % 5], g); bx += w + .012; }
    }
    collide(x, z, ry ? .4 : 1.7, ry ? 1.7 : .4);
  }

  // ───── Entrée ─────
  table(1.25, 6.4, .5, .9);
  refs.letter = group(1.2, .83, 6.4, .3, 'letter'); box(0, 0, 0, .3, .02, .22, std({ color: 0xd8cca8, emissive: 0x332d1c }), refs.letter); box(0, .012, 0, .05, .006, .05, M.cloth, refs.letter);
  const hallArt = [[-1.58, 1.5, Math.PI / 2], [1.58, -1.3, -Math.PI / 2], [-1.58, -6.3, Math.PI / 2], [1.58, 1.6, -Math.PI / 2]];
  hallArt.forEach(([x, z, ry], i) => { const g = group(x, 1.75, z, ry); box(0, 0, -.02, .72, .9, .05, M.brass, g); panel(0, 0, .015, .62, .8, art.portrait(i, i === 2), 0, g); });

  // ───── Salon : cheminée, horloge, piano ─────
  solid(-7.7, .7, 1.9, .5, 1.4, 1.8, M.stone); box(-7.44, .5, 1.9, .04, .8, 1, M.black); box(-7.62, 1.45, 1.9, .68, .1, 2.1, M.dark);
  refs.embers = box(-7.42, .16, 1.9, .06, .08, .7, new THREE.MeshBasicMaterial({ color: 0x7a2408 }));
  refs.photo = group(-7.5, 1.68, 1.9, Math.PI / 2, 'photo'); box(0, 0, 0, .34, .4, .04, M.brass, refs.photo); panel(0, 0, .025, .28, .34, art.portrait(1), 0, refs.photo, { emissive: 0x111111 });
  // Canapé et table basse
  solid(-4.6, .28, 5.9, 2.2, .5, .9, M.cloth); box(-4.6, .78, 6.28, 2.2, .7, .24, M.cloth); for (const s of [-1.15, 1.15]) box(-4.6 + s, .55, 5.9, .2, .5, .9, M.cloth);
  solid(-4.6, .22, 4.5, 1.1, .4, .6, M.dark); box(-4.6, .012, 4.6, 3, .012, 3, M.green);
  // Grande horloge
  refs.clock = group(-5.6, 0, .42, 0, 'clock');
  box(0, .25, 0, .8, .5, .5, M.wood, refs.clock); box(0, 1.15, 0, .56, 1.35, .38, M.wood, refs.clock); box(0, 2.15, 0, .78, .7, .46, M.wood, refs.clock); box(0, 2.56, 0, .9, .12, .54, M.dark, refs.clock);
  box(0, 1.15, .2, .3, .95, .02, M.glass, refs.clock); refs.pendulum = new THREE.Group(); refs.pendulum.position.set(0, 1.55, .23); refs.clock.add(refs.pendulum);
  box(0, -.3, 0, .02, .6, .01, M.brass, refs.pendulum); cyl(0, -.62, 0, .09, .02, M.brass, refs.pendulum).rotation.x = Math.PI / 2;
  refs.clockFace = new THREE.Mesh(new THREE.CircleGeometry(.28, 24), std({ map: art.clockFace(11, 45), emissive: 0x141109 })); refs.clockFace.position.set(0, 2.15, .236); refs.clock.add(refs.clockFace);
  collide(-5.6, .42, .85, .55);
  // Piano
  refs.piano = group(-3.4, 0, .48, 0, 'piano');
  box(0, .65, -.05, 1.6, 1.3, .45, M.black, refs.piano); box(0, .76, .28, 1.6, .09, .32, M.black, refs.piano);
  for (let i = 0; i < 18; i++) box(-.72 + i * .085, .815, .31, .075, .02, .24, M.white, refs.piano);
  for (let i = 0; i < 17; i++) if (![2, 6].includes(i % 7)) box(-.678 + i * .085, .835, .25, .045, .025, .14, M.black, refs.piano);
  box(0, 1.08, .19, .5, .3, .01, std({ color: 0xcfc3a0, emissive: 0x1c180e }), refs.piano);
  collide(-3.4, .55, 1.65, .8); chair(-3.4, 1.35, Math.PI);
  shelf(-7.72, 6.6, Math.PI / 2);

  // ───── Cuisine ─────
  solid(-4.6, .45, -7.6, 4.2, .9, .65, M.green); box(-4.6, .93, -7.6, 4.3, .06, .72, M.stone);
  for (let i = 0; i < 5; i++) { box(-6.3 + i * .84, .45, -7.26, .76, .72, .02, M.wood); box(-6.3 + i * .84, .68, -7.24, .2, .03, .03, M.brass); }
  box(-5.3, 2.25, -7.75, 2.4, .7, .4, M.green);
  solid(-7.4, 1, -7.3, .9, 2, .9, M.white); box(-6.93, 1.3, -7.1, .04, .7, .05, M.brass);
  refs.fridgeNote = group(-7.4, 1.45, -6.83, 0, 'fridge'); box(0, 0, 0, .3, .36, .01, std({ color: 0xd8cca8, emissive: 0x2a2416 }), refs.fridgeNote);
  table(-4.7, -3.6, 1.9, 1.2); chair(-5.3, -4.5, 0); chair(-4.1, -4.5, 0); chair(-4.7, -2.7, Math.PI);
  for (const [x, z] of [[-5.3, -3.9], [-4.1, -3.9], [-4.7, -3.25]]) { cyl(x, .83, z, .18, .02, M.white); cyl(x + .24, .88, z, .04, .12, M.glass); }
  refs.calendar = group(-2.95, 1.7, -.17, Math.PI, 'calendar');
  panel(0, 0, 0, .6, .75, art.sheet(256, 320, g => {
    g.fillStyle = '#d6cdb2'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#7a2a20'; g.fillRect(0, 0, 256, 60);
    g.fillStyle = '#eee4c8'; g.font = '24px Georgia'; g.fillText('OCTOBRE 2008', 40, 40); g.fillStyle = '#332b20'; g.font = '17px monospace';
    for (let d = 1; d <= 31; d++) { const c = (d + 1) % 7, r = Math.floor((d + 1) / 7); g.fillText(d, 14 + c * 34, 100 + r * 44); if (d === 14) { g.strokeStyle = '#8c150d'; g.lineWidth = 5; g.beginPath(); g.arc(24 + c * 34, 94 + r * 44, 19, 0, 7); g.stroke(); } }
  }), 0, refs.calendar, { emissive: 0x151208 });
  refs.crochet = group(-3.1, .97, -7.45, .4, 'crochet'); box(0, 0, 0, .7, .03, .03, M.brass, refs.crochet); box(.36, 0, .06, .03, .03, .14, M.brass, refs.crochet); box(.3, 0, .12, .12, .03, .03, M.brass, refs.crochet);

  // ───── Bureau ─────
  table(5.4, 5.6, 2, 1, M.dark); chair(5.4, 6.5, Math.PI);
  refs.journal = group(5.0, .85, 5.5, -.2, 'journal'); box(0, 0, 0, .34, .07, .44, M.cloth, refs.journal); box(0, .04, 0, .3, .012, .4, std({ color: 0xcfc3a0, emissive: 0x221d10 }), refs.journal);
  refs.score = group(5.9, .835, 5.45, .25, 'score'); box(0, 0, 0, .32, .012, .42, std({ color: 0xd8cca8, emissive: 0x2a2416 }), refs.score);
  for (let i = 0; i < 4; i++) box(0, .01, -.13 + i * .08, .26, .004, .008, M.black, refs.score);
  cyl(6.2, 1, 5.9, .03, .35, M.brass); cyl(6.2, 1.22, 5.9, .09, .14, M.green, scene, .16);
  shelf(3.6, 7.72, Math.PI); shelf(5.5, 7.72, Math.PI); shelf(7.72, 1.6, -Math.PI / 2); shelf(5.2, .3, 0);
  for (let i = 0; i < 7; i++) { const x = 2.6 + i * .8; if (i < 2 || i > 4) { const c = group(x, 2.3, .18, 0); cyl(0, 0, 0, .2, .06, M.wood, c).rotation.x = Math.PI / 2; panel(0, 0, .04, .28, .28, art.clockFace(3, 17), 0, c, { transparent: true }); } }

  // ───── Chambre d'enfant ─────
  solid(6.6, .3, -6.6, 1.5, .5, 2.2, M.wood); box(6.6, .62, -6.55, 1.4, .2, 2.05, M.sheet); box(6.6, .75, -7.3, .9, .14, .45, M.white); box(6.6, .74, -6.1, 1.44, .08, 1.1, M.blue); box(6.6, .9, -7.75, 1.55, 1, .1, M.wood);
  solid(2.3, .9, -7.55, 1, 1.8, .7, M.wood);
  refs.mirror = group(4.5, 0, -7.82, 0, 'mirror');
  box(0, 1.55, 0, 1.15, 1.85, .08, M.brass, refs.mirror); box(0, 1.55, .045, .98, 1.68, .02, std({ color: 0x8a9aa5, metalness: .9, roughness: .25 }), refs.mirror);
  refs.mirrorText = new THREE.Mesh(new THREE.PlaneGeometry(.94, 1.3), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, map: art.sheet(256, 360, g => {
    g.textAlign = 'center'; g.fillStyle = '#b9e8d8'; g.font = 'italic 24px Georgia'; g.fillText('les bougies', 128, 50);
    g.font = 'bold 38px Georgia'; ['BLANCHE', 'ROUGE', 'NOIRE', 'BLEUE'].forEach((t, i) => g.fillText(`${i + 1}. ${t}`, 128, 115 + i * 62));
  }) })); refs.mirrorText.position.set(0, 1.55, .07); refs.mirrorText.visible = false; refs.mirror.add(refs.mirrorText);
  refs.drawing = group(1.87, 1.5, -6, Math.PI / 2, 'drawing');
  panel(0, 0, 0, .55, .42, art.sheet(256, 200, g => {
    g.fillStyle = '#ded6bd'; g.fillRect(0, 0, 256, 200); g.lineWidth = 4; g.strokeStyle = '#2d3f7a';
    g.beginPath(); g.arc(60, 90, 18, 0, 7); g.moveTo(60, 108); g.lineTo(60, 160); g.moveTo(35, 130); g.lineTo(85, 130); g.stroke();
    g.strokeStyle = '#111'; g.beginPath(); g.ellipse(160, 60, 17, 28, 0, 0, 7); g.moveTo(160, 88); g.lineTo(135, 175); g.lineTo(185, 175); g.closePath(); g.stroke();
    g.strokeStyle = '#8b2a1d'; g.strokeRect(205, 45, 35, 120);
  }), 0, refs.drawing, { emissive: 0x181509 });
  solid(2.6, .25, -1, .9, .45, .6, M.green); for (let i = 0; i < 6; i++) box(3.6 + i * .22, .07 + (i % 2) * .02, -2 + Math.sin(i * 3) * .4, .13, .13, .13, [M.cloth, M.blue, M.brass][i % 3]);
  // Trappe et échelle
  refs.hatch = group(3.4, 2.96, -2.2, 0, 'hatch'); box(0, 0, 0, .95, .07, .95, M.wood, refs.hatch); const ring = new THREE.Mesh(new THREE.TorusGeometry(.09, .018, 8, 18), M.brass); ring.position.y = -.09; refs.hatch.add(ring);
  refs.ladder = group(3.4, 0, -2.2, 0, 'ladder'); for (const s of [-.3, .3]) box(s, 1.5, 0, .07, 3, .07, M.wood, refs.ladder); for (let i = 1; i < 9; i++) box(0, i * .33, 0, .6, .05, .07, M.wood, refs.ladder); refs.ladder.visible = false;

  // ───── Grenier (zone séparée) ─────
  box(30, -.1, 0, 10, .2, 8, M.attic); box(30, 2.75, 0, 10, .15, 8, M.attic);
  wallX(25, -4, 4, null, M.attic); wallX(35, -4, 4, M.attic, null); wallZ(-4, 25, 35, null, M.attic); wallZ(4, 25, 35, M.attic, null);
  for (let x = 26; x < 35; x += 2) { box(x, 2.6, 0, .16, .18, 8, M.dark); for (const z of [-3.7, 3.7]) box(x, 1.35, z, .16, 2.7, .16, M.dark); }
  for (const [x, z, s] of [[27, -3, 1.1], [27.4, -2, .7], [26, 2.6, .9], [32, 3, .8], [33.8, -3, 1]]) solid(x, s / 2, z, s, s, s, M.wood);
  for (const [x, z] of [[29, 3], [31.5, -2.8]]) { solid(x, .7, z, .9, 1.4, .7, M.sheet); box(x, 1.55, z, .5, .4, .45, M.sheet); }
  refs.trunk = group(34.2, 0, 0, -Math.PI / 2, 'trunk'); box(0, .3, 0, 1.3, .6, .7, M.dark, refs.trunk); for (const s of [-.45, .45]) box(s, .31, 0, .08, .64, .74, M.brass, refs.trunk);
  refs.lid = new THREE.Group(); refs.lid.position.set(0, .62, -.35); refs.trunk.add(refs.lid); box(0, .08, .35, 1.34, .16, .74, M.wood, refs.lid); collide(34.2, 0, .75, 1.35);
  refs.atticDown = group(25.8, 0, 0, 0, 'atticDown'); box(0, .03, 0, 1, .06, 1, M.black, refs.atticDown); for (const s of [-.28, .28]) box(s, .45, -.35, .07, .9, .07, M.wood, refs.atticDown); box(0, .65, -.35, .6, .05, .07, M.wood, refs.atticDown);
  // ACTE II — Grenier : une scène figée, des cartons ouverts et des traces qui montent vers la trappe.
  remainsOnChair(30.8, -1.4, Math.PI);
  bloodPool(30.8, -1.4, 1.7, 1.1, 11);
  bloodStain(34.89, 1.4, -1.8, -Math.PI / 2, 1.15, 1.4, 24);
  for (let i = 0; i < 5; i++) { const stain = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, .55 + i*.12), flat(0x641016, .9)); stain.position.set(29.2 + i*.22, .035, -3.1 + i*.08); scene.add(stain); }


  // ───── Cave ─────
  box(-30, -.1, 0, 10, .2, 10, M.stone); box(-30, 3.1, 0, 10, .2, 10, M.stone);
  wallX(-35, -5, 5, null, M.stone); wallX(-25, -5, 5, M.stone, null); wallZ(-5, -35, -25, null, M.stone); wallZ(5, -35, -25, M.stone, null);
  refs.stairs = group(-30, 0, 4.4, 0, 'stairs'); for (let i = 0; i < 5; i++) box(0, .1 + i * .22, i * .11, 1.6, .2 + i * .02, .2, M.wood, refs.stairs); box(0, 2, .5, 1.5, 1.8, .06, M.black, refs.stairs);
  const circle = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.68, 48), new THREE.MeshBasicMaterial({ color: 0x5a120c })); circle.rotation.x = -Math.PI / 2; circle.position.set(-30, .02, -1); scene.add(circle);
  refs.candles = {};
  for (const [id, col, x, z] of [['rouge', 0x8c1f18, -31.5, -1], ['noire', 0x111111, -28.5, -1], ['bleue', 0x1d3f86, -30, .5], ['blanche', 0xd9d3c0, -30, -2.5]]) {
    const g = group(x, 0, z, 0, 'candle:' + id); cyl(0, .4, 0, .2, .8, M.stone, g, .26); cyl(0, 1.02, 0, .065, .45, flat(col, .5), g);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc36b, toneMapped: false })); flame.scale.y = 2; flame.position.y = 1.34; flame.visible = false; g.add(flame);
    refs.candles[id] = flame; collide(x, z, .45, .45);
  }
  solid(-30, .5, -4.4, 2.2, 1, .7, M.stone);
  // ACTE III — Cave : l'ancien cercle n'est pas décoratif, il a été tracé dans le sang.
  bloodStain(-34.89, 1.35, -1.2, Math.PI / 2, 1.2, 1.5, 31);
  bloodStain(-25.11, 1.55, 2.2, -Math.PI / 2, 1.0, 1.3, 33);
  bloodPool(-30, -1, 3.1, 2.5, 17);
  hangingFigure(-33.4, 2.7, Math.PI / 2);

  for (let i = 0; i < 9; i++) { const g = group(-34.88, 1.2 + (i * 5 % 4) * .4, -4 + i, Math.PI / 2); panel(0, 0, 0, .5, .65, art.portrait(i, true), 0, g); }

  // Zones de visée invisibles : les petits objets restent faciles à toucher au doigt.
  const ghostly = new THREE.MeshBasicMaterial({ visible: false });
  for (const [g, sx, sy, sz, y] of [[refs.ladder, .75, 2.9, .2, 1.5], [refs.crochet, .85, .22, .35, .04], [refs.letter, .42, .16, .34, .04],
    [refs.score, .42, .14, .5, .03], [refs.journal, .44, .16, .54, .02], [refs.hatch, 1, .2, 1, -.05]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), ghostly); h.position.y = y; g.add(h);
  }


  // ───── ACTE IV — Forêt nocturne ─────
  const forestFloor = flat(0x171d18), bark = flat(0x211b16), pine = flat(0x101b17), moss = flat(0x263328);
  box(60, -.16, 0, 34, .3, 34, forestFloor);
  // Chemin de terre, balises et arbres en silhouettes.
  box(60, .005, 0, 3.2, .025, 30, flat(0x30291f));
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? -1 : 1, z = -14 + (i * 11 % 29), x = 60 + side * (4.5 + (i % 4) * 1.6);
    cyl(x, 2.2, z, .22, 4.4, bark);
    for (let j = 0; j < 3; j++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.35 - j * .2, 2.5, 7), j === 1 ? moss : pine);
      crown.position.set(x, 3.2 + j * .9, z); crown.castShadow = true; scene.add(crown);
    }
    collide(x, z, .7, .7);
  }
  for (let z = 7; z >= -9; z -= 4) {
    const post = group(61.9, 0, z, 0);
    box(0, .8, 0, .12, 1.6, .12, bark, post);
    box(0, 1.35, -.04, .42, .24, .08, flat(0x8c7a50), post);
  }
  refs.forestRadio = group(60, 0, 4.1, 0, 'forestRadio');
  box(0, .85, 0, .6, .5, .35, flat(0x25231e), refs.forestRadio);
  box(0, 1.15, -.02, .38, .08, .22, flat(0x76664b), refs.forestRadio);
  cyl(.18, 1.35, 0, .025, .42, M.dark, refs.forestRadio);
  refs.forestTrail = group(60, 0, -3.2, 0, 'forestTrail');
  box(0, 1.2, 0, .8, 1.4, .08, flat(0x594a35), refs.forestTrail);
  box(0, 1.2, -.05, .58, .08, .02, flat(0xb39a62), refs.forestTrail);
  refs.buildingDoor = group(72, 0, -1.2, 0, 'buildingDoor');
  box(0, 1.25, 0, 1.5, 2.5, .18, flat(0x171817), refs.buildingDoor);
  box(0, 2.7, -.02, 2.2, .16, .3, flat(0x332c25), refs.buildingDoor);
  // ───── ACTE V — Bâtiment abandonné ─────
  const concrete = flat(0x3c3b36), rust = flat(0x38251f);
  box(100, -.15, 0, 14, .3, 12, flat(0x292a27));
  box(100, 3.2, 0, 14, .25, 12, concrete);
  box(93, 1.55, 0, .25, 3.1, 12, concrete);
  box(107, 1.55, 0, .25, 3.1, 12, concrete);
  box(100, 1.55, -6, 14, 3.1, .25, concrete);
  box(96.4, 1.55, 6, 6.8, 3.1, .25, concrete);
  box(104.9, 1.55, 6, 4.2, 3.1, .25, concrete);
  box(100, 2.9, 6, 1.8, .35, .25, rust);
  for (let x = 95; x <= 105; x += 2.5) {
    box(x, .05, -5.7, .08, 2.6, .08, rust);
    box(x, 2.65, -5.7, .08, .08, .08, rust);
  }
  // Néons cassés et poste d'écoute.
  for (const [x, z] of [[96, -2.5], [104, 2.5]]) {
    const lamp = new THREE.PointLight(0x9ab4a0, .65, 7); lamp.position.set(x, 2.6, z); scene.add(lamp);
    box(x, 2.85, z, 1.2, .05, .12, flat(0x6a8275, .3, .2));
  }
  const desk = group(100, 0, -1.6);
  solid(100, .78, -1.6, 2.6, .12, 1.1, rust, desk);
  for (const x of [-1.1, 1.1]) for (const z of [-.35, .35]) box(x, .38, z, .08, .76, .08, M.dark, desk);
  refs.buildingTape = group(100, .88, -1.65, 0, 'buildingTape');
  box(0, .04, 0, .38, .08, .28, flat(0x171717), refs.buildingTape);
  box(0, .09, -.02, .18, .015, .12, flat(0x9b8060), refs.buildingTape);
  refs.buildingExit = group(105, 0, -3.8, 0, 'buildingExit');
  box(0, 1.2, 0, 1.5, 2.4, .16, rust, refs.buildingExit);
  collide(105, -3.8, 1.6, .3);

  // ───── ACTE VI — Complexe souterrain ─────
  const labFloor = flat(0x252a29), labWall = flat(0x343a38), labMetal = flat(0x555b56, .42, .55), warning = flat(0x6f241b, .45, .2);
  box(130, -.16, 0, 12, .3, 12, labFloor); box(130, 3.15, 0, 12, .25, 12, labWall);
  box(124, 1.5, 0, .22, 3, 12, labWall); box(136, 1.5, 0, .22, 3, 12, labWall);
  box(130, 1.5, -6, 12, 3, .22, labWall); box(130, 1.5, 6, 4.5, 3, .22, labWall);
  box(126.25, 1.5, 6, 4.5, 3, .22, labWall); box(133.75, 1.5, 6, 4.5, 3, .22, labWall);
  collide(124, 0, .3, 12); collide(136, 0, .3, 12); collide(130, -6, 12, .3); collide(126.25, 6, 4.5, .3); collide(133.75, 6, 4.5, .3);
  for (let x = 125; x <= 135; x += 2) { box(x, 2.86, 0, .08, .08, 11.5, labMetal); box(x, .12, 0, .06, .12, 11.5, labMetal); }
  for (const z of [-4.5, 0, 4.5]) box(130, 2.92, z, 10.8, .07, .08, warning);
  const fusePositions = [['A', 126.2, -1.6], ['B', 133.8, -1.6], ['C', 130, 2.5]];
  for (const [id, x, z] of fusePositions) { const g = group(x, 0, z, 0, 'facilityFuse' + id); box(0, 1.35, 0, .82, 1.05, .28, labMetal, g); box(0, 1.42, -.16, .56, .56, .025, flat(0x111614), g); box(0, 1.48, -.19, .12, .34, .08, warning, g); for (const side of [-1, 1]) cyl(side * .28, 1.82, -.16, .035, .06, flat(0xb78d55), g, .035); box(0, 2.05, -.17, .35, .08, .04, flat(0x9c3025), g); }
  const terminal = group(130, 0, -4.65, 0, 'facilityConsole'); box(0, 1.15, 0, 1.5, 1.55, .55, labMetal, terminal); box(0, 1.65, -.29, 1.12, .72, .035, flat(0x142522), terminal); box(0, .45, -.3, .9, .06, .04, warning, terminal);
  const blastDoor = group(130, 0, -5.72, 0, 'facilityExit'); box(0, 1.35, 0, 1.8, 2.7, .22, labMetal, blastDoor); box(0, 2.72, -.14, 2.1, .14, .3, warning, blastDoor);
  for (const [x, z] of [[125.3, 3.7], [134.7, 3.7]]) { solid(x, .48, z, 1.2, .9, 2.1, labMetal); box(x, 1.02, z - .25, .92, .08, 1.35, flat(0x8b887c)); box(x, 1.12, z - .25, .72, .015, .9, flat(0xbdb59e)); }
  bloodPool(130, .2, 2.2, 1.1, 41); bloodStain(124.12, 1.35, -2.8, Math.PI / 2, 1.1, 1.5, 42); bloodStain(135.88, 1.45, 2.8, -Math.PI / 2, 1.05, 1.4, 43);
  for (let i = 0; i < 6; i++) { const folder = group(127.2 + i * .7, .03, -3.2 + (i % 2) * .25); box(0, .04, 0, .42, .08, .3, i % 2 ? warning : flat(0x7d7159), folder); }

  return { colliders, doors, refs };
}
