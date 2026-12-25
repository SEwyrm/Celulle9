import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildWorld } from './world.js?v=house8';
import { createAudio } from './audio.js?v=weapons1';
import * as art from './art.js?v=house2';
import { DOCS, goal, hint } from './story.js?v=house6';

const $ = id => document.getElementById(id), canvas = $('scene');
const coarse = matchMedia('(pointer:coarse)').matches;
const SAVE = 'house0317-v2';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* rien */ } },
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.15 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070806);
scene.fog = new THREE.FogExp2(0x070806, .038);
const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .08, 45);
camera.rotation.order = 'YXZ';
scene.add(camera, new THREE.HemisphereLight(0x6d7a86, 0x1d140e, .55));
const flashlight = new THREE.SpotLight(0xf0e6cc, 26, 16, Math.PI / 6.2, .55, 1.25);
flashlight.castShadow = true; flashlight.shadow.mapSize.set(coarse ? 512 : 1536, coarse ? 512 : 1536); flashlight.shadow.bias = -.00035; flashlight.shadow.normalBias = .025;
flashlight.position.set(.18, -.15, .05); flashlight.target.position.set(0, 0, -3);
camera.add(flashlight, flashlight.target);

const { colliders, doors, refs } = buildWorld(scene);
const audio = createAudio();

// Un petit nombre de lampes, déplacées selon la zone : bien plus fluide sur mobile.
const lamps = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xd8a868, 0, 9, 1.7); scene.add(l); return l; });
const LIGHTS = {
  house: [[0, 2.7, 4.5, 7], [0, 2.7, -3.5, 5], [-4.8, 2.7, 3.8, 9, 0xd89a62], [-4.8, 2.7, -4, 8, 0xb8c4a0], [4.8, 2.7, 4, 8, 0x9fc0a0], [4.6, 2.7, -4, 6, 0x8796c8]],
  attic: [[28, 2.3, 0, 6, 0x8796c8], [33, 2.3, 0, 7]],
  cellar: [[-30, 2.8, 2, 4, 0x8796a8], [-31.5, 1.5, -1, 0], [-28.5, 1.5, -1, 0], [-30, 1.5, .5, 0], [-30, 1.5, -2.5, 0], [-30, 2.4, -4, 2, 0xa02a1c]],
  forest: [[60, 2.6, 4, 1.8, 0x839b86], [60, 2.5, -3, 1.2, 0x9a8b68], [65, 2.4, -8, .8, 0x667c71]],
  building: [[96, 2.6, -2.5, 1.4, 0x9ab4a0], [104, 2.6, 2.5, 1.2, 0x9ab4a0], [100, 2.5, 4, .5, 0x8c7457]],
  facility: [[126, 2.5, 0, 1.8, 0x8b9b9d], [134, 2.5, 0, 1.8, 0x8b9b9d], [130, 2.5, -4, 1.1, 0x9b8060], [130, 2.5, 4, .4, 0x8b9b9d]],
};
const CANDLES = ['rouge', 'noire', 'bleue', 'blanche'];

// Celle qui imite.
const ghost = new THREE.Group();
{
  const gown = new THREE.MeshStandardMaterial({ color: 0x77766e, roughness: 1, emissive: 0x0d0d0b });
  const hair = new THREE.MeshStandardMaterial({ color: 0x060505, roughness: 1 });
  const add = (geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; ghost.add(o); };
  add(new THREE.CylinderGeometry(.16, .46, 1.75, 12), gown, 0, .9, 0);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.045, .025, 1.15, 7), gown, s * .29, 1.15, 0, s * .17);
  add(new THREE.SphereGeometry(.2, 14, 12), hair, 0, 1.98, -.04);
  for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(.04, .9, .03), hair, -.2 + i * .036, 1.55, -.1);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.55, .62), new THREE.MeshBasicMaterial({ map: art.sheet(512, 512, art.drawFace), transparent: true, color: 0xb8b8b0 }));
  face.position.set(0, 1.95, .19); ghost.add(face);
}
ghost.visible = false; scene.add(ghost);

const dustGeo = new THREE.BufferGeometry(), dustPos = new Float32Array(300 * 3);
for (let i = 0; i < 300; i++) dustPos.set([(Math.random() - .5) * 8, Math.random() * 2.8, (Math.random() - .5) * 8], i * 3);
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x8d8470, size: .012, transparent: true, opacity: .55, depthWrite: false, map: art.sheet(32, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 9, 0, 7); g.fill(); }) }));
scene.add(dust);
const weapon = new THREE.Group();
const gunMetal = new THREE.MeshStandardMaterial({ color: 0x242724, metalness: .82, roughness: .3 });
const gunDark = new THREE.MeshStandardMaterial({ color: 0x111411, metalness: .18, roughness: .72 });
const gunEdge = new THREE.MeshStandardMaterial({ color: 0x625e52, metalness: .9, roughness: .24 });
const addGunPart = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); weapon.add(mesh); return mesh;
};
addGunPart(new THREE.BoxGeometry(.13, .12, .48), gunMetal, 0, .075, -.19);
addGunPart(new THREE.BoxGeometry(.145, .055, .38), gunEdge, 0, .145, -.19);
addGunPart(new THREE.CylinderGeometry(.025, .025, .34, 12), gunDark, 0, .075, -.27, Math.PI / 2);
addGunPart(new THREE.BoxGeometry(.105, .22, .13), gunDark, 0, -.085, -.015, -.18, 0, -.08);
addGunPart(new THREE.BoxGeometry(.11, .035, .12), gunMetal, 0, -.19, -.015, -.18);
addGunPart(new THREE.BoxGeometry(.025, .012, .04), gunEdge, 0, .18, -.35);
const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(.095, .32, 8), new THREE.MeshBasicMaterial({ color: 0xffc36a, transparent: true, opacity: .9 }));
muzzleFlash.rotation.x = -Math.PI / 2; muzzleFlash.position.set(0, .075, -.53); muzzleFlash.visible = false; weapon.add(muzzleFlash);
const muzzleLight = new THREE.PointLight(0xffa34a, 0, 2.2); muzzleLight.position.set(0, .07, -.5); weapon.add(muzzleLight);
weapon.position.set(.28, -.27, -.48); weapon.rotation.set(-.04, -.04, -.02); camera.add(weapon);

