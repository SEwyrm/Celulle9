/* CELLULE9 — duel 1v1 navigateur (three.js r128 + PeerJS).
 * Rounds jusqu'à 5 frags, match en 3 rounds gagnants, boutique entre les rounds,
 * réapparition rapide. L'hôte arbitre les scores et les phases.
 */
(function () {
'use strict';

// ---------- utilitaires ----------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const TAU = Math.PI * 2;

// ---------- réglages ----------
const DMG_MUL = 1.25;          // multiplicateur des attaques du joueur
const ARENA = 62;              // demi-taille de la zone jouable (carte type Mirage)
// points d'apparition : côté T (sud-ouest) et côté CT (est)
const SPAWNS = [
  { x: -48, z: 48 }, { x: -40, z: 54 }, { x: -34, z: 48 }, { x: -50, z: 38 }, { x: -36, z: 36 }, { x: -44, z: 30 },
  { x: 44, z: -18 }, { x: 50, z: -12 }, { x: 54, z: -4 }, { x: 46, z: 2 }, { x: 40, z: -6 }, { x: 52, z: -22 },
];
const ARMOR_START = 150;
const ARMOR_REGEN = 55;        // par seconde
const ARMOR_DELAY = 1.0;       // secondes sans dégâts avant recharge
const OD_DURATION = 8;
const OD_RATE = 0.45;          // délai entre tirs en Overdrive (cadence ×2.2)
const ROUND_GOAL = 5;          // frags pour gagner un round
const ROUNDS_TO_WIN = 3;       // rounds pour gagner le match
const BREAK_TIME = 5;           // secondes entre deux rounds
const COUNTDOWN = 3;
const RESPAWN_DELAY = 0.8;     // réapparition rapide
const INVULN_AFTER_SPAWN = 1.0;
const KILL_MONEY = 300;
const KILL_OD = 40;
const NET_RATE = 1 / 30;       // envoi de l'état 30 fois par seconde

const WEAPONS = {
  smg:     { name: 'SUBMACHINE GUN', dmg: 17, rate: 0.075, mag: 30, res: 180, reload: 1.7, auto: true, spread: 0.02 },
  shotgun: { name: 'PUMP SHOTGUN',   dmg: 9,  pellets: 8, rate: 0.6, mag: 6, res: 36, reload: 0.5, perShell: true, auto: false, spread: 0.055 },
  sniper:  { name: 'SNIPER RIFLE',   dmg: 110, rate: 1.1, mag: 5, res: 15, reload: 2.6, auto: false, spread: 0.05 },
};
const ORDER = ['smg', 'shotgun', 'sniper'];

// ---------- réseau ----------
let SOLO_ON = false;
const NET = { peer: null, conn: null, host: false, ready: false, slot: 0, remoteSlot: 1, lastSend: 0 };
// code court à 6 caractères, sans caractères ambigus (0/O, 1/I)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode() {
  let c = '';
  for (let i = 0; i < 6; i++) c += CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0];
  return c;
}
function roomIdFromCode(code) { return 'c9-' + code; }
function send(o) { if (NET.conn && NET.ready) { try { NET.conn.send(o); } catch (e) { /* ignore */ } } }

function openLobbyHost(attempt) {
  attempt = attempt || 0;
  if (typeof Peer === 'undefined') { alert('Multijoueur indisponible (PeerJS non chargé).'); return; }
  teardownNet();
  const code = makeCode();
  NET.host = true; NET.slot = 0; NET.remoteSlot = 1;
  NET.code = code;
  $('invite-link').value = '';
  $('lobby-code').textContent = code;
  $('lobby-status').textContent = 'Connexion au serveur de partie…';
  $('btn-launch').classList.add('hidden');
  hideAllOv();
  showOv('ov-lobby');
  NET.peer = new Peer(roomIdFromCode(code));
  NET.peer.on('open', () => {
    $('invite-link').value = location.href.split('?')[0] + '?room=' + roomIdFromCode(code);
    $('lobby-status').textContent = 'En attente de ton ami…';
  });
  NET.peer.on('connection', (c) => {
    if (NET.conn) { c.close(); return; }
    attachConn(c);
  });
  NET.peer.on('error', (e) => {
    if (e.type === 'unavailable-id' && attempt < 5) {   // code déjà pris : on en tire un autre
      teardownNet();
      openLobbyHost(attempt + 1);
      return;
    }
    $('lobby-status').textContent = 'Erreur réseau : ' + e.type;
  });
}

function joinByCode() {
  const code = $('code-input').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) { $('code-status').textContent = 'Le code fait 6 caractères.'; return; }
  $('code-status').textContent = '';
  SFX.init();
  joinLobby(roomIdFromCode(code), true);
}

function joinLobby(id, fromCode) {
  NET.fromCode = !!fromCode;
  if (typeof Peer === 'undefined') { (fromCode ? $('code-status') : $('join-status')).textContent = 'Multijoueur indisponible.'; return; }
  teardownNet();
  NET.host = false; NET.slot = 1; NET.remoteSlot = 0;
  hideAllOv();
  if (fromCode) { showOv('ov-code'); $('code-status').textContent = 'Connexion à l’hôte…'; }
  else { showOv('ov-join'); $('join-status').textContent = 'Connexion à l’hôte…'; }
  NET.peer = new Peer();
  NET.peer.on('open', () => {
    const c = NET.peer.connect(id, { reliable: true });
    attachConn(c);
  });
  NET.peer.on('error', (e) => {
    const msg = e.type === 'peer-unavailable' ? 'Code introuvable ou ami hors ligne.' : 'Erreur réseau : ' + e.type;
    if (NET.fromCode) { showOv('ov-code'); $('code-status').textContent = msg; }
    else { showOv('ov-join'); $('join-status').textContent = msg; }
    teardownNet();
  });
}

function attachConn(c) {
  NET.conn = c;
  const onOpen = () => {
    NET.ready = true;
    if (NET.host) {
      $('lobby-status').textContent = 'Ami connecté — tu peux lancer';
      $('btn-launch').classList.remove('hidden');
    } else {
      hideAllOv();
      showOv('ov-join');
      $('join-status').textContent = 'Connecté. En attente que l’hôte lance le duel…';
    }
  };
  if (c.open) onOpen(); else c.on('open', onOpen);
  c.on('data', onNet);
  c.on('close', onDisconnect);
  c.on('error', onDisconnect);
}

function teardownNet() {
  try { if (NET.conn) NET.conn.close(); } catch (e) { /* ignore */ }
  try { if (NET.peer) NET.peer.destroy(); } catch (e) { /* ignore */ }
  NET.conn = null; NET.peer = null; NET.ready = false;
}

function onDisconnect() {
  if (!NET.ready && !NET.conn) return;
  NET.ready = false; NET.conn = null;
  if (G.phase === 'off' || G.phase === 'lobby') return;
  G.phase = 'off';
  hideAllOv();
  $('hud').classList.add('hidden');
  SFX.stopMusic();
  SFX.setMute('sfx', true);
  showOv('ov-disc');
  document.exitPointerLock && document.exitPointerLock();
}

// Messages :
//  guest -> host : {t:'died'}, {t:'st', ...}
//  host -> guest : {t:'phase', ...}, {t:'kill', slot}
//  both          : {t:'st', ...}, {t:'hit', dmg}, {t:'fx', ...}
function onNet(m) {
  if (!m || !m.t) return;
  switch (m.t) {
    case 'st': updateRemote(m); break;
    case 'hit':
      if (G.phase === 'play' && P.alive && P.invuln <= 0) hurtPlayer(m.dmg);
      break;
    case 'fx': remoteFx(m); break;
    case 'chat': addChat(m.n || '?', m.m || ''); break;
    case 'emote': startRemoteEmote(m.k); break;
    case 'chest': {
      const c = chests.find((x) => x.id === m.id);
      if (c) openChest(c, true);
      break;
    }
    case 'died':
      if (NET.host) hostKill(NET.slot);   // le joueur distant est mort : je marque le point
      break;
    case 'phase': applyPhase(m); break;
    case 'kill':
      if (m.slot === NET.slot) {
        P.od.meter = Math.min(100, P.od.meter + KILL_OD);
        banner('ELIMINATION');
      }
      break;
    default: break;
  }
}

// ---------- arbitrage (hôte) ----------
function broadcastPhase(extra) {
  const msg = Object.assign({
    t: 'phase',
    phase: G.phase,
    round: G.round,
    score: G.score.slice(),
    rw: G.rw.slice(),
    winner: G.winner,
    remain: G.endsAt ? Math.max(0, G.endsAt - nowS()) : 0,
  }, extra || {});
  send(msg);
  applyPhase(msg);
}
function nowS() { return performance.now() / 1000; }

function hostStartLaunch() {
  if (!NET.host || !NET.ready) return;
  G.round = 0; G.rw = [0, 0]; G.winner = -1;
  G.endsAt = nowS() + COUNTDOWN;
  broadcastPhase({ phase: 'countdown' });
}
function hostStartRound() {
  G.round++;
  G.score = [0, 0];
  G.endsAt = 0;
  broadcastPhase({ phase: 'play', chests: makeChests() });
}
function hostKill(killerSlot) {
  if (!NET.host || G.phase !== 'play') return;
  G.score[killerSlot]++;
  send({ t: 'kill', slot: killerSlot });
  if (killerSlot === NET.slot) { P.od.meter = Math.min(100, P.od.meter + KILL_OD); banner('ELIMINATION'); }
  if (G.score[killerSlot] >= ROUND_GOAL) {
    G.rw[killerSlot]++;
    if (G.rw[killerSlot] >= ROUNDS_TO_WIN) {
      G.winner = killerSlot;
      G.endsAt = 0;
      broadcastPhase({ phase: 'over' });
    } else {
      G.winner = killerSlot;
      G.endsAt = nowS() + BREAK_TIME;
      broadcastPhase({ phase: 'break' });
    }
  } else {
    broadcastPhase({ phase: 'play' });
  }
}
function hostTick() {
  if (!NET.host || !NET.ready || !G.endsAt) return;
  if (nowS() < G.endsAt) return;
  if (G.phase === 'countdown') {
    G.round = 1; G.rw = [0, 0]; G.score = [0, 0]; G.endsAt = 0;
    broadcastPhase({ phase: 'play', chests: makeChests() });
  } else if (G.phase === 'break') {
    hostStartRound();
  }
}

