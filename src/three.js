// ── 3D 場景（three.js + Blender 匯出的 models/village.json）──
const ACC=[['AccScarf'],[],['AccHat'],['AccBeard','AccHat'],['AccScarf'],[],['AccScarf'],['AccHat']];
const POS=[...Array(8)].map((_,i)=>{const a=i*Math.PI/4;return new THREE.Vector3(2.25*Math.sin(a),0,2.25*Math.cos(a))});
const stage=document.getElementById('stage'),cv=document.getElementById('cv'),loadEl=document.getElementById('load');
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1,0.1,200);
cam.position.set(0,5.2,7.8);
let ren=null;
try{ren=new THREE.WebGLRenderer({canvas:cv,antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.shadowMap.enabled=true;ren.toneMapping=THREE.ACESFilmicToneMapping}
catch(e){loadEl.textContent='此裝置不支援 WebGL，仍可用名牌遊玩。'}
const ctl=new OrbitControls(cam,cv);
Object.assign(ctl,{enablePan:false,minDistance:5,maxDistance:14,maxPolarAngle:1.35,enableDamping:true});
ctl.target.set(0,0.9,0);
const hemi=new THREE.HemisphereLight(0x8899ff,0x221122,0.6),sun=new THREE.DirectionalLight(0x9fb4ff,1),candle=new THREE.PointLight(0xff8a2a,8,9,1.6);
sun.position.set(-8,12,-6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});sun.shadow.mapSize.set(1024,1024);
candle.position.set(0,1.35,0);
scene.background=new THREE.Color(0x0b1024);scene.fog=new THREE.Fog(0x0b1024,14,42);
const ground=new THREE.Mesh(new THREE.CircleGeometry(60,48),new THREE.MeshStandardMaterial({color:0x34482a}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
const orb=new THREE.Mesh(new THREE.SphereGeometry(2.4,24,16),new THREE.MeshBasicMaterial({color:0xf3ead0,fog:false}));
orb.position.set(-14,16,-30);
const sp=[];for(let i=0;i<700;i++){const a=Math.random()*Math.PI*2,b=Math.random()*1.3,r=90;sp.push(r*Math.cos(b)*Math.sin(a),r*Math.sin(b)+3,r*Math.cos(b)*Math.cos(a))}
const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(sp,3)),new THREE.PointsMaterial({size:.4,color:0xffffff,fog:false,transparent:true}));
scene.add(hemi,sun,candle,ground,orb,stars);
const LOOK={night:{bg:0x111a3a,hemi:1,sun:1.8,sunC:0xaabbff,candle:8,star:1,orb:0xf3ead0},
 day:{bg:0x8ec5ef,hemi:1.5,sun:2.6,sunC:0xffe2b8,candle:0,star:0,orb:0xffd36b}};
const P3=[];
let seed=7;const rnd2=()=>(seed=(seed*16807)%2147483647)/2147483647;
const recolor=(o,name,hex)=>o.traverse(m=>{if(m.isMesh&&m.material.name===name){m.material=m.material.clone();m.material.color.set(hex)}});
new GLTFLoader().load('models/village.json',g=>{
 const lib=n=>{const o=g.scene.getObjectByName(n).clone(true);o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});return o};
 scene.add(lib('Table'));
 for(let k=0;k<11;k++){const a=k/11*Math.PI*2+.3,r=13+(k%3)*2.5,h=lib('House');h.position.set(r*Math.sin(a),0,r*Math.cos(a));h.lookAt(0,0,0);h.scale.setScalar(1+(k*7%3)*.15);scene.add(h)}
 for(let k=0;k<46;k++){const a=rnd2()*Math.PI*2,r=8+rnd2()*24,t=lib('Tree');t.position.set(r*Math.sin(a),0,r*Math.cos(a));t.scale.setScalar(.8+rnd2()*.8);t.rotation.y=rnd2()*6;scene.add(t)}
 POS.forEach((p,i)=>{
  const root=new THREE.Group(),fig=new THREE.Group();
  root.position.copy(p);root.lookAt(0,0,0);
  const vil=lib('Villager');recolor(vil,'Cloak',CLOAK[i]);recolor(vil,'Hair',HAIR[i]);
  const hp=vil.getObjectByName('HeadPivot'),acc=ACC[i].map(lib),wolf=lib('WolfHead');
  [...acc,wolf].forEach(o=>{o.position.y-=1.12;hp.add(o)});wolf.visible=false;
  fig.add(vil);
  const mixer=new THREE.AnimationMixer(vil),A={};
  g.animations.forEach(c=>A[c.name]=mixer.clipAction(c));
  ['Vote','Die','Howl'].forEach(n=>{A[n].setLoop(THREE.LoopOnce);A[n].clampWhenFinished=true});
  A.Idle.play();A.Idle.time=Math.random()*2;
  const head=[vil.getObjectByName('VHead'),...acc];
  const grave=lib('Grave');grave.position.y=-1.3;grave.rotation.y=Math.PI;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.64,36),new THREE.MeshBasicMaterial({color:0xf0c46a,transparent:true,opacity:0,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.03;
  root.add(fig,grave,ring);root.traverse(o=>o.userData.pid=i);scene.add(root);
  P3[i]={fig,head,wolf,grave,ring,mixer,A,alive:true,deadAt:0};
 });
 seen=S.log?S.log.length:0;lastPhase=S.phase;
 loadEl.remove();
},x=>{loadEl.textContent=`載入 3D 模型… ${Math.round(x.loaded/1024)} KB`},()=>{loadEl.textContent='模型載入失敗，仍可用名牌遊玩。'});

