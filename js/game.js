/* CELLULE9 — browser FPS, three.js r128.
 * Port de containers au coucher du soleil : 8 vagues + boss en 3 phases.
 */
(function () {
'use strict';

// ---------- utilitaires ----------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const TAU = Math.PI * 2;

const DMG_MUL = 1.25;        // multiplicateur des attaques du joueur
const ARENA = 88;            // demi-taille de la zone jouable
const ARMOR_START = 150;     // armure de départ (et maximum de base)
const ARMOR_REGEN = 55;      // par seconde
const ARMOR_DELAY = 1.0;     // secondes sans dégâts avant recharge
const OD_DURATION = 8;       // Overdrive de base, en secondes
const OD_RATE = 0.45;        // multiplicateur de délai entre tirs (2.2× la cadence)

const WEAPONS = {
  rifle:   { name: 'ASSAULT RIFLE',   dmg: 24, rate: 0.1,  mag: 30, res: 180, reload: 1.8, auto: true,  spread: 0.012, sfx: 'rifle' },
  shotgun: { name: 'PUMP SHOTGUN',    dmg: 9,  pellets: 8, rate: 0.45, mag: 6, res: 42, reload: 0.5, perShell: true, auto: false, spread: 0.055, sfx: 'shotgun' },
  rocket:  { name: 'ROCKET LAUNCHER', dmg: 140, radius: 5, rate: 1.1, mag: 1, res: 8, reload: 2.4, auto: false, sfx: 'rocket' },
  grenade: { name: 'FRAG GRENADE',    radius: 6, dmg: 150, rate: 0.8, mag: 4, res: 0, auto: false },
  melee:   { name: 'COMBAT KNIFE',    dmg: 60, range: 2.4, rate: 0.45, mag: 1, res: 0, auto: false },
};
const ORDER = ['rifle', 'shotgun', 'rocket', 'grenade', 'melee'];
const AMMO_PICK = { rifle: 30, shotgun: 6, rocket: 2, grenade: 1 };

const ENEMY = {
  merc:  { hp: 70,  speed: 3.1, range: 17, rate: 1.3, dmg: 9,  score: 100 },
  robot: { hp: 60,  speed: 4.2, range: 2.2, rate: 0.9, dmg: 14, score: 120, melee: true },
  dog:   { hp: 40,  speed: 7.2, range: 13, rate: 0.4, dmg: 5,  score: 80 },
  exo:   { hp: 240, speed: 2.3, range: 16, rate: 1.6, dmg: 18, score: 300 },
  boss:  { hp: 900, speed: 2.6, range: 18, rate: 1.1, dmg: 18, score: 5000 },
};

const WAVES = [
  { merc: 4 },
  { merc: 5, robot: 2 },
  { merc: 4, dog: 3, robot: 2 },
  { merc: 5, robot: 3, dog: 3 },
  { merc: 4, robot: 4, dog: 4, exo: 1 },
  { merc: 5, robot: 4, dog: 4, exo: 1 },
  { merc: 6, robot: 5, dog: 5, exo: 2 },
  { merc: 4, robot: 3, exo: 1, boss: 1 },
];

const UPGRADES = [
  { name: 'Combat Vitals',   desc: '+20 max health',              apply() { P.maxHp += 20; P.hp += 20; } },
  { name: 'Ceramic Plates',  desc: '+25 max armor',               apply() { P.maxArmor += 25; P.armor += 25; } },
  { name: 'Extended Mags',   desc: '+20% magazine size',          apply() { U.magMul *= 1.2; } },
  { name: 'Hollow Points',   desc: '+10% weapon damage',          apply() { U.dmgMul *= 1.1; } },
  { name: 'Quick Hands',     desc: '-15% reload time',            apply() { U.reloadMul *= 0.85; } },
  { name: 'Adrenal Surge',   desc: '+1 s Overdrive, faster charge', apply() { U.odDur += 1; U.odGain *= 1.2; } },
];

const RANKS = [['D', 0], ['C', 800], ['B', 2000], ['A', 4000], ['S', 7000], ['SS', 11000], ['SSS', 16000]];

// ---------- état ----------
let P, U, ammo, cur, lastCur, enemies, pickups, projectiles, particles, decals, tracers, telegraphs, S, od, cd, swapT, reloadT, kick, knifeT, aimT, mouseFire, padFire, touchFire, mouseAim, padAim, touchAim, rankIdx, lastShotT;

function freshState() {
  P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: true, eye: 1.7, hp: 100, maxHp: 100,
        armor: ARMOR_START, maxArmor: ARMOR_START, lastHitT: -9, yaw: 0, pitch: 0,
        slideT: 0, slideSpeed: 0, slideDir: { x: 0, z: 0 }, airborne: false, lastSlideT: -9 };
  U = { magMul: 1, dmgMul: 1, reloadMul: 1, odDur: OD_DURATION, odGain: 1 };
  ammo = {};
  for (const k of ORDER) ammo[k] = { mag: WEAPONS[k].mag, res: WEAPONS[k].res };
  ammo.grenade.mag = 4;
  cur = 'rifle'; lastCur = 'shotgun';
  enemies = []; pickups = []; projectiles = []; particles = []; decals = []; tracers = []; telegraphs = [];
  S = { state: 'title', time: 0, score: 0, kills: 0, headshots: 0, lastKillT: -9, lastSwapT: -9,
        wave: -1, queue: [], spawnT: 0, waveActive: false, bannerT: 0, shake: 0, hitStop: 0, hitMarkT: 0, dmgFlash: 0,
        rankPts: 0, bestRank: 'D' };
  od = { on: false, t: 0, meter: 0 };
  cd = 0; swapT = 0; reloadT = 0; kick = 0; knifeT = 0; aimT = 0; lastShotT = -9;
  mouseFire = padFire = touchFire = mouseAim = padAim = touchAim = false;
  rankIdx = 0;
}

// ---------- three.js ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a2230);
scene.fog = new THREE.FogExp2(0x3a2b33, 0.011);
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);
const viewRoot = new THREE.Group();   // arme et bras, attachés à la caméra
camera.add(viewRoot);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const sun = new THREE.DirectionalLight(0xffa868, 1.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 260 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x7b86a0, 0x2a2019, 0.6));
const lampLights = [];
for (let i = 0; i < 3; i++) {
  const l = new THREE.PointLight(0xffc27a, 0.9, 26, 1.6);
  scene.add(l);
  lampLights.push(l);
}

// ---------- monde ----------
const worldMeshes = [];
const colliders = [];

function concreteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6a6862';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = Math.random() < 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.08})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.strokeStyle = 'rgba(30,28,26,0.3)';
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-40, 40), y + rnd(-40, 40)); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  return t;
}

function addBox(w, h, d, color, x, y, z, opt) {
  opt = opt || {};
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color, roughness: opt.rough !== undefined ? opt.rough : 0.7,
      metalness: opt.metal !== undefined ? opt.metal : 0.25,
      emissive: opt.emit || 0x000000, emissiveIntensity: opt.ei || 0,
    })
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  if (opt.world !== false) worldMeshes.push(m);
  if (opt.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: opt.top !== undefined ? opt.top : y + h / 2 });
  return m;
}

function buildWorld() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ map: concreteTexture(), roughness: 0.9, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({ color: 0x18262e, roughness: 0.12, metalness: 0.7 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.6;
  scene.add(water);

  // containers
  const CONT = [0x9a3b2a, 0x2d4f6b, 0x3a6b3a, 0x8a7a2a, 0x5b5b5b, 0x6e3a5a, 0x7a3d1c, 0x2f3f2f];
  for (let gz = -ARENA + 3; gz <= ARENA - 3; gz += 9) {
    for (let gx = -ARENA + 4; gx <= ARENA - 4; gx += 13) {
      if (Math.random() < 0.3) continue;
      const x = gx + rnd(-1.5, 1.5), z = gz + rnd(-0.8, 0.8);
      if (Math.hypot(x, z) < 10) continue;
      const horiz = Math.random() < 0.5;
      const w = horiz ? 6 : 2.44, d = horiz ? 2.44 : 6;
      const h = Math.random() < 0.4 ? 2 : (Math.random() < 0.5 ? 3 : 1);
      const col = pick(CONT);
      for (let l = 0; l < h; l++) {
        addBox(w, 2.6, d, col, x, 1.3 + l * 2.6, z, { collide: l === 0, top: h * 2.6 });
      }
    }
  }

  // grue portique à l'est
  for (const zz of [-14, 14]) addBox(3, 34, 3, 0xb8891e, 96, 17, zz, { world: false, collide: false });
  addBox(4, 3, 34, 0xb8891e, 96, 33, 0, { world: false });
  addBox(60, 2.2, 3, 0xb8891e, 62, 30, 0, { world: false });
  addBox(6, 4, 4, 0x2a2a2a, 70, 27, 0, { world: false });

  // reach-stacker
  addBox(4.5, 2.2, 3, 0xe0b010, -40, 1.6, 30, { collide: true, top: 2.7 });
  addBox(1.6, 1.8, 2.2, 0x222222, -41.6, 3.4, 30, { collide: true, top: 4.3 });
  addBox(0.8, 0.8, 4, 0xe0b010, -40, 3.2, 26, { world: true });

  // cargos au large
  for (const [x, z] of [[-150, -80], [-150, 70], [150, -60], [150, 90]]) {
    addBox(52, 8, 14, 0x2b3440, x, 1.5, z, { world: false });
    for (let i = 0; i < 5; i++) addBox(6, 2.6, 2.44, pick(CONT), x - 20 + i * 9, 6, z, { world: false });
  }

  // lampadaires
  const lampPos = [[-30, -30], [30, 30], [0, 62]];
  lampPos.forEach(([x, z], i) => {
    addBox(0.2, 8, 0.2, 0x222222, x, 4, z, { collide: false });
    addBox(1.1, 0.3, 0.5, 0xffd9a0, x, 8.1, z, { emit: 0xffd9a0, ei: 2, world: false });
    lampLights[i].position.set(x, 7.5, z);
  });

  // flaques
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(rnd(1.2, 3.8), 20),
      new THREE.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.04, metalness: 0.9, transparent: true, opacity: 0.92 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(rnd(-ARENA, ARENA), 0.02, rnd(-ARENA, ARENA));
    scene.add(m);
  }
}