// ---------- application des phases (les deux côtés) ----------
function applyPhase(m) {
  if (m.phase !== 'over' && m.phase !== 'off') unmuteSound();
  if (G.phase === 'paused') {
    G.queued = m;
    if (m.score) G.score = m.score;
    if (m.rw) G.rw = m.rw;
    return;
  }
  if ((m.phase === 'countdown') && (G.phase === 'over' || G.phase === 'off' || G.phase === 'lobby')) resetMatchLocal();
  const prev = G.phase;
  G.phase = m.phase;
  if (m.round !== undefined) G.round = m.round;
  if (m.score) G.score = m.score;
  if (m.rw) G.rw = m.rw;
  if (m.winner !== undefined) G.winner = m.winner;
  if (m.remain !== undefined) G.endsAt = m.remain > 0 ? nowS() + m.remain : 0;
  if (m.phase === 'countdown') {
    hideAllOv();
    $('hud').classList.remove('hidden');
    startCountdown();
  }
  if (m.phase === 'play') {
    hideAllOv();
    $('hud').classList.remove('hidden');
    if (prev !== 'play') {
      if (prev === 'countdown' || prev === 'break' || prev === 'lobby' || prev === 'off') { newRoundLocal(); if (m.chests) spawnChests(m.chests); }
      banner('ROUND ' + G.round);
      requestLock();
    }
  }
  if (m.phase === 'break') {
    setPlayerAlive(false);
    hideAllOv();
    banner('ROUND SUIVANT');
    document.exitPointerLock && document.exitPointerLock();
  }
  if (m.phase === 'over') {
    const won = G.winner === NET.slot;
    hideAllOv();
    SFX.stopMusic();
    SFX.setMute('sfx', true);
    SFX.setMute('music', true);
    SFX.play(won ? 'victory' : 'defeat');
    $('over-title').textContent = won ? 'VICTOIRE' : 'DÉFAITE';
    $('over-stats').innerHTML = `Rounds ${G.rw[NET.slot]} – ${G.rw[NET.remoteSlot]}<br>Frags ${G.score[NET.slot]} – ${G.score[NET.remoteSlot]} (dernier round)`;
    $('btn-rematch').classList.toggle('hidden', !NET.host);
    showOv('ov-over');
    document.exitPointerLock && document.exitPointerLock();
  }
  updateScoreHUD();
}

let cdTimer = null;
function startCountdown() {
  clearInterval(cdTimer);
  showOv('ov-countdown');
  let n = COUNTDOWN;
  $('cd-num').textContent = n;
  SFX.play('click');
  cdTimer = setInterval(() => {
    n--;
    if (n <= 0) { clearInterval(cdTimer); return; }
    $('cd-num').textContent = n;
    SFX.play('click');
  }, 1000);
}

function resetMatchLocal() {
  P.maxHp = NET.slot === 1 ? 160 : 100;   // l'invité commence avec plus de vie
  P.upg = { magMul: 1, dmgMul: 1, reloadMul: 1 };
  P.maxArmor = ARMOR_START;
  P.od.meter = 0;
}

function newRoundLocal() {
  // reset des munitions et de la vie à chaque round, l'argent et les achats restent
  for (const k of ORDER) if (WEAPONS[k].mag) ammo[k] = { mag: maxMag(k), res: WEAPONS[k].res };
  P.hp = P.maxHp; P.armor = P.maxArmor;
  P.lastHitT = -9;
  P.owned = { smg: true, shotgun: false, sniper: false };
  cur = 'smg'; lastCur = 'smg';
  respawnLocal();
}

let lastScoreKey = '';
// ---------- minimap et boussole ----------
const MM_CTX = $('mm').getContext('2d');
const CMP_LABELS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
const CMP_SPANS = CMP_LABELS.map(([t, a]) => {
  const sp = document.createElement('span');
  sp.textContent = t;
  $('compass').appendChild(sp);
  return { sp, a };
});
function updateCompass() {
  // cap : -z = Nord ; le cap augmente quand on tourne vers la droite
  const heading = (((-P.yaw * 180 / Math.PI) % 360) + 360) % 360;
  for (const c of CMP_SPANS) {
    const d = ((c.a - heading + 540) % 360) - 180;
    if (Math.abs(d) > 90) { c.sp.style.display = 'none'; continue; }
    c.sp.style.display = '';
    c.sp.style.left = (50 + d * (100 / 180)) + '%';
    c.sp.style.fontSize = c.a % 90 === 0 ? '14px' : '11px';
    c.sp.style.opacity = c.a % 90 === 0 ? '1' : '0.7';
  }
}
function drawMinimap() {
  const g = MM_CTX, W = 256, k = W / (ARENA * 2);
  const X = (x) => (x + ARENA) * k, Z = (z) => (z + ARENA) * k;
  g.fillStyle = '#141b26'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#2a3442';
  for (const w of WALLS) g.fillRect(X(w[0]), Z(w[2]), (w[1] - w[0]) * k, (w[3] - w[2]) * k);
  for (const c of chests) {
    if (c.dead) continue;
    g.fillStyle = RACK_GLOW[c.w] ? '#' + RACK_GLOW[c.w].toString(16).padStart(6, '0') : '#ffd060';
    g.fillRect(X(c.x) - 3, Z(c.z) - 3, 6, 6);
  }
  if (REMOTE.seen && REMOTE.alive && G.phase !== 'off' && G.phase !== 'lobby') {
    g.fillStyle = '#ff4d4d';
    g.beginPath(); g.arc(X(REMOTE.x), Z(REMOTE.z), 5, 0, Math.PI * 2); g.fill();
  }
  if (P.alive) {
    const cx = X(P.x), cz = Z(P.z);
    const dx = -Math.sin(P.yaw), dz = -Math.cos(P.yaw);
    g.fillStyle = '#4ea8ff';
    g.beginPath();
    g.moveTo(cx + dx * 9, cz + dz * 9);
    g.lineTo(cx - dz * 6 - dx * 5, cz + dx * 6 - dz * 5);
    g.lineTo(cx + dz * 6 - dx * 5, cz - dx * 6 - dz * 5);
    g.closePath(); g.fill();
  }
}

function updateScoreHUD() {
  if (!G.score) return;
  const key = [G.score, G.round, G.rw, SOLO_ON].join('|');
  if (key === lastScoreKey) return;
  lastScoreKey = key;
  $('sc-me').textContent = G.score[NET.slot] || 0;
  $('sc-them').textContent = G.score[NET.remoteSlot] || 0;
  if (SOLO_ON) { $('round-lbl').textContent = `ENTRAÎNEMENT · KILLS – MORTS`; $('sc-me').textContent = G.score[0] || 0; $('sc-them').textContent = G.score[1] || 0; return; }
  $('round-lbl').textContent = `ROUND ${G.round || 1} · ${ROUND_GOAL} FRAGS · MEILLEUR SUR ${ROUNDS_TO_WIN * 2 - 1} · ROUNDS ${G.rw ? G.rw[NET.slot] : 0} – ${G.rw ? G.rw[NET.remoteSlot] : 0}`;
}

// ---------- three.js ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const IS_TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
renderer.setPixelRatio(IS_TOUCH ? 1.2 : Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a3242);
scene.fog = new THREE.FogExp2(0x4a3d46, 0.008);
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

const sun = new THREE.DirectionalLight(0xffa868, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 260 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x8c97b4, 0x3a2e24, 0.9));
const lampLights = [];
for (let i = 0; i < 3; i++) {
  const l = new THREE.PointLight(0xffc27a, 1.2, 28, 1.6);
  scene.add(l);
  lampLights.push(l);
}

// ---------- monde (même carte qu'avant, sans pluie) ----------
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
  if (opt.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: opt.top !== undefined ? opt.top : y + h / 2, bullet: opt.bullet !== false });
  return m;
}

// fenêtre : appui et linteau visibles, vitre transparente qui laisse passer les balles,
// mais le passage reste bloqué (collision) : on peut tirer à travers, pas traverser
function buildWindow(x0, x1, z0, z1, h) {
  const SILL = 1.0, LINTEL = 2.2;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, top: h, bullet: false });
  addBox(w, SILL, d, 0xcbb68f, cx, SILL / 2, cz, { rough: 0.85, metal: 0.05 });
  addBox(w, h - LINTEL, d, 0xcbb68f, cx, LINTEL + (h - LINTEL) / 2, cz, { rough: 0.85, metal: 0.05 });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, LINTEL - SILL, d),
    new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.6 }));
  glass.position.set(cx, (SILL + LINTEL) / 2, cz);
  scene.add(glass);
}

function buildWorld() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: 0xdcc7a0, map: concreteTexture(), roughness: 0.95, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  for (const [x0, x1, z0, z1, h, kind] of WALLS) {
    if (kind === 'win') { buildWindow(x0, x1, z0, z1, h); continue; }
    const crate = h <= 1.2;
    addBox(x1 - x0, h, z1 - z0, crate ? 0x8a6a40 : 0xcbb68f, (x0 + x1) / 2, h / 2, (z0 + z1) / 2,
      { collide: true, top: h, rough: 0.85, metal: 0.05 });
  }
  [[0, 0], [-30, -10], [30, -45]].forEach(([x, z], i) => lampLights[i].position.set(x, 6, z));
}