const want={day:false};
function sync3d(){want.day=S.phase==='vote'||S.phase==='end';events()}
// 依新增的紀錄與階段變化觸發 Blender 做的動作片段
let seen=0,lastPhase='';
const play=(i,n,dur)=>{const a=P3[i]?.A[n];if(!a)return;a.reset().fadeIn(.15).play();if(dur)setTimeout(()=>a.fadeOut(.3),dur)};
function events(){
 if(!S.log)return;
 if(S.log.length<seen){seen=0;P3.forEach(o=>{o.mixer.stopAllAction();o.A.Idle.play();o.alive=true})}
 let d=0;const at=(ms,f)=>setTimeout(f,ms);
 S.log.slice(seen).forEach(([t,c])=>{
  const m=t.match(/^(.+?)：/),i=m?NAMES.indexOf(m[1]):-1;
  if(i>=0){at(d,()=>{play(i,'Talk',1600);sfx('talk')});d+=900}
  if(t.startsWith('投票：')){sfx('drum');t.slice(3).split('、').forEach(s=>{const v=NAMES.indexOf(s.split('→')[0]);if(v>=0&&s.includes('→'))play(v,'Vote')})}
  if(t.includes('天黑請閉眼')){at(d,()=>sfx('owl'));at(d+1200,()=>sfx('howl'));d+=1500}
  if(t.includes('天亮了')){at(d,()=>sfx('dawn'));d+=700}
  if(t.startsWith('查驗結果'))sfx('seer');
  if(t.includes('解藥')||t.startsWith('你毒了'))sfx('potion');
  if(c==='x'&&/死了|放逐/.test(t)){at(d,()=>sfx('bell'));d+=700}
  if(t.includes('陣營勝利'))at(d,()=>sfx(S.winner==='wolf'?'wolf':'good'));
 });
 seen=S.log.length;
 if(S.phase===lastPhase)return;
 lastPhase=S.phase;
 if(S.phase==='wolf'&&me().role==='wolf')S.ps.forEach((p,i)=>{if(p.alive&&p.role==='wolf')play(i,'Howl')});
 if(S.phase==='end')S.ps.forEach((p,i)=>{if(p.alive&&(p.role==='wolf')===(S.winner==='wolf'))play(i,p.role==='wolf'?'Howl':'Cheer')});
}
const lerp=(a,b,k)=>a+(b-a)*k,cA=new THREE.Color(),cB=new THREE.Color();
const labels=[],v3=new THREE.Vector3();
const clock=new THREE.Clock();
(function loop(){
 requestAnimationFrame(loop);
 const dt=Math.min(clock.getDelta(),.1),k=Math.min(1,dt*3),t=clock.elapsedTime,L=LOOK[want.day?'day':'night'];
 scene.background.lerp(cA.set(L.bg),k);scene.fog.color.copy(scene.background);
 hemi.intensity=lerp(hemi.intensity,L.hemi,k);sun.intensity=lerp(sun.intensity,L.sun,k);sun.color.lerp(cB.set(L.sunC),k);
 candle.intensity=lerp(candle.intensity,L.candle,k)*(L.candle?.9+.1*Math.sin(t*13)*Math.sin(t*7):1);
 stars.material.opacity=lerp(stars.material.opacity,L.star,k);orb.material.color.lerp(cA.set(L.orb),k);
 if(S.ps)P3.forEach((o,i)=>{
  const p=S.ps[i],dead=!p.alive,w=p.role==='wolf'&&(S.phase==='end'||i===0||me().role==='wolf');
  if(dead&&o.alive){o.alive=false;o.deadAt=t;play(i,'Die')}
  if(!dead&&!o.alive){o.alive=true;o.A.Die.stop()}
  const buried=dead&&t-o.deadAt>1.4;
  o.fig.position.y=lerp(o.fig.position.y,buried?-1.9:0,k*.6);
  o.grave.position.y=lerp(o.grave.position.y,buried?0:-1.3,k*.6);
  o.head.forEach(h=>h.visible=!w);o.wolf.visible=w;
  const pk=pickable(p),sl=S.sel===i;
  o.ring.material.color.set(sl?0xe0414b:0xf0c46a);
  o.ring.material.opacity=sl?1:pk?.45+.3*Math.sin(t*4):0;
 });
 P3.forEach(o=>o.mixer.update(dt));
 ctl.update();
 if(ren){const w=stage.clientWidth,h=stage.clientHeight;if(cv.width!==Math.floor(w*ren.getPixelRatio())){ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}ren.render(scene,cam)}
 else{cam.aspect=stage.clientWidth/stage.clientHeight;cam.updateProjectionMatrix();cam.updateMatrixWorld()}
 labels.forEach((el,i)=>{
  v3.copy(POS[i]);v3.y=S.ps&&!S.ps[i].alive?1.25:2.05;v3.project(cam);
  el.style.visibility=v3.z<1?'':'hidden';
  el.style.transform=`translate(${(v3.x+1)/2*stage.clientWidth}px,${(1-v3.y)/2*stage.clientHeight}px) translate(-50%,-100%)`;
 });
})();