// pluie
const RAIN_N = 1400;
const rainGeo = new THREE.BufferGeometry();
const rainArr = new Float32Array(RAIN_N * 6);
const rainSpeed = new Float32Array(RAIN_N);
for (let i = 0; i < RAIN_N; i++) {
  const x = rnd(-25, 25), y = rnd(0, 20), z = rnd(-25, 25);
  rainArr.set([x, y, z, x, y + 0.6, z], i * 6);
  rainSpeed[i] = rnd(18, 26);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xb8c4d8, transparent: true, opacity: 0.32 }));
scene.add(rain);

function updateRain(dt) {
  rain.position.set(P.x, 0, P.z);
  for (let i = 0; i < RAIN_N; i++) {
    const k = i * 6;
    let y = rainArr[k + 1] - rainSpeed[i] * dt;
    if (y < 0) y += 20;
    rainArr[k + 1] = y;
    rainArr[k + 4] = y + 0.6;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

// ---------- armes (vue) ----------
const MAT = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.6 : r, metalness: m === undefined ? 0.4 : m });
const gunDark = MAT(0x1d1f21, 0.5, 0.6);
const gunMid = MAT(0x3b3f44, 0.5, 0.6);
const skin = MAT(0x8a6a55, 0.8, 0);
const glove = MAT(0x1b1b1b, 0.9, 0);
const redLens = new THREE.MeshBasicMaterial({ color: 0xff2020 });

const weaponMeshes = {};
function buildWeaponMeshes() {
  const make = (key) => {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    if (key === 'rifle') {
      add(new THREE.BoxGeometry(0.08, 0.13, 0.55), gunDark, 0, 0, -0.2);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.3), gunDark, 0, 0.02, -0.6);
      add(new THREE.BoxGeometry(0.06, 0.2, 0.1), gunMid, 0, -0.14, 0.02);
      add(new THREE.BoxGeometry(0.06, 0.18, 0.08), gunMid, 0, -0.16, -0.22);
      add(new THREE.BoxGeometry(0.05, 0.1, 0.12), gunDark, 0, 0.12, -0.16);     // optique
      const lens = add(new THREE.BoxGeometry(0.06, 0.07, 0.02), gunDark, 0, 0.12, -0.23);
      lens.userData.dot = true;
    } else if (key === 'shotgun') {
      add(new THREE.BoxGeometry(0.09, 0.14, 0.7), gunDark, 0, 0, -0.3);
      add(new THREE.BoxGeometry(0.05, 0.06, 0.45), gunMid, 0, 0.04, -0.4);      // canon
      const pump = add(new THREE.BoxGeometry(0.09, 0.08, 0.2), gunMid, 0, -0.05, -0.42);
      pump.userData.pump = true;
      add(new THREE.BoxGeometry(0.06, 0.16, 0.1), gunMid, 0, -0.14, 0.1);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.16), gunMid, 0.0, 0.1, -0.15);   // rails de visée mécaniques
      add(new THREE.BoxGeometry(0.03, 0.05, 0.03), gunDark, 0, 0.14, -0.06);
      add(new THREE.BoxGeometry(0.03, 0.05, 0.03), gunDark, 0, 0.14, -0.62);
    } else if (key === 'rocket') {
      add(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 10), MAT(0x3c4a32, 0.6, 0.2), 0, 0.02, -0.4).rotation.x = Math.PI / 2;
      add(new THREE.BoxGeometry(0.08, 0.16, 0.12), gunDark, 0, -0.14, 0.02);
    } else if (key === 'grenade') {
      add(new THREE.SphereGeometry(0.09, 12, 10), MAT(0x3c4a32, 0.8, 0.1), 0.02, -0.02, -0.2);
    } else if (key === 'melee') {
      add(new THREE.BoxGeometry(0.04, 0.03, 0.3), MAT(0xc8ccd2, 0.2, 0.9), 0, 0.02, -0.28);
      add(new THREE.BoxGeometry(0.06, 0.1, 0.08), gunDark, 0, -0.04, -0.06);
    }
    g.visible = false;
    viewRoot.add(g);
    return g;
  };
  for (const k of ORDER) weaponMeshes[k] = make(k);
  // bras
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), glove);
  armL.position.set(-0.18, -0.22, 0.25); armL.rotation.set(0.2, 0.25, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.55), glove);
  armR.position.set(0.18, -0.24, 0.22); armR.rotation.set(0.2, -0.2, 0);
  viewRoot.add(armL, armR);
  viewRoot.position.set(0.26, -0.24, -0.5);
}

// ---------- ennemis ----------
function buildEnemy(kind) {
  const g = new THREE.Group();
  const meshes = [];
  const legs = [];
  const add = (geo, mat, x, y, z, part) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.userData.part = part || 'body';
    g.add(m);
    meshes.push(m);
    return m;
  };
  if (kind === 'dog') {
    const body = MAT(0x3a3f44, 0.5, 0.6), accent = MAT(0x1b1f22, 0.4, 0.7);
    add(new THREE.BoxGeometry(1.0, 0.4, 0.4), body, 0, 0.75, 0);
    add(new THREE.BoxGeometry(0.3, 0.3, 0.3), body, 0.62, 0.9, 0, 'head');
    add(new THREE.BoxGeometry(0.25, 0.2, 0.25), accent, -0.05, 1.1, 0);       // tourelle
    add(new THREE.BoxGeometry(0.06, 0.06, 0.4), accent, 0.05, 1.12, 0.3);     // canon
    for (const [x, z] of [[0.32, 0.14], [0.32, -0.14], [-0.32, 0.14], [-0.32, -0.14]]) {
      legs.push(add(new THREE.BoxGeometry(0.1, 0.5, 0.1), accent, x, 0.25, z, 'leg'));
    }
  } else if (kind === 'exo' || kind === 'boss') {
    const s = kind === 'boss' ? 1.35 : 1;
    const plate = MAT(0x3b4a2a, 0.55, 0.5), dark = MAT(0x1a1f14, 0.6, 0.5);
    const core = new THREE.MeshStandardMaterial({ color: 0x44ddff, emissive: 0x44ddff, emissiveIntensity: 1.6 });
    add(new THREE.BoxGeometry(0.9 * s, 1.0 * s, 0.6 * s), plate, 0, 1.7 * s, 0);
    add(new THREE.SphereGeometry(0.16 * s, 12, 10), core, 0, 1.7 * s, 0.34 * s, 'weak');
    add(new THREE.SphereGeometry(0.22 * s, 12, 10), dark, 0, 2.5 * s, 0, 'head');
    add(new THREE.BoxGeometry(0.3 * s, 1.0 * s, 0.3 * s), plate, -0.7 * s, 1.8 * s, 0, 'arm');
    add(new THREE.BoxGeometry(0.3 * s, 1.0 * s, 0.3 * s), plate, 0.7 * s, 1.8 * s, 0, 'arm');
    legs.push(add(new THREE.BoxGeometry(0.36 * s, 1.1 * s, 0.36 * s), dark, -0.3 * s, 0.6 * s, 0, 'leg'));
    legs.push(add(new THREE.BoxGeometry(0.36 * s, 1.1 * s, 0.36 * s), dark, 0.3 * s, 0.6 * s, 0, 'leg'));
  } else {
    // humanoïde : mercenaire masqué ou robot blanc
    const isRobot = kind === 'robot';
    const torso = isRobot ? MAT(0xe8ecef, 0.35, 0.2) : MAT(0x2c3a33, 0.8, 0.1);
    const limb = isRobot ? MAT(0xd9dee3, 0.35, 0.2) : MAT(0x222a25, 0.8, 0.1);
    add(new THREE.BoxGeometry(0.5, 0.72, 0.3), isRobot ? torso : MAT(0x1a1f1c, 0.7, 0.2), 0, 1.15, 0);
    add(new THREE.BoxGeometry(0.46, 0.2, 0.28), limb, 0, 0.75, 0);
    legs.push(add(new THREE.BoxGeometry(0.2, 0.72, 0.22), limb, -0.13, 0.38, 0, 'leg'));
    legs.push(add(new THREE.BoxGeometry(0.2, 0.72, 0.22), limb, 0.13, 0.38, 0, 'leg'));
    add(new THREE.BoxGeometry(0.16, 0.66, 0.16), limb, -0.34, 1.12, 0, 'arm');
    add(new THREE.BoxGeometry(0.16, 0.66, 0.16), limb, 0.34, 1.12, 0, 'arm');
    if (isRobot) {
      add(new THREE.SphereGeometry(0.19, 12, 10), torso, 0, 1.62, 0, 'head');
      add(new THREE.BoxGeometry(0.26, 0.07, 0.06), MAT(0x0b0d10, 0.2, 0.6), 0, 1.64, 0.17, 'head');
    } else {
      add(new THREE.SphereGeometry(0.19, 12, 10), MAT(0x3a3d38, 0.8, 0), 0, 1.6, 0, 'head');
      const wolf = Math.random() < 0.5;
      add(new THREE.BoxGeometry(0.26, 0.2, 0.1), MAT(wolf ? 0x9a8a6a : 0x7a6038, 0.7, 0), 0, 1.58, 0.16, 'head');
      if (wolf) add(new THREE.BoxGeometry(0.2, 0.06, 0.12), MAT(0x2b2620, 0.7, 0), 0, 1.7, 0.16, 'head');
      add(new THREE.BoxGeometry(0.3, 0.1, 0.3), MAT(0x101210, 0.9, 0), 0, 1.78, 0, 'head');
    }
  }
  const s = kind === 'boss' ? 1.35 : 1;
  g.scale.set(1, 1, 1);
  scene.add(g);
  return { g, legs, meshes, s };
}