// ───── État ─────
const player = new THREE.Vector3(0, 1.62, 6.9);
let yaw = 0, pitch = 0, playing = false, zone = 'house';
let f = {}, docs = [], candleSeq = [], lit = false, lightOn = true;
let chase = false, grace = 0, flicker = 0, eventClock = 20, apparition = 0, mirrorTime = 0, noticeTime = 0, stepDist = 0, tickClock = 0, rayClock = 0, focus = null;
let queue = [];
let ammo = 12, reserveAmmo = 48, reloading = false, reloadTime = 0, shotCooldown = 0, ghostHealth = 3, ghostStun = 0, aiming = false, recoil = 0;
// Les voix ne sont jamais liées aux interactions : elles sont jouées par les événements aléatoires.
// Les évènements différés attendent la fin d'une pause ou d'une lecture.
const later = (ms, fn) => queue.push({ t: ms / 1000, fn });
let screamers = store.get('house-screamers') !== false;

function save() { store.set(SAVE, { f, docs, zone, x: player.x, z: player.z, yaw }); $('resumeSave').hidden = false; }
function msg(t, s = 4) { $('message').textContent = t; $('message').hidden = false; noticeTime = s; }

function inventory() {
  const it = [];
  if (f.kitchenKey && !f.kitchenOpen) it.push('Clé de la cuisine');
  if (f.crochet && !f.hatch) it.push('Crochet');
  if (f.bedroomKey && !f.bedroomOpen) it.push('Clé de la chambre');
  if (f.box && !f.freed) it.push('Clé de la cave', 'Boîte à musique');
  return it;
}
function sync(instant) {
  const chapter = zone === 'house' ? 'ACTE I — LA MAISON' : zone === 'attic' ? 'ACTE II — LE GRENIER' : zone === 'cellar' ? 'ACTE III — LA CAVE' : zone === 'forest' ? 'ACTE IV — LA FORÊT' : zone === 'building' ? 'ACTE V — LE BÂTIMENT' : 'ACTE VI — LE COMPLEXE';
  const chapterNode = $('level'); if (chapterNode) chapterNode.textContent = chapter;
  doors.salon.open = !!f.salonOpen; doors.kitchen.open = !!f.kitchenOpen; doors.study.open = !!f.studyOpen;
  doors.bedroom.open = !!f.bedroomOpen; doors.front.open = !!f.ended; doors.cellar.open = false;
  if (instant) for (const d of Object.values(doors)) d.hinge.rotation.y = d.open ? d.swing * 1.7 : 0;
  refs.crochet.visible = !f.crochet; refs.hatch.visible = !f.hatch; refs.ladder.visible = !!f.hatch;
  refs.lid.rotation.x = f.box ? -1.9 : 0;
  refs.clockFace.material.map = art.clockFace(...(f.kitchenKey ? [3, 17] : [11, 45])); refs.clockFace.material.needsUpdate = true;
  CANDLES.forEach(c => refs.candles[c].visible = !!f.candles || candleSeq.includes(c));
  lamps.forEach((l, i) => {
    const d = LIGHTS[zone]?.[i];
    l.intensity = d ? d[3] : 0;
    if (d) { l.position.set(d[0], d[1], d[2]); l.color.set(d[4] ?? 0xd8a868); }
    l.userData.base = l.intensity;
  });
  $('goal').textContent = goal(f);
  $('inventory').textContent = inventory().join(' · ');
  $('docCount').textContent = docs.length;
}

// ───── Fenêtres ─────
function openModal(html, cls = 'paper') {
  playing = false; weapon.visible = false; aiming = false; camera.fov = 74; camera.updateProjectionMatrix(); keys.clear(); move = [0, 0];
  document.exitPointerLock?.();
  const m = $('modal'); m.hidden = false; $('panel').className = cls; $('panel').innerHTML = html;
}
function closeModal() { $('modal').hidden = true; playing = true; weapon.visible = true; lock(); }
function lock() { if (!coarse) { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* non pris en charge */ } } }
function button(label, fn, parent = $('panel'), cls = '') {
  const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = fn; parent.appendChild(b); return b;
}
function row(cls = 'row') { const d = document.createElement('div'); d.className = cls; $('panel').appendChild(d); return d; }