let down=null;
cv.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
cv.addEventListener('pointerup',e=>{
 if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6||!S.ps)return;
 const r=cv.getBoundingClientRect(),ray=new THREE.Raycaster();
 ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},cam);
 const hit=ray.intersectObjects(scene.children,true).find(h=>h.object.userData.pid!=null&&h.object.visible);
 if(!hit)return;const i=hit.object.userData.pid;
 if(pickable(S.ps[i])){S.sel=S.sel===i?null:i;render()}
});

function render(){
 const L=document.getElementById('labels');L.innerHTML='';labels.length=0;
 if(S.ps)S.ps.forEach((p,i)=>{
  const el=document.createElement('button');
  el.className='seat'+(p.alive?'':' dead')+(i===0?' me':'')+(pickable(p)?' pick':'')+(S.sel===i?' sel':'');
  el.innerHTML=`<span>${p.name}${p.alive?'':' · 出局'}</span>`+tag(p);
  el.onclick=()=>{if(pickable(p)){S.sel=S.sel===i?null:i;render()}};
  L.append(el);labels.push(el);
 });
 const isDay=S.phase==='vote'||S.phase==='end';
 document.getElementById('phase').textContent=S.phase==='start'?'月下村莊 · 按右側開始':
  S.phase==='end'?(S.winner==='wolf'?'狼人勝利':'好人勝利'):`第 ${S.day} ${isDay?'天':'夜'} · ${alive().length} 人存活`;
 document.getElementById('act').innerHTML=panel();
 document.querySelectorAll('[data-a]').forEach(e=>e.onclick=()=>{ACT[e.dataset.a]();render()});
 const lg=document.getElementById('log');
 lg.innerHTML=(S.log||[['點「開始遊戲」發身份牌。','']]).map(([t,k])=>`<div class="${k}">${t}</div>`).join('');
 lg.scrollTop=lg.scrollHeight;
 sync3d();
}