const enemyFactory = (kind, x, z) => {
  const built = buildEnemy(kind);
  const cfg = ENEMY[kind];
  const e = {
    kind, cfg, g: built.g, legs: built.legs, meshes: built.meshes,
    x, z, hp: cfg.hp, maxHp: cfg.hp, cd: rnd(0.3, 1.2), dead: false, dt: 0,
    flash: 0, boss: kind === 'boss', phase: 1, tAdd: 6, tRocket: 4, removed: false, moving: false,
  };
  built.g.position.set(x, 0, z);
  for (const m of built.meshes) m.userData.enemy = e;
  return e;
};

function blockedAt(x, z, r) {
  for (const c of colliders) {
    if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
  }
  return false;
}

function spawnEnemy(kind, nearX, nearZ) {
  let x = 0, z = 0;
  for (let t = 0; t < 14; t++) {
    if (nearX !== undefined) {
      const a = Math.random() * TAU, r = rnd(3, 6);
      x = nearX + Math.cos(a) * r; z = nearZ + Math.sin(a) * r;
    } else {
      const a = Math.random() * TAU, r = rnd(24, 36);
      x = P.x + Math.cos(a) * r; z = P.z + Math.sin(a) * r;
    }
    x = clamp(x, -ARENA + 3, ARENA - 3);
    z = clamp(z, -ARENA + 3, ARENA - 3);
    if (!blockedAt(x, z, 0.8)) break;
  }
  const e = enemyFactory(kind, x, z);
  enemies.push(e);
  return e;
}

function pushOut(o, r) {
  for (const c of colliders) {
    if (o.feet !== undefined && o.feet >= c.top - 0.1) continue;
    const cx = clamp(o.x, c.minX, c.maxX), cz = clamp(o.z, c.minZ, c.maxZ);
    const dx = o.x - cx, dz = o.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2), push = r - d;
      o.x += (dx / d) * push;
      o.z += (dz / d) * push;
    } else {
      const left = o.x - c.minX, right = c.maxX - o.x, back = o.z - c.minZ, fwd = c.maxZ - o.z;
      const m = Math.min(left, right, back, fwd);
      if (m === left) o.x = c.minX - r;
      else if (m === right) o.x = c.maxX + r;
      else if (m === back) o.z = c.minZ - r;
      else o.z = c.maxZ + r;
    }
  }
}

// ---------- effets ----------
const sharedBox = new THREE.BoxGeometry(0.07, 0.07, 0.07);
function spawnParticle(x, y, z, color, vel, life, grav) {
  const m = new THREE.Mesh(sharedBox, new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  scene.add(m);
  particles.push({ m, vx: vel[0], vy: vel[1], vz: vel[2], life, max: life, grav: grav || 0 });
}
function sparks(x, y, z, n, color) {
  for (let i = 0; i < n; i++) spawnParticle(x, y, z, color || 0xffc070, [rnd(-3, 3), rnd(1, 4), rnd(-3, 3)], rnd(0.2, 0.5), 12);
}
function tracer(ax, ay, az, bx, by, bz, color, life) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([ax, ay, az, bx, by, bz], 3));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(l);
  tracers.push({ l, life, max: life });
}
function addDecal(x, y, z, nx, ny, nz) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8),
    new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.8 }));
  m.position.set(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02);
  m.lookAt(m.position.x + nx, m.position.y + ny, m.position.z + nz);
  scene.add(m);
  decals.push({ m, life: 8 });
  if (decals.length > 80) { const d = decals.shift(); scene.remove(d.m); }
}
function floatText(x, y, z, text, cls) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('div');
  el.className = 'float ' + (cls || '');
  el.textContent = text;
  el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
  el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
  $('floats').appendChild(el);
  setTimeout(() => el.remove(), 900);
}
let bannerTimer = 0;
function banner(text) {
  const el = $('announce');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 1600);
}
function flashHit(kind) {
  S.hitMarkT = 0.18;
  const cr = $('cross');
  cr.classList.toggle('head', kind === 'head');
  cr.classList.add('hitting');
  setTimeout(() => cr.classList.remove('hitting', 'head'), 120);
}

function explode(x, y, z, radius, dmg) {
  SFX.play('boom');
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9 }));
  ball.position.set(x, y, z);
  scene.add(ball);
  particles.push({ m: ball, fx: true, life: 0.45, max: 0.45, grow: radius * 0.8 });
  for (let i = 0; i < 26; i++) spawnParticle(x, y, z, pick([0x6a5a48, 0x333333, 0xffb060]), [rnd(-7, 7), rnd(2, 9), rnd(-7, 7)], rnd(0.5, 1.1), 14);
  const dp = Math.hypot(P.x - x, P.z - z);
  S.shake = Math.max(S.shake, clamp(1.2 - dp / 14, 0, 1));
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > radius) continue;
    const falloff = 1 - (d / radius) * 0.5;
    damageEnemy(e, dmg * falloff * DMG_MUL * U.dmgMul, 'body', new THREE.Vector3(x, y, z), 'blast');
  }
}

// ---------- tirs ----------
const ray = new THREE.Raycaster();
const dirV = new THREE.Vector3();
const camPosV = new THREE.Vector3();
function traceShot(spread) {
  dirV.set(0, 0, -1).applyQuaternion(camera.quaternion);
  if (spread) {
    dirV.x += rnd(-1, 1) * spread;
    dirV.y += rnd(-1, 1) * spread;
    dirV.normalize();
  }
  camera.getWorldPosition(camPosV);
  ray.set(camPosV, dirV);
  const enemyMeshes = [];
  for (const e of enemies) if (!e.dead) for (const m of e.meshes) enemyMeshes.push(m);
  const hits = ray.intersectObjects(enemyMeshes.concat(worldMeshes), false);
  if (!hits.length) return { point: camPosV.clone().add(dirV.clone().multiplyScalar(120)), none: true };
  const h = hits[0];
  if (h.object.userData.enemy === undefined) {
    // touche le monde : impact
    return { point: h.point, world: true, normal: h.face ? h.face.normal : dirV.clone().negate() };
  }
  return { point: h.point, enemy: h.object.userData.enemy, part: h.object.userData.part };
}
// on stocke l'ennemi sur chaque mesh pour la résolution