function read(id, after) {
  const [title, where, lines] = DOCS[id];
  if (!docs.includes(id)) docs.push(id);
  audio.play('paper');
  openModal(`<small>${where}</small><h2>${title}</h2>${lines.map(l => `<p>${l}</p>`).join('')}`);
  button('REFERMER', () => { closeModal(); after?.(); }, $('panel'), 'primary');
  sync(); save();
}
function openJournal() {
  openModal(`<small>JOURNAL DE CAMILLE</small><h2>Ce que vous savez</h2>${docs.length ? '' : '<p>Rien pour l’instant.</p>'}`);
  docs.forEach(id => button(DOCS[id][0], () => read(id), $('panel'), 'entry'));
  button('REFERMER', closeModal, $('panel'), 'primary');
}
function openClock() {
  let h = 11, m = 45;
  openModal('<small>LA GRANDE HORLOGE</small><h2 id="time">11:45</h2><p>Les aiguilles tournent librement.</p>', 'device');
  const show = () => { $('time').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; audio.play('tick'); };
  const r = row();
  for (const [t, dh, dm] of [['− H', 11, 0], ['+ H', 1, 0], ['− MIN', 0, 59], ['+ MIN', 0, 1], ['+ 10 MIN', 0, 10]])
    button(t, () => { h = (h + dh - 1) % 12 + 1; m = (m + dm) % 60; show(); }, r);
  button('RELÂCHER LE BALANCIER', () => {
    if (h === 3 && m === 17) {
      closeModal(); f.kitchenKey = true; sync(); save(); audio.play('chime');
      msg('L’horloge sonne… et une clé tombe du balancier : la cuisine.', 6);
      later(3800, () => { refs.windowFace.visible = true; audio.play('knock'); msg('Quelque chose frappe à la fenêtre du salon.'); later(2600, () => { refs.windowFace.visible = false; audio.play('whisper'); }); });
    } else { audio.play('wrong'); $('panel').querySelector('p').textContent = 'Le balancier s’arrête aussitôt. Ce n’est pas la bonne heure.'; }
  }, $('panel'), 'primary');
  button('RECULER', closeModal);
}
function openKeypad() {
  let code = '';
  openModal('<small>SERRURE DU BUREAU</small><h2 id="code">_ _ _ _</h2><p>Quatre chiffres.</p>', 'device');
  const show = () => $('code').textContent = [0, 1, 2, 3].map(i => code[i] ?? '_').join(' ');
  const r = row('keypad');
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) button(String(n), () => {
    if (code.length >= 4) return; code += n; audio.play('tick'); show();
    if (code.length < 4) return;
    if (code === '1410') {
      closeModal(); f.studyOpen = true; sync(); save(); audio.play('creak'); msg('La serrure cède.');
      later(1800, () => { audio.play('slam'); flicker = 1.4; msg('Une porte claque à l’étage. Pourtant, la maison n’a pas d’étage.'); });
    } else { audio.play('wrong'); code = ''; setTimeout(() => { if ($('code')) show(); }, 250); }
  }, r);
  button('RECULER', closeModal);
}
function openPiano() {
  const notes = [['DO', 261.6], ['RÉ', 293.7], ['MI', 329.6], ['FA', 349.2], ['SOL', 392], ['LA', 440], ['SI', 493.9]];
  const target = ['DO', 'MI', 'SOL', 'MI', 'RÉ']; let seq = [];
  openModal('<small>LE PIANO D’ÉLISE</small><h2 id="seq">♪</h2><p>Cinq notes. Les touches sont froides.</p>', 'device');
  const r = row('keys');
  notes.forEach(([n, fr]) => button(n, () => {
    audio.note(fr); seq.push(n); seq = seq.slice(-5); $('seq').textContent = seq.join(' ');
    if (!f.pianoSolved && seq.join() === target.join()) {
      f.pianoSolved = f.bedroomKey = true; sync(); save();
      setTimeout(() => {
        closeModal(); audio.play('pickup'); msg('Un tiroir s’ouvre sous le clavier : la clé de la chambre.', 5);
        later(2600, () => { [392, 369.99, 261.6].forEach((x, i) => setTimeout(() => audio.note(x / 2), i * 500)); msg('Le piano continue de jouer. Sans vous.'); flicker = 2.2; later(2300, scare); });
      }, 700);
    }
  }, r));
  button('SE LEVER', closeModal, $('panel'), 'primary');
}

// Screamer : bref, sans clignotement, et désactivable.
function scare() {
  audio.play('scare', !screamers);
  if (!screamers) return;
  const c = $('scare'), s = Math.max(innerWidth, innerHeight);
  c.width = c.height = 768; art.drawFace(c.getContext('2d'), 768, 768);
  c.style.width = c.style.height = s + 'px';
  $('scareBox').hidden = false;
  navigator.vibrate?.(250);
  setTimeout(() => $('scareBox').hidden = true, 900);
}

function teleport(z, x, pz, ry) {
  $('fade').classList.add('on'); playing = false;
  setTimeout(() => {
    zone = z; player.set(x, 1.62, pz); yaw = ry; pitch = 0; ghost.visible = false; chase = false;
    if (z === 'house' && f.box && !f.freed && !f.inCellar) startChase();
    sync(); save(); playing = true; $('fade').classList.remove('on');
    if (z === 'attic') { audio.play('whisper'); msg('ACTE II — Le grenier. Les affaires de votre famille sont encore là. Quelque chose a été déplacé récemment.', 7); }
    if (z === 'cellar') { audio.play('knock'); msg('ACTE III — La cave. Les murs portent les traces de cette nuit. Les bougies vous attendent.', 7); }
    if (z === 'forest') { audio.play('whisper'); msg('ACTE IV — La forêt. La route a disparu derrière vous. Suivez les balises jusqu’au bâtiment.', 8); }
    if (z === 'building') { audio.play('slam'); msg('ACTE V — Le bâtiment. Le poste d’écoute semble encore alimenté. Trouvez ce qu’ils ont enregistré.', 8); }
    if (z === 'facility') { audio.play('knock'); msg('ACTE VI — Le complexe. Le courant est coupé. Les dossiers sont encore là, quelque part sous terre.', 8); }
    if (z === 'house' && f.freed) msg('La maison est derrière vous. Mais la voix est toujours là.', 5);
  }, 500);
}
function startChase() {
  chase = true; ghostHealth = 3; ghostStun = 0; grace = 2; ghost.position.set(0, 0, 2.6); ghost.visible = true; flicker = 1.5;
  audio.play('scare', true); msg('« CAMILLE… » Elle est dans le couloir. FUYEZ VERS LA CAVE !', 5);
}
function caught() {
  chase = false; scare(); msg('Ses doigts se referment sur vous… 03:17. Encore.', 4);
  teleport('house', 4, -2.6, Math.PI / 2);
}
function answer() {
  openModal('<small>LA VOIX DE VOTRE MÈRE</small><h2>« Camille… c’est moi. Dis-moi que tu es là. »</h2><p>Elle a son visage. Presque.</p>', 'device');
  button('« Je suis là, maman. »', () => {
    closeModal(); ghost.visible = false; scare();
    openModal('<small>FIN ?</small><h2>Vous avez répondu.</h2><p>Elle a maintenant votre voix. Quelque part, quelqu’un recevra bientôt une lettre signée « Camille ».</p>', 'device');
    button('REVENIR À 03:17', () => { closeModal(); ghost.visible = true; later(1200, answer); }, $('panel'), 'primary');
  });
  button('Se taire et ouvrir la boîte à musique', () => {
    closeModal(); audio.play('lullaby'); f.freed = true; save();
    msg('La berceuse emplit la cave. La chose recule en hurlant sans un son.', 6);
    later(5500, () => { ghost.visible = false; sync(); msg('Une autre voix, douce : « Tu as grandi. Pars, maintenant. »', 7); save(); });
  }, $('panel'), 'primary');
}
function finish() {
  f.ended = true; sync(); audio.play('creak'); audio.tension(0);
  later(1400, () => {
    openModal('<small>FIN — L’AUBE</small><h2>Il est 03:18.</h2><p>Pour la première fois depuis dix-huit ans, les pendules avancent.</p><p>Sur le seuil, la boîte à musique joue toute seule une dernière fois. Derrière une fenêtre, une femme vous fait signe. Cette fois, elle ne vous demande pas de répondre.</p>', 'paper');
    button('CONTINUER — VERS LA FORÊT', () => { closeModal(); f.houseComplete = true; save(); teleport('forest', 60, 6, 0); }, $('panel'), 'primary');
    audio.play('lullaby');
  });
}