// murs et caisses : [x0, x1, z0, z1, hauteur] (h <= 1.2 = caisse de couverture)
const WALLS = [
  // contour
  [-62, -60, -62, 62, 6], [60, 62, -62, 62, 6], [-62, 62, -62, -60, 6], [-62, 62, 60, 62, 6],
  // mid (couloir central) : ouvertures vers A (z -52..-40), vers B (z -22..-10)
  [-8.5, -7.5, -60, -22, 4], [-8.5, -7.5, -10, 20, 4, 'win'],
  [7.5, 8.5, -60, -50, 4], [7.5, 8.5, -42, -22, 4], [7.5, 8.5, -4, 20, 4, 'win'],
  // site A (nord-est)
  [11.5, 12.5, -60, -52, 4], [11.5, 12.5, -40, -30, 4],
  [12, 22, -30.5, -29.5, 4], [30, 46, -30.5, -29.5, 4, 'win'],
  [45.5, 46.5, -60, -40, 4],
  [18, 22, -54, -50, 1.2], [30, 34, -44, -40, 1.2], [38, 42, -56, -52, 1.2], [16, 19, -38, -35, 1.2],
  // palais (bloc central)
  [16, 30, -24, -16, 4],
  // zone fenêtre / mid-est
  [14, 18, -6, -2, 1.2], [24, 28, 4, 8, 1.2], [14, 18, 10, 14, 1.2], [26, 30, -14, -10, 1.2],
  // zone CT (est)
  [35.5, 36.5, -26, -14, 4, 'win'], [35.5, 36.5, -6, 6, 4], [36, 58, -26.5, -25.5, 4],
  [44, 48, -8, -4, 1.2], [52, 56, -18, -14, 1.2],
  // site B (ouest) : ouvertures nord (boutique) et sud (appartements)
  [-50, -50.5 + 0.5, -30.5, -22.5, 4],
  [-50, -26, -30.5, -29.5, 4], [-20, -12, -30.5, -29.5, 4],
  [-50, -40, 9.5, 10.5, 4], [-30, -12, 9.5, 10.5, 4],
  [-12.5, -11.5, -30, -22, 4], [-12.5, -11.5, -10, 10, 4, 'win'],
  [-38, -34, -6, -2, 1.2], [-26, -22, -14, -10, 1.2], [-44, -41, -22, -19, 1.2],
  // boutique au nord du site B
  [-32, -16, -48, -34, 4],
  // appartements (côté T)
  [-40, -26, 16, 27, 4],
  // maison au sud-est et caisses côté T
  [10, 28, 36, 48, 4],
  [-20, -16, 34, 38, 1.2], [-30, -26, 46, 50, 1.2],
];

// ---------- armes (vue) ----------
const MAT = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.6 : r, metalness: m === undefined ? 0.4 : m });
const gunDark = MAT(0x1b2360, 0.5, 0.4);   // bleu marine foncé
const gunMid = MAT(0x2f55e0, 0.45, 0.4);   // bleu vif
const gunOr = MAT(0xff7a18, 0.45, 0.2);    // accents orange
const glove = MAT(0x1b1b1b, 0.9, 0);
const weaponMeshes = {};
function buildWeaponMeshes() {
  const make = (key) => {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    if (key === 'smg') {
      add(new THREE.BoxGeometry(0.08, 0.14, 0.45), gunDark, 0, 0, -0.2);        // culasse
      add(new THREE.BoxGeometry(0.05, 0.05, 0.22), gunDark, 0, 0.02, -0.52);    // canon
      add(new THREE.BoxGeometry(0.06, 0.26, 0.08), gunOr, 0, -0.18, -0.2);      // chargeur orange
      add(new THREE.BoxGeometry(0.056, 0.056, 0.07), gunOr, 0, 0.02, -0.66);    // bout de canon orange
      add(new THREE.BoxGeometry(0.06, 0.1, 0.16), gunMid, 0, -0.02, 0.1);       // crosse
      add(new THREE.BoxGeometry(0.05, 0.05, 0.12), gunMid, 0, 0.1, -0.18);      // rail de visée
    } else if (key === 'shotgun') {
      add(new THREE.BoxGeometry(0.09, 0.14, 0.7), gunDark, 0, 0, -0.3);
      add(new THREE.BoxGeometry(0.05, 0.06, 0.45), gunMid, 0, 0.04, -0.4);      // canon
      const pump = add(new THREE.BoxGeometry(0.09, 0.08, 0.2), gunOr, 0, -0.05, -0.42);
      pump.userData.pump = true;
      add(new THREE.BoxGeometry(0.06, 0.16, 0.1), gunMid, 0, -0.14, 0.1);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.16), gunMid, 0, 0.1, -0.15);      // rails de visée
      add(new THREE.BoxGeometry(0.03, 0.05, 0.03), gunDark, 0, 0.14, -0.06);
      add(new THREE.BoxGeometry(0.03, 0.05, 0.03), gunDark, 0, 0.14, -0.62);
    } else if (key === 'sniper') {
      add(new THREE.BoxGeometry(0.08, 0.13, 0.6), gunDark, 0, 0, -0.25);        // culasse
      add(new THREE.BoxGeometry(0.05, 0.05, 0.7), gunDark, 0, 0.01, -0.85);     // canon long
      add(new THREE.BoxGeometry(0.06, 0.2, 0.1), gunMid, 0, -0.14, 0.02);       // poignée
      add(new THREE.BoxGeometry(0.06, 0.12, 0.2), gunMid, 0, -0.06, 0.12);      // crosse
      add(new THREE.BoxGeometry(0.065, 0.03, 0.2), gunOr, 0, -0.01, 0.12);      // bande orange
      add(new THREE.BoxGeometry(0.07, 0.04, 0.14), gunDark, 0, 0.12, -0.2);     // support de lunette
      const lens = add(new THREE.CylinderGeometry(0.04, 0.05, 0.22, 10), gunDark, 0, 0.12, -0.2);
      lens.rotation.x = Math.PI / 2;
    }
    g.visible = false;
    viewRoot.add(g);
    return g;
  };
  for (const k of ORDER) weaponMeshes[k] = make(k);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), glove);
  armL.position.set(-0.18, -0.22, 0.25); armL.rotation.set(0.2, 0.25, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.55), glove);
  armR.position.set(0.18, -0.24, 0.22); armR.rotation.set(0.2, -0.2, 0);
  viewRoot.add(armL, armR);
  viewRoot.position.set(0.26, -0.24, -0.5);
}

// ---------- armes accrochées aux murs ----------
// emplacements fixes sur les faces des murs : x, z, et orientation (ry) vers l'intérieur de la pièce
const RACK_SPOTS = [
  { x: -7.2, z: -45, ry: Math.PI / 2 },    // mid ouest, face est
  { x: 7.4, z: -32, ry: -Math.PI / 2 },    // mid est, face ouest
  { x: -38, z: -29.2, ry: 0 },             // site B, mur nord
  { x: -44, z: 9.4, ry: Math.PI },         // site B, mur sud
  { x: -20, z: 9.4, ry: Math.PI },         // site B, mur sud (est)
  { x: 12.8, z: -56, ry: Math.PI / 2 },    // site A, mur ouest
  { x: 23, z: -24.6, ry: Math.PI },        // palais, face nord
  { x: 48, z: -25.2, ry: 0 },              // zone CT, mur nord
  { x: -33, z: 15.8, ry: Math.PI },        // appartements, face nord
  { x: 9.9, z: 42, ry: -Math.PI / 2 },     // maison, face ouest
];
const RACK_GLOW = { smg: 0xffd060, shotgun: 0xff9a4a, sniper: 0x9fd8ff };
const CHEST_WEAPONS = ['smg', 'shotgun', 'sniper'];
const chests = [];
function makeChests() {
  return RACK_SPOTS.map((sp, i) => ({ id: i, x: sp.x, z: sp.z, ry: sp.ry, w: pick(CHEST_WEAPONS) }));
}
function buildRackMesh(w) {
  const g = new THREE.Group();
  const dark = MAT(0x1b2360, 0.5, 0.4), mid = MAT(0x2f55e0, 0.45, 0.4), orng = MAT(0xff7a18, 0.45, 0.2);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.9, 0.9, 0.08), MAT(0x3a3f4f, 0.7, 0.3), 0, 0, 0);          // platine murale grise
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: RACK_GLOW[w] }));
  glow.position.set(0, 0.42, 0.05); g.add(glow);
  if (w === 'smg') {
    add(new THREE.BoxGeometry(0.55, 0.12, 0.08), mid, 0, 0, 0.1);
    add(new THREE.BoxGeometry(0.07, 0.25, 0.06), orng, 0.05, -0.18, 0.1);
  } else if (w === 'shotgun') {
    add(new THREE.BoxGeometry(0.75, 0.1, 0.08), mid, 0, 0, 0.1);
    add(new THREE.BoxGeometry(0.22, 0.14, 0.08), orng, -0.2, -0.02, 0.1);
  } else {
    add(new THREE.BoxGeometry(0.85, 0.07, 0.07), mid, 0, 0, 0.1);
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), dark, 0.1, 0.07, 0.1).rotation.z = Math.PI / 2;
  }
  return g;
}
function spawnChests(list) {
  for (const c of chests) scene.remove(c.m);
  chests.length = 0;
  for (const d of list || []) {
    const m = buildRackMesh(d.w);
    m.position.set(d.x, 1.25, d.z);
    m.rotation.y = d.ry || 0;
    scene.add(m);
    chests.push({ id: d.id, x: d.x, z: d.z, w: d.w, m, dead: false });
  }
}
function openChest(c, fromNet) {
  if (c.dead) return;
  c.dead = true;
  scene.remove(c.m);
  const w = c.w;
  P.owned[w] = true;
  if (w === 'shotgun') ammo.shotgun = { mag: maxMag('shotgun'), res: 24 };
  else if (w === 'sniper') ammo.sniper = { mag: maxMag('sniper'), res: 10 };
  else if (w === 'smg') ammo.smg = { mag: maxMag('smg'), res: 90 };
  if (P.alive) { lastCur = cur; cur = w; P.swapT = 0.25; P.reloadT = 0; }
  banner(WEAPONS[w].name + ' — ARME RAMASSÉE');
  SFX.play('pickup');
  if (!fromNet) send({ t: 'chest', id: c.id });
}
function checkChests() {
  if (G.phase !== 'play' || !P.alive) return;
  for (const c of chests) {
    if (!c.dead && Math.hypot(c.x - P.x, c.z - P.z) < 1.6) openChest(c, false);
  }
}