function applyShotHit(h, base) {
  if (!h || h.none) return;
  if (h.enemy) {
    const mult = h.part === 'head' ? 2.5 : h.part === 'weak' ? 2 : 1;
    const dmg = base * DMG_MUL * U.dmgMul * mult;
    damageEnemy(h.enemy, dmg, h.part, h.point, 'shot');
  } else if (h.world) {
    const n = h.normal;
    addDecal(h.point.x, h.point.y, h.point.z, n.x, n.y, n.z);
    sparks(h.point.x, h.point.y, h.point.z, 5);
  }
}

function damageEnemy(e, dmg, part, point, src) {
  if (e.dead) return;
  e.hp -= dmg;
  e.flash = 0.08;
  const head = part === 'head';
  const weak = part === 'weak';
  if (src === 'shot') {
    flashHit(head ? 'head' : 'hit');
    SFX.play(head ? 'head' : 'hit');
  }
  floatText(point.x, point.y, point.z, Math.round(dmg).toString(), head ? 'head' : '');
  if (weak) floatText(point.x, point.y + 0.3, point.z, 'WEAK POINT', 'armor');
  sparks(point.x, point.y, point.z, 4, head ? 0xff5a4a : 0xffa030);
  if (head) S.headshots++;
  if (e.hp <= 0) killEnemy(e, head, src);
}

function killEnemy(e, head, src) {
  e.dead = true;
  e.dt = 0;
  S.kills++;
  SFX.play('kill');
  const jumping = !P.onGround;
  const sliding = P.slideT > 0 || (S.time - P.lastSlideT < 0.35 && P.lastSlideT >= 0);
  let pts = e.cfg.score;
  if (head) { pts += 50; S.hitStop = 0.06; }
  if (sliding) pts += 150;
  if (jumping) pts += 100;
  if (S.time - S.lastSwapT < 1.5) pts += 40;
  addPoints(pts);
  if (sliding) banner('SLIDE KILL');
  S.lastKillT = S.time;
  od.meter = Math.min(100, od.meter + 8 * U.odGain);
  const p = e.g.position;
  if (e.boss) {
    S.bossDead = true;
  } else {
    dropLoot(p.x, p.z);
  }
  spawnDeathParticles(p.x, 1, p.z);
}

function spawnDeathParticles(x, y, z) {
  for (let i = 0; i < 10; i++) spawnParticle(x, y, z, pick([0x8a2a22, 0x3a4a3a, 0xbbbbbb]), [rnd(-2, 2), rnd(1, 3), rnd(-2, 2)], rnd(0.4, 0.9), 10);
}

function addPoints(n) {
  S.score += n;
  S.rankPts += n;
}
function currentRank() {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (S.rankPts >= RANKS[i][1]) idx = i;
  return idx;
}

// ---------- ramassage ----------
const pickupMats = {
  hp: new THREE.MeshStandardMaterial({ color: 0x3cff7a, emissive: 0x3cff7a, emissiveIntensity: 1.2 }),
  armor: new THREE.MeshStandardMaterial({ color: 0x3aa0ff, emissive: 0x3aa0ff, emissiveIntensity: 1.2 }),
  ammo: new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffd34a, emissiveIntensity: 0.9 }),
};
function dropLoot(x, z) {
  if (Math.random() < 0.35) spawnPickup('hp', x, z);
  else if (Math.random() < 0.3) spawnPickup('armor', x, z);
  if (Math.random() < 0.7) spawnPickup('ammo', x, z);
}
function spawnPickup(kind, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), pickupMats[kind]);
  m.position.set(x + rnd(-0.6, 0.6), 0.4, z + rnd(-0.6, 0.6));
  scene.add(m);
  pickups.push({ kind, m, t: 0 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.m.rotation.y += dt * 2;
    p.m.position.y = 0.4 + Math.sin(p.t * 3) * 0.08;
    const d = Math.hypot(p.m.position.x - P.x, p.m.position.z - P.z);
    if (d < 1.6) {
      if (p.kind === 'hp') P.hp = Math.min(P.maxHp, P.hp + 25);
      else if (p.kind === 'armor') P.armor = Math.min(P.maxArmor, P.armor + 25);
      else if (cur !== 'melee') {
        if (cur === 'grenade') ammo.grenade.mag = Math.min(6, ammo.grenade.mag + 1);
        else ammo[cur].res += AMMO_PICK[cur];
      }
      SFX.play('pickup');
      scene.remove(p.m);
      pickups.splice(i, 1);
    }
  }
}

// ---------- projectiles ----------
function fireRocket() {
  const d = camDir();
  const from = camPosV.clone().add(d.clone().multiplyScalar(1.0));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), MAT(0x9aa16a, 0.5, 0.3));
  m.rotation.x = Math.PI / 2;
  m.position.copy(from);
  m.lookAt(from.clone().add(d));
  scene.add(m);
  projectiles.push({ kind: 'rocket', m, v: d.clone().multiplyScalar(45), life: 3 });
  const f = new THREE.PointLight(0xffa040, 2, 6);
  f.position.copy(from);
  scene.add(f);
  setTimeout(() => scene.remove(f), 80);
}
function throwGrenade() {
  if (ammo.grenade.mag <= 0) return;
  ammo.grenade.mag--;
  const d = camDir();
  const from = camPosV.clone().add(d.clone().multiplyScalar(0.6));
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), MAT(0x3c4a32, 0.8, 0.1));
  m.position.copy(from);
  scene.add(m);
  const v = d.clone().multiplyScalar(13); v.y += 5;
  projectiles.push({ kind: 'nade', m, v, life: 2.0 });
  SFX.play('throw');
}
function camDir() {
  return new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.kind === 'rocket') {
      p.m.position.addScaledVector(p.v, dt);
      let boom = p.life <= 0 || p.m.position.y < 0.05 || blockedAt(p.m.position.x, p.m.position.z, 0.1);
      if (!boom) for (const e of enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.m.position.x, e.z - p.m.position.z) < 0.9 && p.m.position.y < 2.6) { boom = true; break; }
      }
      if (boom) {
        explode(p.m.position.x, Math.max(0.3, p.m.position.y), p.m.position.z, WEAPONS.rocket.radius, WEAPONS.rocket.dmg);
        scene.remove(p.m); projectiles.splice(i, 1);
      }
    } else {
      p.v.y -= 16 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.1) { p.m.position.y = 0.1; p.v.y *= -0.35; p.v.x *= 0.6; p.v.z *= 0.6; }
      if (p.life <= 0) {
        explode(p.m.position.x, p.m.position.y, p.m.position.z, WEAPONS.grenade.radius, WEAPONS.grenade.dmg);
        scene.remove(p.m); projectiles.splice(i, 1);
      }
    }
  }
}

// ---------- ennemis : IA ----------
function bossPhaseFor(hp) { return hp > 600 ? 1 : hp > 300 ? 2 : 3; }

function updateEnemy(e, dt) {
  if (e.dead) {
    e.dt += dt;
    e.g.rotation.x = Math.min(Math.PI / 2, e.dt * 5);
    e.g.position.y = -Math.min(e.dt * 0.25, 1.0);
    if (e.dt > 2.4 && !e.removed) { e.removed = true; scene.remove(e.g); }
    return;
  }
  e.flash = Math.max(0, e.flash - dt);
  const dx = P.x - e.x, dz = P.z - e.z;
  const d = Math.hypot(dx, dz);
  e.g.rotation.y = Math.atan2(dx, dz);
  e.cd -= dt;
  const c = e.cfg;
  let spd = c.speed;
  if (e.boss && e.phase === 3) spd *= 1.35;
  const stop = c.melee ? 1.6 : Math.min(c.range * 0.7, 11);
  e.moving = d > stop;
  if (e.moving) {
    e.x += (dx / d) * spd * dt;
    e.z += (dz / d) * spd * dt;
    pushOut(e, e.boss ? 1.0 : 0.5);
  }
  e.x = clamp(e.x, -ARENA + 2, ARENA - 2);
  e.z = clamp(e.z, -ARENA + 2, ARENA - 2);
  e.g.position.x = e.x;
  e.g.position.z = e.z;
  const sw = e.moving ? Math.sin(S.time * spd * 2.6) * 0.5 : 0;
  e.legs.forEach((l, i) => { l.rotation.x = i % 2 ? sw : -sw; });

  if (e.boss) bossLogic(e, dt, d);

  if (c.melee) {
    if (d < c.range + 0.5 && e.cd <= 0) { e.cd = c.rate; hurtPlayer(c.dmg); }
  } else if (d < c.range && e.cd <= 0) {
    e.cd = c.rate * rnd(0.8, 1.25);
    const acc = clamp(0.8 - d / 50, 0.35, 0.8);
    const oy = e.kind === 'dog' ? 0.9 : 1.4;
    tracer(e.x, oy, e.z, P.x, P.y + P.eye * 0.7, P.z, 0xffa060, 0.08);
    if (Math.random() < acc) hurtPlayer(c.dmg);
  }
}