// ───── Interactions ─────
const LABELS = { forestRadio: 'EXAMINER LA RADIO', forestTrail: 'SUIVRE LES BALISES', buildingDoor: 'ENTRER DANS LE BÂTIMENT', buildingTape: 'EXAMINER LA CASSETTE', buildingExit: 'DESCENDRE AU COMPLEXE', facilityFuseA: 'RÉENCLENCHER LE RELAIS A', facilityFuseB: 'RÉENCLENCHER LE RELAIS B', facilityFuseC: 'RÉENCLENCHER LE RELAIS C', facilityConsole: 'ACCÉDER AU TERMINAL', facilityExit: 'OUVRIR LA PORTE BLINDÉE', salon: 'OUVRIR', kitchen: 'OUVRIR LA CUISINE', study: 'OUVRIR LE BUREAU', bedroom: 'OUVRIR LA CHAMBRE', front: 'OUVRIR LA PORTE D’ENTRÉE', cellar: 'DESCENDRE À LA CAVE', letter: 'LIRE LA LETTRE', photo: 'RETOURNER LA PHOTO', clock: 'EXAMINER L’HORLOGE', piano: 'JOUER', fridge: 'LIRE LE MOT', calendar: 'REGARDER LE CALENDRIER', crochet: 'PRENDRE LE CROCHET', journal: 'LIRE LE CARNET', score: 'LIRE LA PARTITION', mirror: 'REGARDER LE MIROIR', drawing: 'REGARDER LE DESSIN', hatch: 'TRAPPE', ladder: 'MONTER AU GRENIER', atticDown: 'REDESCENDRE', trunk: 'OUVRIR LE COFFRE', stairs: 'REMONTER' };
function locked(t) { audio.play('locked'); msg(t); }
function interact() {
  if (!playing || !focus) return;
  const a = focus;
  if (a.startsWith('candle:')) return lightCandle(a.slice(7));
  const openDoor = flag => { f[flag] = true; audio.play('creak'); sync(); save(); };
  switch (a) {
    case 'salon': if (!f.salonOpen) openDoor('salonOpen'); break;
    case 'kitchen': if (f.kitchenOpen) break; if (f.kitchenKey) openDoor('kitchenOpen'); else locked('Fermée à clé.'); break;
    case 'study': if (!f.studyOpen) openKeypad(); break;
    case 'bedroom': if (f.bedroomOpen) break; if (f.bedroomKey) { openDoor('bedroomOpen'); later(900, () => { audio.play('whisper'); msg('Quelqu’un a bordé le lit. Il est encore tiède.'); }); } else locked('Fermée. Un prénom est gravé dessus : CAMILLE.'); break;
    case 'front': if (f.freed) finish(); else { locked('La porte ne bouge plus. Il n’y a même plus de serrure.'); } break;
    case 'letter': read('lettre', () => { if (!f.letter) { f.letter = true; sync(); save(); audio.play('slam'); flicker = 1; msg('Derrière vous, la porte d’entrée vient de se verrouiller.'); } }); break;
    case 'photo': read('photo'); break;
    case 'clock': if (f.kitchenKey) msg('03:17. Le balancier s’est remis à battre.'); else openClock(); break;
    case 'piano': openPiano(); break;
    case 'fridge': read('frigo'); break;
    case 'calendar': read('calendrier'); break;
    case 'crochet': f.crochet = true; audio.play('pickup'); sync(); save(); msg('Un long crochet de fer.');
      later(2500, () => { if (zone === 'house') { apparition = 6; ghost.position.set(0, 0, -7); ghost.visible = true; audio.play('whisper'); msg('Quelqu’un vous observe depuis le couloir.'); } }); break;
    case 'journal': read('journal'); break;
    case 'score': read('partition'); break;
    case 'drawing': read('dessin'); break;
    case 'mirror': msg(lightOn ? 'Votre lampe éblouit la glace. On ne voit rien d’écrit.' : f.mirror ? 'BLANCHE — ROUGE — NOIRE — BLEUE' : 'Des lettres apparaissent dans la buée…'); break;
    case 'hatch': if (!f.crochet) locked('La trappe est trop haute. Il faudrait un crochet.'); else if (!f.mirror) msg('Pas encore. Cette chambre n’a pas tout dit.'); else { f.hatch = true; audio.play('slam'); sync(); save(); msg('L’échelle se déplie dans un fracas.'); } break;
    case 'ladder': f.attic = true; teleport('attic', 26.8, 0, -Math.PI / 2); break;
    case 'atticDown': teleport('house', 3.4, -3.2, 0); break;
    case 'trunk': if (f.box) { read('verite'); break; }
      f.box = true; read('verite', () => { msg('Sous la page : une boîte à musique et la clé de la cave.', 5); flicker = 2.5; later(1800, () => { scare(); msg('En bas, quelqu’un monte les marches.'); }); }); break;
    case 'cellar': if (!f.box) locked('La cave est verrouillée. Quelqu’un gratte de l’autre côté.'); else { f.inCellar = true; audio.play('slam'); teleport('cellar', -30, 3.2, 0); later(1400, () => msg('La porte claque derrière vous. Quatre bougies.')); } break;
    case 'stairs': if (f.freed) teleport('house', 0, -6.8, Math.PI); else locked('La porte s’est refermée de l’autre côté.'); break;
    case 'forestRadio': if (!f.forestClue) { f.forestClue = true; audio.play('whisper'); openModal('<small>RADIO PORTATIVE — 02:51</small><h2>Message retrouvé</h2><p>« Camille, le bâtiment est au bout du chemin. Ne suis pas la lumière entre les arbres. Cherche la porte métallique. »</p><p>Le message se termine par trois coups secs.</p>'); button('RANGER LA RADIO', closeModal, $('panel'), 'primary'); save(); sync(); } else msg('La radio ne diffuse plus qu’un souffle statique.'); break;
    case 'forestTrail': if (f.forestClue) teleport('forest', 72, 2.6, 0); else locked('Le chemin est noyé dans le brouillard. Trouvez d’abord la radio.'); break;
    case 'buildingDoor': if (f.forestClue) teleport('building', 100, 4.8, 0); else locked('Il manque une indication pour trouver l’entrée.'); break;
    case 'buildingTape': if (!f.tapeHeard) { f.tapeHeard = true; audio.play('paper'); openModal('<small>CASSETTE — ARCHIVE 04</small><h2>Transcription</h2><p>« Sujet : Camille. La maison n’était que le premier environnement. Le protocole doit être poursuivi dans le complexe inférieur. Récupérer le dossier avant toute évacuation. »</p><p>Une seconde voix, inaudible, semble répondre depuis la bande.</p>'); button('ÉJECTER LA CASSETTE', closeModal, $('panel'), 'primary'); save(); sync(); } else msg('La cassette tourne en boucle sur la même phrase.'); break;
    case 'buildingExit': if (f.tapeHeard) { f.facilityEntered = true; audio.play('slam'); teleport('facility', 130, 4.7, 0); } else locked('Le verrou magnétique est actif. Examinez d’abord la cassette.'); break;
    case 'facilityFuseA': case 'facilityFuseB': case 'facilityFuseC': { const key = a.slice(-1); if (f['fuse' + key]) msg('Le relais est déjà enclenché.'); else { f['fuse' + key] = true; audio.play('slam'); save(); sync(); msg('Relais ' + key + ' rétabli. Un voyant s’allume au-dessus du tableau.'); } break; }
    case 'facilityConsole': if (f.fuseA && f.fuseB && f.fuseC) { if (!f.facilityPower) { f.facilityPower = true; audio.play('tick'); save(); sync(); } openModal('<small>TERMINAL CENTRAL — SESSION 03:17</small><h2>Dossier CAMILLE</h2><p>SUJET : CAMILLE / ÂGE AU DÉBUT DU PROTOCOLE : 8 ANS.</p><p>Le bâtiment, la maison et les souvenirs ont été reconstruits pour provoquer une réponse émotionnelle. Le sujet n’a jamais quitté le site.</p><p>Dernière note : « Si elle atteint le terminal, ne lui montrez pas la caméra 06. »</p>'); button('FERMER LE TERMINAL', closeModal, $('panel'), 'primary'); f.terminalRead = true; sync(); save(); } else locked('Le terminal est hors tension. Trois relais doivent être réenclenchés.'); break;
    case 'facilityExit': if (f.terminalRead) { f.campaignComplete = true; save(); openModal('<small>FIN DE L’ACTE VI</small><h2>CAMÉRA 06</h2><p>L’écran s’allume tout seul. La caméra montre la maison, exactement comme vous l’avez quittée.</p><p>Dans le couloir, une silhouette se tient face à l’objectif. Elle lève lentement la tête.</p><p>Le flux vidéo se coupe. Sur le moniteur : « PROTOCOLE NON TERMINÉ ».</p>'); button('RETOURNER AU MENU', () => { store.del(SAVE); location.reload(); }, $('panel'), 'primary'); } else locked('Le verrou reste fermé. Consultez d’abord le terminal central.'); break;
  }
}
function lightCandle(id) {
  if (f.candles) { if (!f.freed && $('modal').hidden) answer(); return; }
  if (candleSeq.includes(id)) return;
  const order = ['blanche', 'rouge', 'noire', 'bleue'];
  if (order[candleSeq.length] !== id) { candleSeq = []; audio.play('knock'); flicker = 1; msg('Toutes les flammes s’éteignent. Ce n’était pas le bon ordre.'); sync(); return; }
  candleSeq.push(id); audio.play('tick'); audio.play('pickup'); sync();
  if (candleSeq.length === 4) {
    f.candles = true; save(); sync(); audio.play('knock'); flicker = 2;
    later(2400, () => { ghost.position.set(-30, 0, -3.4); ghost.visible = true; scare(); later(1500, answer); });
  }
}