// ---------- adversaire (opérateur humain, même modèle pour les deux joueurs) ----------
const remoteGroup = new THREE.Group();
scene.add(remoteGroup);
const REMOTE = { x: 0, y: 0, z: 0, ty: 0, tx: 0, tz: 0, yaw: 0, pitch: 0, crouch: false, alive: false, w: 'rifle', seen: false, g: null, hp: 100, cd: 0, respawnT: 0 };

function buildOperator() {
  const g = new THREE.Group();
  const suit = MAT(0x2c3a33, 0.8, 0.1), vest = MAT(0x1b201d, 0.7, 0.2), helmet = MAT(0x22262a, 0.5, 0.3);
  const visor = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x3ea0ff, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.6 });
  const part = (geo, mat, x, y, z, p) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.userData.remote = true;
    m.userData.part = p || 'body';
    g.add(m);
    return m;
  };
  part(new THREE.BoxGeometry(0.5, 0.72, 0.3), vest, 0, 1.15, 0);                     // torse + plaque
  part(new THREE.BoxGeometry(0.46, 0.2, 0.28), suit, 0, 0.75, 0);                    // bassin
  const legL = part(new THREE.BoxGeometry(0.2, 0.72, 0.22), suit, -0.13, 0.38, 0);      // jambes
  const legR = part(new THREE.BoxGeometry(0.2, 0.72, 0.22), suit, 0.13, 0.38, 0);
  const armL = part(new THREE.BoxGeometry(0.16, 0.66, 0.16), suit, -0.34, 1.12, 0);   // bras
  const armR = part(new THREE.BoxGeometry(0.16, 0.66, 0.16), suit, 0.34, 1.12, 0);
  part(new THREE.SphereGeometry(0.2, 14, 10), helmet, 0, 1.62, 0, 'head');           // casque
  part(new THREE.BoxGeometry(0.26, 0.09, 0.08), visor, 0, 1.62, 0.17, 'head');       // visière
  part(new THREE.BoxGeometry(0.1, 0.1, 0.5), gunDark, 0.2, 1.1, 0.3);                // arme (corps)
  g.userData.arms = [armL, armR];
  g.userData.legs = [legL, legR];
  scene.add(g);
  return g;
}

function updateRemote(m) {
  if (m.n) setRemoteName(m.n);
  REMOTE.tx = m.x; REMOTE.tz = m.z;
  REMOTE.ty = m.y; REMOTE.yaw = m.yaw; REMOTE.pitch = m.pitch;
  REMOTE.crouch = !!m.crouch; REMOTE.alive = !!m.alive; REMOTE.w = m.w || 'rifle';
  if (!REMOTE.seen) { REMOTE.x = m.x; REMOTE.z = m.z; REMOTE.y = m.y; REMOTE.seen = true; }
}
function updateRemoteVisual(dt) {
  if (!REMOTE.g) return;
  const k = Math.min(1, dt * 20);
  REMOTE.x += (REMOTE.tx - REMOTE.x) * k;
  REMOTE.z += (REMOTE.tz - REMOTE.z) * k;
  REMOTE.y += ((REMOTE.ty || 0) - REMOTE.y) * k;
  let bob = 0, sway = 0;
  if (REMOTE.emote) {
    const e = REMOTE.emote;
    e.t += dt;
    if (e.t > e.dur) { REMOTE.emote = null; resetOperatorPose(); }
    else { const p = poseForEmote(e.k, e.t); bob = p.bob; sway = p.sway; }
  }
  REMOTE.g.position.set(REMOTE.x, REMOTE.y + bob, REMOTE.z);
  REMOTE.g.rotation.y = REMOTE.yaw + Math.PI + sway;
  REMOTE.g.visible = REMOTE.alive && REMOTE.seen && G.phase !== 'off' && G.phase !== 'lobby';
  const sc = REMOTE.crouch ? 0.7 : 1;
  REMOTE.g.scale.y += (sc - REMOTE.g.scale.y) * Math.min(1, dt * 10);
}
function poseForEmote(k, t) {
  const arms = REMOTE.g.userData.arms, legs = REMOTE.g.userData.legs;
  let bob = 0, sway = 0;
  if (k === 'dance') {
    arms[0].rotation.x = -2.2 + Math.sin(t * 9) * 0.7;
    arms[1].rotation.x = -2.2 + Math.sin(t * 9 + Math.PI) * 0.7;
    legs[0].rotation.x = Math.sin(t * 9) * 0.5;
    legs[1].rotation.x = -Math.sin(t * 9) * 0.5;
    bob = Math.abs(Math.sin(t * 9)) * 0.12;
    sway = Math.sin(t * 4.5) * 0.5;
  } else if (k === 'wave') {
    arms[1].rotation.x = -2.6 + Math.sin(t * 12) * 0.35;
    arms[1].rotation.z = 0.3;
  } else if (k === 'gg') {
    arms[0].rotation.x = -2.9;
    arms[1].rotation.x = -2.9;
    bob = Math.abs(Math.sin(t * 6)) * 0.2;
  }
  return { bob, sway };
}
function resetOperatorPose() {
  if (!REMOTE.g || !REMOTE.g.userData.arms) return;
  for (const m of REMOTE.g.userData.arms.concat(REMOTE.g.userData.legs)) m.rotation.set(0, 0, 0);
}
function remoteHitList() {
  return REMOTE.g && REMOTE.g.visible ? REMOTE.g.children : [];
}

// ---------- pluie : supprimée ----------

// ---------- effets ----------
const sharedBox = new THREE.BoxGeometry(0.07, 0.07, 0.07);
const particles = [], decals = [], tracers = [], projectiles = [], pickups = [];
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
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.8 }));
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
  const cr = $('cross');
  cr.classList.toggle('head', kind === 'head');
  cr.classList.add('hitting');
  setTimeout(() => cr.classList.remove('hitting', 'head'), 120);
}

function explodeVisual(x, y, z, radius) {
  SFX.play('boom');
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9 }));
  ball.position.set(x, y, z);
  scene.add(ball);
  particles.push({ m: ball, fx: true, life: 0.45, max: 0.45, grow: radius * 0.8 });
  for (let i = 0; i < 26; i++) spawnParticle(x, y, z, pick([0x6a5a48, 0x333333, 0xffb060]), [rnd(-7, 7), rnd(2, 9), rnd(-7, 7)], rnd(0.5, 1.1), 14);
  S.shake = Math.max(S.shake, clamp(1.2 - Math.hypot(P.x - x, P.z - z) / 14, 0, 1));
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
  const hits = ray.intersectObjects(remoteHitList().concat(worldMeshes), false);
  if (!hits.length) return { point: camPosV.clone().add(dirV.clone().multiplyScalar(120)), none: true, dir: dirV.clone() };
  const h = hits[0];
  if (h.object.userData.remote) return { point: h.point, remote: true, part: h.object.userData.part, dir: dirV.clone() };
  return { point: h.point, world: true, normal: h.face ? h.face.normal : dirV.clone().negate(), dir: dirV.clone() };
}

function applyShotHit(h, base) {
  if (!h || h.none) return;
  if (h.remote) {
    const mult = h.part === 'head' ? 2.5 : 1;
    const dmg = base * DMG_MUL * P.upg.dmgMul * mult;
    sendHit(dmg);
    flashHit(h.part === 'head' ? 'head' : 'hit');
    SFX.play(h.part === 'head' ? 'head' : 'hit');
    floatText(h.point.x, h.point.y, h.point.z, Math.round(dmg).toString(), h.part === 'head' ? 'head' : '');
    sparks(h.point.x, h.point.y, h.point.z, 4, h.part === 'head' ? 0xff5a4a : 0xffa030);
  } else if (h.world) {
    const n = h.normal;
    addDecal(h.point.x, h.point.y, h.point.z, n.x, n.y, n.z);
    sparks(h.point.x, h.point.y, h.point.z, 5);
  }
}

function sendHit(dmg) {
  if (SOLO_ON) { botHit(dmg); return; }
  send({ t: 'hit', dmg: Math.round(dmg * 10) / 10 });
}