function bossLogic(e, dt, d) {
  const ph = bossPhaseFor(e.hp);
  if (ph !== e.phase) {
    e.phase = ph;
    banner(`PHASE ${ph}`);
    SFX.play('boss');
    S.shake = 0.9;
  }
  if (e.phase >= 2) {
    e.tAdd -= dt;
    const alive = enemies.filter((x) => !x.dead).length;
    if (e.tAdd <= 0 && alive < 16) {
      e.tAdd = e.phase === 3 ? 6 : 9;
      spawnEnemy('robot', e.x, e.z);
      spawnEnemy('robot', e.x, e.z);
    }
  }
  if (e.phase === 3) {
    e.tRocket -= dt;
    if (e.tRocket <= 0) {
      e.tRocket = 4;
      addTelegraph(P.x, P.z, 1.2);
    }
  }
}

function addTelegraph(x, z, t) {
  const m = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 28), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.05, z);
  scene.add(m);
  telegraphs.push({ m, t, max: t, x, z });
}
function updateTelegraphs(dt) {
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i];
    tg.t -= dt;
    tg.m.material.opacity = 0.35 + 0.35 * (1 - tg.t / tg.max);
    if (tg.t <= 0) {
      explode(tg.x, 0.3, tg.z, 3.2, 40);
      if (Math.hypot(P.x - tg.x, P.z - tg.z) < 3.2) hurtPlayer(40);
      scene.remove(tg.m);
      telegraphs.splice(i, 1);
    }
  }
}

// ---------- joueur ----------
function hurtPlayer(d) {
  if (S.state !== 'playing') return;
  P.lastHitT = S.time;
  S.dmgFlash = 0.35;
  let rest = d;
  if (P.armor > 0) {
    const absorbed = Math.min(P.armor, d * 0.7);
    P.armor -= absorbed;
    rest = d - absorbed;
    if (P.armor <= 0.01) { P.armor = 0; SFX.play('armorbreak'); banner('ARMOR BROKEN'); }
  }
  P.hp -= rest;
  SFX.play('hurt');
  S.shake = Math.max(S.shake, 0.35);
  if (P.hp <= 0) { P.hp = 0; gameOver(); }
}

function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected) return p;
  return null;
}

const input = { fwd: 0, side: 0, sprint: false, crouch: false };
const keys = {};
let padPrev = {};
function readInput(dt) {
  let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const gp = pollPad();
  let sprintPad = false;
  if (gp) {
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    f += -dz(gp.axes[1]);
    s += dz(gp.axes[0]);
    P.yaw -= dz(gp.axes[2]) * dt * 3.2;
    P.pitch = clamp(P.pitch - dz(gp.axes[3]) * dt * 2.6, -1.5, 1.5);
    sprintPad = !!(gp.buttons[10] && gp.buttons[10].pressed);
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const edge = (i, fn) => { if (btn(i) && !padPrev[i]) fn(); padPrev[i] = btn(i); };
    edge(0, doJump);
    edge(1, doSlide);
    edge(2, doReload);
    edge(3, doMelee);
    edge(4, () => doSwap(-1));
    edge(5, () => doSwap(1));
    edge(8, doOverdrive);
    edge(9, togglePause);
    edge(14, doGrenade);
    padFire = !!(gp.buttons[7] && gp.buttons[7].value > 0.3);
    padAim = !!(gp.buttons[6] && gp.buttons[6].value > 0.3);
  } else { padFire = false; padAim = false; }
  input.fwd = clamp(f + touchMoveY, -1, 1);
  input.side = clamp(s + touchMoveX, -1, 1);
  input.sprint = !!keys.ShiftLeft || !!keys.ShiftRight || sprintPad || touchSprint;
  input.crouch = !!keys.KeyC || touchCrouch;
}
let touchMoveX = 0, touchMoveY = 0, touchSprint = false, touchCrouch = false;

function updatePlayer(dt) {
  const sinY = Math.sin(P.yaw), cosY = Math.cos(P.yaw);
  let wx = -sinY * input.fwd + cosY * input.side;
  let wz = -cosY * input.fwd - sinY * input.side;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const aiming = mouseAim || padAim || touchAim;
  const sprinting = input.sprint && input.fwd > 0.5 && !input.crouch && !aiming;
  let speed = input.crouch ? 2.6 : sprinting ? 8.2 : 5.3;
  if (aiming) speed *= 0.55;
  if (P.slideT > 0) {
    P.slideT -= dt;
    const k = Math.max(0, P.slideT / 0.75);
    speed = P.slideSpeed * (0.4 + 0.6 * k);
    wx = P.slideDir.x; wz = P.slideDir.z;
  }
  const tvx = wx * speed, tvz = wz * speed;
  const acc = P.onGround ? 14 : 3;
  P.vx += (tvx - P.vx) * Math.min(1, acc * dt);
  P.vz += (tvz - P.vz) * Math.min(1, acc * dt);
  P.x += P.vx * dt;
  P.z += P.vz * dt;
  P.vy -= 24 * dt;
  P.y += P.vy * dt;
  if (P.y <= 0) { P.y = 0; P.vy = 0; P.onGround = true; }
  P.feet = P.y;
  pushOut(P, 0.45);
  P.x = clamp(P.x, -ARENA + 1, ARENA - 1);
  P.z = clamp(P.z, -ARENA + 1, ARENA - 1);
  const eyeT = (input.crouch || P.slideT > 0) ? 1.0 : 1.7;
  P.eye += (eyeT - P.eye) * Math.min(1, dt * 12);
  P.airborne = !P.onGround;
}

function doJump() {
  if (S.state !== 'playing' || !P.onGround) return;
  P.vy = 8.2;
  P.onGround = false;
}
function doSlide() {
  if (S.state !== 'playing' || !P.onGround || P.slideT > 0) return;
  const sp = Math.hypot(P.vx, P.vz);
  if (sp < 4) return;
  P.slideT = 0.75;
  P.slideSpeed = Math.max(9, sp * 1.3);
  P.slideDir = { x: P.vx / sp, z: P.vz / sp };
  P.lastSlideT = S.time;
}

// ---------- armes : actions ----------
function maxMag(k) { return Math.round(WEAPONS[k].mag * U.magMul); }
function curDef() { return WEAPONS[cur]; }

function doSwap(dir) {
  if (S.state !== 'playing') return;
  if (dir === 'last') {
    const tmp = cur; cur = lastCur; lastCur = tmp;
  } else {
    const i = ORDER.indexOf(cur);
    const j = (i + dir + ORDER.length) % ORDER.length;
    lastCur = cur; cur = ORDER[j];
  }
  swapT = 0.25;
  reloadT = 0;
  S.lastSwapT = S.time;
  SFX.play('click');
}
function selectWeapon(k) {
  if (k === cur || S.state !== 'playing') return;
  lastCur = cur; cur = k; swapT = 0.25; reloadT = 0; S.lastSwapT = S.time; SFX.play('click');
}
function doReload() {
  if (S.state !== 'playing') return;
  const w = curDef();
  if (cur === 'melee' || cur === 'grenade') return;
  if (reloadT > 0) return;
  if (ammo[cur].mag >= maxMag(cur) || ammo[cur].res <= 0) return;
  reloadT = w.reload * U.reloadMul;
}
function doGrenade() {
  if (S.state !== 'playing' || cd > 0 || swapT > 0) return;
  if (ammo.grenade.mag <= 0) return;
  const prev = cur;
  throwGrenade();
  cd = WEAPONS.grenade.rate;
  if (prev !== 'grenade') { /* throw from anywhere */ }
}
function doMelee() {
  if (S.state !== 'playing' || cd > 0) return;
  const w = WEAPONS.melee;
  knifeT = 0.25;
  cd = w.rate;
  SFX.play('knife');
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (const e of enemies) {
    if (e.dead) continue;
    const vx = e.x - P.x, vz = e.z - P.z;
    const d = Math.hypot(vx, vz);
    if (d > w.range + 0.4 || d < 0.01) continue;
    if ((vx * fx + vz * fz) / d < 0.4) continue;
    damageEnemy(e, w.dmg * DMG_MUL * U.dmgMul, 'body', new THREE.Vector3(e.x, 1.2, e.z), 'shot');
  }
}
function doOverdrive() {
  if (S.state !== 'playing' || od.on || od.meter < 100) return;
  od.on = true;
  od.t = U.odDur;
  banner('OVERDRIVE');
  SFX.play('wave');
}
function togglePause() {
  if (S.state === 'playing') pauseGame();
  else if (S.state === 'paused') resumeGame();
}