const ray = new THREE.Raycaster(); ray.far = 2.6;
const center = new THREE.Vector2();
function actionOf(o) { for (; o; o = o.parent) { if (!o.visible) return undefined; if (o.userData.act) return o.userData.act; } return null; }
function raycast() {
  ray.setFromCamera(center, camera);
  focus = null;
  for (const h of ray.intersectObjects(scene.children, true)) {
    if (h.object === dust || h.object.parent === ghost) continue;
    const a = actionOf(h.object);
    if (a === undefined) continue; // objet masqué
    focus = a; break;
  }
  const d = focus && doors[focus];
  if (d?.open) focus = null;
  if (f.candles && focus?.startsWith('candle:') && f.freed) focus = null;
  const label = focus ? (focus.startsWith('candle:') ? 'ALLUMER LA BOUGIE ' + focus.slice(7).toUpperCase() : LABELS[focus]) : '';
  // Aucun murmure lié au regard ou aux objets : les voix arrivent uniquement au hasard pendant l'exploration.
  lastVoiceFocus = focus;
  $('prompt').textContent = label ? (coarse ? '' : '[ E ]  ') + label : '';
  $('prompt').hidden = !label;
  $('use').classList.toggle('ready', !!label);
}

// ───── Déplacements ─────
const keys = new Set();
let move = [0, 0];
function blocked(x, z) {
  const r = .26;
  return colliders.some(c => !(c.open?.()) && x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2);
}
function walk(dt) {
  const down = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
  let fwd = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') - move[1];
  let side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + move[0];
  const len = Math.hypot(fwd, side);
  if (len > 1) { fwd /= len; side /= len; }
  const speed = down('ShiftLeft', 'ShiftRight') || (chase && len > .9) ? 3 : 2.1;
  // La caméra et la marche utilisent le même angle : avancer va toujours là où l'on regarde.
  const dx = (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * speed * dt;
  const dz = (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * speed * dt;
  const ox = player.x, oz = player.z;
  if (!blocked(player.x + dx, player.z)) player.x += dx;
  if (!blocked(player.x, player.z + dz)) player.z += dz;
  stepDist += Math.hypot(player.x - ox, player.z - oz);
  if (stepDist > .75) { stepDist = 0; audio.play('step'); }
  // Les déplacements ne déclenchent jamais directement de voix.
}

const roomOf = p => Math.abs(p.x) < 1.7 ? 'hall' : (p.x < 0 ? 'w' : 'e') + (p.z > 0 ? 's' : 'n');
function chaseStep(dt) {
  if (ghostStun > 0) { ghostStun = Math.max(0, ghostStun - dt); ghost.lookAt(player.x, 0, player.z); return; }
  if ((grace -= dt) > 0) { ghost.lookAt(player.x, 0, player.z); return; }
  const er = roomOf(ghost.position), pr = roomOf(player);
  let tx = player.x, tz = player.z;
  if (er !== pr) {
    const room = er !== 'hall' ? er : pr, s = room[0] === 'w' ? -1 : 1, z = room[1] === 's' ? 4 : -4;
    if (er === 'hall') { tz = z; tx = s * (Math.abs(ghost.position.z - z) < .2 ? 2.4 : 1.1); }
    else { tz = z; tx = s * (Math.abs(ghost.position.z - z) < .2 ? 1.1 : 2.4); }
  }
  const dx = tx - ghost.position.x, dz = tz - ghost.position.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, 1.3 * dt);
  ghost.position.x += dx / d * s; ghost.position.z += dz / d * s;
  ghost.lookAt(player.x, 0, player.z);
  if (Math.hypot(player.x - ghost.position.x, player.z - ghost.position.z) < .8) caught();
}

// Événements rares pendant l'exploration.
function ambientEvent() {
  const k = Math.random();
  if (zone === 'forest') { if (k < .5) audio.play('creak'); else if (k < .8) audio.play('whisper'); else audio.play('knock'); return; }
  if (zone === 'building' || zone === 'facility') { if (k < .4) audio.play('knock'); else if (k < .7) audio.play('creak'); else { flicker = 1.1; audio.play('tick'); } return; }
  if (k < .34) audio.play('knock');
  else if (k < .56) audio.play('creak');
  else if (k < .70) audio.play('whisper');
  else if (k < .82) { flicker = 1.2; audio.play('tick'); }
  else if (k >= .82 && f.kitchenKey && zone === 'house' && !apparition) {
    apparition = 5; ghost.position.set(0, 0, player.z > 0 ? -7 : 7.2); ghost.visible = true;
  }
}

let yawSensitivity = .0023;
function look(dx, dy, k = 1) {
  yaw -= dx * yawSensitivity * k;
  pitch = Math.max(-1.3, Math.min(1.3, pitch - dy * yawSensitivity * k));
}
function setLight(on) { lightOn = on; flashlight.intensity = on ? 26 : 0; $('lamp').classList.toggle('off', !on); audio.play('tick'); }
function syncAmmo() {
  $('ammo').textContent = reloading ? 'RECHARGEMENT…' : String(ammo) + ' / ' + String(reserveAmmo);
  $('reload').disabled = reloading || reserveAmmo <= 0 || ammo >= 12;
}
function reloadWeapon() {
  if (!playing || reloading || reserveAmmo <= 0 || ammo >= 12) return;
  reloading = true; reloadTime = 1.35; audio.play('reload'); syncAmmo();
}
const shotRay = new THREE.Raycaster();
function fireWeapon() {
  if (!playing || !$('modal').hidden || reloading || shotCooldown > 0) return;
  if (ammo <= 0) { audio.play('locked'); msg('Chargeur vide. Appuyez sur R pour recharger.', 2.5); return; }
  ammo--; shotCooldown = .24; recoil = Math.min(.18, recoil + .12);
  muzzleFlash.visible = true; muzzleLight.intensity = 5.5;
  setTimeout(() => { muzzleFlash.visible = false; muzzleLight.intensity = 0; }, 65);
  audio.play('gunshot'); syncAmmo();
  const spread = aiming ? .006 : .025;
  shotRay.far = 25;
  shotRay.setFromCamera(new THREE.Vector2((Math.random() - .5) * spread, (Math.random() - .5) * spread), camera);
  if (!ghost.visible) return;
  const hit = shotRay.intersectObjects(ghost.children, true)[0];
  if (!hit) return;
  ghostHealth--; ghostStun = 1.05; flicker = .45; audio.play('hit');
  const away = new THREE.Vector3(ghost.position.x - player.x, 0, ghost.position.z - player.z).normalize();
  ghost.position.addScaledVector(away, .65);
  msg(ghostHealth > 0 ? 'IMPACT — ' + ghostHealth + ' COUPS AVANT QU’ELLE RECULE' : 'Elle recule dans l’obscurité…', 2.2);
  if (ghostHealth <= 0) {
    ghost.visible = false; chase = false; apparition = 0; ghostStun = 0; audio.play('scare', true);
    later(8500, () => { if (zone === 'house' && f.box && !f.freed) startChase(); });
  }
}
function setAim(on) {
  aiming = !!on && playing; camera.fov = aiming ? 57 : 74; camera.updateProjectionMatrix();
  $('aim').classList.toggle('active', aiming);
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.25, (now - last) / 1000 || 0), dt = Math.min(.05, real); last = now; const t = now / 1000;
  if (playing) {
    shotCooldown = Math.max(0, shotCooldown - dt);
    if (reloading && (reloadTime -= dt) <= 0) { const take = Math.min(12 - ammo, reserveAmmo); ammo += take; reserveAmmo -= take; reloading = false; syncAmmo(); audio.play('pickup'); }
    weapon.position.x += ((aiming ? .05 : .28) - weapon.position.x) * Math.min(1, dt * 12);
    weapon.position.y += ((aiming ? -.24 : -.27) + recoil - weapon.position.y) * Math.min(1, dt * 15);
    recoil = Math.max(0, recoil - dt * .9);
    walk(dt);
    for (const q of [...queue]) if ((q.t -= real) <= 0) { queue.splice(queue.indexOf(q), 1); q.fn(); }
    if (noticeTime > 0 && (noticeTime -= dt) <= 0) $('message').hidden = true;
    for (const d of Object.values(doors)) d.hinge.rotation.y += ((d.open ? d.swing * 1.7 : 0) - d.hinge.rotation.y) * Math.min(1, dt * 3);
    if ((eventClock -= dt) <= 0) { eventClock = 22 + Math.random() * 20; if (!chase && !f.campaignComplete && $('modal').hidden) ambientEvent(); }
    if (chase) chaseStep(dt);
    if (apparition > 0) {
      apparition -= dt; ghost.lookAt(player.x, 0, player.z);
      const near = Math.hypot(player.x - ghost.position.x, player.z - ghost.position.z) < 4;
      if (near || apparition <= 0) { apparition = 0; if (!chase && !f.candles) { ghost.visible = false; if (near) { flicker = .8; audio.play('whisper'); } } }
    }
    // Miroir : lisible uniquement lampe éteinte.
    refs.mirrorText.visible = !lightOn && zone === 'house';
    if (!lightOn && focus === 'mirror' && !f.mirror && (mirrorTime += dt) > 1.6) { f.mirror = true; docs.push('miroir'); sync(); save(); audio.play('pickup'); msg('BLANCHE — ROUGE — NOIRE — BLEUE. Noté dans le journal.', 6); }
    if (lightOn && f.mirror && !f.mirrorScare && zone === 'house' && Math.hypot(player.x - 4.5, player.z + 7.8) < 3.2) { f.mirrorScare = true; save(); scare(); msg('Elle se tenait juste derrière vous.'); }
    const salon = zone === 'house' && player.x < -1.7 && player.z > 0;
    if (salon && f.kitchenKey && (tickClock -= dt) <= 0) { tickClock = 1; audio.play('tick'); }
    const dist = ghost.visible ? Math.hypot(player.x - ghost.position.x, player.z - ghost.position.z) : 99;
    audio.tension(chase ? Math.max(.55, 1 - dist / 14) : ghost.visible && !f.freed ? .5 : 0);
  }
  flicker = Math.max(0, flicker - dt);
  lamps.forEach((l, i) => {
    let base = l.userData.base || 0;
    if (zone === 'cellar' && i >= 1 && i <= 4) base = refs.candles[CANDLES[i - 1]].visible ? 2.2 : 0;
    const wobble = .94 + Math.sin(t * 7 + i * 3) * .04 + Math.sin(t * 17 + i) * .02;
    l.intensity = base * wobble * (flicker ? .35 + .3 * Math.sin(t * 11 + i) : 1) * (chase ? .6 : 1);
    if (LIGHTS[zone]?.[i]) l.color.set(chase && zone === 'house' ? 0xb03020 : LIGHTS[zone][i][4] ?? 0xd8a868);
  });
  refs.pendulum.rotation.z = f.kitchenKey ? Math.sin(t * Math.PI) * .2 : 0;
  dust.position.set(player.x, 0, player.z); dust.rotation.y = t * .015;
  camera.position.set(player.x, player.y + (playing ? Math.sin(stepDist / .75 * Math.PI) * .025 : 0), player.z);
  camera.rotation.set(pitch, yaw, 0);
  weapon.visible = playing && $('modal').hidden;
  if (playing && (rayClock -= dt) <= 0) { rayClock = .1; camera.updateMatrixWorld(); raycast(); }
  renderer.render(scene, camera);
}