// ---------- mode solo : adversaire local d'entraînement ----------
function botRespawn() {
  let best = null, bestD = -1;
  for (let i = 0; i < 16; i++) {
    const sp = SPAWNS[i % SPAWNS.length];
    const x = sp.x + rnd(-1.5, 1.5), z = sp.z + rnd(-1.5, 1.5);
    if (colliderBlocked(x, z, 1.5)) continue;
    const d = Math.hypot(x - P.x, z - P.z);
    if (d > bestD) { bestD = d; best = { x, z }; }
  }
  if (!best) best = { x: 0, z: 0 };
  REMOTE.tx = REMOTE.x = best.x;
  REMOTE.tz = REMOTE.z = best.z;
  REMOTE.ty = REMOTE.y = 0;
  REMOTE.hp = 100; REMOTE.cd = 1.0; REMOTE.respawnT = 0;
  REMOTE.alive = true; REMOTE.seen = true;
}
function botHit(dmg) {
  if (!REMOTE.alive) return;
  REMOTE.hp -= dmg;
  if (REMOTE.hp <= 0) {
    REMOTE.alive = false;
    REMOTE.respawnT = 2.0;
    G.score[NET.slot]++;
    SFX.play('kill');
    banner('ÉLIMINÉ');
    updateScoreHUD();
  }
}
// ligne de vue : vrai si aucun mur plein ne coupe le segment (les fenêtres laissent passer)
function losClear(ax, az, bx, bz) {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    for (const c of colliders) {
      if (c.bullet && c.top > 1.3 && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return false;
    }
  }
  return true;
}

function botUpdate(dt) {
  if (!REMOTE.alive) {
    REMOTE.respawnT -= dt;
    if (REMOTE.respawnT <= 0) botRespawn();
    return;
  }
  const dx = P.x - REMOTE.tx, dz = P.z - REMOTE.tz;
  const d = Math.hypot(dx, dz) || 1;
  S.botT = (S.botT || 0) + dt;
  const px = -dz / d, pz = dx / d;                 // perpendiculaire : strafe
  const side = Math.sin(S.botT * 1.3) * 0.9;
  const mv = d > 13 ? 1 : d < 8 ? -0.6 : 0;        // approche ou recule pour garder la distance
  const nx = REMOTE.tx + (dx / d * mv + px * side) * 3.2 * dt;
  const nz = REMOTE.tz + (dz / d * mv + pz * side) * 3.2 * dt;
  if (!colliderBlocked(nx, nz, 0.5)) { REMOTE.tx = clamp(nx, -ARENA + 2, ARENA - 2); REMOTE.tz = clamp(nz, -ARENA + 2, ARENA - 2); }
  REMOTE.yaw = Math.atan2(-dx, -dz);
  REMOTE.crouch = false;
  REMOTE.w = 'rifle';
  REMOTE.cd -= dt;
  if (REMOTE.cd <= 0 && P.alive && d < 34 && losClear(REMOTE.tx, REMOTE.tz, P.x, P.z)) {
    REMOTE.cd = 1.1 + Math.random() * 0.5;
    tracer(REMOTE.tx, 1.4, REMOTE.tz, P.x, P.y + P.eye * 0.7, P.z, 0xff9a60, 0.08);
    SFX.play('rifle');
    if (Math.random() < clamp(0.7 - d / 60, 0.3, 0.7)) hurtPlayer(9);
  }
}
function unmuteSound() {
  SFX.setMute('sfx', false);
  SFX.setMute('music', false);
}
function startSolo() {
  SFX.init();
  unmuteSound();
  teardownNet();
  SOLO_ON = true;
  NET.slot = 0; NET.remoteSlot = 1;
  G.round = 1; G.rw = [0, 0]; G.score = [0, 0]; G.winner = -1; G.endsAt = 0;
  resetMatchLocal();
  resetAmmo();
  botRespawn();
  setRemoteName('BOT');
  newRoundLocal();
  spawnChests(makeChests());
  G.phase = 'play';
  hideAllOv();
  $('hud').classList.remove('hidden');
  updateScoreHUD();
  banner('ENTRAÎNEMENT');
  requestLock();
}

// ---------- joueur ----------
const P = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: true, eye: 1.7,
  hp: 100, maxHp: 100, armor: ARMOR_START, maxArmor: ARMOR_START, lastHitT: -9,
  yaw: 0, pitch: 0, slideT: 0, slideSpeed: 0, slideDir: { x: 0, z: 0 }, lastSlideT: -9,
  alive: false, invuln: 0, respawnT: 0, money: 0,
  upg: { magMul: 1, dmgMul: 1, reloadMul: 1 },
  owned: { smg: true, shotgun: false, sniper: false },
  od: { on: false, t: 0, meter: 0 },
  cd: 0, swapT: 0, reloadT: 0, kick: 0, pumpT: 0, knifeT: 0, aimT: 0, lastShotT: -9,
};
let ammo = {}, cur = 'smg', lastCur = 'smg';
function resetAmmo() {
  ammo = {};
  for (const k of ORDER) ammo[k] = { mag: maxMag(k), res: WEAPONS[k].res };
}
// équipement de départ : SMG 30/180, aucune autre arme
function resetLoadout() {
  resetAmmo();
  P.owned = { smg: true, shotgun: false, sniper: false };
  cur = 'smg'; lastCur = 'smg';
}
function maxMag(k) { return Math.round(WEAPONS[k].mag * P.upg.magMul); }

const S = { time: 0, shake: 0, dmgFlash: 0, hitStop: 0, netAcc: 0 };
let G = { phase: 'off', round: 0, score: [0, 0], rw: [0, 0], winner: -1, endsAt: 0 };

function colliderBlocked(x, z, r) {
  for (const c of colliders) if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
  return false;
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

// point de réapparition : loin de l'adversaire
function respawnLocal() {
  resetLoadout();
  let best = null, bestD = -1;
  for (let i = 0; i < 16; i++) {
    const sp = SPAWNS[i % SPAWNS.length];
    const x = sp.x + rnd(-1.5, 1.5), z = sp.z + rnd(-1.5, 1.5);
    if (colliderBlocked(x, z, 1.2)) continue;
    const d = REMOTE.seen ? Math.hypot(x - REMOTE.x, z - REMOTE.z) : 99;
    if (d > bestD) { bestD = d; best = { x, z }; }
  }
  if (!best) best = { x: 0, z: 0 };
  P.x = best.x; P.z = best.z; P.y = 0; P.vx = 0; P.vy = 0; P.vz = 0;
  P.feet = 0; P.onGround = true; P.eye = 1.7;
  P.yaw = Math.atan2(-(REMOTE.x - P.x), -(REMOTE.z - P.z)) || 0;
  P.pitch = 0;
  P.hp = P.maxHp; P.armor = P.armor > 0 ? P.armor : P.maxArmor;
  P.alive = true; P.invuln = INVULN_AFTER_SPAWN; P.respawnT = 0;
  P.od.on = false;
  setPlayerAlive(true);
}

function setPlayerAlive(a) { P.alive = a; }

function localDeath() {
  if (!P.alive) return;
  P.alive = false;
  P.hp = 0;
  P.od.on = false;
  SFX.play('kill');
  banner('ELIMINATED');
  P.respawnT = RESPAWN_DELAY;
  if (SOLO_ON) { G.score[NET.remoteSlot]++; updateScoreHUD(); return; }
  if (NET.host) hostKill(NET.remoteSlot);
  else send({ t: 'died' });
}

function hurtPlayer(d) {
  if (!P.alive || P.invuln > 0 || G.phase !== 'play') return;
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
  if (P.hp <= 0) { P.hp = 0; localDeath(); }
}

const input = { fwd: 0, side: 0, sprint: false, crouch: false };
const keys = {};
let touchMoveX = 0, touchMoveY = 0, touchSprint = false;
let mouseFire = false, mouseAim = false, padFire = false, padAim = false, touchFire = false, touchFireUntil = 0;
let padPrev = {};
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected) return p;
  return null;
}
function readInput(dt) {
  let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let sprintPad = false, crouchPad = false;
  const gp = pollPad();
  if (gp) {
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
    f += -dz(gp.axes[1]);
    s += dz(gp.axes[0]);
    if (P.alive && G.phase === 'play') {
      P.yaw -= dz(gp.axes[2]) * dt * 3.2;
      P.pitch = clamp(P.pitch - dz(gp.axes[3]) * dt * 2.6, -1.5, 1.5);
    }
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    sprintPad = btn(10);
    crouchPad = btn(11);
    const edge = (i, fn) => { if (btn(i) && !padPrev[i]) fn(); padPrev[i] = btn(i); };
    edge(0, doJump);
    edge(1, doSlide);
    edge(2, doReload);
    edge(4, () => doSwap(-1));
    edge(5, () => doSwap(1));
    edge(8, doOverdrive);
    edge(9, togglePause);
    padFire = btn(7) && gp.buttons[7].value > 0.3;
    padAim = btn(6) && gp.buttons[6].value > 0.3;
  } else { padFire = false; padAim = false; }
  input.fwd = clamp(f + touchMoveY, -1, 1);
  input.side = clamp(s + touchMoveX, -1, 1);
  input.sprint = !!keys.ShiftLeft || !!keys.ShiftRight || sprintPad || touchSprint;
  input.crouch = !!keys.KeyC || crouchPad;
}

function updatePlayer(dt) {
  if (!P.alive) return;
  const sinY = Math.sin(P.yaw), cosY = Math.cos(P.yaw);
  let wx = -sinY * input.fwd + cosY * input.side;
  let wz = -cosY * input.fwd - sinY * input.side;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const aiming = mouseAim || padAim;
  const sprinting = input.sprint && input.fwd > 0.5 && !input.crouch && !aiming;
  let speed = input.crouch ? 2.6 : sprinting ? 8.2 : 5.3;
  if (aiming) speed *= 0.55;
  if (P.slideT > 0) {
    P.slideT -= dt;
    const k = Math.max(0, P.slideT / 0.75);
    speed = P.slideSpeed * (0.4 + 0.6 * k);
    wx = P.slideDir.x; wz = P.slideDir.z;
  }
  const acc = P.onGround ? 14 : 3;
  P.vx += (wx * speed - P.vx) * Math.min(1, acc * dt);
  P.vz += (wz * speed - P.vz) * Math.min(1, acc * dt);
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
  P.crouch = input.crouch || P.slideT > 0;
}