function fireCurrent() {
  if (S.state !== 'playing' || swapT > 0 || cd > 0) return;
  const k = cur;
  const w = WEAPONS[k];
  if (k === 'melee') { doMelee(); return; }
  if (k === 'grenade') { doGrenade(); return; }
  const st = ammo[k];
  const rateMul = od.on ? OD_RATE : 1;
  if (st.mag <= 0) { doReload(); return; }
  if (reloadT > 0) {
    if (w.perShell && st.mag > 0) reloadT = 0; else return;
  }
  if (!od.on) st.mag--;
  if (k === 'rifle') {
    const sp = w.spread * (mouseAim || padAim || touchAim ? 0.35 : 1) * (Math.hypot(P.vx, P.vz) > 3 ? 1.6 : 1);
    applyShotHit(traceShot(sp), w.dmg);
    cd = w.rate * rateMul;
    kick = Math.min(kick + 0.04, 0.18);
    muzzle();
    SFX.play('rifle');
  } else if (k === 'shotgun') {
    for (let i = 0; i < w.pellets; i++) applyShotHit(traceShot(w.spread * (mouseAim || padAim || touchAim ? 0.4 : 1)), w.dmg);
    cd = w.rate * rateMul;
    kick = 0.2;
    muzzle();
    SFX.play('shotgun');
    pumpT = 0.12;
    setTimeout(() => SFX.play('pump'), 180);
  } else if (k === 'rocket') {
    fireRocket();
    cd = w.rate * rateMul;
    kick = 0.28;
    SFX.play('rocket');
  }
  lastShotT = S.time;
  if (st.mag <= 0 && !od.on && st.res > 0) doReload();
}
let pumpT = 0;
function muzzle() {
  const p = new THREE.Vector3();
  viewRoot.getWorldPosition(p);
  const h = traceShot(0);
  if (h && h.point) tracer(p.x, p.y, p.z, h.point.x, h.point.y, h.point.z, 0xffd080, 0.05);
  const fl = new THREE.PointLight(0xffb060, 1.2, 4);
  fl.position.copy(p);
  scene.add(fl);
  setTimeout(() => scene.remove(fl), 40);
  sparks(p.x, p.y, p.z, 2, 0xffcc80);
}

// ---------- vagues ----------
function startWave(i) {
  S.wave = i;
  S.queue = [];
  const def = WAVES[i];
  for (const k of Object.keys(def)) for (let n = 0; n < def[k]; n++) S.queue.push(k);
  for (let j = S.queue.length - 1; j > 0; j--) {
    const r = (Math.random() * (j + 1)) | 0;
    const t = S.queue[j]; S.queue[j] = S.queue[r]; S.queue[r] = t;
  }
  if (def.boss) S.queue.unshift('boss');
  S.spawnT = 1.0;
  S.waveActive = true;
  S.bossDead = false;
  banner(i === 7 ? 'FINAL WAVE — EXO-SUIT COMMANDER' : `WAVE ${i + 1} / 8`);
  SFX.play('wave');
  SFX.startMusic(i === 7 ? 'boss' : 'combat');
  $('wave-lbl').textContent = `WAVE ${i + 1} / 8`;
}

function updateWaves(dt) {
  if (!S.waveActive) return;
  S.spawnT -= dt;
  if (S.queue.length && S.spawnT <= 0) {
    const alive = enemies.filter((e) => !e.dead).length;
    if (alive < 6 + S.wave) {
      const kind = S.queue.shift();
      spawnEnemy(kind);
      S.spawnT = 0.55;
    }
  }
  if (S.queue.length === 0 && enemies.every((e) => e.dead)) {
    S.waveActive = false;
    if (S.wave >= 7) victory();
    else openUpgrades();
  }
}

// ---------- menus ----------
function setOverlay(id, on) { $(id).classList.toggle('show', !!on); }
function anyOverlay() { return ['ov-title', 'ov-pause', 'ov-upgrade', 'ov-over', 'ov-won', 'ov-load'].some((id) => $(id).classList.contains('show')); }

function openUpgrades() {
  S.state = 'upgrade';
  SFX.stopMusic();
  const pool = UPGRADES.slice();
  const choices = [];
  for (let i = 0; i < 3 && pool.length; i++) choices.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  const list = $('up-list');
  list.innerHTML = '';
  choices.forEach((u) => {
    const b = document.createElement('button');
    b.className = 'up';
    b.innerHTML = `<b>${u.name}</b><span>${u.desc}</span>`;
    b.onclick = () => {
      u.apply();
      setOverlay('ov-upgrade', false);
      S.state = 'playing';
      SFX.play('click');
      startWave(S.wave + 1);
      requestLock();
    };
    list.appendChild(b);
  });
  setOverlay('ov-upgrade', true);
  document.exitPointerLock && document.exitPointerLock();
}

function pauseGame() {
  if (S.state !== 'playing') return;
  S.state = 'paused';
  SFX.setMute('sfx', true);
  SFX.setMute('music', true);
  SFX.setMute('amb', true);
  setOverlay('ov-pause', true);
  document.exitPointerLock && document.exitPointerLock();
}
function resumeGame() {
  if (S.state !== 'paused') return;
  S.state = 'playing';
  SFX.setMute('sfx', false);
  SFX.setMute('music', false);
  SFX.setMute('amb', false);
  setOverlay('ov-pause', false);
  requestLock();
}
function requestLock() {
  if (canvas.requestPointerLock && !touchMode) canvas.requestPointerLock();
}

function gameOver() {
  S.state = 'over';
  SFX.setMute('sfx', true);
  SFX.setMute('amb', true);
  SFX.stopMusic();
  SFX.setMute('music', true);
  SFX.play('stinger');
  $('over-stats').innerHTML = `Wave ${S.wave + 1} / 8 · Score ${S.score}<br>Kills ${S.kills} · Headshots ${S.headshots} · Rank ${RANKS[currentRank()][0]}`;
  setOverlay('ov-over', true);
  document.exitPointerLock && document.exitPointerLock();
}
function victory() {
  S.state = 'won';
  SFX.stopMusic();
  SFX.setMute('music', true);
  SFX.play('victory');
  $('won-stats').innerHTML = `Score ${S.score} · Kills ${S.kills} · Rank ${RANKS[currentRank()][0]}`;
  setOverlay('ov-won', true);
  document.exitPointerLock && document.exitPointerLock();
}

function resetGame() {
  for (const e of enemies) if (!e.removed) scene.remove(e.g);
  for (const p of pickups) scene.remove(p.m);
  for (const p of projectiles) scene.remove(p.m);
  for (const p of particles) scene.remove(p.m);
  for (const d of decals) scene.remove(d.m);
  for (const t of tracers) scene.remove(t.l);
  for (const t of telegraphs) scene.remove(t.m);
  freshState();
  SFX.setMute('sfx', false); SFX.setMute('music', false); SFX.setMute('amb', false);
  ['ov-over', 'ov-won', 'ov-pause', 'ov-upgrade', 'ov-title'].forEach((id) => setOverlay(id, false));
  startGame();
}

function startGame() {
  SFX.init();
  SFX.setMute('sfx', false); SFX.setMute('music', false); SFX.setMute('amb', false);
  S.state = 'playing';
  $('hud').classList.remove('hidden');
  startWave(0);
  requestLock();
}

// ---------- boucle ----------
function updateHUD() {
  $('hp-fill').style.width = clamp(P.hp / P.maxHp, 0, 1) * 100 + '%';
  $('hp-val').textContent = Math.ceil(P.hp);
  $('ar-fill').style.width = clamp(P.armor / P.maxArmor, 0, 1) * 100 + '%';
  $('ar-val').textContent = Math.ceil(P.armor);
  const ri = currentRank();
  const rl = RANKS[ri][0];
  if (rl !== $('rank-lbl').textContent) { $('rank-lbl').textContent = rl; $('rank-lbl').classList.add('bump'); setTimeout(() => $('rank-lbl').classList.remove('bump'), 160); }
  $('score-lbl').textContent = 'SCORE ' + S.score;
  $('od-fill').style.width = (od.on ? (od.t / U.odDur) * 100 : od.meter) + '%';
  $('od-txt').textContent = od.on ? `ACTIVE ${od.t.toFixed(1)}s` : (od.meter >= 100 ? 'READY' : 'CHARGING');
  const w = curDef();
  $('wpn-name').textContent = w.name;
  if (cur === 'melee') { $('ammo-main').textContent = '—'; $('ammo-res').textContent = ''; }
  else if (cur === 'grenade') { $('ammo-main').textContent = ammo.grenade.mag; $('ammo-res').textContent = 'GRENADES'; }
  else { $('ammo-main').textContent = od.on ? '∞' : ammo[cur].mag; $('ammo-res').textContent = od.on ? '' : '/ ' + ammo[cur].res; }
  const boss = enemies.find((e) => e.boss && !e.dead);
  if (boss) { $('boss').classList.remove('hidden'); $('boss-fill').style.width = clamp(boss.hp / boss.maxHp, 0, 1) * 100 + '%'; }
  else $('boss').classList.add('hidden');
  $('vig').style.opacity = clamp((1 - P.hp / P.maxHp) * 1.2 + S.dmgFlash * 2, 0, 0.95);
  $('flash').style.opacity = clamp(S.dmgFlash * 2, 0, 0.6);
}