// ───── Menu et contrôles ─────
function start(resume) {
  audio.init();
  const s = resume && store.get(SAVE);
  if (s) { f = s.f; docs = s.docs; zone = s.zone; player.set(s.x, 1.62, s.z); yaw = s.yaw; }
  else { f = {}; docs = []; zone = 'house'; player.set(0, 1.62, 6.9); yaw = 0; store.del(SAVE); }
  pitch = 0; candleSeq = []; queue = []; ghost.visible = false; chase = false; apparition = 0;
  ammo = 12; reserveAmmo = 48; reloading = false; reloadTime = 0; shotCooldown = 0; ghostHealth = 3; aiming = false; setAim(false); weapon.visible = true; syncAmmo();
  if (f.ended) { f.ended = false; }
  setLight(true); sync(true);
  $('menu').hidden = true; $('hud').hidden = false; document.body.classList.add('playing');
  playing = true; lock();
  if (zone === 'house' && f.box && !f.freed) { player.set(4, 1.62, -2.6); yaw = Math.PI / 2; f.inCellar = false; sync(); startChase(); }
  else if (zone === 'cellar' && f.candles && !f.freed) { ghost.position.set(-30, 0, -3.4); ghost.visible = true; later(1200, answer); }
  else msg(s ? 'La maison vous attendait.' : 'La porte grince derrière vous. Une lettre est posée à droite.', 5);
}
function pause() {
  if (!playing) return;
  playing = false; weapon.visible = false; setAim(false); keys.clear(); move = [0, 0]; document.exitPointerLock?.(); $('pauseScreen').hidden = false; audio.pause(true);
}
function unpause() { $('pauseScreen').hidden = true; playing = true; weapon.visible = true; audio.pause(false); lock(); }