function doJump() {
  if (G.phase !== 'play' || !P.alive || !P.onGround) return;
  P.vy = 8.2;
  P.onGround = false;
}
function doSlide() {
  if (G.phase !== 'play' || !P.alive || !P.onGround || P.slideT > 0) return;
  const sp = Math.hypot(P.vx, P.vz);
  if (sp < 4) return;
  P.slideT = 0.75;
  P.slideSpeed = Math.max(9, sp * 1.3);
  P.slideDir = { x: P.vx / sp, z: P.vz / sp };
  P.lastSlideT = S.time;
}

// ---------- armes : actions ----------
function doSwap(dir) {
  if (G.phase !== 'play' || !P.alive) return;
  if (dir === 'last') {
    if (!P.owned[lastCur]) return;
    const tmp = cur; cur = lastCur; lastCur = tmp;
  } else {
    const i = ORDER.indexOf(cur);
    for (let k = 1; k <= ORDER.length; k++) {
      const j = (i + dir * k + ORDER.length * 2) % ORDER.length;
      if (P.owned[ORDER[j]]) { lastCur = cur; cur = ORDER[j]; break; }
    }
  }
  P.swapT = 0.25;
  P.reloadT = 0;
  SFX.play('click');
}
function selectWeapon(k) {
  if (k === cur || G.phase !== 'play' || !P.alive || !P.owned[k]) return;
  lastCur = cur; cur = k; P.swapT = 0.25; P.reloadT = 0; SFX.play('click');
}
function doReload() {
  if (G.phase !== 'play' || !P.alive) return;
  if (P.reloadT > 0) return;
  if (ammo[cur].mag >= maxMag(cur) || ammo[cur].res <= 0) return;
  P.reloadT = WEAPONS[cur].reload * P.upg.reloadMul;
}
function doOverdrive() {
  if (G.phase !== 'play' || !P.alive || P.od.on || P.od.meter < 100) return;
  P.od.on = true;
  P.od.t = OD_DURATION;
  banner('OVERDRIVE');
  SFX.play('wave');
}
function togglePause() {
  if (G.phase === 'play' || G.phase === 'break' || G.phase === 'countdown') pauseGame();
  else if (G.phase === 'paused') resumeGame();
}

function fireCurrent() {
  if (G.phase !== 'play' || !P.alive || P.swapT > 0 || P.cd > 0) return;
  const k = cur;
  const w = WEAPONS[k];
  const st = ammo[k];
  if (st.mag <= 0) { doReload(); return; }
  if (P.reloadT > 0) {
    if (w.perShell) P.reloadT = 0; else return;
  }
  const rateMul = P.od.on ? OD_RATE : 1;
  if (!P.od.on) st.mag--;
  const aiming = mouseAim || padAim;
  if (k === 'smg') {
    const sp = w.spread * (aiming ? 0.35 : 1) * (Math.hypot(P.vx, P.vz) > 3 ? 1.6 : 1);
    const h = traceShot(sp);
    applyShotHit(h, w.dmg);
    fxShot(h, 'smg');
    P.cd = w.rate * rateMul;
    P.kick = Math.min(P.kick + 0.03, 0.12);
    SFX.play('rifle');
  } else if (k === 'shotgun') {
    for (let i = 0; i < w.pellets; i++) {
      const h = traceShot(w.spread * (aiming ? 0.4 : 1));
      applyShotHit(h, w.dmg);
      if (i === 0) fxShot(h, 'shotgun');
    }
    P.cd = w.rate * rateMul;
    P.kick = 0.2;
    P.pumpT = 0.12;
    SFX.play('shotgun');
    setTimeout(() => SFX.play('pump'), 180);
  } else if (k === 'sniper') {
    const sp = w.spread * (aiming ? 0.1 : 1) * (Math.hypot(P.vx, P.vz) > 3 ? 2 : 1);
    const h = traceShot(sp);
    applyShotHit(h, w.dmg);
    fxShot(h, 'sniper');
    P.cd = w.rate * rateMul;
    P.kick = 0.25;
    SFX.play('shotgun');
  }
  P.lastShotT = S.time;
  if (st.mag <= 0 && !P.od.on && st.res > 0) doReload();
}

// visuel du tir local + envoi à l'adversaire
function fxShot(h, weapon) {
  const p = new THREE.Vector3();
  viewRoot.getWorldPosition(p);
  const end = h.point;
  tracer(p.x, p.y, p.z, end.x, end.y, end.z, 0xffd080, 0.12);
  const fl = new THREE.PointLight(0xffb060, 1.2, 4);
  fl.position.copy(p);
  scene.add(fl);
  setTimeout(() => scene.remove(fl), 40);
  sparks(p.x, p.y, p.z, 2, 0xffcc80);
  send({ t: 'fx', k: 'shot', w: weapon, a: [p.x, p.y, p.z], b: [end.x, end.y, end.z] });
}

function remoteFx(m) {
  if (m.k === 'shot') {
    tracer(m.a[0], m.a[1], m.a[2], m.b[0], m.b[1], m.b[2], 0xff9a60, 0.08);
    SFX.play(m.w === 'shotgun' ? 'shotgun' : 'rifle');
  } else if (m.k === 'boom') {
    explodeVisual(m.p[0], m.p[1], m.p[2], m.r || 4);
  }
}

// ---------- ramassage : pas de pickups en duel ----------

// ---------- boutique ----------
// ---------- menus ----------
function syncMenuClass() {
  // pas de commandes tactiles affichées sous un menu
  document.body.classList.toggle('in-menu', !!document.querySelector('.ov.show'));
}
function showOv(id) { $(id).classList.add('show'); syncMenuClass(); }
function hideOv(id) { $(id).classList.remove('show'); syncMenuClass(); }
function hideAllOv() {
  ['ov-title', 'ov-multi', 'ov-code', 'ov-join', 'ov-lobby', 'ov-countdown', 'ov-pause', 'ov-over', 'ov-disc'].forEach(hideOv);
}

function pauseGame() {
  if (G.phase === 'paused') return;
  G.prePause = G.phase;
  G.queued = null;
  G.phase = 'paused';
  SFX.setMute('sfx', true);
  SFX.setMute('music', true);
  $('hud').classList.add('hidden');
  showOv('ov-pause');
  document.exitPointerLock && document.exitPointerLock();
}
function resumeGame() {
  if (G.phase !== 'paused') return;
  G.phase = G.prePause || 'play';
  const q = G.queued; G.queued = null;
  if (q) { applyPhase(q); }
  SFX.setMute('sfx', false);
  SFX.setMute('music', false);
  hideOv('ov-pause');
  $('hud').classList.remove('hidden');
  requestLock();
}
function requestLock() {
  if (canvas.requestPointerLock && !touchMode) canvas.requestPointerLock();
}

function quitToMenu() {
  SOLO_ON = false;
  teardownNet();
  G.phase = 'off';
  G.score = [0, 0]; G.rw = [0, 0]; G.round = 0;
  P.alive = false;
  hideAllOv();
  $('hud').classList.add('hidden');
  SFX.stopMusic();
  SFX.setMute('sfx', false);
  SFX.setMute('music', false);
  showOv('ov-title');
  startAmbient();
  document.exitPointerLock && document.exitPointerLock();
}

// ---------- boucle ----------
function updateHUD() {
  $('hp-fill').style.width = clamp(P.hp / P.maxHp, 0, 1) * 100 + '%';
  $('hp-val').textContent = Math.ceil(P.hp);
  $('ar-fill').style.width = clamp(P.armor / P.maxArmor, 0, 1) * 100 + '%';
  $('ar-val').textContent = Math.ceil(P.armor);
  $('od-fill').style.width = (P.od.on ? (P.od.t / OD_DURATION) * 100 : P.od.meter) + '%';
  $('od-txt').textContent = P.od.on ? `ACTIVE ${P.od.t.toFixed(1)}s` : (P.od.meter >= 100 ? 'READY' : 'CHARGING');
  const w = WEAPONS[cur];
  $('wpn-name').textContent = w.name;
  {  $('ammo-main').textContent = P.od.on ? '∞' : ammo[cur].mag; $('ammo-res').textContent = P.od.on ? '' : '/ ' + ammo[cur].res; }
  $('vig').style.opacity = clamp((1 - P.hp / P.maxHp) * 1.2 + S.dmgFlash * 2, 0, 0.95);
  updateScoreHUD();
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
  P.aimT += ((mouseAim || padAim ? 1 : 0) - P.aimT) * Math.min(1, dt * 14);
  const aimFov = cur === 'sniper' ? 22 : 55;
  camera.fov = 75 + (aimFov - 75) * P.aimT;
  camera.updateProjectionMatrix();
  $('scope').classList.toggle('on', P.aimT > 0.8 && cur === 'sniper');
  $('cross').style.opacity = 1 - P.aimT;
  for (const k of ORDER) if (weaponMeshes[k]) weaponMeshes[k].visible = k === cur;
  const hipX = 0.26, hipY = -0.24, hipZ = -0.5;
  const adsX = 0.0, adsY = -0.19, adsZ = -0.42;
  viewRoot.position.set(hipX + (adsX - hipX) * P.aimT, hipY + (adsY - hipY) * P.aimT, hipZ + (adsZ - hipZ) * P.aimT);
  P.kick = Math.max(0, P.kick - dt * 1.8);
  viewRoot.rotation.x = P.kick * 0.6;
  if (P.swapT > 0) { P.swapT -= dt; viewRoot.position.y -= 0.12 * P.swapT / 0.25 * 4; }
  if (P.pumpT > 0 && weaponMeshes.shotgun) {
    P.pumpT -= dt;
    weaponMeshes.shotgun.children.forEach((c) => { if (c.userData.pump) c.position.z = -0.42 + (P.pumpT > 0.06 ? 0.08 : 0); });
  }
  if (P.reloadT > 0) viewRoot.position.y -= 0.05 * Math.sin((P.reloadT / 2) * Math.PI);
}