function updateCamera(dt) {
  camera.rotation.x = P.pitch;
  camera.rotation.y = P.yaw;
  let sx = 0, sy = 0;
  if (S.shake > 0) {
    sx = rnd(-1, 1) * S.shake * 0.03;
    sy = rnd(-1, 1) * S.shake * 0.03;
    S.shake = Math.max(0, S.shake - dt * 2.2);
  }
  camera.position.set(P.x + sx, P.y + P.eye + sy, P.z);
  aimT += ((mouseAim || padAim || touchAim ? 1 : 0) - aimT) * Math.min(1, dt * 14);
  camera.fov = 75 + (45 - 75) * aimT;
  camera.updateProjectionMatrix();
  $('scope').classList.toggle('on', aimT > 0.8);
  $('cross').style.opacity = (1 - aimT) * 1;
  // arme
  const w = cur;
  for (const k of ORDER) if (weaponMeshes[k]) weaponMeshes[k].visible = k === cur;
  const hipX = 0.26, hipY = -0.24, hipZ = -0.5;
  const adsX = 0.0, adsY = -0.19, adsZ = -0.42;
  viewRoot.position.set(hipX + (adsX - hipX) * aimT, hipY + (adsY - hipY) * aimT, hipZ + (adsZ - hipZ) * aimT);
  kick = Math.max(0, kick - dt * 1.8);
  viewRoot.rotation.x = kick * 0.6;
  if (swapT > 0) { swapT -= dt; viewRoot.position.y -= 0.12 * swapT / 0.25 * 4; }
  if (pumpT > 0 && weaponMeshes.shotgun) {
    pumpT -= dt;
    weaponMeshes.shotgun.children.forEach((c) => { if (c.userData.pump) c.position.z = -0.42 + (pumpT > 0.06 ? 0.08 : 0); });
  }
  if (knifeT > 0) knifeT -= dt;
  const knife = weaponMeshes.melee;
  if (knife && knife.visible) knife.rotation.y = knifeT > 0 ? -1.2 * (knifeT / 0.25) : 0;
  // point rouge : lentille dessinée sur l'optique
  if (weaponMeshes.rifle) weaponMeshes.rifle.children.forEach((c) => { if (c.userData.dot) c.material = redLens; });
  if (reloadT > 0) viewRoot.position.y -= 0.05 * Math.sin((reloadT / 2) * Math.PI);
  void w;
}

function updateTimers(dt) {
  if (cd > 0) cd -= dt;
  if (reloadT > 0) {
    reloadT -= dt;
    if (reloadT <= 0) {
      const k = cur;
      const need = maxMag(k) - ammo[k].mag;
      if (WEAPONS[k].perShell) {
        const take = Math.min(1, need, ammo[k].res);
        ammo[k].mag += take; ammo[k].res -= take;
        if (ammo[k].mag < maxMag(k) && ammo[k].res > 0) reloadT = WEAPONS[k].reload * U.reloadMul;
      } else {
        const take = Math.min(need, ammo[k].res);
        ammo[k].mag += take; ammo[k].res -= take;
      }
    }
  }
  if (S.dmgFlash > 0) S.dmgFlash -= dt;
  if (S.hitMarkT > 0) S.hitMarkT -= dt;
  // armure : recharge après 1 s sans dégâts
  if (S.time - P.lastHitT > ARMOR_DELAY && P.armor < P.maxArmor) {
    P.armor = Math.min(P.maxArmor, P.armor + ARMOR_REGEN * dt);
  }
  // overdrive
  if (od.on) {
    od.t -= dt;
    if (od.t <= 0) { od.on = false; od.meter = 0; }
  }
  // style : décroissance si pas de frag depuis 4 s
  if (S.time - S.lastKillT > 4 && S.rankPts > 0) S.rankPts = Math.max(0, S.rankPts - 40 * dt);
}

function update(dt) {
  readInput(dt);
  updatePlayer(dt);
  updateTimers(dt);
  const firing = mouseFire || padFire || touchFire;
  if (firing) {
    if (!curDef().auto) {
      if (!firePressed) { fireCurrent(); firePressed = true; }
    } else fireCurrent();
  } else firePressed = false;
  updateWaves(dt);
  for (const e of enemies) updateEnemy(e, dt);
  enemies = enemies.filter((e) => !e.removed);
  updateProjectiles(dt);
  updateTelegraphs(dt);
  updatePickups(dt);
  updateEffects(dt);
  updateRain(dt);
  // rang : mise à jour
  const ri = currentRank();
  if (ri > rankIdx) { rankIdx = ri; banner(`RANK ${RANKS[ri][0]}`); }
  sun.position.set(P.x - 60, 22, P.z + 45);
  sun.target.position.set(P.x, 0, P.z);
  for (let i = 0; i < lampLights.length; i++) lampLights[i].intensity = 0.9 + Math.sin(S.time * 7 + i) * 0.05;
  updateHUD();
}
let firePressed = false;

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.fx) {
      const k = 1 - p.life / p.max;
      p.m.scale.setScalar(1 + k * p.grow);
      p.m.material.opacity = 0.9 * (1 - k);
    } else {
      p.vy -= (p.grav || 0) * dt;
      p.m.position.x += p.vx * dt;
      p.m.position.y += p.vy * dt;
      p.m.position.z += p.vz * dt;
      if (p.m.position.y < 0.03) { p.m.position.y = 0.03; p.vy *= -0.3; }
    }
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.l.material.opacity = Math.max(0, t.life / t.max);
    if (t.life <= 0) { scene.remove(t.l); t.l.geometry.dispose(); tracers.splice(i, 1); }
  }
  for (let i = decals.length - 1; i >= 0; i--) {
    decals[i].life -= dt;
    if (decals[i].life <= 0) { scene.remove(decals[i].m); decals.splice(i, 1); }
  }
  for (const e of enemies) if (!e.dead) {
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (S.hitStop > 0) { S.hitStop -= dt; dt *= 0.2; }
  if (S.state === 'playing') {
    S.time += dt;
    update(dt);
  } else {
    S.time += dt * 0.0;
    readInput(0);
    updateRain(dt * 0.4);
  }
  if (S.state !== 'title') {
    updateCamera(dt);
  } else {
    P.yaw += dt * 0.05;
    camera.position.set(P.x, 1.7, P.z);
    camera.rotation.set(0, P.yaw, 0);
  }
  renderer.render(scene, camera);
}

// ---------- entrées ----------
function onMouseMove(e) {
  if (document.pointerLockElement !== canvas) return;
  P.yaw -= e.movementX * 0.0022 * (aimT > 0.5 ? 0.5 : 1);
  P.pitch = clamp(P.pitch - e.movementY * 0.0022 * (aimT > 0.5 ? 0.5 : 1), -1.5, 1.5);
}
document.addEventListener('mousemove', onMouseMove);

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && S.state === 'playing') pauseGame();
  if (locked && S.state === 'paused' && !anyOverlayBlocking()) resumeGame();
});
function anyOverlayBlocking() { return $('ov-upgrade').classList.contains('show') || $('ov-over').classList.contains('show') || $('ov-won').classList.contains('show') || $('ov-title').classList.contains('show'); }

