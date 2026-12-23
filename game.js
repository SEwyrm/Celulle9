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
      float section=floor(clamp(vPos.x,0.0,107.999)/18.0);
      vec3 light=vec3(0.19,0.23,0.20)*(0.78+0.22*max(n.y,0.0));
      float nearest=floor(vPos.x/2.0)*2.0+1.0;
      for(int i=-1;i<=1;i++){
        float x=nearest+float(i)*2.0;
        if(x<0.0||x>108.0)continue;
        vec3 delta=vec3(x,2.56,0.0)-vPos;
        float d2=dot(delta,delta);
        vec3 l=normalize(delta);
        float flicker=1.0;
        if(section>1.5)flicker=0.84+0.12*sin(uTime*2.7+x*3.1)+0.04*sin(uTime*13.0);
        vec3 tint=section>3.5?vec3(0.70,0.27,0.16):section>1.5?vec3(1.0,0.56,0.23):vec3(0.70,0.91,0.79);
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
      // Small fittings and flat panels use a single quad per face.
      if(r<=.025){
        for(const [n,u,v] of faces){
          const hn=dot(h,n.map(Math.abs)),hu=dot(h,u.map(Math.abs)),hv=dot(h,v.map(Math.abs));
          const verts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[
            ...add(center,add(add(mul(n,hn),mul(u,a*hu)),mul(v,b*hv))),...n,...color,glow
          ]);
          for(const k of [0,1,2,0,2,3])this.data.push(...verts[k]);
        }
        return this;
      }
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
  const CAR_COUNT=6, LENGTH=18, END=CAR_COUNT*LENGTH;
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
  for(let car=0;car<CAR_COUNT;car++)cars.push({geo:new Geometry(),mesh:null});
  for(let car=0;car<CAR_COUNT;car++){
    const g=cars[car].geo, x=car*18;
    const enamel=[C.enamel,rgb(0x536e69),rgb(0x4c5a50),rgb(0x71694e),rgb(0x644d43),rgb(0x414d49)][car];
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
      box(g,a,2.62,0,1.48,.045,.39,car>=2&&i%3===0?C.amber:C.tube,.02,1);
      box(g,a+.94,2.68,0,.07,.08,3.12,enamel,.025);
    }
  }
  for(let i=0;i<=CAR_COUNT;i++){
    const x=i*18, g=cars[Math.max(0,i-1)].geo;
    for(const s of [-1,1]){
      box(g,x,1.32,s*1.10,.15,2.64,1.10,C.enamel);
      box(g,x,1.14,s*.54,.20,2.28,.07,C.brass);
    }
    box(g,x,2.47,0,.17,.36,1.12,C.metal);
    if(i===0)box(g,x,1.13,0,.17,2.26,1.05,C.metal);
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
  for(let i=0;i<CAR_COUNT;i++)panel(i*LENGTH+16.8,-1,i);
  // Interactive objects sit on the aisle side of the seats.
  const chapters=[
    {name:'LE CONTRÔLE',code:'3816',order:[1,3,2],a:'Registre des départs',b:'Plaque du contrôleur'},
    {name:'LES ARCHIVES',code:'7042',order:[3,1,2],a:'Bordereau des archives',b:'Étiquette du casier'},
    {name:'LA MAINTENANCE',code:'2591',order:[2,1,3],a:'Plan électrique',b:'Rapport de maintenance'},
    {name:'LE TRANSFERT',code:'8463',order:[1,2,3],a:'Manifeste de transfert',b:'Note du chef de bord'},
    {name:'LA QUARANTAINE',code:'1907',order:[3,2,1],a:'Fiche de quarantaine',b:'Consigne de confinement'},
    {name:'LA SORTIE',code:'6328',order:[2,3,1],a:'Dernier manifeste',b:'Ordre de libération'}
  ];
  const lore=[
    ['Le contrôle a fermé la ligne après le dernier départ.','Le contrôleur a séparé les chiffres du code entre deux documents.'],
    ['Les archives ont été réécrites pendant le trajet.','Les valeurs du registre sont décalées pour éviter une lecture accidentelle.'],
    ['Le réseau électrique utilise des sommes de contrôle.','Le rapport précise aussi l’ordre des interrupteurs.'],
    ['Les anciens plans utilisent des symboles géométriques.','Le transfert exige une vérification du circuit.'],
    ['La quarantaine a inversé les paires de chiffres.','La consigne indique la séquence de remise sous tension.'],
    ['Le dernier verrou utilise des valeurs complémentaires à dix.','Le protocole de libération a été fragmenté avant le départ.']
  ];
  function documentLines(i,a){
    const c=chapters[i],d=c.code.split('').map(Number),intro=lore[i][a?0:1];
    let detail='';
    if(i===0)detail=a?'Positions 1 et 3 : '+d[0]+' _ '+d[2]+' _.':'Positions 2 et 4 : _ '+d[1]+' _ '+d[3]+'.';
    if(i===1)detail=a?'Positions 1 et 3, valeurs enregistrées '+((d[0]+1)%10)+' et '+((d[2]+1)%10)+'. Retirez 1 à chacune (0 devient 9).':
      'Positions 2 et 4, valeurs réelles : '+d[1]+' et '+d[3]+'.';
    if(i===2)detail=a?'Positions 1 et 3 : calculez '+(d[0]+2)+' − 2 et '+(d[2]+2)+' − 2.':
      'Positions 2 et 4 : calculez '+(d[1]+3)+' − 3 et '+(d[3]+3)+' − 3.';
    if(i===3){
      const symbols=['○','△','□','◇','☆','♧','♤','☼','☾','✚'];
      detail=(a?'Positions 1 et 3 : ':'Positions 2 et 4 : ')+symbols[d[a?0:1]]+' et '+symbols[d[a?2:3]]+
        '. Légende de 0 à 9 : '+symbols.join(' · ')+'.';
    }
    if(i===4)detail=a?'Positions 3 puis 1 : '+d[2]+' puis '+d[0]+'. Remettez-les dans l’ordre du clavier.':
      'Positions 4 puis 2 : '+d[3]+' puis '+d[1]+'. Remettez-les dans l’ordre du clavier.';
    if(i===5)detail=a?'Positions 1 et 3 : les nombres '+(10-d[0])+' et '+(10-d[2])+' sont les compléments à 10. Soustrayez chacun de 10.':
      'Positions 2 et 4 : les nombres '+(10-d[1])+' et '+(10-d[3])+' sont les compléments à 10. Soustrayez chacun de 10.';
    const lines=[intro,detail];
    if(!a&&i>=2)lines.push('Ordre des interrupteurs : '+c.order.join(' → ')+'.');
    if(!a&&i%2===1)lines.push('Fréquences du récepteur, canaux A, B, C : '+receiverTarget(i).join(' / ')+'.');
    return lines;
  }
  function receiverTarget(i){return [(i+1)%4,(i+2)%4,(i+3)%4];}
  const objects=[];
  function prop(stage,dx,side,type,title){
    const x=stage*LENGTH+dx,z=side*1.17,g=cars[stage].geo;
    box(g,x,1.39,z,.62,.62,.19,C.metal,.045);
    box(g,x,1.41,z-side*.11,.52,.49,.055,type==='fuse'?C.brass:C.ivory,.02);
    if(type==='clueA'||type==='clueB'){
      box(g,x,1.42,z-side*.15,.38,.35,.025,C.ivory,.01);
      for(let j=0;j<4;j++)box(g,x-.025,1.54-j*.075,z-side*.17,.25-j*.035,.015,.015,C.metal,.005);
    }else if(type==='fuse'){
      box(g,x,1.41,z-side*.17,.16,.34,.11,C.amber,.035,.15);
      for(const y of [1.25,1.57])box(g,x,y,z-side*.17,.20,.06,.12,C.brass,.02);
    }else{
      for(let j=0;j<3;j++)box(g,x+(j-1)*.14,1.42,z-side*.17,.085,.19,.075,C.dark,.025);
    }
    sign(x,1.82,z-side*.12,side,type==='fuse'?'FUSIBLE':type==='power'?'PUPITRE':type==='receiver'?'SIGNAL':'DOCUMENT', '',.62);
    objects.push({stage,x,y:1.43,z:z-side*.20,type,title});
  }
  for(let i=0;i<CAR_COUNT;i++){
    prop(i,3.2,-1,'clueA',chapters[i].a);
    prop(i,7.2,1,'clueB',chapters[i].b);
    if(i>0){prop(i,10.5,-1,'fuse','Fusible de transit');prop(i,13.4,1,'power','Pupitre électrique');}
    if(i%2===1)prop(i,5.2,1,'receiver','Récepteur de fréquence');
  }
  // Exit vestibule beyond the final door.
  {
    const g=cars[CAR_COUNT-1].geo;
    box(g,END+.65,-.13,0,1.3,.26,1.15,C.dark);
    box(g,END+.65,2.4,0,1.3,.15,1.15,C.metal);
    for(const s of [-1,1])box(g,END+.65,1.18,s*.59,1.3,2.36,.12,C.enamel);
    box(g,END+1.25,1.18,0,.12,2.36,1.2,C.metal);
  }
  for(let i=0;i<CAR_COUNT;i++){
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
  box(figure,-.128,1.89,0,.045,.23,.20,C.ivory,.02,.12);
  for(const s of [-1,1])box(figure,-.155,1.92,s*.05,.025,.048,.057,C.black,.01);
  box(figure,-.155,1.82,0,.025,.05,.065,C.black,.01);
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
  let running=false,started=false,finished=false,stage=0,unlocked=Array(CAR_COUNT).fill(false);
  let pos=[1.4,1.62,0],yaw=0,pitch=0,time=0,messageTime=0,focus=null;
  let soundOn=true,audio=null,master=null,intense=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let keys=new Set(),moveId=null,lookId=null,moveStart=[0,0],move=[0,0],drag=null;
  let records=[],fuses=[],powered=[],switches=[],tuned=[],attempts=0,modal='',scareTime=0,ghostTime=0,ghostSeen=[];
  const allObjects=objects.concat(panels.map(p=>({...p,type:'keypad',title:'Clavier de passage'})));
  const checkpointKey='cellule9-night-checkpoint-v1';
  function readCheckpoint(){
    try {const n=Number(localStorage.getItem(checkpointKey));return Number.isInteger(n)&&n>=0&&n<CAR_COUNT?n:0;}catch{return 0;}
  }
  function saveCheckpoint(n){try{localStorage.setItem(checkpointKey,String(n));}catch{}}
  function say(text){$('transmission').textContent=text;messageTime=5;}
  function updateHud(){
    $('chapter').textContent=String(stage+1).padStart(2,'0')+' / '+chapters[stage].name;
    let task=unlocked[stage]?'Traversez la porte ouverte.':
      stage>0&&!powered[stage]?(fuses[stage]?'Installez le fusible au pupitre.':'Trouvez le fusible et rétablissez le courant.'):
      stage%2===1&&!tuned[stage]?'Accordez le récepteur avec les fréquences du document.':
      stage>=2&&switches[stage].length!==3?'Consultez le rapport et activez les interrupteurs dans le bon ordre.':
      'Consultez les documents et ouvrez le passage au clavier.';
    $('objectiveText').textContent=task;
    const steps=document.querySelector('.steps');
    if(steps.children.length!==CAR_COUNT){steps.replaceChildren();for(let i=0;i<CAR_COUNT;i++)steps.append(document.createElement('i'));}
    Array.from(steps.children).forEach((el,i)=>el.classList.toggle('active',i<=stage));
  }
  function reset(n=0){
    stage=n;unlocked=Array.from({length:CAR_COUNT},(_,i)=>i<n);
    records=chapters.map(()=>({a:false,b:false}));fuses=chapters.map(()=>false);
    powered=chapters.map((_,i)=>i===0);switches=chapters.map(()=>[]);tuned=chapters.map(()=>false);
    pos=[n*LENGTH+1.4,1.62,0];yaw=0;pitch=0;attempts=0;focus=null;finished=false;
    ghostSeen=chapters.map(()=>false);ghostTime=0;scareTime=0;
    doors.forEach((d,i)=>d.open=i<n?1:0);updateHud();
  }
  function basis(){
    const f=[Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)];
    return {f,r:[-Math.sin(yaw),0,Math.cos(yaw)],
      u:[-Math.cos(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.sin(yaw)*Math.sin(pitch)]};
  }
  function look(dx,dy){yaw+=dx;pitch=clamp(pitch-dy,-1.38,1.38);}
  function canMove(x,z){
    if(x<.35||x>END+1||Math.abs(z)>(x>END? .42:1.30))return false;
    for(const d of doors)if(Math.abs(x-d.x)<.38&&(d.open<.88||Math.abs(z)>.34))return false;
    for(const s of seats)if(Math.abs(x-s.x)<.75&&Math.abs(z-s.z)<.43)return false;
    return true;
  }
  function findFocus(f){
    let best=null,score=.76;
    for(const p of allObjects){
      if(p.stage!==stage)continue;
      const d=sub([p.x,p.y,p.z],pos),len=Math.hypot(...d);
      if(len>2.65||len<.15)continue;
      const a=dot(d,f)/len;
      if(a>score){score=a;best=p;}
    }
    focus=best;
    const prompt=best?(touch?'ACTION · ':'E · ')+best.title:'';
    $('prompt').textContent=prompt;
    $('reticle').classList.toggle('focus',!!best);
  }
  function releaseKeys(){keys.clear();move=[0,0];moveId=lookId=null;drag=null;}
  function lock(){
    if(!touch&&canvas.requestPointerLock){
      try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch{}
    }
  }
  function element(tag,text,cls){
    const el=document.createElement(tag);if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;return el;
  }
  function dialog(title,kind){
    modal=kind;releaseKeys();$('dialogTitle').textContent=title;
    $('dialogBody').replaceChildren();$('dialog').hidden=false;
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    return $('dialogBody');
  }
  function closeDialog(relock=true){
    modal='';$('dialog').hidden=true;focus=null;
    if(relock&&running)lock();
  }
  function journal(){
    const body=dialog('Journal de transit','journal');
    let found=false;
    chapters.forEach((c,i)=>{
      if(!records[i].a&&!records[i].b)return;
      found=true;body.append(element('h3',String(i+1).padStart(2,'0')+' / '+c.name));
      for(const a of [true,false])if(records[i][a?'a':'b']){
        body.append(element('p',a?c.a:c.b));
        for(const line of documentLines(i,a))body.append(element('p',line));
      }
    });
    if(!found)body.append(element('p','Aucun document consulté. Approchez-vous des dossiers signalés dans le wagon.'));
    body.append(element('p','Fusibles transportés : '+fuses.filter(Boolean).length));
  }
  function keypad(){
    if(unlocked[stage]){say('Passage ouvert. Traversez la porte.');return;}
    if(!powered[stage]){say('Courant coupé : trouvez le fusible et le pupitre.');return;}
    if(stage%2===1&&!tuned[stage]){say('Accordez d’abord le récepteur de fréquence.');return;}
    if(stage>=2&&switches[stage].length!==3){say('Rétablissez les trois interrupteurs au pupitre.');return;}
    const body=dialog('Code de passage','keypad');
    body.append(element('p','Saisissez les quatre chiffres du registre. Cinq erreurs déclenchent une alerte.'));
    const display=element('div','_ _ _ _','code-display');body.append(display);
    const grid=element('div',undefined,'key-grid');body.append(grid);
    const status=element('p','Erreurs : '+attempts+' / 5','console-status');body.append(status);
    let entry='';
    function render(){display.textContent=(entry+'____'.slice(entry.length)).split('').join(' ');}
    function submit(){
      if(entry.length!==4)return;
      if(entry===chapters[stage].code){
        unlocked[stage]=true;attempts=0;closeDialog();beep();updateHud();
        say('Passage déverrouillé. Attendez l’ouverture puis traversez la porte.');
      }else{
        attempts++;entry='';render();status.textContent='Code refusé · '+attempts+' / 5';
        if(attempts>=5){attempts=0;closeDialog(false);triggerScare();}
      }
    }
    function digit(n){if(entry.length<4){entry+=n;render();}}
    for(const n of ['1','2','3','4','5','6','7','8','9','Effacer','0','Valider']){
      const b=element('button',n);b.type='button';grid.append(b);
      b.addEventListener('click',()=>{if(n==='Effacer'){entry='';render();}else if(n==='Valider')submit();else digit(n);});
    }
    modalKey=e=>{
      if(/^\d$/.test(e.key)){digit(e.key);return true;}
      if(e.key==='Backspace'){entry=entry.slice(0,-1);render();return true;}
      if(e.key==='Enter'){submit();return true;}return false;
    };
  }
  let modalKey=null;
  function receiver(){
    if(tuned[stage]){say('Récepteur synchronisé.');return;}
    const body=dialog('Récepteur de fréquence','receiver');
    body.append(element('p','Réglez les trois canaux selon les valeurs du document de bord.'));
    const values=[0,0,0],grid=element('div',undefined,'key-grid'),status=element('p','Signal instable.','console-status');
    body.append(grid,status);
    for(let i=0;i<3;i++){
      const b=element('button','ABC'[i]+' · 0');grid.append(b);
      b.addEventListener('click',()=>{
        if(tuned[stage])return;
        values[i]=(values[i]+1)%4;b.textContent='ABC'[i]+' · '+values[i];
        if(values.every((v,k)=>v===receiverTarget(stage)[k])){
          tuned[stage]=true;status.textContent='Signal synchronisé.';beep();updateHud();
        }
      });
    }
  }
  function powerPanel(){
    if(!fuses[stage]){say('Un fusible manque. Cherchez-le dans le wagon.');return;}
    if(powered[stage]&&(stage<2||switches[stage].length===3)){say('Pupitre opérationnel.');return;}
    if(stage<2){powered[stage]=true;beep();say('Fusible installé. Courant rétabli.');updateHud();return;}
    powered[stage]=true;
    const body=dialog('Pupitre électrique','power');
    body.append(element('p','Fusible installé. Activez les trois interrupteurs dans l’ordre indiqué sur le rapport.'));
    const status=element('p','Séquence : '+(switches[stage].join(' → ')||'—'),'console-status');
    const grid=element('div',undefined,'key-grid power-grid');body.append(grid,status);
    for(let n=1;n<=3;n++){
      const b=element('button',String(n));grid.append(b);
      b.addEventListener('click',()=>{
        const seq=switches[stage];
        if(seq.length===3)return;
        if(n===chapters[stage].order[seq.length]){seq.push(n);beep();}
        else{seq.length=0;status.textContent='Ordre incorrect. Recommencez.';return;}
        status.textContent=seq.length===3?'Courant rétabli.':('Séquence : '+seq.join(' → '));
        if(seq.length===3){updateHud();say('Circuit stabilisé. Le clavier est alimenté.');}
      });
    }
    updateHud();
  }
  function interact(){
    if(!running||modal||scareTime>0||!focus)return;
    const p=focus;
    if(p.type==='keypad'){keypad();return;}
    if(p.type==='clueA'||p.type==='clueB'){
      const a=p.type==='clueA';records[stage][a?'a':'b']=true;
      const body=dialog(p.title,'document');
      for(const line of documentLines(stage,a))body.append(element('p',line));
      body.append(element('p','Ce document est conservé dans le journal.'));
      beep();return;
    }
    if(p.type==='fuse'){
      if(!fuses[stage]){fuses[stage]=true;beep();say('Fusible récupéré. Installez-le au pupitre.');updateHud();}
      else say('Fusible déjà récupéré.');
      return;
    }
    if(p.type==='power')powerPanel();
    if(p.type==='receiver')receiver();
  }
  function triggerScare(){
    scareTime=1.65;
    $('scare').hidden=false;$('scare').classList.toggle('quiet',!intense);
    if(intense&&soundOn&&audio&&audio.state==='running'){
      const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(190,t);osc.frequency.exponentialRampToValueAtTime(65,t+.65);
      gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.32,t+.04);
      gain.gain.exponentialRampToValueAtTime(.001,t+.8);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+.82);
    }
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

  let renderScale=1,frameSamples=0,sampleTime=0;
  function resize(){
    const dpr=Math.min(devicePixelRatio||1,touch?1:1.5)*renderScale;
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
    if(previous&&running&&!modal){
      sampleTime+=Math.min(250,now-previous);frameSamples++;
      if(sampleTime>=1800){
        const fps=1000*frameSamples/sampleTime;
        if(fps<30)renderScale=Math.max(.65,renderScale-.12);
        else if(fps>52)renderScale=Math.min(1,renderScale+.05);
        sampleTime=0;frameSamples=0;
      }
    }else{sampleTime=0;frameSamples=0;}
    const dt=previous?Math.min(.045,(now-previous)/1000):0;previous=now;time+=dt;
    resize();
    if(running&&!modal&&scareTime<=0){
      let forward=(keys.has('KeyW')||keys.has('KeyZ')?1:0)-(keys.has('KeyS')?1:0)-move[1];
      let right=(keys.has('KeyD')?1:0)-(keys.has('KeyA')||keys.has('KeyQ')?1:0)+move[0];
      const len=Math.hypot(forward,right);if(len>1){forward/=len;right/=len;}
      const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?2.45:1.75)*dt;
      const dx=(Math.cos(yaw)*forward-Math.sin(yaw)*right)*speed;
      const dz=(Math.sin(yaw)*forward+Math.cos(yaw)*right)*speed;
      if(canMove(pos[0]+dx,pos[2]))pos[0]+=dx;
      if(canMove(pos[0],pos[2]+dz))pos[2]+=dz;
      if(!ghostSeen[stage]&&pos[0]>stage*LENGTH+5){
        ghostSeen[stage]=true;ghostTime=2.7;
      }
      if(unlocked[stage]&&pos[0]>(stage+1)*LENGTH+.42){
        if(stage===CAR_COUNT-1){finished=true;saveCheckpoint(0);menu(true);}
        else{stage++;attempts=0;saveCheckpoint(stage);updateHud();say('Wagon '+String(stage+1).padStart(2,'0')+' · '+chapters[stage].name);}
      }
    }
    if(running&&!modal){
      ghostTime=Math.max(0,ghostTime-dt);
      if(messageTime>0){messageTime-=dt;if(messageTime<=0)$('transmission').textContent='';}
      if(scareTime>0){scareTime-=dt;if(scareTime<=0)$('scare').hidden=true;}
    }
    for(let i=0;i<doors.length;i++){
      const d=doors[i],target=unlocked[i]?1:0;
      d.open+=clamp(target-d.open,-dt*.85,dt*.85);
    }
    const b=basis(),focal=1/Math.tan(78*Math.PI/360);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
    gl.uniform3fv(uni.uEye,pos);gl.uniform3fv(uni.uForward,b.f);gl.uniform3fv(uni.uRight,b.r);
    gl.uniform3fv(uni.uUp,b.u);gl.uniform1f(uni.uAspect,canvas.width/canvas.height);
    gl.uniform1f(uni.uFocal,focal);gl.uniform1f(uni.uTime,time);
    const car=clamp(Math.floor(pos[0]/LENGTH),0,CAR_COUNT-1);
    draw(cars[car].mesh);
    if(car>0&&pos[0]-car*LENGTH<8)draw(cars[car-1].mesh);
    if(car<CAR_COUNT-1&&unlocked[car])draw(cars[car+1].mesh);
    for(const d of doors)if(Math.abs(d.x-pos[0])<24)for(const leaf of d.leaves){
      const a=d.open*d.open*(3-2*d.open);draw(leaf.mesh,[0,0,leaf.side*.55*a]);
    }
    if(ghostTime>0&&!modal)draw(ghost,[Math.min((stage+1)*LENGTH-1.6,stage*LENGTH+12.8),0,0]);
    drawLabels(b,focal);
    if(running&&!modal)findFocus(b.f);
    requestAnimationFrame(frame);
  }
  function start(fresh=false){
    if(!started||finished)reset(fresh?0:readCheckpoint());
    started=true;running=true;$('overlay').hidden=true;$('hud').hidden=false;
    document.body.classList.add('playing');releaseKeys();audioStart();lock();
  }
  function menu(end=false){
    running=false;releaseKeys();closeDialog(false);$('scare').hidden=true;scareTime=0;
    document.body.classList.remove('playing');
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    if(audio&&audio.state==='running')audio.suspend().catch(()=>{});
    $('hud').hidden=true;$('overlay').hidden=false;$('restart').hidden=end;
    $('kicker').textContent=end?'TRANSMISSION TERMINÉE':'SESSION EN PAUSE';
    $('title').textContent=end?'FIN DE SERVICE':'PAUSE';
    $('description').textContent=end?'Vous avez traversé les six wagons. Votre trajet a été enregistré.':'Votre progression est conservée pendant la pause.';
    $('start').textContent=end?'Recommencer':'Reprendre le trajet';
    $('controls').textContent='Le début de chaque wagon est enregistré sur cet appareil.';
  }
  const saved=readCheckpoint();
  if(saved){$('start').textContent='Reprendre au wagon '+String(saved+1).padStart(2,'0');$('restart').hidden=false;}
  $('intense').checked=intense;
  $('intense').addEventListener('change',e=>{intense=e.target.checked;});
  $('start').addEventListener('click',()=>start());
  $('restart').addEventListener('click',()=>{reset(0);saveCheckpoint(0);start(true);});
  $('pause').addEventListener('click',()=>{if(running)menu();});
  $('journalButton').addEventListener('click',()=>{if(running&&!modal)journal();});
  $('closeDialog').addEventListener('click',()=>closeDialog());
  $('sound').addEventListener('click',()=>{
    soundOn=!soundOn;$('sound').textContent=soundOn?'SON ON':'SON OFF';
    $('sound').setAttribute('aria-label',soundOn?'Couper le son':'Activer le son');
    if(soundOn&&running)audioStart();
    if(!soundOn&&audio&&audio.state==='running')audio.suspend().catch(()=>{});
  });
  $('touchUse').addEventListener('pointerdown',e=>{e.preventDefault();interact();});
  document.addEventListener('keydown',e=>{
    if(!running)return;
    if(modal){
      if(e.key==='Escape'){e.preventDefault();closeDialog();return;}
      if(modalKey&&modal==='keypad'&&modalKey(e))e.preventDefault();
      return;
    }
    if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();journal();return;}
    if(['KeyW','KeyZ','KeyA','KeyQ','KeyS','KeyD','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){
      e.preventDefault();keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)interact();
    }
    if(e.code==='Escape'&&document.pointerLockElement!==canvas)menu();
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  let lockHad=false;
  document.addEventListener('pointerlockchange',()=>{
    if(running&&!touch&&!modal&&document.pointerLockElement!==canvas&&lockHad)menu();
    lockHad=document.pointerLockElement===canvas;
  });
  document.addEventListener('mousemove',e=>{if(running&&!modal&&document.pointerLockElement===canvas)look(e.movementX*.0022,e.movementY*.0022);});
  canvas.addEventListener('pointerdown',e=>{
    if(!running||modal)return;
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
    if(!running||modal)return;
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
  reset();requestAnimationFrame(frame);
})();
