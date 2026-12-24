import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
(()=>{
const $=id=>document.getElementById(id),canvas=$('scene');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x090c0a);scene.fog=new THREE.FogExp2(0x090c0a,.045);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,65);camera.rotation.order='YXZ';
const player=new THREE.Vector3(0,1.68,7),velocity=new THREE.Vector3();let yaw=Math.PI,pitch=0,playing=false,paused=false,hasKey=false,hasNote=false,memories=0,monsterState=0,monsterTimer=0,noticeTimer=0,moveId=null,lookId=null,moveStart=[0,0],drag=null,move=[0,0],last=0;

/* Original procedural horror score: low house drone, distant wind and spectral vocal textures. */
let audioCtx=null, masterGain=null, soundEnabled=true, whisperTimer=9;
function initSound(){
 if(audioCtx){audioCtx.resume();return}
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 audioCtx=new AC();masterGain=audioCtx.createGain();masterGain.gain.value=.42;masterGain.connect(audioCtx.destination);
 const low=audioCtx.createOscillator(),lowGain=audioCtx.createGain(),lowFilter=audioCtx.createBiquadFilter();
 low.type='sine';low.frequency.value=43;lowGain.gain.value=.19;lowFilter.type='lowpass';lowFilter.frequency.value=110;
 low.connect(lowFilter);lowFilter.connect(lowGain);lowGain.connect(masterGain);low.start();
 const detune=audioCtx.createOscillator(),detuneGain=audioCtx.createGain();detune.type='triangle';detune.frequency.value=43.7;detuneGain.gain.value=.045;detune.connect(detuneGain);detuneGain.connect(masterGain);detune.start();
 const length=audioCtx.sampleRate*3,buffer=audioCtx.createBuffer(1,length,audioCtx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*.32;
 const wind=audioCtx.createBufferSource(),windFilter=audioCtx.createBiquadFilter(),windGain=audioCtx.createGain();
 wind.buffer=buffer;wind.loop=true;windFilter.type='lowpass';windFilter.frequency.value=380;windGain.gain.value=.075;
 wind.connect(windFilter);windFilter.connect(windGain);windGain.connect(masterGain);wind.start();
 const lfo=audioCtx.createOscillator(),lfoGain=audioCtx.createGain();lfo.frequency.value=.075;lfoGain.gain.value=90;lfo.connect(lfoGain);lfoGain.connect(windFilter.frequency);lfo.start();
}
function whisper(){
 if(!audioCtx||!soundEnabled||!playing)return;
 const now=audioCtx.currentTime,duration=2.8+Math.random()*2.2;
 const source=audioCtx.createBufferSource(),len=Math.floor(audioCtx.sampleRate*duration),buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),a=buf.getChannelData(0);
 for(let i=0;i<len;i++){const fade=Math.sin(Math.PI*i/len);a[i]=(Math.random()*2-1)*fade*(.35+.65*Math.sin(i/audioCtx.sampleRate*7));}
 source.buffer=buf;
 const band=audioCtx.createBiquadFilter();band.type='bandpass';band.frequency.setValueAtTime(420+Math.random()*220,now);band.frequency.linearRampToValueAtTime(900+Math.random()*500,now+duration*.45);band.frequency.linearRampToValueAtTime(330,now+duration);band.Q.value=1.1;
 const formant=audioCtx.createBiquadFilter();formant.type='peaking';formant.frequency.value=1050;formant.Q.value=1.4;formant.gain.value=7;
 const gain=audioCtx.createGain();gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.085,now+.65);gain.gain.setValueAtTime(.07,now+duration*.65);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
 const pan=audioCtx.createStereoPanner();pan.pan.value=(Math.random()-.5)*1.5;
 source.connect(band);band.connect(formant);formant.connect(gain);gain.connect(pan);pan.connect(masterGain);source.start(now);source.stop(now+duration);
 // A faint breath-like vowel beneath the whisper.
 const voice=audioCtx.createOscillator(),vg=audioCtx.createGain(),vf=audioCtx.createBiquadFilter();
 voice.type='sawtooth';voice.frequency.setValueAtTime(115+Math.random()*45,now);voice.frequency.exponentialRampToValueAtTime(72,now+duration);
 vf.type='bandpass';vf.frequency.value=620;vf.Q.value=2.2;vg.gain.setValueAtTime(.0001,now);vg.gain.linearRampToValueAtTime(.018,now+.8);vg.gain.exponentialRampToValueAtTime(.0001,now+duration);
 voice.connect(vf);vf.connect(vg);vg.connect(pan);voice.start(now);voice.stop(now+duration);
}
function setSound(on){soundEnabled=on;if(masterGain)masterGain.gain.setTargetAtTime(on ? .42 : 0,audioCtx.currentTime,.12);$('sound').textContent=on?'SON : ON':'SON : OFF'}