function updateTimers(dt) {
  if (P.cd > 0) P.cd -= dt;
  if (P.invuln > 0) P.invuln -= dt;
  if (P.reloadT > 0) {
    P.reloadT -= dt;
    if (P.reloadT <= 0) {
      const k = cur;
      const need = maxMag(k) - ammo[k].mag;
      if (WEAPONS[k].perShell) {
        const take = Math.min(1, need, ammo[k].res);
        ammo[k].mag += take; ammo[k].res -= take;
        if (ammo[k].mag < maxMag(k) && ammo[k].res > 0) P.reloadT = WEAPONS[k].reload * P.upg.reloadMul;
      } else {
        const take = Math.min(need, ammo[k].res);
        ammo[k].mag += take; ammo[k].res -= take;
      }
    }
  }
  if (S.dmgFlash > 0) S.dmgFlash -= dt;
  if (P.alive && S.time - P.lastHitT > ARMOR_DELAY && P.armor < P.maxArmor) {
    P.armor = Math.min(P.maxArmor, P.armor + ARMOR_REGEN * dt);
  }
  if (P.od.on) {
    P.od.t -= dt;
    if (P.od.t <= 0) { P.od.on = false; P.od.meter = 0; }
  }
  if (!P.alive && G.phase === 'play') {
    P.respawnT -= dt;
    if (P.respawnT <= 0) respawnLocal();
  }
}

function update(dt) {
  updateCompass();
  drawMinimap();
  readInput(dt);
  updatePlayer(dt);
  updateTimers(dt);
  const tapping = performance.now() / 1000 < touchFireUntil;   // un tap court tire quand même
  const firing = (mouseFire || padFire || touchFire || tapping) && P.alive && G.phase === 'play';
  if (firing) {
    if (WEAPONS[cur].auto || !firePressed) { fireCurrent(); firePressed = true; }
  } else firePressed = false;
  if (SOLO_ON) botUpdate(dt);
  checkChests();
  updateEffects(dt);
  updateRemoteVisual(dt);
  sun.position.set(P.x - 60, 22, P.z + 45);
  sun.target.position.set(P.x, 0, P.z);
  for (let i = 0; i < lampLights.length; i++) lampLights[i].intensity = 1.2 + Math.sin(S.time * 3 + i) * 0.05;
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
}

// envoi régulier de la position
function sendState(dt) {
  NET.lastSend += dt;
  if (NET.lastSend < NET_RATE) return;
  NET.lastSend = 0;
  if (!NET.ready) return;
  send({ t: 'st', n: MY_NAME, x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, crouch: !!P.crouch, alive: P.alive, w: cur });
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (S.hitStop > 0) { S.hitStop -= dt; dt *= 0.2; }
  S.time += dt;
  if (G.phase === 'play' || G.phase === 'break' || G.phase === 'countdown') {
    readInput(dt);
    if (G.phase === 'play') {
      update(dt);
    } else {
      updateEffects(dt);
      updateRemoteVisual(dt);
      updateHUD();
        }
    sendState(dt);
  } else {
    readInput(0);
    updateEffects(dt);
    updateRemoteVisual(dt);
  }
  if (NET.host) hostTick();
  if (G.phase !== 'off' && G.phase !== 'lobby') updateCamera(dt);
  else { camera.position.set(0, 1.7, 0); camera.rotation.set(0, 0, 0); }
  renderer.render(scene, camera);
}

// ---------- entrées ----------
function onMouseMove(e) {
  if (document.pointerLockElement !== canvas) return;
  if (G.phase !== 'play') return;
  const sens = P.aimT > 0.5 ? 0.5 : 1;
  P.yaw -= e.movementX * 0.0022 * sens * CAM_SENS;
  P.pitch = clamp(P.pitch - e.movementY * 0.0022 * sens * CAM_SENS, -1.5, 1.5);
}
document.addEventListener('mousemove', onMouseMove);

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && G.phase === 'play' && !igOpen) pauseGame();
});

canvas.addEventListener('mousedown', (e) => {
  if (G.phase !== 'play') return;
  if (e.button === 0) mouseFire = true;
  if (e.button === 2) mouseAim = true;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseFire = false;
  if (e.button === 2) mouseAim = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => { if (G.phase === 'play') doSwap(e.deltaY > 0 ? 1 : -1); }, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyT' && G.phase === 'play' && !e.repeat) { e.preventDefault(); openIgChat(); return; }
  if (e.code === 'Space' && G.phase === 'play') e.preventDefault();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (e.code === 'Escape') { togglePause(); return; }
  if (G.phase !== 'play') return;
  switch (e.code) {
    case 'Space': doJump(); break;
    case 'ControlLeft': case 'KeyX': doSlide(); break;
    case 'KeyR': doReload(); break;
    case 'KeyQ': doSwap('last'); break;
    case 'KeyF': doOverdrive(); break;
    case 'Digit1': selectWeapon('smg'); break;
    case 'Digit2': selectWeapon('shotgun'); break;
    case 'Digit3': selectWeapon('sniper'); break;
    default: break;
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------- tactile (paysage, sans slide / visée / overdrive) ----------
let touchMode = false;
let CAM_SENS = 1;
const stick = { id: null, ox: 0, oy: 0 };
const look = { id: null, lx: 0, ly: 0 };
function enableTouch() {
  if (touchMode) return;
  touchMode = true;
  document.body.classList.add('touch');
}
window.addEventListener('touchstart', (e) => {
  if (G.phase !== 'play') return;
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
      touchSprint = Math.hypot(dx, dy) > 0.92;
      $('stick-knob').style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    } else if (t.identifier === look.id) {
      P.yaw -= (t.clientX - look.lx) * 0.005 * CAM_SENS;
      P.pitch = clamp(P.pitch - (t.clientY - look.ly) * 0.005 * CAM_SENS, -1.5, 1.5);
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
    if (act === 'fire') { touchFire = true; touchFireUntil = performance.now() / 1000 + 0.1; }
    else if (act === 'jump') doJump();
    else if (act === 'reload') doReload();
    else if (act === 'swap') doSwap('last');
    else if (act === 'pause') togglePause();
  };
  const up = () => { if (act === 'fire') touchFire = false; };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
});

// ---------- pseudo, chat et emotes ----------
let MY_NAME = 'OP-' + (100 + ((Math.random() * 900) | 0));
try { MY_NAME = localStorage.getItem('c9-name') || MY_NAME; } catch (e) { /* stockage indisponible */ }
const EMOTE_LABEL = { dance: 'DANSE', wave: 'SALUT', gg: 'GG' };
const CHAT = [];
let feedTimer = 0;
function chatLine(c) {
  const d = document.createElement('div');
  const b = document.createElement('b');
  b.textContent = c.n + ' ';
  d.appendChild(b);
  d.appendChild(document.createTextNode(c.m));
  return d;
}
function renderChat() {
  const feed = $('chat-feed'), log = $('chat-log');
  feed.textContent = '';
  for (const c of CHAT.slice(-4)) feed.appendChild(chatLine(c));
  log.textContent = '';
  for (const c of CHAT) log.appendChild(chatLine(c));
  log.scrollTop = log.scrollHeight;
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => { $('chat-feed').textContent = ''; }, 12000);
}
function addChat(n, m) {
  CHAT.push({ n, m });
  if (CHAT.length > 40) CHAT.shift();
  renderChat();
}
function sendChat() {
  const input = $('chat-input');
  const v = input.value.trim().slice(0, 80);
  if (!v) return;
  input.value = '';
  addChat(MY_NAME, v);
  send({ t: 'chat', n: MY_NAME, m: v });
}
// saisie de chat directement en partie (touche T) : le message s'affiche chez les deux joueurs
let igOpen = false;
function openIgChat() {
  if (igOpen || G.phase !== 'play' || !P.alive) return;
  igOpen = true;
  $('ig-chat').classList.remove('hidden');
  $('ig-input').value = '';
  if (document.exitPointerLock) document.exitPointerLock();
  setTimeout(() => $('ig-input').focus(), 0);
}
function closeIgChat(send_) {
  if (!igOpen) return;
  const v = $('ig-input').value.trim().slice(0, 80);
  igOpen = false;
  $('ig-input').blur();
  $('ig-chat').classList.add('hidden');
  if (send_ && v) { addChat(MY_NAME, v); send({ t: 'chat', n: MY_NAME, m: v }); }
  if (G.phase === 'play') requestLock();
}
$('ig-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); closeIgChat(true); }
  else if (e.key === 'Escape') { e.preventDefault(); closeIgChat(false); }
});
function doEmote(k) {
  send({ t: 'emote', k });
  addChat('*', MY_NAME + ' · ' + EMOTE_LABEL[k]);
}
function startRemoteEmote(k) {
  if (!REMOTE.g) return;
  REMOTE.emote = { k, t: 0, dur: 3 };
  addChat('*', (REMOTE.name || 'ADVERSAIRE') + ' · ' + (EMOTE_LABEL[k] || k));
}
function makeNameSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Segoe UI, Roboto, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, 128, 34);
  g.fillStyle = '#ffffff';
  g.fillText(text, 128, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(1.6, 0.4, 1);
  sp.position.set(0, 2.15, 0);
  sp.raycast = () => {}; // étiquette purement visuelle : jamais touchée par les tirs
  return sp;
}
function setRemoteName(name) {
  name = String(name || '').slice(0, 12) || 'ADVERSAIRE';
  if (REMOTE.name === name || !REMOTE.g) return;
  if (REMOTE.nameSprite) {
    REMOTE.g.remove(REMOTE.nameSprite);
    REMOTE.nameSprite.material.map.dispose();
    REMOTE.nameSprite.material.dispose();
  }
  REMOTE.name = name;
  REMOTE.nameSprite = makeNameSprite(name);
  REMOTE.g.add(REMOTE.nameSprite);
}

