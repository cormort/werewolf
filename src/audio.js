// ── 配樂：Web Audio 即時合成（無音檔）。夜＝D 小調琶音＋低音嗡鳴，日＝D 大調五聲音階 ──
const SND={on:true,ctx:null,day:false};
try{SND.on=localStorage.getItem('ww-music')!=='off'}catch(e){}
const mtof=n=>440*2**((n-69)/12);
const NIGHT=[0,3,7,10,12,10,7,3,-2,2,5,9,7,5,3,2],DAY=[0,4,7,12,9,7,4,2,0,2,4,7,9,7,4,2],DAYBASS=[-12,-7,-5,-12];
function audioInit(){
 if(!SND.on)return;
 if(SND.ctx)return SND.ctx.resume();
 const A=new (window.AudioContext||window.webkitAudioContext)();SND.ctx=A;
 const out=A.createGain();out.gain.value=.45;out.connect(A.destination);
 const rev=A.createConvolver(),len=A.sampleRate*2.5,ir=A.createBuffer(2,len,A.sampleRate);
 for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**3}
 rev.buffer=ir;const wet=A.createGain();wet.gain.value=.4;rev.connect(wet);wet.connect(out);
 const bus=v=>{const g=A.createGain();g.gain.value=v;g.connect(out);g.connect(rev);return g};
 Object.assign(SND,{out,night:bus(1),dayB:bus(0),fx:bus(1),next:A.currentTime+.1,step:0});
 // 夜晚低音嗡鳴：兩把微走音的鋸齒波 + 緩慢擺動的低通
 const lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=260;
 const lfo=A.createOscillator(),lg=A.createGain();lfo.frequency.value=.07;lg.gain.value=120;lfo.connect(lg);lg.connect(lp.frequency);lfo.start();
 const dg=A.createGain();dg.gain.value=.09;lp.connect(dg);dg.connect(SND.night);
 [38,38.08,45].forEach(n=>{const o=A.createOscillator();o.type='sawtooth';o.frequency.value=mtof(n);o.connect(lp);o.start()});
 setInterval(tick,100);
}
function tone(f,t,bus,type,vol,dur){
 const A=SND.ctx,o=A.createOscillator(),g=A.createGain();
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+dur);
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.05);return o;
}
function tick(){
 const A=SND.ctx,day=want.day;
 if(day!==SND.day){SND.day=day;SND.night.gain.setTargetAtTime(day?0:1,A.currentTime,.8);SND.dayB.gain.setTargetAtTime(day?1:0,A.currentTime,.8)}
 while(SND.next<A.currentTime+.3){
  const t=SND.next,s=SND.step++%16;
  if(day){tone(mtof(62+DAY[s]),t,SND.dayB,'triangle',.11,.5);if(s%4===0)tone(mtof(50+DAYBASS[s/4]),t,SND.dayB,'sine',.16,1.1);SND.next+=.3}
  else{tone(mtof(62+NIGHT[s]),t,SND.night,'triangle',.09,1.2);if(s%8===0)tone(mtof(74+NIGHT[s]),t,SND.night,'sine',.04,2.5);SND.next+=.45}
 }
}
function sfx(k){
 const A=SND.ctx;if(!A||!SND.on)return;const t=A.currentTime+.02,F=SND.fx;
 if(k==='howl'){
  [1,1.5].forEach((m,j)=>{const o=A.createOscillator(),g=A.createGain(),v=A.createOscillator(),vg=A.createGain();
   v.frequency.value=5.5;vg.gain.value=9*m;v.connect(vg);vg.connect(o.frequency);
   o.frequency.setValueAtTime(260*m,t);o.frequency.linearRampToValueAtTime(560*m,t+.6);o.frequency.linearRampToValueAtTime(520*m,t+1.6);o.frequency.linearRampToValueAtTime(300*m,t+2.2);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(j?.05:.16,t+.4);g.gain.linearRampToValueAtTime(0,t+2.3);
   o.connect(g);g.connect(F);o.start(t);v.start(t);o.stop(t+2.4);v.stop(t+2.4)});
 }
 if(k==='bell')[1,2.76,5.4].forEach((m,j)=>tone(196*m,t,F,'sine',.18/(j+1),3.2));
 if(k==='drum'){const o=tone(110,t,F,'sine',.5,.45);o.frequency.exponentialRampToValueAtTime(45,t+.4)}
 if(k==='good')[62,66,69,74,78,81].forEach((n,j)=>tone(mtof(n),t+j*.12,F,'triangle',.15,.9));
 if(k==='wolf')[38,41,44,50].forEach((n,j)=>tone(mtof(n),t+j*.05,F,'sawtooth',.06,2.8));
 if(k==='click')tone(880,t,F,'square',.035,.07);
 if(k==='owl')[0,.45].forEach(d=>{const o=tone(430,t+d,F,'sine',.14,.42);o.frequency.linearRampToValueAtTime(370,t+d+.4)});
 if(k==='dawn')[74,78,81,86].forEach((n,j)=>tone(mtof(n),t+j*.15,F,'sine',.12,1.6));
 if(k==='seer')for(let j=0;j<12;j++)tone(1200+Math.random()*1400,t+j*.05,F,'sine',.05,.6);
 if(k==='potion')for(let j=0;j<9;j++){const o=tone(300+Math.random()*350,t+j*.08,F,'sine',.12,.12);o.frequency.exponentialRampToValueAtTime(900,t+j*.08+.1)}
 if(k==='talk')for(let j=0;j<3;j++)tone(280+Math.random()*220,t+j*.11,F,'triangle',.06,.1);
}
document.addEventListener('click',e=>{if(e.target.closest('button'))sfx('click')});
addEventListener('pointerdown',audioInit);addEventListener('keydown',audioInit);
const muteBtn=document.getElementById('mute');
const muteLabel=()=>{muteBtn.textContent='配樂：'+(SND.on?'開':'關');muteBtn.setAttribute('aria-pressed',SND.on)};
muteLabel();
muteBtn.onclick=()=>{SND.on=!SND.on;try{localStorage.setItem('ww-music',SND.on?'on':'off')}catch(e){}
 if(SND.on)audioInit();else SND.ctx?.suspend();muteLabel()};
