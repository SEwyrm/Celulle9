(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('scene'), labelCanvas = $('labels'), ctx = labelCanvas.getContext('2d');
  const gl = canvas.getContext('webgl', {alpha:false, antialias:true, powerPreference:'high-performance'});
  if (!gl) { $('error').hidden=false; $('overlay').hidden=true; return; }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const norm=a=>mul(a,1/(Math.hypot(...a)||1));
  const rgb=h=>[h>>16&255,h>>8&255,h&255].map(v=>Math.pow(v/255,2.2));
  const C={
    enamel:rgb(0x697f70), ivory:rgb(0xc5c1a6), metal:rgb(0x38453e),
    dark:rgb(0x242d29), rubber:rgb(0x303b35), seat:rgb(0x805444),
    glass:rgb(0x19383c), brass:rgb(0xad8850), tube:rgb(0xa6d7bf),
    amber:rgb(0xe4a24e), black:rgb(0x17221e), screen:rgb(0x143531)
  };
  function shader(type,src) {
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vertex=`
    attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor; attribute float aGlow;
    uniform vec3 uEye,uForward,uRight,uUp,uOffset; uniform float uAspect,uFocal;
    varying vec3 vPos,vNormal,vColor; varying float vGlow,vDepth;
    void main(){
      vec3 p=aPos+uOffset, d=p-uEye;
      float z=dot(d,uForward);
      gl_Position=vec4(dot(d,uRight)*uFocal/uAspect,dot(d,uUp)*uFocal,
        1.002002*z-0.1001001,z);
      vPos=p;vNormal=aNormal;vColor=aColor;vGlow=aGlow;vDepth=z;
    }`;
  const fragment=`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vPos,vNormal,vColor; varying float vGlow,vDepth;
    uniform vec3 uEye; uniform float uTime;
    float grain(vec3 p){
      p=fract(p*0.1031);p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      vec3 n=normalize(vNormal), eye=normalize(uEye-vPos);
      float section=floor(clamp(vPos.x,0.0,53.999)/18.0);
      vec3 light=vec3(0.19,0.23,0.20)*(0.78+0.22*max(n.y,0.0));
      float nearest=floor(vPos.x/2.0)*2.0+1.0;
      for(int i=-1;i<=1;i++){
        float x=nearest+float(i)*2.0;
        if(x<0.0||x>54.0)continue;
        vec3 delta=vec3(x,2.56,0.0)-vPos;
        float d2=dot(delta,delta);
        vec3 l=normalize(delta);
        float flicker=1.0;
        if(section>1.5)flicker=0.84+0.12*sin(uTime*2.7+x*3.1)+0.04*sin(uTime*13.0);
        vec3 tint=section>1.5?vec3(1.0,0.56,0.23):vec3(0.70,0.91,0.79);
        float att=3.0/(1.0+1.6*d2);
        light+=tint*att*max(dot(n,l),0.0)*flicker;
        float spec=pow(max(dot(n,normalize(l+eye)),0.0),24.0);
        light+=tint*att*spec*0.22;
      }
      float detail=1.0;
      if(vDepth<7.0){
        float g=grain(floor(vPos*95.0));
        detail=1.0+(g-0.5)*0.065*(1.0-smoothstep(3.0,7.0,vDepth));
      }
      vec3 color=vColor*light*detail+vColor*max(vGlow,0.0)*1.7;
      if(vGlow< -0.5){
        float passing=1.0-smoothstep(0.0,0.095,abs(fract((vPos.x+uTime*2.4)/3.7)-0.5));
        float band=1.0-smoothstep(0.025,0.13,abs(vPos.y-1.72));
        color+=vec3(0.045,0.075,0.060)*passing+vec3(0.008,0.015,0.012)*band;
      }
      float fog=1.0-exp(-max(vDepth-3.0,0.0)*0.022);
      color=mix(color,vec3(0.023,0.037,0.029),fog);
      gl_FragColor=vec4(pow(max(color,vec3(0.0)),vec3(0.4545)),1.0);
    }`;
  let program;
  try {
    program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  } catch(e) { console.error(e);$('error').hidden=false;$('overlay').hidden=true;return; }
  gl.useProgram(program);
  const attr={}, uni={};
  for(const a of ['aPos','aNormal','aColor','aGlow'])attr[a]=gl.getAttribLocation(program,a);
  for(const u of ['uEye','uForward','uRight','uUp','uOffset','uAspect','uFocal','uTime'])
    uni[u]=gl.getUniformLocation(program,u);
  // Rounded panels are batched into a few static meshes.
  class Geometry {
    constructor(){this.data=[];}
    box(center,size,color,r=.025,glow=0){
      const h=size.map(v=>v/2);r=clamp(r,.001,Math.min(...h)*.94);
      const core=h.map(v=>v-r);
      const faces=[
        [[1,0,0],[0,1,0],[0,0,1]], [[-1,0,0],[0,-1,0],[0,0,1]],
        [[0,1,0],[-1,0,0],[0,0,1]], [[0,-1,0],[1,0,0],[0,0,1]],
        [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[1,0,0],[0,-1,0]]
      ];
      for(const [n,u,v] of faces){
        const hn=dot(h,n.map(Math.abs)), hu=dot(h,u.map(Math.abs)), hv=dot(h,v.map(Math.abs));
        const us=[-hu,-hu+r,hu-r,hu], vs=[-hv,-hv+r,hv-r,hv], verts=[];
        for(let j=0;j<4;j++)for(let i=0;i<4;i++){
          const p=add(add(mul(n,hn),mul(u,us[i])),mul(v,vs[j]));
          const c=p.map((q,k)=>clamp(q,-core[k],core[k]));
          const normal=norm(sub(p,c)), pos=add(center,add(c,mul(normal,r)));
          verts.push([...pos,...normal,...color,glow]);
        }
        for(let j=0;j<3;j++)for(let i=0;i<3;i++){
          const a=j*4+i,b=a+1,c=a+5,d=a+4;
          for(const k of [a,b,c,a,c,d])this.data.push(...verts[k]);
        }
      }
      return this;
    }
    upload(){
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),gl.STATIC_DRAW);
      const count=this.data.length/10;this.data=[];return {buffer,count};
    }
  }
  const box=(g,x,y,z,sx,sy,sz,c,r=.025,e=0)=>g.box([x,y,z],[sx,sy,sz],c,r,e);
  const labels=[], seats=[], panels=[], cars=[], doors=[];
  function sign(x,y,z,side,text,subtext,w=.68){
    labels.push({p:[x,y,z],side,text,subtext,w,h:w/4});
  }
  function panel(x,side,stage,relay=-1){
    const z=side*1.36;
    const g=cars[Math.floor(x/18)].geo;
    box(g,x,1.45,z,.48,.64,.20,C.metal,.045);
    box(g,x,1.50,z-side*.105,.40,.39,.04,C.black,.025);
    box(g,x,1.50,z-side*.13,.35,.32,.025,C.screen,.015);
    for(let i=0;i<4;i++){
      box(g,x-.025+i*.015,1.60-i*.061,z-side*.15,.22-i*.034,.012,.014,C.tube,.005,.9);
    }
    for(let i=0;i<3;i++){
      box(g,x-.12+i*.12,1.20,z-side*.12,.07,.07,.045,C.brass,.02);
      box(g,x-.12+i*.12,1.20,z-side*.15,.035,.035,.02,C.amber,.01,.5);
    }
    panels.push({x,y:1.48,z:z-side*.17,stage,relay,side});
    sign(x,1.83,z-side*.11,side,relay>=0?'RELAIS '+String(relay+1).padStart(2,'0'):'PROTOCOLE '+String(stage+1).padStart(2,'0'),'',.53);
  }
  for(let car=0;car<3;car++)cars.push({geo:new Geometry(),mesh:null});
  for(let car=0;car<3;car++){
    const g=cars[car].geo, x=car*18;
    const enamel=car===0?C.enamel:car===1?rgb(0x536e69):rgb(0x4c5a50);
    const upholstery=car===2?rgb(0x673d34):C.seat;
    box(g,x+9,-.13,0,18,.26,3.3,C.dark);
    box(g,x+9,2.79,0,18,.16,3.3,C.ivory);
    for(let i=0;i<18;i++){
      const a=x+i+.5;
      box(g,a,.008,0,.98,.025,.94,C.rubber,.01);
      for(const s of [-1,1]){
        box(g,a,.005,s*1.06,.98,.02,1.12,i%2?C.dark:C.rubber,.01);
        box(g,a,.027,s*.35,.05,.012,.09,C.metal,.005);
      }
    }
    for(const s of [-1,1]){
      box(g,x+9,.027,s*.49,17.98,.025,.025,C.brass,.008);
      box(g,x+9,1.36,s*1.62,18,2.72,.12,enamel,.03);
      box(g,x+9,.11,s*1.54,17.98,.19,.09,C.metal);
      box(g,x+9,.95,s*1.53,17.98,.07,.1,C.metal);
      box(g,x+9,2.20,s*1.53,17.98,.09,.11,C.metal);
      box(g,x+9,2.48,s*1.53,17.98,.42,.09,C.ivory);
      box(g,x+8.8,2.37,s*1.32,16.9,.05,.05,C.brass);
      for(let i=0;i<7;i++){
        const a=x+1.3+i*2.45;
        box(g,a,1.54,s*1.54,2.20,1.10,.10,C.metal,.08);
        box(g,a,1.54,s*1.47,2.06,.97,.07,C.glass,.06,-1);
        for(const y of [1.32,1.75])
          box(g,a,y,s*1.425,1.87,.012,.018,rgb(0x355453),.005,.12);
        box(g,a,1.03,s*1.46,2.12,.035,.06,C.brass,.012);
        box(g,a,.46,s*1.53,2.28,.72,.07,enamel,.03);
        for(const d of [-1,1])box(g,a+d*1.02,.76,s*1.48,.045,.045,.06,C.brass,.015);
        box(g,a,.22,s*1.20,.94,.37,.45,C.metal,.06);
        box(g,a,.46,s*1.10,1.13,.14,.59,upholstery,.065);
        box(g,a,.75,s*1.39,1.13,.58,.15,upholstery,.065);
        box(g,a,.52,s*1.07,1.02,.012,.016,C.brass,.005);
        for(const d of [-.54,.54]){
          box(g,a+d,.60,s*1.13,.05,.05,.48,C.metal);
          box(g,a+d,.49,s*1.32,.05,.24,.05,C.metal);
        }
        seats.push({x:a,z:s*1.14});
      }
      for(let i=0;i<8;i++)box(g,x+.35+i*2.4,2.34,s*1.45,.04,.22,.21,C.metal);
    }
    for(let i=0;i<9;i++){
      const a=x+1+i*2;
      box(g,a,2.69,0,1.65,.11,.52,C.metal,.04);
      box(g,a,2.62,0,1.48,.045,.39,car===2&&i%3===0?C.amber:C.tube,.02,1);
      box(g,a+.94,2.68,0,.07,.08,3.12,enamel,.025);
    }
  }
  for(let i=0;i<=3;i++){
    const x=i*18, g=cars[Math.min(i,2)].geo;
    for(const s of [-1,1]){
      box(g,x,1.32,s*1.10,.15,2.64,1.10,C.enamel);
      box(g,x,1.14,s*.54,.20,2.28,.07,C.brass);
    }
    box(g,x,2.47,0,.17,.36,1.12,C.metal);
    if(i===0||i===3)box(g,x,1.13,0,.17,2.26,1.05,C.metal);
    else {
      const leaves=[];
      for(const s of [-1,1]){
        const d=new Geometry();
        box(d,x,1.12,s*.26,.13,2.24,.51,C.enamel);
        box(d,x-.075,1.58,s*.26,.045,.87,.40,C.metal);
        box(d,x-.103,1.62,s*.26,.03,.69,.32,C.glass);
        box(d,x-.10,.54,s*.26,.035,.04,.39,C.brass);
        box(d,x-.12,.87,s*.07,.04,.09,.055,C.amber,.02,.7);
        leaves.push({side:s,mesh:d.upload()});
      }
      doors.push({x,open:0,leaves});
    }
  }
  panel(16.8,-1,0);panel(34.8,-1,1);panel(52.8,-1,2);
  panel(20.7,1,1,0);panel(26.2,-1,1,1);panel(41.2,1,2,2);
  for(let i=0;i<3;i++){
    sign(i*18+1.1,2.23,-1.47,-1,'C9 / 0'+(i+1),'TRANSIT INTERNE',.85);
    cars[i].mesh=cars[i].geo.upload();
  }
  const figure=new Geometry();
  box(figure,0,1.20,0,.23,.68,.43,C.dark,.09);
  box(figure,0,1.65,0,.24,.25,.49,C.metal,.07);
  box(figure,0,1.89,0,.23,.29,.26,C.dark,.10);
  for(const s of [-1,1]){
    box(figure,0,1.29,s*.28,.14,.56,.14,C.dark,.06);
    box(figure,0,.54,s*.12,.17,.68,.16,C.dark,.06);
  }
  const ghost=figure.upload();

  function draw(mesh,offset=[0,0,0]){
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    for(const [a,n,o] of [['aPos',3,0],['aNormal',3,12],['aColor',3,24],['aGlow',1,36]]){
      gl.enableVertexAttribArray(attr[a]);gl.vertexAttribPointer(attr[a],n,gl.FLOAT,false,40,o);
    }
    gl.uniform3fv(uni.uOffset,offset);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
  }
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.clearColor(.12,.17,.14,1);
  const touch=matchMedia('(pointer:coarse)').matches||innerWidth<=700;
  document.body.classList.toggle('touch',touch);
  let running=false, finished=false, started=false, stage=0, relay=[false,false,false];
  let pos=[1.4,1.62,0], yaw=0, pitch=0, time=0, messageTime=0, focus=null;
  let ghostTime=0, ghostSeen=[false,false,false], soundOn=true, audio=null, master=null;
  let keys=new Set(), moveId=null, lookId=null, moveStart=[0,0], move=[0,0], drag=null;
  const chapters=['01 / LE PROTOCOLE','02 / LE TRANSIT','03 / LA SORTIE'];
  const lines=[
    'Transmission 01 : restez dans le couloir et validez le terminal de service.',
    'Transmission 02 : le wagon suivant ne figure sur aucun plan.',
    'Transmission 03 : ignorez les silhouettes. Confirmez la sortie.',
    'Transmission finale : votre trajet a été enregistré.'
  ];
  function say(text){$('transmission').textContent=text;messageTime=5;}
  function updateHud(){
    $('chapter').textContent=chapters[Math.min(stage,2)];
    let text=stage===0?'Validez le terminal au fond du wagon.':
      stage===1&&!relay.slice(0,2).every(Boolean)?'Activez les deux relais du wagon. '+Number(relay[0])+Number(relay[1])+' / 2':
      stage===2&&!relay[2]?'Activez le dernier relais. 0 / 1':
      'Validez le terminal au fond du wagon.';
    $('objectiveText').textContent=text;
    document.querySelectorAll('.steps i').forEach((el,i)=>el.classList.toggle('active',i<=stage));
  }
  function reset(){
    stage=0;relay=[false,false,false];pos=[1.4,1.62,0];yaw=0;pitch=0;
    ghostTime=0;ghostSeen=[false,false,false];focus=null;finished=false;
    doors.forEach(d=>d.open=0);updateHud();say(lines[0]);
  }
  function audioStart(){
    if(!soundOn)return;
    try {
      if(!audio){
        const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
        audio=new AC();master=audio.createGain();master.gain.value=.16;master.connect(audio.destination);
        for(const [freq,vol] of [[43,.19],[64,.075],[87,.035]]){
          const osc=audio.createOscillator(),gain=audio.createGain();
          osc.type='sine';osc.frequency.value=freq;gain.gain.value=vol;
          osc.connect(gain);gain.connect(master);osc.start();
        }
        const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
        const a=buffer.getChannelData(0);let n=0;
        for(let i=0;i<a.length;i++){n=.97*n+.03*(Math.random()*2-1);a[i]=n;}
        const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
        src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=180;
        gain.gain.value=.6;src.connect(filter);filter.connect(gain);gain.connect(master);src.start();
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch(e){console.warn('Audio indisponible',e);}
  }
  function beep(){
    if(!audio||!soundOn||audio.state!=='running')return;
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
    o.frequency.setValueAtTime(540,t);o.frequency.exponentialRampToValueAtTime(760,t+.13);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.22,t+.02);
    g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g);g.connect(master);o.start(t);o.stop(t+.36);
  }
  function start(){
    if(!started||finished)reset();
    started=true;running=true;$('overlay').hidden=true;$('hud').hidden=false;
    document.body.classList.add('playing');keys.clear();audioStart();
    if(!touch&&canvas.requestPointerLock){
      try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch{}
    }
  }
  function menu(end=false){
    running=false;keys.clear();move=[0,0];moveId=lookId=null;drag=null;
    document.body.classList.remove('playing');
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    if(audio&&audio.state==='running')audio.suspend().catch(()=>{});
    $('hud').hidden=true;$('overlay').hidden=false;$('restart').hidden=end;
    $('kicker').textContent=end?'TRANSMISSION TERMINÉE':'SESSION EN PAUSE';
    $('title').textContent=end?'FIN DE SERVICE':'PAUSE';
    $('description').textContent=end?lines[3]:'La session est suspendue. Reprenez votre trajet quand vous êtes prêt.';
    $('start').textContent=end?'Recommencer':'Reprendre le trajet';
    $('controls').textContent=end?'Vous avez traversé les trois wagons.':'PC · Échap pour mettre en pause. Mobile · utilisez le bouton Pause.';
  }
  function basis(){
    const f=[Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)];
    return {f,r:[-Math.sin(yaw),0,Math.cos(yaw)],
      u:[-Math.cos(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.sin(yaw)*Math.sin(pitch)]};
  }
  function look(dx,dy){
    yaw+=dx;pitch=clamp(pitch-dy,-1.38,1.38);
  }
  function canMove(x,z){
    if(x<.35||x>53.65||Math.abs(z)>1.30)return false;
    for(const d of doors)if(Math.abs(x-d.x)<.35&&(d.open<.88||Math.abs(z)>.30))return false;
    for(const s of seats)if(Math.abs(x-s.x)<.78&&Math.abs(z-s.z)<.47)return false;
    return true;
  }
  function interact(){
    if(!running||!focus)return;
    const p=focus;
    if(p.stage!==stage){say('Terminal indisponible pour le moment.');return;}
    if(p.relay>=0){
      if(relay[p.relay]){say('Relais déjà actif.');return;}
      relay[p.relay]=true;beep();say('Relais '+String(p.relay+1).padStart(2,'0')+' activé.');updateHud();return;
    }
    if((stage===1&&(!relay[0]||!relay[1]))||(stage===2&&!relay[2])){
      say('Transmission suspendue : activez les relais du wagon.');return;
    }
    stage++;beep();
    if(stage>=3){finished=true;menu(true);return;}
    say(lines[stage]);updateHud();
  }
  function findFocus(f){
    let best=null,score=.94;
    for(const p of panels){
      const d=sub([p.x,p.y,p.z],pos),len=Math.hypot(...d);
      if(len>2.65||len<.2)continue;
      const a=dot(d,f)/len;
      if(a>score){score=a;best=p;}
    }
    focus=best;
    const prompt=best?(best.stage!==stage?'Terminal indisponible':
      best.relay>=0?(relay[best.relay]?'Relais actif':(touch?'':'E · ')+'Activer le relais'):
      (touch?'':'E · ')+'Valider le protocole'):'';
    $('prompt').textContent=prompt;
    $('reticle').classList.toggle('focus',!!best);
  }
  function resize(){
    const dpr=Math.min(devicePixelRatio||1,touch?1:1.5);
    const w=Math.max(1,Math.round(innerWidth*dpr)),h=Math.max(1,Math.round(innerHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;labelCanvas.width=w;labelCanvas.height=h;
      gl.viewport(0,0,w,h);
    }
  }
  function drawLabels(b,focal){
    const w=canvas.width,h=canvas.height;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    const project=p=>{
      const d=sub(p,pos),z=dot(d,b.f);
      if(z<.12)return null;
      return [w/2+dot(d,b.r)*h*focal/(2*z),h/2-dot(d,b.u)*h*focal/(2*z)];
    };
    for(const l of labels){
      if(Math.abs(l.p[0]-pos[0])>10||l.side*(pos[2]-l.p[2])>=0)continue;
      const dir=-l.side, x=l.p[0],y=l.p[1],z=l.p[2];
      const a=project([x-dir*l.w/2,y+l.h/2,z]),c=project([x+dir*l.w/2,y+l.h/2,z]);
      const d=project([x-dir*l.w/2,y-l.h/2,z]);
      if(!a||!c||!d)continue;
      ctx.setTransform((c[0]-a[0])/256,(c[1]-a[1])/256,(d[0]-a[0])/64,(d[1]-a[1])/64,a[0],a[1]);
      ctx.fillStyle='#182a23';ctx.fillRect(0,0,256,64);
      ctx.strokeStyle='#a18b60';ctx.lineWidth=2;ctx.strokeRect(2,2,252,60);
      ctx.fillStyle='#e3d8ad';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 24px monospace';ctx.fillText(l.text,128,l.subtext?23:33);
      if(l.subtext){ctx.font='14px monospace';ctx.fillText(l.subtext,128,47);}
    }
    ctx.setTransform(1,0,0,1,0,0);
  }
  let previous=0;
  function frame(now){
    const dt=previous?Math.min(.045,(now-previous)/1000):0;previous=now;time+=dt;
    resize();
    if(running){
      let forward=(keys.has('KeyW')||keys.has('KeyZ')?1:0)-(keys.has('KeyS')?1:0)-move[1];
      let right=(keys.has('KeyD')?1:0)-(keys.has('KeyA')||keys.has('KeyQ')?1:0)+move[0];
      const len=Math.hypot(forward,right);if(len>1){forward/=len;right/=len;}
      const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?2.45:1.65)*dt;
      const dx=(Math.cos(yaw)*forward-Math.sin(yaw)*right)*speed;
      const dz=(Math.sin(yaw)*forward+Math.cos(yaw)*right)*speed;
      if(canMove(pos[0]+dx,pos[2]))pos[0]+=dx;
      if(canMove(pos[0],pos[2]+dz))pos[2]+=dz;
      if(stage>0&&stage<3&&!ghostSeen[stage]&&pos[0]>stage*18+5){
        ghostSeen[stage]=true;ghostTime=2.5;
      }
      ghostTime=Math.max(0,ghostTime-dt);
      if(messageTime>0){messageTime-=dt;if(messageTime<=0)$('transmission').textContent='';}
    }
    for(let i=0;i<doors.length;i++){
      const d=doors[i],target=stage>i?1:0;
      d.open+=clamp(target-d.open,-dt*.62,dt*.62);
    }
    const b=basis(),focal=1/Math.tan(78*Math.PI/360);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
    gl.uniform3fv(uni.uEye,pos);gl.uniform3fv(uni.uForward,b.f);gl.uniform3fv(uni.uRight,b.r);
    gl.uniform3fv(uni.uUp,b.u);gl.uniform1f(uni.uAspect,canvas.width/canvas.height);
    gl.uniform1f(uni.uFocal,focal);gl.uniform1f(uni.uTime,time);
    const car=clamp(Math.floor(pos[0]/18),0,2);
    for(let i=Math.max(0,car-1);i<=Math.min(2,car+1);i++)draw(cars[i].mesh);
    for(const d of doors)for(const leaf of d.leaves){
      const a=d.open*d.open*(3-2*d.open);draw(leaf.mesh,[0,0,leaf.side*.55*a]);
    }
    if(ghostTime>0&&stage>0&&stage<3)draw(ghost,[stage*18+12.8,0,0]);
    drawLabels(b,focal);
    if(running)findFocus(b.f);
    requestAnimationFrame(frame);
  }
  $('start').addEventListener('click',start);
  $('restart').addEventListener('click',()=>{reset();start();});
  $('pause').addEventListener('click',()=>{if(running)menu();});
  $('sound').addEventListener('click',()=>{
    soundOn=!soundOn;$('sound').textContent=soundOn?'SON ON':'SON OFF';
    $('sound').setAttribute('aria-label',soundOn?'Couper le son':'Activer le son');
    if(soundOn&&running)audioStart();
    if(!soundOn&&audio&&audio.state==='running')audio.suspend().catch(()=>{});
  });
  $('touchUse').addEventListener('pointerdown',e=>{e.preventDefault();interact();});
  document.addEventListener('keydown',e=>{
    if(!running)return;
    if(['KeyW','KeyZ','KeyA','KeyQ','KeyS','KeyD','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){
      e.preventDefault();keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)interact();
    }
    if(e.code==='Escape'&&document.pointerLockElement!==canvas)menu();
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  document.addEventListener('pointerlockchange',()=>{if(running&&!touch&&document.pointerLockElement!==canvas&&lockHad)menu();lockHad=document.pointerLockElement===canvas;});
  let lockHad=false;
  document.addEventListener('mousemove',e=>{if(running&&document.pointerLockElement===canvas)look(e.movementX*.0022,e.movementY*.0022);});
  canvas.addEventListener('pointerdown',e=>{
    if(!running)return;
    if(e.pointerType==='touch'||e.pointerType==='pen'){
      canvas.setPointerCapture(e.pointerId);
      if(e.clientX<innerWidth*.45&&moveId===null){
        moveId=e.pointerId;moveStart=[e.clientX,e.clientY];
        $('touchMove').style.left=(e.clientX-46)+'px';$('touchMove').style.top=(e.clientY-46)+'px';$('touchMove').style.bottom='auto';
      }else if(lookId===null){lookId=e.pointerId;drag=[e.clientX,e.clientY];}
    }else if(document.pointerLockElement!==canvas){
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(!running)return;
    if(e.pointerId===moveId){
      let x=(e.clientX-moveStart[0])/42,y=(e.clientY-moveStart[1])/42;
      const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}move=[x,y];
      $('stick').style.transform='translate('+x*28+'px,'+y*28+'px)';
    }else if(drag&&((e.pointerType==='mouse'&&document.pointerLockElement!==canvas)||e.pointerId===lookId)){
      look((e.clientX-drag[0])*.0035,(e.clientY-drag[1])*.0035);drag=[e.clientX,e.clientY];
    }
  });
  function release(e){
    if(e.pointerId===moveId){moveId=null;move=[0,0];$('stick').style.transform='';}
    if(e.pointerId===lookId){lookId=null;drag=null;}
    if(e.pointerType==='mouse')drag=null;
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  window.addEventListener('blur',()=>{if(running)menu();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)menu();});
  updateHud();requestAnimationFrame(frame);
})();