// ---------- boutons des menus ----------
$('btn-solo').onclick = () => startSolo();
$('btn-multi').onclick = () => { SFX.init(); unmuteSound(); hideAllOv(); showOv('ov-multi'); };
$('btn-multi-back').onclick = () => { hideAllOv(); showOv('ov-title'); };
$('btn-code-open').onclick = () => { hideAllOv(); showOv('ov-code'); $('code-status').textContent = ''; setTimeout(() => $('code-input').focus(), 50); };
$('btn-code-back').onclick = () => { hideAllOv(); showOv('ov-multi'); };
$('btn-code-go').onclick = () => joinByCode();
$('code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinByCode(); });
$('code-input').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
$('btn-invite').onclick = () => { SFX.init(); unmuteSound(); openLobbyHost(); };
$('btn-copy').onclick = () => {
  const el = $('invite-link');
  el.select();
  try { navigator.clipboard ? navigator.clipboard.writeText(el.value) : document.execCommand('copy'); } catch (e) { document.execCommand && document.execCommand('copy'); }
  $('btn-copy').textContent = 'COPIÉ';
  setTimeout(() => { $('btn-copy').textContent = 'COPIER'; }, 1500);
};
$('btn-launch').onclick = () => { if (NET.host) hostStartLaunch(); };
$('btn-lobby-back').onclick = () => { teardownNet(); hideAllOv(); showOv('ov-multi'); };
$('btn-join-go').onclick = () => { SFX.init(); unmuteSound(); joinLobby(joinRoomId); };
$('btn-join-back').onclick = () => quitToMenu();
$('btn-resume').onclick = () => resumeGame();
document.querySelectorAll('[data-emo]').forEach((b) => b.addEventListener('click', () => doEmote(b.dataset.emo)));
$('chat-send').onclick = () => sendChat();
$('chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendChat(); } });
const nameIn = $('name-input');
nameIn.value = MY_NAME;
nameIn.addEventListener('input', () => {
  const v = nameIn.value.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12);
  if (!v) return;
  MY_NAME = v;
  try { localStorage.setItem('c9-name', v); } catch (e) { /* ignore */ }
});
$('btn-quit').onclick = () => quitToMenu();
$('btn-rematch').onclick = () => { if (NET.host) hostStartLaunch(); };
$('btn-over-menu').onclick = () => quitToMenu();
$('btn-disc-menu').onclick = () => quitToMenu();
canvas.addEventListener('click', () => {
  if (G.phase === 'paused') resumeGame();
  else if (G.phase === 'play' && !touchMode) requestLock();
});

let joinRoomId = null;

// ---------- sons (calmes) ----------
const SFX = {
  ctx: null, bus: {}, noiseBuf: null, ambTimer: null, ambStep: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const master = c.createGain();
    master.gain.value = 0.7;
    master.connect(c.destination);
    for (const n of ['ui', 'sfx', 'music']) {
      const g = c.createGain();
      g.connect(master);
      this.bus[n] = g;
    }
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    startAmbient();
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
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  play(name) {
    if (!this.ctx) return;
    const b = this.bus, s = this;
    switch (name) {
      case 'rifle': s.noise(b.sfx, 0.1, 2200, 0.3, 'bandpass', 1.2); s.tone(b.sfx, 160, 0.07, 'square', 0.08, 60); break;
      case 'shotgun': s.noise(b.sfx, 0.35, 900, 0.5); s.tone(b.sfx, 90, 0.3, 'triangle', 0.25, 35); break;
      case 'pump': s.noise(b.sfx, 0.12, 1400, 0.2, 'bandpass', 2); break;
      case 'rocket': s.noise(b.sfx, 0.7, 500, 0.4); s.tone(b.sfx, 70, 0.6, 'sawtooth', 0.1, 30); break;
      case 'boom': s.noise(b.sfx, 1.2, 260, 0.8); s.tone(b.sfx, 50, 0.9, 'sine', 0.4, 22); break;
      case 'throw': s.noise(b.sfx, 0.12, 3000, 0.08, 'highpass'); break;
      case 'knife': s.noise(b.sfx, 0.08, 4000, 0.2, 'bandpass', 2); break;
      case 'hit': s.tone(b.ui, 900, 0.06, 'triangle', 0.1, 300); break;
      case 'head': s.tone(b.ui, 1500, 0.09, 'sine', 0.12, 1100); break;
      case 'kill': s.tone(b.ui, 380, 0.14, 'sine', 0.08, 140); break;
      case 'pickup': s.tone(b.ui, 600, 0.12, 'sine', 0.12, 1200); break;
      case 'hurt': s.tone(b.sfx, 130, 0.25, 'sine', 0.18, 70); s.noise(b.sfx, 0.2, 600, 0.2); break;
      case 'armorbreak': s.noise(b.sfx, 0.4, 3000, 0.3, 'highpass'); s.tone(b.ui, 220, 0.3, 'sine', 0.12, 80); break;
      case 'click': s.tone(b.ui, 1200, 0.03, 'sine', 0.05); break;
      case 'wave': [440, 554, 659].forEach((f, i) => s.tone(b.ui, f, 0.3, 'sine', 0.1, null, i * 0.12)); break;
      case 'defeat': [196, 185, 174, 160].forEach((f, i) => s.tone(b.ui, f, 0.9, 'sine', 0.12, null, i * 0.8)); break;
      case 'victory': [523, 659, 784, 1046].forEach((f, i) => s.tone(b.ui, f, 0.6, 'sine', 0.12, null, i * 0.18)); break;
      default: break;
    }
  },
  setMute(name, on) {
    if (!this.ctx || !this.bus[name]) return;
    this.bus[name].gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.05);
  },
  stopMusic() { clearInterval(this.ambTimer); this.ambTimer = null; },
};

// musique : boucle rythmée (124 BPM), basse, arpège, grosse caisse et hi-hat
const BPM = 124;
const SIXTEENTH_MS = (60 / BPM / 4) * 1000;
const BAR_CHORDS = [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]];   // Am, F, C, G
let musicStep = 0;
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
function musicTick() {
  if (!SFX.ctx) return;
  const step = musicStep++;
  const bar = Math.floor(step / 16) % 4;
  const s16 = step % 16;
  const ch = BAR_CHORDS[bar];
  const bus = SFX.bus.music;
  if (s16 % 4 === 0) SFX.tone(bus, 120, 0.2, 'sine', 0.3, 45);                       // grosse caisse
  if (s16 % 4 === 2) SFX.noise(bus, 0.05, 2500, 0.12, 'bandpass', 1.5);             // caisse claire
  if (s16 % 2 === 1) SFX.noise(bus, 0.03, 8000, 0.05, 'highpass');                  // hi-hat
  if (s16 % 2 === 0) SFX.tone(bus, mtof(ch[0] - 12), 0.2, 'sawtooth', 0.06);        // basse
  const arp = [ch[0] + 24, ch[1] + 24, ch[2] + 24, ch[1] + 12];
  SFX.tone(bus, mtof(arp[s16 % 4]), 0.1, 'square', 0.025);                          // arpège
  if (s16 === 0 && bar % 2 === 0) SFX.tone(bus, mtof(ch[2] + 24), 0.5, 'triangle', 0.05); // accent
}
function startAmbient() {
  if (!SFX.ctx) return;
  SFX.stopMusic();
  musicStep = 0;
  musicTick();
  SFX.ambTimer = setInterval(musicTick, SIXTEENTH_MS);
}

// ---------- chargement par étapes ----------
const steps = [
  ['Pouring concrete', () => buildWorld()],
  ['Stacking containers', () => {}],
  ['Rigging the crane', () => {}],
  ['Arming operators', () => { buildWeaponMeshes(); REMOTE.g = buildOperator(); REMOTE.g.visible = false; }],
  ['Ready', () => {}],
];
let stepI = 0;
function loadStep() {
  if (stepI >= steps.length) {
    hideOv('ov-load');
    const room = new URLSearchParams(location.search).get('room');
    if (room && typeof Peer !== 'undefined') {
      joinRoomId = room;
      $('join-status').textContent = '';
      showOv('ov-join');
    } else {
      showOv('ov-title');
    }
    return;
  }
  const [label, fn] = steps[stepI];
  $('load-txt').textContent = label.toUpperCase();
  fn();
  stepI++;
  $('load-fill').style.width = (stepI / steps.length) * 100 + '%';
  setTimeout(loadStep, 120);
}

// sensibilité caméra (souris et tactile), mémorisée sur l'appareil
function setCamSens(v) {
  CAM_SENS = v / 100;
  for (const id of ['sens', 'sens-pause']) $(id).value = v;
  for (const id of ['sens-val', 'sens-pause-val']) $(id).textContent = v;
  try { localStorage.setItem('c9-sens', String(v)); } catch (e) { /* stockage indisponible */ }
}
try { const v = parseInt(localStorage.getItem('c9-sens'), 10); if (v >= 40 && v <= 200) CAM_SENS = v / 100; } catch (e) { /* ignore */ }
setCamSens(Math.round(CAM_SENS * 100));
for (const id of ['sens', 'sens-pause']) $(id).addEventListener('input', (e) => setCamSens(parseInt(e.target.value, 10)));
if (window.matchMedia && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)) enableTouch();
resetAmmo();
loadStep();
requestAnimationFrame(frame);
})();