const mat=(color,rough=.85,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const plaster=mat(0x49463d),wallDark=mat(0x292b27),wood=mat(0x40342b),floorMat=mat(0x302a23),trim=mat(0x171a17),cloth=mat(0x51483c),brass=mat(0x806344,.4,.65),paper=mat(0xb9ae91),black=mat(0x080b09);
const box=(x,y,z,sx,sy,sz,m,shadow=true)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;scene.add(o);return o};
const floor=box(0,-.16,0,14,.3,22,floorMat);box(0,3.2,0,14,.3,22,wallDark);
box(-7,1.5,0,.3,3,22,plaster);box(7,1.5,0,.3,3,22,plaster);box(0,1.5,-11,14,3,.3,plaster);
// Hallway and connected rooms: partition walls leave door openings.
box(-3.2,1.5,-4,.3,3,14,plaster);box(3.2,1.5,-4,.3,3,14,plaster);
box(-5.1,1.5,4,.3,3,6,wallDark);box(5.1,1.5,4,.3,3,6,wallDark);
for(let z=-9;z<9;z+=3){box(-6.82,.18,z,.12,.08,2.1,trim);box(6.82,.18,z,.12,.08,2.1,trim)}
// Doors, frames and furniture.
function door(x,z,rot=0){const g=new THREE.Group();const d=new THREE.Mesh(new THREE.BoxGeometry(1.35,2.45,.12),wood);d.position.y=1.22;d.castShadow=true;g.add(d);const knob=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),brass);knob.position.set(.48,1.15,.09);g.add(knob);g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);return g}
const bedroomDoor=door(-3.25,2,Math.PI/2),studyDoor=door(3.25,-3,-Math.PI/2),basementDoor=door(0,-9.75,0);
box(-5.3,.65,-2,2.4,1.3,1.1,wood);box(-5.3,1.35,-2,.35,.08,.8,cloth);
box(5.1,.48,-6,2.8,.95,1.6,wood);box(5.1,1.02,-6,2.7,.1,1.5,cloth);
box(-5.2,.9,6,1.7,1.8,.45,wood);box(-5.2,2.15,6,1.85,.08,.55,brass);
for(let i=0;i<5;i++){box(4.5+i*.25,1.3,-9,.18,2.4,.7,wood)}
// Portraits, windows, dust-lit fixtures.
for(const [x,z] of [[-6.82,-7],[6.82,1]]){box(x*.99,1.9,z, .08,1.2,1.6,trim);box(x*.985,1.9,z,.04,1.03,1.4,mat(0x25302b,.25))}
for(const [x,z] of [[-4,-4],[4,-4],[0,5]]){box(x,2.96,z,.6,.07,.6,trim);const lamp=new THREE.PointLight(0xb99b73,18,8,2);lamp.position.set(x,2.72,z);scene.add(lamp)}
const ambient=new THREE.HemisphereLight(0x68706b,0x17110d,.34);scene.add(ambient);
const flashlight=new THREE.SpotLight(0xe4ddc8,65,17,Math.PI/7,.45,1.5);flashlight.position.set(0,0,0);flashlight.target.position.set(0,0,-1);camera.add(flashlight,flashlight.target);scene.add(camera);scene.add(new THREE.AmbientLight(0xffffff,.07));
// Interactive objects
const objects=[];
function item(name,x,y,z,color,scale=.13){const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(scale,0),mat(color,.45,.25));mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh);objects.push({name,mesh,base:y});return mesh}
const key=item('key',-5.2,1.65,5.25,0xc39a50,.12);key.rotation.z=.6;
const letter=item('letter',5.0,1.65,-5.7,0xb9a98b,.16);
const photo=item('photo',-5.2,2.35,6.3,0x7d6954,.16);
function label(text,x,y,z){const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.fillStyle='#d5c7a8';q.font='bold 34px monospace';q.fillText(text,8,70);const t=new THREE.CanvasTexture(c),m=new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide});const o=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.38),m);o.position.set(x,y,z);scene.add(o)}
label('03:17',0,2.45,-10.7);
// Monster silhouette, deliberately low-detail and readable in darkness.
const monster=new THREE.Group(),skin=mat(0x101411,.98),eye=mat(0x8c3324,.3,0);
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.95,5,8),skin);torso.position.y=1.45;monster.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),skin);head.position.y=2.25;monster.add(head);
for(const x of [-.105,.105]){const e=new THREE.Mesh(new THREE.SphereGeometry(.035,8,8),eye);e.position.set(x,2.29,-.23);monster.add(e)}
for(const x of [-.22,.22]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,1.15,7),skin);leg.position.set(x,.55,0);monster.add(leg)}
monster.position.set(0,0,-8);scene.add(monster);monster.visible=false;
const ray=new THREE.Raycaster(),center=new THREE.Vector2(0,0),keys=new Set();let focused=null;
function msg(t){$('message').textContent=t;$('message').hidden=false;noticeTimer=3.5}
function updateGoal(){if(!hasKey)$('goal').textContent='Trouver la clé près du portrait dans le salon.';else if(!hasNote)$('goal').textContent='Lire la lettre posée dans le bureau.';else if(memories<2)$('goal').textContent='Trouver les deux derniers souvenirs dans la maison.';else $('goal').textContent='La porte de la cave est ouverte. Descendre…';$('journal').textContent=memories+' / 3 SOUVENIRS'}
function interact(){if(!focused)return;if(focused.name==='key'){hasKey=true;scene.remove(key);msg('Une clé ancienne. Elle est encore tiède.');}else if(focused.name==='letter'){hasNote=true;memories++;$('note').hidden=false;msg('Un souvenir a été ajouté au journal.');}else if(focused.name==='photo'){memories++;scene.remove(photo);msg('Au dos de la photo : « 03:17 — ne la laisse pas entrer ».');}else if(focused.name==='bedroom'){msg('La poignée est glacée. La porte ne bouge pas.');}else if(focused.name==='basement'){if(hasKey&&memories>=2){msg('La serrure tourne. Quelque chose descend les marches.');basementDoor.rotation.y=.8;monsterState=2;}else msg('Verrouillée. Il manque la clé et des indices.');}else if(focused.name==='portrait'){memories++;scene.remove(focused.mesh);msg('Derrière le portrait : une empreinte de main, côté intérieur.');}updateGoal()}
function raycast(){ray.setFromCamera(center,camera);const candidates=objects.filter(o=>o.mesh.parent).map(o=>o.mesh);let hits=ray.intersectObjects(candidates,false);focused=null;let target=null;if(hits.length&&hits[0].distance<2.6){const h=hits[0].object;const o=objects.find(v=>v.mesh===h);if(o)focused=o;target=o?.name}if(!target){const p=ray.ray.origin,d=ray.ray.direction;for(const [name,x,z] of [['bedroom',-3.25,2],['basement',0,-10.5],['portrait',-5.2,6]]){const dist=new THREE.Vector3(x,1.5,z).distanceTo(p);if(dist<2.5&&d.dot(new THREE.Vector3(x,1.5,z).sub(p).normalize())>.94){target=name;focused={name,mesh:photo}}}}$('prompt').textContent=target?'[ E ]  '+({key:'RAMASSER LA CLÉ',letter:'LIRE LA LETTRE',photo:'EXAMINER LA PHOTO',bedroom:'OUVRIR',basement:'OUVRIR LA CAVE',portrait:'REGARDER DERRIÈRE'}[target]||'INTERAGIR'):''}
function collision(p){return p.x<-6.35||p.x>6.35||p.z<-10.35||p.z>10.25;}
function look(dx,dy){yaw-=dx*.0024;pitch=Math.max(-1.25,Math.min(1.25,pitch-dy*.0024));camera.rotation.set(pitch,yaw,0)}
function start(){initSound();if(audioCtx)audioCtx.resume();playing=true;paused=false;$('menu').hidden=true;$('pauseScreen').hidden=true;$('hud').hidden=false;document.body.classList.add('playing');renderer.domElement.requestPointerLock?.();camera.position.copy(player);updateGoal();msg('La porte se referme derrière vous.');}
function stop(){playing=false;document.exitPointerLock?.();$('pauseScreen').hidden=false}
$('play').onclick=start;$('invite').onclick=async()=>{const u=new URL(location.href);u.searchParams.set('invite','1');try{await navigator.clipboard.writeText(u.href);msg('Lien copié. Le mode coop nécessitera ensuite un serveur de synchronisation.')}catch{msg('Invitation : '+u.href)}};$('pause').onclick=stop;$('sound').onclick=()=>setSound(!soundEnabled);$('resume').onclick=()=>{$('pauseScreen').hidden=true;playing=true;renderer.domElement.requestPointerLock?.()};$('quit').onclick=()=>{playing=false;$('pauseScreen').hidden=true;$('hud').hidden=true;$('menu').hidden=false};$('closeNote').onclick=()=>{$('note').hidden=true};$('use').onclick=interact;
document.addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE'&&playing&&!$('note').hidden){$('note').hidden=true;return}if(e.code==='KeyE'&&playing)interact();if(e.code==='Escape'&&playing)stop()});document.addEventListener('keyup',e=>keys.delete(e.code));document.addEventListener('mousemove',e=>{if(playing&&document.pointerLockElement===canvas)look(e.movementX,e.movementY)});canvas.addEventListener('click',()=>{if(playing&&!matchMedia('(pointer:coarse)').matches)canvas.requestPointerLock?.()});
$('touch').addEventListener('pointerdown',e=>{if(!playing)return;e.preventDefault();$('touch').setPointerCapture(e.pointerId);moveId=e.pointerId;moveStart=[e.clientX,e.clientY]});$('touch').addEventListener('pointermove',e=>{if(e.pointerId===moveId){let x=(e.clientX-moveStart[0])/45,y=(e.clientY-moveStart[1])/45,l=Math.hypot(x,y);if(l>1){x/=l;y/=l}move=[x,y];$('stick').style.transform='translate('+x*25+'px,'+y*25+'px)'}});canvas.addEventListener('pointerdown',e=>{if(playing&&e.pointerType!=='mouse'&&e.clientX>innerWidth*.48){lookId=e.pointerId;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}});canvas.addEventListener('pointermove',e=>{if(playing&&e.pointerId===lookId&&drag){look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}});canvas.addEventListener('pointerup',e=>{if(e.pointerId===lookId){lookId=null;drag=null}});function release(e){if(e.pointerId===moveId){moveId=null;move=[0,0];$('stick').style.transform=''}if(e.pointerId===lookId){lookId=null;drag=null}}$('touch').addEventListener('pointerup',release);$('touch').addEventListener('pointercancel',release);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
updateGoal();
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.04,(now-last)/1000||0);last=now;const t=now*.001;
if(playing&&$('note').hidden){let f=(keys.has('KeyW')||keys.has('KeyZ')?1:0)-(keys.has('KeyS')?1:0)-move[1],r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')||keys.has('KeyQ')?1:0)+move[0],len=Math.hypot(f,r);if(len>1){f/=len;r/=len}const speed=keys.has('ShiftLeft')?3.2:2.05;const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*r)*speed*dt,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*r)*speed*dt;const next=player.clone();next.x+=dx;if(!collision(next))player.x=next.x;next.copy(player);next.z+=dz;if(!collision(next))player.z=next.z;camera.position.copy(player);camera.position.y=1.68+Math.sin(t*8)*.018*(Math.abs(f)+Math.abs(r));raycast();
if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0)$('message').hidden=true}if(soundEnabled){whisperTimer-=dt;if(whisperTimer<=0){whisper();whisperTimer=13+Math.random()*19}}
if(monsterState===0&&player.z< -1){monster.visible=true;monster.position.set(5,0,-8);monsterState=1;msg('Un bruit de pas résonne à l’étage.');whisperTimer=1.5}
if(monsterState===1){monsterTimer+=dt;const target=player.clone();target.y=0;const dist=monster.position.distanceTo(target);if(dist<7){monster.position.lerp(target,dt*.17);monster.lookAt(player.x,0,player.z);if(dist<1.2){msg('ELLE VOUS A TROUVÉ.');monsterState=3;stop()}}else if(monsterTimer>8){monster.position.x=Math.sin(t*.3)*4;monster.position.z=-7+Math.cos(t*.2)*2}}
if(monsterState===2){monster.visible=true;monster.position.lerp(player,dt*.1);monster.lookAt(player);if(monster.position.distanceTo(player)<1.15){msg('ELLE VOUS A TROUVÉ.');stop()}}
for(const o of objects)o.mesh.rotation.y+=dt*.4;
}
renderer.render(scene,camera)}
requestAnimationFrame(animate);
})();