canvas.addEventListener('mousedown', (e) => {
  if (S.state !== 'playing') return;
  if (e.button === 0) { mouseFire = true; }
  if (e.button === 2) { mouseAim = true; }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseFire = false;
  if (e.button === 2) mouseAim = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => { if (S.state === 'playing') doSwap(e.deltaY > 0 ? 1 : -1); }, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.repeat && e.code !== 'Escape') { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (S.state !== 'playing' && e.code !== 'Escape') return;
  switch (e.code) {
    case 'Space': e.preventDefault(); doJump(); break;
    case 'ControlLeft': case 'KeyX': doSlide(); break;
    case 'KeyR': doReload(); break;
    case 'KeyQ': doSwap('last'); break;
    case 'KeyG': doGrenade(); break;
    case 'KeyV': doMelee(); break;
    case 'KeyF': doOverdrive(); break;
    case 'Digit1': selectWeapon('rifle'); break;
    case 'Digit2': selectWeapon('shotgun'); break;
    case 'Digit3': selectWeapon('rocket'); break;
    case 'Digit4': selectWeapon('grenade'); break;
    case 'Digit5': selectWeapon('melee'); break;
    case 'Escape': togglePause(); break;
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------- tactile ----------
let touchMode = false;
const stick = { id: null, ox: 0, oy: 0 };
const look = { id: null, lx: 0, ly: 0 };
function enableTouch() {
  touchMode = true;
  document.body.classList.add('touch');
}
window.addEventListener('touchstart', (e) => {
  if (S.state !== 'playing' && S.state !== 'title') return;
  enableTouch();
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest('[data-act]')) continue;
    if (t.clientX < window.innerWidth * 0.45 && stick.id === null) { stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; }
    else if (look.id === null && t.clientX >= window.innerWidth * 0.45) { look.id = t.identifier; look.lx = t.clientX; look.ly = t.clientY; }
  }
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      const dx = clamp((t.clientX - stick.ox) / 60, -1, 1), dy = clamp((t.clientY - stick.oy) / 60, -1, 1);
      touchMoveX = dx; touchMoveY = -dy;
      touchSprint = Math.hypot(dx, dy) > 0.9;
      const k = $('stick-knob');
      k.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    } else if (t.identifier === look.id) {
      P.yaw -= (t.clientX - look.lx) * 0.006;
      P.pitch = clamp(P.pitch - (t.clientY - look.ly) * 0.006, -1.5, 1.5);
      look.lx = t.clientX; look.ly = t.clientY;
    }
  }
}, { passive: true });
window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) { stick.id = null; touchMoveX = 0; touchMoveY = 0; touchSprint = false; $('stick-knob').style.transform = ''; }
    if (t.identifier === look.id) look.id = null;
  }
}, { passive: true });
document.querySelectorAll('[data-act]').forEach((b) => {
  const act = b.dataset.act;
  const down = (ev) => {
    ev.preventDefault();
    enableTouch();
    if (act === 'fire') touchFire = true;
    else if (act === 'aim') touchAim = true;
    else if (act === 'jump') doJump();
    else if (act === 'slide') doSlide();
    else if (act === 'reload') doReload();
    else if (act === 'swap') doSwap('last');
    else if (act === 'od') doOverdrive();
    else if (act === 'pause') togglePause();
  };
  const up = () => {
    if (act === 'fire') touchFire = false;
    if (act === 'aim') touchAim = false;
  };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
});

// ---------- boutons ----------
$('btn-start').onclick = () => { setOverlay('ov-title', false); startGame(); };
$('btn-resume').onclick = () => resumeGame();
$('btn-retry').onclick = () => resetGame();
$('ov-pause').addEventListener('click', () => resumeGame());
$('btn-again').onclick = () => resetGame();
canvas.addEventListener('click', () => {
  if (S.state === 'paused') resumeGame();
  else if (S.state === 'playing' && !touchMode) requestLock();
});
document.addEventListener('keydown', (e) => {
  if (S.state === 'paused' && (e.code === 'Enter' || e.code === 'Space')) resumeGame();
});

// ---------- sons ----------
const SFX = {
  ctx: null, bus: {}, noiseBuf: null, musicTimer: null, musicStep: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const master = c.createGain();
    master.gain.value = 0.85;
    master.connect(c.destination);
    for (const n of ['ui', 'sfx', 'amb', 'music']) {
      const g = c.createGain();
      g.connect(master);
      this.bus[n] = g;
    }
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // pluie : bruit filtré en boucle
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = c.createGain();
    g.gain.value = 0.07;
    src.connect(hp).connect(g).connect(this.bus.amb);
    src.start();
  },
  noise(bus, dur, freq, vol, type, q) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 1.5, dur);
  },
  tone(bus, freq, dur, type, vol, slide, delay) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  play(name) {
    if (!this.ctx) return;
    const b = this.bus, S_ = this;
    switch (name) {
      case 'rifle': S_.noise(b.sfx, 0.1, 2200, 0.4, 'bandpass', 1.2); S_.tone(b.sfx, 160, 0.07, 'square', 0.12, 60); break;
      case 'shotgun': S_.noise(b.sfx, 0.35, 900, 0.7); S_.tone(b.sfx, 90, 0.3, 'triangle', 0.35, 35); break;
      case 'pump': S_.noise(b.sfx, 0.12, 1400, 0.3, 'bandpass', 2); break;
      case 'rocket': S_.noise(b.sfx, 0.7, 500, 0.5); S_.tone(b.sfx, 70, 0.6, 'sawtooth', 0.15, 30); break;
      case 'boom': S_.noise(b.sfx, 1.4, 260, 1.0); S_.tone(b.sfx, 50, 1.0, 'sine', 0.6, 22); break;
      case 'throw': S_.noise(b.sfx, 0.12, 3000, 0.1, 'highpass'); break;
      case 'knife': S_.noise(b.sfx, 0.08, 4000, 0.25, 'bandpass', 2); break;
      case 'hit': S_.tone(b.ui, 900, 0.06, 'triangle', 0.15, 300); break;
      case 'head': S_.tone(b.ui, 1500, 0.09, 'sine', 0.2, 1100); break;
      case 'kill': S_.tone(b.ui, 380, 0.14, 'square', 0.12, 140); break;
      case 'pickup': S_.tone(b.ui, 600, 0.12, 'sine', 0.2, 1200); break;
      case 'hurt': S_.tone(b.sfx, 130, 0.25, 'sawtooth', 0.25, 55); S_.noise(b.sfx, 0.2, 600, 0.3); break;
      case 'armorbreak': S_.noise(b.sfx, 0.4, 3000, 0.5, 'highpass'); S_.tone(b.ui, 220, 0.3, 'square', 0.2, 80); break;
      case 'click': S_.tone(b.ui, 1200, 0.03, 'square', 0.08); break;
      case 'wave': [440, 554, 659, 880].forEach((f, i) => S_.tone(b.ui, f, 0.2, 'triangle', 0.18, null, i * 0.12)); break;
      case 'stinger': [196, 185, 174, 160].forEach((f, i) => S_.tone(b.ui, f, 0.9, 'sawtooth', 0.12, null, i * 0.8)); break;
      case 'victory': [523, 659, 784, 1046].forEach((f, i) => S_.tone(b.ui, f, 0.5, 'triangle', 0.2, null, i * 0.18)); break;
      case 'boss': S_.tone(b.sfx, 55, 2.0, 'sawtooth', 0.35, 40); S_.noise(b.sfx, 1.5, 400, 0.6); break;
    }
  },
  startMusic(mode) {
    this.stopMusic();
    if (!this.ctx) return;
    const cfg = {
      title: { bpm: 70, root: 55, notes: [0, 3, 5, 7], wave: 'sine' },
      combat: { bpm: 124, root: 65.4, notes: [0, 0, 3, 5, 0, 7, 5, 3], wave: 'sawtooth' },
      boss: { bpm: 150, root: 49, notes: [0, 1, 0, 6, 0, 1, 0, -1], wave: 'square' },
    }[mode];
    this.musicStep = 0;
    const step = 60 / cfg.bpm / 2;
    const tick = () => {
      const n = cfg.notes[this.musicStep % cfg.notes.length];
      const f = cfg.root * Math.pow(2, n / 12);
      this.tone(this.bus.music, f, step * 0.9, cfg.wave, mode === 'title' ? 0.12 : 0.09, null, 0);
      if (mode !== 'title' && this.musicStep % 2 === 0) this.tone(this.bus.music, cfg.root / 2, step * 1.8, 'triangle', 0.12);
      if (mode === 'boss' && this.musicStep % 4 === 0) this.noise(this.bus.music, 0.08, 3000, 0.15, 'highpass');
      this.musicStep++;
    };
    tick();
    this.musicTimer = setInterval(tick, step * 1000);
  },
  stopMusic() { clearInterval(this.musicTimer); this.musicTimer = null; },
  setMute(name, on) {
    if (!this.ctx || !this.bus[name]) return;
    this.bus[name].gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.05);
  },
};

// ---------- démarrage (chargement par étapes) ----------
const steps = [
  ['Pouring concrete', () => buildWorld()],
  ['Stacking containers', () => {}],
  ['Rigging the crane', () => {}],
  ['Mixing rain', () => {}],
  ['Arming operator', () => buildWeaponMeshes()],
  ['Ready', () => {}],
];
let stepI = 0;
function loadStep() {
  if (stepI >= steps.length) {
    setOverlay('ov-load', false);
    setOverlay('ov-title', true);
    SFX.init();
    SFX.startMusic('title');
    return;
  }
  const [label, fn] = steps[stepI];
  $('load-txt').textContent = label.toUpperCase();
  fn();
  stepI++;
  $('load-fill').style.width = (stepI / steps.length) * 100 + '%';
  setTimeout(loadStep, 120);
}

freshState();
loadStep();
requestAnimationFrame(frame);
})();