$('play').onclick = () => start(false);
$('resumeSave').onclick = () => start(true);
$('resumeSave').hidden = !store.get(SAVE);
const scarerLabel = () => $('screamers').textContent = 'SCREAMERS : ' + (screamers ? 'ON' : 'OFF');
$('screamers').onclick = () => { screamers = !screamers; store.set('house-screamers', screamers); scarerLabel(); };
scarerLabel();
$('invite').onclick = async () => {
  const url = location.href.split('?')[0];
  try { await navigator.clipboard.writeText(url); $('invite').textContent = 'LIEN COPIÉ ✓'; } catch { $('invite').textContent = url; }
};
$('pause').onclick = pause;
$('resume').onclick = unpause;
$('quit').onclick = () => location.reload();
$('sound').onclick = () => { audio.enabled = !audio.enabled; $('sound').textContent = audio.enabled ? 'SON' : 'MUET'; };
$('use').onclick = interact;
$('fire').onclick = fireWeapon;
$('reload').onclick = reloadWeapon;
$('aim').onclick = () => setAim(!aiming);
$('lamp').onclick = () => playing && setLight(!lightOn);
$('book').onclick = () => playing && openJournal();
$('help').onclick = () => playing && msg(hint(f), 7);

addEventListener('keydown', e => {
  if (!$('modal').hidden) {
    const b = $('panel').querySelector('.primary');
    if ((e.code === 'KeyE' || e.code === 'Escape') && !e.repeat && b?.textContent === 'REFERMER') b.click();
    return;
  }
  if (!playing) return;
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyR') reloadWeapon();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') setLight(!lightOn);
  if (e.code === 'KeyJ') openJournal();
  if (e.code === 'KeyH') msg(hint(f), 7);
  if (e.code === 'Escape') pause();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); move = [0, 0]; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && !coarse) pause(); });
document.addEventListener('mousemove', e => { if (playing && document.pointerLockElement === canvas) look(e.movementX, e.movementY); });
canvas.addEventListener('click', () => { if (playing) lock(); });
canvas.addEventListener('mousedown', e => { if (e.button === 0 && playing && !coarse) fireWeapon(); if (e.button === 2 && playing) setAim(true); });
addEventListener('mouseup', e => { if (e.button === 2) setAim(false); });
canvas.addEventListener('contextmenu', e => e.preventDefault());

let moveId = null, lookId = null, origin = [0, 0], drag = [0, 0];
const pad = $('touch'), stick = $('stick');
function steer(e) {
  let x = (e.clientX - origin[0]) / 45, y = (e.clientY - origin[1]) / 45; const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  move = [x, y]; stick.style.transform = `translate(${x * 32}px,${y * 32}px)`;
}
pad.addEventListener('pointerdown', e => {
  if (!playing) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); moveId = e.pointerId;
  const r = pad.getBoundingClientRect(); origin = [r.left + r.width / 2, r.top + r.height / 2]; steer(e);
});
pad.addEventListener('pointermove', e => { if (e.pointerId === moveId) steer(e); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { if (e.pointerId === moveId) { moveId = null; move = [0, 0]; stick.style.transform = ''; } });
canvas.addEventListener('pointerdown', e => { if (playing && e.pointerType !== 'mouse' && lookId === null) { lookId = e.pointerId; drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => { if (playing && e.pointerId === lookId) { look(e.clientX - drag[0], e.clientY - drag[1], 2.2); drag = [e.clientX, e.clientY]; } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId === lookId) lookId = null; });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

sync(true);
requestAnimationFrame(frame);
// Point d'accès pour les tests automatisés (?debug).
if (location.search.includes('debug')) window.__house = {
  get state() { return { f, docs, zone, x: player.x, z: player.z, yaw, focus, chase, playing, ammo, reserveAmmo, ghostHealth }; },
  set(x, z, y, p = 0) { player.x = x; player.z = z; yaw = y; pitch = p; },
  hold(k, on) { on ? keys.add(k) : keys.delete(k); },
  blocked,
};
