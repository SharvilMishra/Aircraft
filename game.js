/* ================================================================
   VOID STRIKER — Game Logic (Firebase + Engine + UI)
   ================================================================ */

const $=id=>document.getElementById(id);

/* ===== FIREBASE — Fill your config below ===== */
const FB_CONFIG={apiKey:"",authDomain:"",projectId:"",storageBucket:"",messagingSenderId:"",appId:""};
let fbApp,fbAuth,fbFS,fbReady=false;
function ldScript(src){return new Promise((r,j)=>{const s=document.createElement('script');s.src=src;s.onload=r;s.onerror=j;document.head.appendChild(s)})}
async function loadFirebase(){
  if(!FB_CONFIG.apiKey)return;
  try{
    await ldScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
    await ldScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth-compat.js');
    await ldScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore-compat.js');
    fbApp=firebase.initializeApp(FB_CONFIG);fbAuth=firebase.auth();fbFS=firebase.firestore();fbReady=true;
  }catch(e){console.warn('Firebase unavailable:',e)}
}
async function cloudSave(){
  if(!fbReady||!fbAuth.currentUser)return;
  try{await fbFS.collection('players').doc(fbAuth.currentUser.uid).set({...P,lastLogin:Date.now()})}catch(e){}
}
async function cloudLoad(){
  if(!fbReady||!fbAuth.currentUser)return null;
  try{const d=await fbFS.collection('players').doc(fbAuth.currentUser.uid).get();return d.exists?d.data():null}catch(e){return null}
}

/* ===== CONFIG ===== */
const CFG={MAX_LVL:10,STAGES:5,
  REWARDS:[{min:0,max:2,base:100,bM:50},{min:3,max:5,base:150,bM:75},{min:6,max:8,base:200,bM:100},{min:9,max:10,base:250,bM:50}],
  NO_HIT:50,SPD_B:25,BUFF_DR:.25,BUFF_DUR:4000,P_HP:3000,P_DPS:1500,E_HP:10000,E_DPS:300,M_HP:100000,M_BASE_HP:55000,M_SHIELD:45000,M_DPS:450,P_FR:180,P_SPD:5,INV:1000};

/* ===== AIRCRAFT ===== */
const SHIPS=[
  {id:0,name:'Starter Craft',cost:0,color:'#00e5ff',accent:'#0091ea',finish:'Standard blue alloy'},
  {id:1,name:'Plasma Interceptor',cost:600,color:'#00e676',accent:'#00c853',finish:'Emerald plasma finish'},
  {id:2,name:'Quantum Striker',cost:900,color:'#d500f9',accent:'#aa00ff',finish:'Violet quantum finish'},
  {id:3,name:'Apex Destroyer',cost:1400,color:'#ff6d00',accent:'#e65100',finish:'Ember armored finish'},
  {id:4,name:'Celestial Titan',cost:2000,color:'#ffd740',accent:'#ffab00',finish:'Gold celestial finish'}
];
const UPGRADE_KEYS=['dmg','fr','hp','spd'];
const UPGRADE_INFO={dmg:{name:'Weapon Damage',step:.2,unit:'x',color:'#ff5252'},fr:{name:'Fire Rate',step:.12,unit:'x',color:'#ffd740'},hp:{name:'Hull Armor',step:.2,unit:'x',color:'#00e676'},spd:{name:'Engine Speed',step:.1,unit:'x',color:'#00e5ff'}};
const UPGRADE_MAX=5;
function getUpgrades(){return Object.fromEntries(UPGRADE_KEYS.map(k=>[k,Math.max(0,Math.min(UPGRADE_MAX,Number(P.upgrades?.[k])||0))]))}
function getShipStats(){const u=getUpgrades();return{dmg:1+u.dmg*UPGRADE_INFO.dmg.step,fr:1+u.fr*UPGRADE_INFO.fr.step,hp:1+u.hp*UPGRADE_INFO.hp.step,spd:1+u.spd*UPGRADE_INFO.spd.step}}
function getPlayerDps(stats=getShipStats()){return CFG.P_DPS*stats.dmg*stats.fr}
const SHIP_ART=new Image();
SHIP_ART.src='ships-atlas.png';
const SHIP_ART_CROPS=[[0,0,360,793],[350,0,370,793],[700,0,390,793],[1080,0,420,793],[1490,0,493,793]];
SHIP_ART.onload=()=>document.querySelectorAll('.ship-icon').forEach((cv,i)=>{const cx=cv.getContext('2d');cx.clearRect(0,0,cv.width,cv.height);drawShip(cx,cv.width/2,cv.height*.46,cv.width/128*1.65,SHIPS[i].color,SHIPS[i].accent,i)});

/* ===== ENEMY DEFINITIONS ===== */
const ED={basic:{sp:2,sz:14,col:'#ff5252',sh:false,sc:10,dps:CFG.E_DPS},zigzag:{sp:1.5,sz:14,col:'#e040fb',sh:false,sc:15,amp:50,fr:.03,dps:CFG.E_DPS},
  asteroid:{sp:1.65,sz:20,col:'#9b8b78',sh:false,sc:18,amp:24,fr:.018,dps:CFG.E_DPS},
  shooter:{sp:1.2,sz:18,col:'#ff6e40',sh:true,fR:2200,sc:25,dps:CFG.E_DPS},tank:{sp:.8,sz:24,col:'#ff1744',sh:false,sc:30,dps:CFG.E_DPS},
  mothership:{sp:.4,sz:56,col:'#c52c62',sh:true,fR:900,sc:200,dps:CFG.M_DPS}};
const ENEMY_ART=Object.fromEntries(Object.keys(ED).map(type=>{
  const image=new Image();image.src='art/'+type+'.png';return [type,image];
}));
const ENEMY_VARIANTS={
  asteroid:['asteroid','asteroid-2','asteroid-3'],
  zigzag:['zigzag','zigzag-2'],
  basic:['basic','scout-alt'],
  shooter:['shooter','shooter-alt'],
  tank:['tank','tank-alt']
};
const ENEMY_VARIANT_ART=Object.fromEntries(Object.entries(ENEMY_VARIANTS).map(([type,names])=>
  [type,names.map(name=>{const image=new Image();image.src='art/'+name+'.png';return image})]
));

/* ===== AUDIO ENGINE ===== */
class Sfx{
  constructor(){this.on=true;this.c=null}
  init(){if(this.c)return;try{this.c=new(window.AudioContext||window.webkitAudioContext)}catch(e){}}
  play(t){
    if(!this.on||!this.c)return;try{
    const c=this.c,n=c.currentTime,o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);
    const D={shoot:['square',880,440,.06,.07],hit:['sawtooth',200,80,.1,.09],explode:['sawtooth',150,30,.25,.13],
      buff:['sine',523,784,.25,.09],phit:['square',120,40,.2,.13],win:['sine',523,1047,.55,.09],fail:['sawtooth',300,80,.5,.11]};
    const s=D[t];if(!s)return;o.type=s[0];o.frequency.setValueAtTime(s[1],n);o.frequency.exponentialRampToValueAtTime(s[2],n+s[3]);
    g.gain.setValueAtTime(s[4],n);g.gain.exponentialRampToValueAtTime(.001,n+s[3]);
    if(t==='win')[523,659,784,1047].forEach((f,i)=>o.frequency.setValueAtTime(f,n+i*.12));
    o.start(n);o.stop(n+s[3])}catch(e){}}
}
const sfx=new Sfx();

/* ===== AMBIENT GAME MUSIC ===== */
class Bgm{
  constructor(){this.on=true;this.nodes=[];this.timer=0}
  play(){
    if(!this.on||!sfx.c||this.timer)return;
    const c=sfx.c;this.nodes=[];
    const chords=[[110,164.81,220,329.63],[87.31,130.81,196,261.63],[98,146.83,196,293.66],[73.42,110,164.81,220]];
    let step=0;
    const setChord=()=>{
      if(!this.on)return;
      const now=c.currentTime,notes=chords[step++%chords.length];
      this.nodes.forEach((n,i)=>{const f=notes[i%notes.length];n.frequency.setTargetAtTime(f,now,.8)});
    };
    chords[0].forEach((f,i)=>{
      const o=c.createOscillator(),g=c.createGain();o.type=i===0?'triangle':'sine';o.frequency.value=f;
      g.gain.value=i===0?.022:.009;o.connect(g);g.connect(c.destination);o.start();this.nodes.push(o);
    });
    this.timer=setInterval(setChord,4200);
  }
  stop(){if(this.timer){clearInterval(this.timer);this.timer=0}this.nodes.forEach(o=>{try{o.stop()}catch(e){}});this.nodes=[]}
  pause(){this.stop()}
}
const bgm=new Bgm();
function loadAudioPrefs(){try{const p=JSON.parse(localStorage.getItem('vs_audio'));if(p){sfx.on=!!p.sfx;bgm.on=p.music!==false}}catch(e){}}
function saveAudioPrefs(){localStorage.setItem('vs_audio',JSON.stringify({sfx:sfx.on,music:bgm.on}))}
function syncAudioToggles(){[['btn-sfx-toggle',sfx.on],['btn-music-toggle',bgm.on]].forEach(([id,on])=>{const b=$(id);if(b){b.dataset.on=String(on);b.setAttribute('aria-pressed',String(on))}})}

/* ===== STARFIELD BACKGROUND ===== */
class StarsBG{
  constructor(cv){this.c=cv;this.x=cv.getContext('2d');this.s=[];this.rs();
    for(let l=0;l<3;l++)for(let i=0;i<40;i++)this.s.push({x:Math.random()*this.w,y:Math.random()*this.h,r:Math.random()*(.5+l*.6)+.3,v:.15+l*.25,a:Math.random()*.5+.2+l*.15})}
  rs(){const dpr=Math.min(devicePixelRatio||1,2);this.w=innerWidth;this.h=innerHeight;this.c.width=Math.round(this.w*dpr);this.c.height=Math.round(this.h*dpr);this.c.style.width=this.w+'px';this.c.style.height=this.h+'px';this.x.setTransform(dpr,0,0,dpr,0,0)}
  up(dt){this.x.clearRect(0,0,this.w,this.h);for(const s of this.s){s.y+=s.v*dt*60;if(s.y>this.h){s.y=0;s.x=Math.random()*this.w}this.x.globalAlpha=s.a;this.x.fillStyle='#c8c8e8';this.x.beginPath();this.x.arc(s.x,s.y,s.r,0,6.28);this.x.fill()}this.x.globalAlpha=1}
}

/* ===== TOAST ===== */
let _tt;function toast(m,c){const t=$('toast');t.textContent=m;t.style.borderColor=c||'#535c91';t.classList.add('show');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.remove('show'),2200)}

/* ===== SCREEN MANAGER ===== */
let curScr='loading-screen',landingTarget='login-screen',introTimer=0,introDone=false;
function showScr(id){const c=$(curScr);if(c)c.classList.add('fading');setTimeout(()=>{if(c)c.classList.remove('active','fading');const n=$(id);if(n)n.classList.add('active');curScr=id},180)}
function finishLandingIntro(){if(introDone)return;introDone=true;clearTimeout(introTimer);introTimer=0;if(curScr==='loading-screen')showScr(landingTarget)}

/* ===== PERSISTENCE ===== */
function defP(){return{name:'Pilot',email:'',level:0,stage:0,cash:0,totalCash:0,cleared:0,owned:[0],sel:0,upgrades:{dmg:0,fr:0,hp:0,spd:0},created:Date.now(),lastLogin:Date.now()}}
function loadP(){try{const d=JSON.parse(localStorage.getItem('vs_p'));if(d&&d.email){const p={...defP(),...d};p.level=Math.max(0,Math.min(CFG.MAX_LVL+1,Number(p.level)||0));p.stage=Math.max(0,Math.min(CFG.STAGES-1,Number(p.stage)||0));p.cash=Math.max(0,Number(p.cash)||0);p.totalCash=Math.max(0,Number(p.totalCash)||0);p.cleared=Math.max(0,Number(p.cleared)||0);p.owned=Array.isArray(p.owned)?[...new Set(p.owned.map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<SHIPS.length))]:[0];if(!p.owned.length)p.owned=[0];p.sel=Number.isInteger(Number(p.sel))&&p.owned.includes(Number(p.sel))?Number(p.sel):0;p.upgrades={...defP().upgrades,...(p.upgrades||{})};return p}}catch(e){}return defP()}
function saveP(){localStorage.setItem('vs_p',JSON.stringify(P))}
let P=loadP();

/* ===== AUTH ===== */
async function authOK(user,name){
  sfx.init();if(name)P.name=name;if(user&&user.email)P.email=user.email;
  P.lastLogin=Date.now();if(!P.created)P.created=Date.now();saveP();
  const cl=await cloudLoad();if(cl){Object.assign(P,cl);saveP()}refreshDash();landingTarget='dashboard-screen';showScr('dashboard-screen');
}
async function doLogin(e,p,n){
  sfx.init();if(fbReady){try{const r=await fbAuth.signInWithEmailAndPassword(e,p);await authOK(r.user,n);return}catch(x){toast(x.message,'var(--danger)');return}}
  P.email=e;P.name=n||e.split('@')[0];P.lastLogin=Date.now();if(!P.created)P.created=Date.now();saveP();refreshDash();showScr('dashboard-screen');
}
async function doReg(e,p,n){
  sfx.init();if(fbReady){try{const r=await fbAuth.createUserWithEmailAndPassword(e,p);await r.user.updateProfile({displayName:n});await authOK(r.user,n);return}catch(x){toast(x.message,'var(--danger)');return}}
  P.email=e;P.name=n;P.created=Date.now();P.lastLogin=Date.now();saveP();refreshDash();showScr('dashboard-screen');
}
async function doGoogle(){
  sfx.init();if(fbReady){try{await fbAuth.signInWithRedirect(new firebase.auth.GoogleAuthProvider())}catch(e){toast(e.message,'var(--danger)')}}
  else{P.email='pilot@local';P.name='Local Pilot';P.created=Date.now();saveP();refreshDash();showScr('dashboard-screen')}
}
async function doLogout(){if(fbReady)try{await fbAuth.signOut()}catch(e){}P=defP();saveP();showScr('login-screen')}

/* ===== REWARD CALC ===== */
function calcReward(l,hit,ms){
  const t=CFG.REWARDS.find(r=>l>=r.min&&l<=r.max)||CFG.REWARDS[0];
  let rw=t.base+Math.floor(Math.random()*(t.bM+1)),b=[{l:'Base Reward',a:t.base}];
  const rb=rw-t.base;if(rb>0)b.push({l:'Bonus',a:rb});
  if(hit===0){rw+=CFG.NO_HIT;b.push({l:'No Hit Bonus',a:CFG.NO_HIT})}
  if(ms<30000){rw+=CFG.SPD_B;b.push({l:'Speed Clear',a:CFG.SPD_B})}
  return{reward:rw,bonuses:b};
}

/* ===== WAVE GENERATION ===== */
function getWaves(lv,st){
  const d=lv+st*.2,w=[];const wc=st===4?4:3;
  for(let i=0;i<wc;i++){
    const boss=st===4&&i===3,en=[];
    if(boss){en.push({t:'mothership',hp:CFG.M_BASE_HP,shield:CFG.M_SHIELD});for(let j=0;j<2+Math.floor(lv/3);j++)en.push({t:'basic',hp:Math.floor(CFG.E_HP*(1+d*.3))})}
    else{const cnt=3+Math.floor(d*.7)+i,types=['basic'];if(lv>=2)types.push('zigzag');if(lv>=3)types.push('asteroid');if(lv>=4)types.push('shooter');if(lv>=6)types.push('tank');
      for(let j=0;j<cnt;j++){const t=types[Math.floor(Math.random()*types.length)];en.push({t,hp:Math.floor(CFG.E_HP*({basic:1,zigzag:1,asteroid:3,shooter:2,tank:4})[t]*(1+d*.3))})}}
    w.push(en);
  }return w;
}

/* ===== UI REFRESH ===== */
function refreshDash(){
  const s=P.name?P.name[0].toUpperCase():'P';
  $('profile-avatar').textContent=s;$('profile-avatar-lg').textContent=s;
  $('profile-name').textContent=P.name;$('profile-name-lg').textContent=P.name;
  $('profile-level').textContent=P.level;$('profile-stage').textContent=P.stage+1;
  $('profile-cash').textContent=P.cash.toLocaleString();$('stat-stages').textContent=P.cleared;
  $('stat-cash-earned').textContent=P.totalCash.toLocaleString();$('stat-aircraft').textContent=P.owned.length;
  $('prof-level').textContent=P.level;$('prof-cash').textContent=P.cash.toLocaleString();$('prof-stages').textContent=P.cleared;
  $('settings-email').textContent=P.email||'Local';$('settings-created').textContent=P.created?new Date(P.created).toLocaleDateString():'—';
  const done=P.level>CFG.MAX_LVL||(P.level===CFG.MAX_LVL&&P.stage>=CFG.STAGES);
  $('btn-continue').innerHTML=done?vsIcon('success')+' ALL COMPLETE':vsIcon('play')+' CONTINUE MISSION';
  $('btn-continue').style.opacity=done?.5:1;
}

function renderLevels(){
  const c=$('level-list');c.innerHTML='';
  for(let l=0;l<=CFG.MAX_LVL;l++){
    const unlocked=l<=P.level,completed=l<P.level;
    const dl=l<=2?'Easy':l<=5?'Medium':l<=8?'Hard':'Expert';
    const dc=l<=2?'text-success':l<=5?'text-gold':l<=8?'text-orange-400':'text-danger';
    let dots='';for(let s=0;s<CFG.STAGES;s++){
      let cl='stage-dot';if(completed||(l===P.level&&s<P.stage))cl+=' completed';
      else if(l===P.level&&s===P.stage)cl+=' current';else cl+=' locked';
      dots+=`<div class="stage-dot ${cl}" data-l="${l}" data-s="${s}"></div>`;
    }
    c.innerHTML+=`<div class="glass p-4 level-card ${unlocked?'':'opacity-40 pointer-events-none'}" data-l="${l}">
      <div class="flex items-center justify-between mb-2"><div>
        <p class="font-display font-bold text-base ${completed?'text-success':unlocked?'text-accent':'text-mauve'}">${vsIcon(completed?'success':unlocked?'mission':'lock')} LEVEL ${l}</p>
        <p class="text-xs ${dc}">${dl}</p></div>${completed?'<i class="fas fa-check-circle text-success"></i>':''}</div>
      <div class="flex gap-2 items-center">${dots}</div></div>`;
  }
  c.querySelectorAll('.stage-dot:not(.locked)').forEach(d=>d.addEventListener('click',e=>{e.stopPropagation();showPrestage(+d.dataset.l,+d.dataset.s)}));
  c.querySelectorAll('.level-card').forEach(cd=>cd.addEventListener('click',()=>{const l=+cd.dataset.l;if(l<P.level)showPrestage(l,0);else if(l===P.level)showPrestage(l,P.stage)}));
}

function renderHangar(){
  const c=$('aircraft-list'),u=getUpgrades(),stats=getShipStats();
  $('hangar-cash').textContent=P.cash.toLocaleString();
  const upgrades=UPGRADE_KEYS.map(k=>{
    const m=UPGRADE_INFO[k],cost=300*(u[k]+1),maxed=u[k]>=UPGRADE_MAX;
    return `<article class="upgrade-card" style="--upgrade-color:${m.color}">
      <div class="upgrade-card-head"><strong class="upgrade-title">${vsIcon(({dmg:'damage',fr:'rate',hp:'armor',spd:'speed'})[k])}${m.name}</strong><span>LV ${u[k]}/${UPGRADE_MAX}</span></div>
      <div class="stat-bar"><div class="stat-fill" style="width:${u[k]/UPGRADE_MAX*100}%"></div></div>
      <p class="upgrade-benefit">${stats[k].toFixed(2)}x ${maxed?'· Maximum level':`→ ${(stats[k]+m.step).toFixed(2)}x`}</p>
      <button class="btn-gold upgrade-buy" data-upgrade="${k}" ${maxed||P.cash<cost?'disabled':''}>${maxed?'MAX LEVEL':`UPGRADE · ${cost.toLocaleString()} CR`}</button>
      ${!maxed&&P.cash<cost?'<small>More credits required</small>':''}</article>`;
  }).join('');
  const skins=SHIPS.map((s,i)=>{
    const own=P.owned.includes(i),sel=P.sel===i;
    return `<article class="aircraft-card glass ${sel?'selected':''}" style="--skin-color:${s.color}">
      <div class="skin-art"><canvas class="ship-icon" width="128" height="128" aria-label="${s.name} preview"></canvas></div>
      <h3>${s.name}</h3><p>${s.finish}</p>
      ${sel?'<span class="skin-equipped">EQUIPPED</span>':own?`<button class="btn-secondary" data-sel="${i}">EQUIP SKIN</button>`:`<button class="btn-gold" data-buy="${i}" ${P.cash<s.cost?'disabled':''}>UNLOCK · ${s.cost.toLocaleString()} CR</button>`}
    </article>`;
  }).join('');
  c.innerHTML=`<section id="upgrade-panel" class="upgrade-panel">
    <div class="hangar-section-heading"><div><span class="section-kicker">SHIP SYSTEMS</span><h2>Ship upgrades</h2><p>Weapon output: ${Math.round(getPlayerDps(stats)).toLocaleString()} DPS · Permanent improvements for every skin.</p></div>
    <span class="upgrade-total">${UPGRADE_KEYS.reduce((n,k)=>n+u[k],0)}/20 levels</span></div>
    <div class="upgrade-grid">${upgrades}</div></section>
    <section class="skins-panel"><div class="hangar-section-heading"><div><span class="section-kicker">CUSTOMIZATION</span><h2>Ship skins</h2><p>Choose your ship’s appearance.</p></div></div>
    <div class="skin-grid">${skins}</div></section>`;
  c.querySelectorAll('.ship-icon').forEach((cv,i)=>drawShip(cv.getContext('2d'),64,59,1.65,SHIPS[i].color,SHIPS[i].accent,i));
  c.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.buy;if(!P.owned.includes(i)&&P.cash>=SHIPS[i].cost){P.cash-=SHIPS[i].cost;P.owned.push(i);P.sel=i;saveP();cloudSave();renderHangar();refreshDash();toast(SHIPS[i].name+' unlocked!','var(--success)')}}));
  c.querySelectorAll('[data-sel]').forEach(b=>b.addEventListener('click',()=>{const i=+b.dataset.sel;if(!P.owned.includes(i))return;P.sel=i;saveP();cloudSave();renderHangar();toast('Skin equipped','var(--accent)')}));
  c.querySelectorAll('[data-upgrade]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.upgrade,level=getUpgrades()[k],cost=300*(level+1);if(level>=UPGRADE_MAX||P.cash<cost)return;P.cash-=cost;P.upgrades={...getUpgrades(),[k]:level+1};saveP();cloudSave();renderHangar();refreshDash();toast(`${UPGRADE_INFO[k].name} upgraded to level ${level+1}`,'var(--success)')}));
}

function renderProfProg(){
  const c=$('profile-progress');c.innerHTML='';
  for(let l=0;l<=Math.min(P.level,CFG.MAX_LVL);l++){
    const d=l<P.level?CFG.STAGES:P.stage,pct=d/CFG.STAGES*100;
    c.innerHTML+=`<div class="flex items-center gap-3"><span class="font-display text-xs font-bold w-14 text-mauve">LVL ${l}</span>
      <div class="flex-1 stat-bar"><div class="stat-fill bg-cyan-400" style="width:${pct}%"></div></div>
      <span class="text-xs text-lavender">${d}/${CFG.STAGES}</span></div>`;
  }
}

let pLvl=0,pStg=0;
function showPrestage(l,s){
  pLvl=l;pStg=s;const sh=SHIPS[P.sel],stats=getShipStats();
  $('prestage-title').textContent=`Level ${l} — Stage ${s+1}`;$('prestage-ship-name').textContent=sh.name;
  $('prestat-dmg').textContent=stats.dmg.toFixed(2)+'x';$('prestat-fr').textContent=stats.fr.toFixed(2)+'x';$('prestat-hp').textContent=stats.hp.toFixed(2)+'x';$('prestat-spd').textContent=stats.spd.toFixed(2)+'x';
  const t=CFG.REWARDS.find(r=>l>=r.min&&l<=r.max)||CFG.REWARDS[0];
  $('prestage-reward').textContent=`${t.base} — ${t.base+t.bM+CFG.NO_HIT+CFG.SPD_B}`;
  const cv=$('prestage-ship'),cx=cv.getContext('2d');cx.clearRect(0,0,120,120);drawShip(cx,60,55,2.5,sh.color,sh.accent,sh.id);
  showScr('pre-stage-screen');
}
function showComplete(l,s,rw,bn){
  $('complete-stage-name').textContent=`Level ${l} — Stage ${s+1}`;$('complete-reward').textContent='+'+rw;
  const bc=$('complete-bonuses');bc.innerHTML='';bn.forEach(b=>{bc.innerHTML+=`<div class="flex justify-between text-mauve"><span>${b.l}</span><span class="text-gold font-display font-bold">+${b.a}</span></div>`});
  $('btn-next-stage').style.display=(l===CFG.MAX_LVL&&s===CFG.STAGES-1)?'none':'flex';showScr('stage-complete-screen');
}
function showFail(r){$('fail-reason').textContent=r;showScr('stage-failed-screen')}

/* ===== SHIP DRAWING ===== */
function drawShip(ctx,x,y,sc,col,acc,id=0){
  if(SHIP_ART.complete&&SHIP_ART.naturalWidth){
    const crop=SHIP_ART_CROPS[id]||SHIP_ART_CROPS[0],w=44*sc,h=60*sc;
    ctx.save();ctx.shadowColor=col;ctx.shadowBlur=8*sc;ctx.drawImage(SHIP_ART,...crop,x-w/2,y-h/2,w,h);ctx.restore();return;
  }
  ctx.save();ctx.translate(x,y);ctx.shadowColor=col;ctx.shadowBlur=8*sc;ctx.lineJoin='round';
  const wings=[12,15,13,18,20][id]||12,nose=[18,20,17,15,14][id]||18;
  ctx.beginPath();ctx.moveTo(0,-nose*sc);ctx.lineTo(-wings*sc,11*sc);ctx.lineTo(-5*sc,8*sc);ctx.lineTo(0,14*sc);ctx.lineTo(5*sc,8*sc);ctx.lineTo(wings*sc,11*sc);ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=acc;ctx.lineWidth=1.5*sc;ctx.stroke();
  ctx.fillStyle=acc;ctx.beginPath();ctx.moveTo(0,-nose*.62*sc);ctx.lineTo(-3*sc,5*sc);ctx.lineTo(3*sc,5*sc);ctx.closePath();ctx.fill();
  if(id===1){ctx.fillStyle=col;ctx.fillRect(-wings*sc,3*sc,4*sc,9*sc);ctx.fillRect((wings-4)*sc,3*sc,4*sc,9*sc)}
  if(id===2){ctx.strokeStyle=col;ctx.lineWidth=2*sc;ctx.beginPath();ctx.arc(0,1*sc,8*sc,Math.PI,Math.PI*2);ctx.stroke()}
  if(id===3||id===4){ctx.fillStyle=acc;ctx.fillRect(-13*sc,4*sc,4*sc,4*sc);ctx.fillRect(9*sc,4*sc,4*sc,4*sc)}
  ctx.globalAlpha=.8;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,-2*sc,2.2*sc,5*sc,0,0,6.28);ctx.fill();
  ctx.globalAlpha=.75;ctx.fillStyle=col;const flame=10+Math.sin(performance.now()/70)*3;ctx.beginPath();ctx.moveTo(-3*sc,11*sc);ctx.lineTo(0,(11+flame)*sc);ctx.lineTo(3*sc,11*sc);ctx.closePath();ctx.fill();ctx.globalAlpha=1;ctx.restore();
}
function rrect(cx,x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.lineTo(x+w-r,y);cx.quadraticCurveTo(x+w,y,x+w,y+r);cx.lineTo(x+w,y+h-r);cx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);cx.lineTo(x+r,y+h);cx.quadraticCurveTo(x,y+h,x,y+h-r);cx.lineTo(x,y+r);cx.quadraticCurveTo(x,y,x+r,y);cx.closePath()}

/* ===== GAME ENGINE ===== */
let game=null;
class Game{
  constructor(cv){
    this.cv=cv;this.cx=cv.getContext('2d');this.w=0;this.h=0;this.dpr=1;
    this.p={};this.en=[];this.pb=[];this.eb=[];this.fx=[];this.bd=[];this.gs=[];this.trailTime=0;
    this.waves=[];this.wi=0;this.sq=[];this.spawnTimer=0;this.stageIndex=0;this.state='idle';this.raf=0;this.lt=0;
    this.hits=0;this.t0=0;this.tt=null;this.shk=0;
    this.pointerMove=e=>{if(this.state!=='playing')return;const r=cv.getBoundingClientRect();this.tt={x:e.clientX-r.left,y:e.clientY-r.top,mouse:e.pointerType==='mouse'}};
    cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;cv.setPointerCapture?.(e.pointerId);this.pointerMove(e)});
    cv.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)this.pointerMove(e)});
    cv.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')this.tt=null});cv.addEventListener('pointercancel',()=>{this.tt=null});cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')this.tt=null});
    this.keys=new Set();this.keyDown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='Escape'){this.state==='playing'?this.pause():this.state==='paused'?this.resume():null;return}this.keys.add(e.key.toLowerCase())};this.keyUp=e=>this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown',this.keyDown);window.addEventListener('keyup',this.keyUp);
  }
  rs(){
    const dpr=this.dpr=Math.min(devicePixelRatio||1,2),r=this.cv.getBoundingClientRect();
    this.w=r.width||innerWidth;this.h=r.height||innerHeight;this.cv.width=Math.round(this.w*dpr);this.cv.height=Math.round(this.h*dpr);this.cx.setTransform(dpr,0,0,dpr,0,0);
    if(this.p.x){const top=Math.min(this.h-20,Math.max(70,Math.min(120,this.h*.12)));this.p.x=Math.min(this.w-15,Math.max(15,this.p.x));this.p.y=Math.min(this.h-20,Math.max(top,this.p.y))}
  }
  init(lv,st){
    this.rs();this.lv=lv;this.stageIndex=st;const sh=SHIPS[P.sel],stats=getShipStats();
    this.p={x:this.w/2,y:this.h-100,hp:CFG.P_HP,mhp:CFG.P_HP,dmg:CFG.P_DPS*CFG.P_FR/2000*stats.dmg,fr:CFG.P_FR/stats.fr,spd:CFG.P_SPD*stats.spd,col:sh.color,acc:sh.accent,id:sh.id,ft:0,inv:0,invDur:CFG.INV*stats.hp,buffs:[]};
    this.updatePlayerHealth();
    this.en=[];this.pb=[];this.eb=[];this.fx=[];this.bd=[];this.trailTime=0;
    this.waves=getWaves(lv,st);this.wi=0;this.sq=[];this.spawnTimer=0;this.stageIndex=st;this.wavePending=false;this.waveTimer=0;this.hits=0;this.t0=Date.now();this.state='playing';this.shk=0;
    this.gs=[];for(let l=0;l<3;l++)for(let i=0;i<30;i++)this.gs.push({x:Math.random()*this.w,y:Math.random()*this.h,r:Math.random()*(.4+l*.5)+.2,v:1+l*1.5});
    this.nextWave();this.lt=performance.now();this.raf=requestAnimationFrame(t=>this.loop(t));
  }
  nextWave(){
    if(this.wi>=this.waves.length){this.win();return}
    this.sq=this.waves[this.wi].map(e=>({...e}));this.spawnTimer=0;this.wavePending=false;
    $('hud-wave').textContent=`WAVE ${this.wi+1}/${this.waves.length}`;
  }
  spawn(d){
    const e=ED[d.t],margin=Math.min(e.sz+4,this.w*.2),en={t:d.t,x:margin+Math.random()*Math.max(1,this.w-2*margin),y:-e.sz,hp:d.hp,mhp:d.hp,shield:d.shield||0,mshield:d.shield||0,dps:e.dps,sp:e.sp+this.lv*.05,sz:e.sz,col:e.col,sh:e.sh,fR:e.fR||0,fT:e.fR||0,sc:e.sc,amp:Math.min(e.amp||0,this.w*.28),frq:e.fr||0,ph:Math.random()*6.28,rot:Math.random()*6.28,rotSp:(Math.random()*.9+.35)*(Math.random()<.5?-1:1),bx:0};
    en.artVariant=ENEMY_VARIANT_ART[d.t]?Math.floor(Math.random()*ENEMY_VARIANT_ART[d.t].length):0;
    en.bx=en.x;this.en.push(en);
  }
  loop(ts){
    if(this.state!=='playing')return;const dt=Math.min((ts-this.lt)/1000,.05);this.lt=ts;this.up(dt);this.ren();this.raf=requestAnimationFrame(t=>this.loop(t));
  }
  up(dt){
    if(this.shk>0)this.shk-=dt*1000;const p=this.p,now=Date.now();
    // Move
    if(this.tt){if(this.tt.mouse){p.x=this.tt.x;p.y=this.tt.y}else{const dx=this.tt.x-p.x,dy=this.tt.y-p.y,d=Math.sqrt(dx*dx+dy*dy);if(d>2){const s=Math.min(p.spd*60*dt,d);p.x+=dx/d*s;p.y+=dy/d*s}}}
    const kx=(this.keys.has('arrowright')||this.keys.has('d')?1:0)-(this.keys.has('arrowleft')||this.keys.has('a')?1:0),ky=(this.keys.has('arrowdown')||this.keys.has('s')?1:0)-(this.keys.has('arrowup')||this.keys.has('w')?1:0),kl=Math.hypot(kx,ky)||1;
    p.x+=kx/kl*p.spd*60*dt;p.y+=ky/kl*p.spd*60*dt;
    const topLimit=Math.min(this.h-20,Math.max(70,Math.min(120,this.h*.12)));
    p.x=Math.max(15,Math.min(this.w-15,p.x));p.y=Math.max(topLimit,Math.min(this.h-20,p.y));
    if(p.inv>0)p.inv-=dt*1000;
    // Fire
    const bMul=p.buffs.filter(b=>b.t==='burst').reduce((m)=>m*1.5,1),aMul=p.buffs.filter(b=>b.t==='attack').reduce((m)=>m*1.5,1);
    p.ft-=dt*1000;if(p.ft<=0){p.ft=p.fr/bMul;this.pb.push({x:p.x-6,y:p.y-18,vy:-9,d:p.dmg*aMul,r:3});this.pb.push({x:p.x+6,y:p.y-18,vy:-9,d:p.dmg*aMul,r:3});sfx.play('shoot')}
    // Buffs
    p.buffs=p.buffs.filter(b=>now<b.e);
    const hc=$('hud-buffs');hc.innerHTML='';p.buffs.forEach(b=>{
      const cl=b.t==='burst'?'buff-burst':b.t==='attack'?'buff-attack':'buff-shield',rm=Math.ceil((b.e-now)/1000);
      hc.innerHTML+=`<span class="buff-indicator ${cl}" aria-label="${b.t}, ${rm} seconds remaining">${vsIcon(b.t)} ${rm}s</span>`;
    });
    // Spawn
    if(this.sq.length>0){this.spawnTimer-=dt;if(this.spawnTimer<=0){this.spawn(this.sq.shift());this.spawnTimer=.45}}
    // Bullets
    this.pb.forEach(b=>b.y+=b.vy*60*dt);this.pb=this.pb.filter(b=>b.y>-10);
    this.eb.forEach(b=>{b.y+=b.vy*60*dt;if(b.vx)b.x+=b.vx*60*dt});this.eb=this.eb.filter(b=>b.y<this.h+10&&b.x>-10&&b.x<this.w+10);
    // Enemies
    for(const e of this.en){
      if(e.t==='mothership'){if(e.y<80)e.y+=e.sp*60*dt;else{e.ph+=.02*60*dt;e.x=e.bx+Math.sin(e.ph)*Math.min(80,this.w*.25);e.x=Math.max(e.sz,Math.min(this.w-e.sz,e.x))}}
      else if(e.t==='zigzag'||e.t==='asteroid'){e.y+=e.sp*60*dt;e.ph+=e.frq*60*dt;e.x=e.bx+Math.sin(e.ph)*e.amp;if(e.t==='asteroid')e.rot+=e.rotSp*dt}
      else if(e.t==='shooter'){e.y+=e.sp*60*dt;if(e.y>this.h*.25)e.sp=Math.max(0,e.sp-.02*60*dt)}
      else e.y+=e.sp*60*dt;
      if(e.sh){e.fT-=dt*1000;if(e.fT<=0&&e.y>0){e.fT=e.fR;
        if(e.t==='mothership'){const volley=e.dps*(e.fR/1000)/7;for(let a=-3;a<=3;a++){const an=Math.PI/2+a*.19;this.eb.push({x:e.x,y:e.y+e.sz*.72,vx:Math.cos(an)*3,vy:Math.sin(an)*3,r:4,col:'#ff477e',dmg:volley})}}
        else{const dx=p.x-e.x,dy=p.y-e.y,d=Math.max(1,Math.sqrt(dx*dx+dy*dy));this.eb.push({x:e.x,y:e.y+e.sz,vx:dx/d*2.5,vy:dy/d*2.5,r:3,col:'#ff6e40',dmg:e.dps*(e.fR/1000)})}}}
    }
    this.en=this.en.filter(e=>e.y<this.h+60);
    // Drops
    this.bd.forEach(b=>{b.y+=1.5*60*dt;b.ph+=dt*2.2});this.bd=this.bd.filter(b=>b.y<this.h+20);
    // Visual effects use seconds so their speed is independent of frame rate.
    this.updateEffects(dt);
    // Stars
    this.gs.forEach(s=>{s.y+=s.v*60*dt;if(s.y>this.h){s.y=0;s.x=Math.random()*this.w}});
    // Collisions
    this.col(aMul);
    if(this.state!=='playing')return;
    // Hull hearts
    this.updatePlayerHealth();
    // Wave done
    if(this.sq.length===0&&this.en.length===0&&!this.wavePending){this.wavePending=true;this.waveTimer=.8}
    if(this.wavePending){this.waveTimer-=dt;if(this.waveTimer<=0){this.wi++;if(this.wi<this.waves.length)this.nextWave();else this.win()}}
  }
  col(aMul){
    const p=this.p,sh=p.buffs.some(b=>b.t==='shield');
    // Player bullets vs enemies
    for(let i=this.pb.length-1;i>=0;i--){const b=this.pb[i];
      for(let j=this.en.length-1;j>=0;j--){const e=this.en[j],dx=b.x-e.x,dy=b.y-e.y;
        if(dx*dx+dy*dy<(b.r+e.sz)*(b.r+e.sz)){this.pb.splice(i,1);this.damageEnemy(e,b.d);this.sparks(b.x,b.y,'#ffd27a',7,Math.PI/2);sfx.play('hit');
          if(e.hp<=0){this.boom(e.x,e.y,e.col,e.t==='mothership'?30:e.t==='asteroid'?18:12);sfx.play('explode');if(Math.random()<CFG.BUFF_DR)this.drop(e.x,e.y);this.en.splice(j,1);
            if(e.t==='mothership'){this.en=[];this.sq=[];this.eb=[];this.win();return}}break}}}
    // Enemy bullets vs player
    if(p.inv<=0)for(let i=this.eb.length-1;i>=0;i--){const b=this.eb[i],dx=b.x-p.x,dy=b.y-p.y;
      if(dx*dx+dy*dy<(b.r+12)*(b.r+12)){this.eb.splice(i,1);if(sh){this.sparks(b.x,b.y,'#70baff',10);this.ring(b.x,b.y,'#70baff',20,.22);continue}
        this.sparks(b.x,b.y,'#ffae66',14);
        p.hp-=b.dmg??CFG.E_DPS;p.inv=p.invDur;this.hits++;this.shk=300;sfx.play('phit');
        $('game-screen').classList.add('screen-shake');setTimeout(()=>$('game-screen').classList.remove('screen-shake'),300);
        if(p.hp<=0){this.lose();return}}}
    // Enemies vs player
    if(p.inv<=0)for(let j=this.en.length-1;j>=0;j--){const e=this.en[j],dx=e.x-p.x,dy=e.y-p.y;
      if(dx*dx+dy*dy<(e.sz+12)*(e.sz+12)){if(sh){this.damageEnemy(e,5);if(e.hp<=0){this.boom(e.x,e.y,e.col,12);this.en.splice(j,1);sfx.play('explode');if(e.t==='mothership'){this.en=[];this.sq=[];this.eb=[];this.win();return}}continue}
        this.sparks(p.x,p.y,'#ffae66',18);p.hp-=e.dps; p.inv=p.invDur;this.hits++;this.shk=300;sfx.play('phit');
        $('game-screen').classList.add('screen-shake');setTimeout(()=>$('game-screen').classList.remove('screen-shake'),300);
        if(p.hp<=0){this.lose();return}}}
    // Buff pickups
    for(let i=this.bd.length-1;i>=0;i--){const b=this.bd[i],dx=b.x-p.x,dy=b.y-p.y;
      if(dx*dx+dy*dy<(b.r+15)*(b.r+15)){this.addBuf(b.t);this.bd.splice(i,1);sfx.play('buff')}}
  }
  addEffect(effect){
    // Bound visual work during large waves. Older effects expire first.
    if(this.fx.length>=700)this.fx.shift();
    this.fx.push({...effect,age:0});
  }
  damageEnemy(e,damage){const shieldDamage=Math.min(e.shield||0,damage);e.shield=(e.shield||0)-shieldDamage;e.hp-=damage-shieldDamage}
  updatePlayerHealth(){
    const hud=$('hud-hearts');if(!hud)return;
    const hp=Math.max(0,this.p.hp),mhp=this.p.mhp,heartUnit=mhp/3;
    hud.setAttribute('aria-label',`Hull integrity: ${Math.ceil(hp)} of ${mhp} HP`);
    const value=$('hud-hp-value');if(value)value.textContent=`${Math.ceil(hp).toLocaleString()} / ${mhp.toLocaleString()} HP`;
    [...hud.children].forEach((heart,i)=>{const fill=Math.max(0,Math.min(1,(hp-i*heartUnit)/heartUnit));heart.style.setProperty('--heart-fill',`${fill*100}%`);heart.classList.toggle('is-lost',fill===0)});
  }
  sparks(x,y,c,n,direction=null){
    for(let i=0;i<n;i++){
      const a=direction===null?Math.random()*Math.PI*2:direction+(Math.random()-.5)*Math.PI*1.2,s=55+Math.random()*190;
      this.addEffect({kind:'spark',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,c,r:1+Math.random()*1.8,life:.18+Math.random()*.3});
    }
  }
  ring(x,y,c,r,life){this.addEffect({kind:'ring',x,y,c,r,life,vx:0,vy:0})}
  boom(x,y,c,n){
    const size=Math.min(85,20+n*1.7);
    this.ring(x,y,'#ffd18a',size,.45);
    this.addEffect({kind:'flash',x,y,c:'#fff1c2',r:size*.65,life:.18,vx:0,vy:0});
    this.sparks(x,y,'#ffb34d',n);
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2,s=20+Math.random()*85;
      this.addEffect({kind:i%3===0?'smoke':'ember',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-14,c:i%3===0?'#685a62':c,r:3+Math.random()*7,life:.35+Math.random()*.55});
    }
  }
  updateEffects(dt){
    this.trailTime-=dt;
    if(this.trailTime<=0){
      this.trailTime=.025-((-this.trailTime)% .025);
      const p=this.p;
      const exhaust=(x,y,c,dir,scale=1)=>{
        this.addEffect({kind:'exhaust',x:x+(Math.random()-.5)*4*scale,y,vx:(Math.random()-.5)*14,vy:dir*(45+Math.random()*40)*scale,c,r:(2+Math.random()*2)*scale,life:.18+Math.random()*.2});
      };
      if(Number.isFinite(p.x))for(const offset of [-4,4])exhaust(p.x+offset,p.y+16,p.col,1);
      for(const e of this.en)if(e.t!=='asteroid'){
        exhaust(e.x,e.y-e.sz*.72,e.col,-1,Math.min(2,e.sz/16));
      }
    }
    for(const f of this.fx){
      f.age+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;
      if(f.kind==='spark'||f.kind==='ember'){
        const drag=Math.exp(-3*dt);f.vx*=drag;f.vy=f.vy*drag+45*dt;
      }
    }
    this.fx=this.fx.filter(f=>f.age<f.life);
  }
  drawEffects(cx,background){
    cx.save();
    for(const f of this.fx){
      const behind=f.kind==='exhaust'||f.kind==='smoke';
      if(behind!==background)continue;
      const t=Math.min(1,f.age/f.life),fade=1-t;
      cx.globalAlpha=fade*(f.kind==='smoke'?.48:1);cx.fillStyle=f.c;cx.strokeStyle=f.c;
      if(f.kind==='ring'){
        cx.lineWidth=1+3*fade;cx.beginPath();cx.arc(f.x,f.y,Math.max(.1,f.r*(1-fade*fade)),0,Math.PI*2);cx.stroke();
      }else if(f.kind==='spark'){
        cx.lineWidth=f.r*fade;cx.lineCap='round';cx.beginPath();cx.moveTo(f.x,f.y);cx.lineTo(f.x-f.vx*.035*fade,f.y-f.vy*.035*fade);cx.stroke();
      }else if(f.kind==='flash'||f.kind==='exhaust'){
        const r=f.kind==='flash'?f.r*(.35+t):f.r*fade;
        cx.beginPath();cx.arc(f.x,f.y,Math.max(.1,r),0,Math.PI*2);cx.fill();
        cx.fillStyle='#fff5d9';cx.beginPath();cx.arc(f.x,f.y,Math.max(.1,r*.4),0,Math.PI*2);cx.fill();
      }else{
        const r=f.kind==='smoke'?f.r*(.5+t*1.5):f.r*fade*.6;
        cx.beginPath();cx.arc(f.x,f.y,Math.max(.1,r),0,Math.PI*2);cx.fill();
      }
    }
    cx.restore();
  }
  drop(x,y){const ts=['burst','attack','shield'],t=ts[Math.floor(Math.random()*3)],cs={burst:'#ffca3a',attack:'#ff4e73',shield:'#4aa8ff'};this.bd.push({x,y,t,r:12,c:cs[t],ph:Math.random()*6.28})}
  addBuf(t){
    const p=this.p;if(t==='shield'){const i=p.buffs.findIndex(b=>b.t==='shield');if(i>=0)p.buffs[i].e=Date.now()+CFG.BUFF_DUR;else p.buffs.push({t,e:Date.now()+CFG.BUFF_DUR})}
    else{if(p.buffs.filter(b=>b.t===t).length<3)p.buffs.push({t,e:Date.now()+CFG.BUFF_DUR})}
    toast(t.toUpperCase()+' activated!','var(--'+t+')');
  }
  ren(){
    const cx=this.cx;cx.clearRect(0,0,this.w,this.h);
    // Stars
    for(const s of this.gs){cx.globalAlpha=.5;cx.fillStyle='#c8c8e8';cx.beginPath();cx.arc(s.x,s.y,s.r,0,6.28);cx.fill()}cx.globalAlpha=1;
    this.drawEffects(cx,true);
    // Buff pickups
    for(const b of this.bd)this.drDrop(cx,b);
    // Player bullets
    cx.shadowColor='#00e5ff';cx.shadowBlur=6;cx.fillStyle='#00e5ff';for(const b of this.pb){cx.beginPath();cx.arc(b.x,b.y,b.r,0,6.28);cx.fill()}cx.shadowBlur=0;
    // Enemy bullets
    for(const b of this.eb){cx.fillStyle=b.col||'#ff5252';cx.shadowColor=b.col||'#ff5252';cx.shadowBlur=4;cx.beginPath();cx.arc(b.x,b.y,b.r,0,6.28);cx.fill()}cx.shadowBlur=0;
    // Enemies
    for(const e of this.en)this.drEn(cx,e);
    // Player
    const p=this.p;
    if(!(p.inv>0&&Math.floor(Date.now()/80)%2)){
      if(p.buffs.some(b=>b.t==='shield')){cx.beginPath();cx.arc(p.x,p.y,28,0,6.28);cx.strokeStyle='rgba(68,138,255,.5)';cx.lineWidth=2;cx.stroke();cx.fillStyle='rgba(68,138,255,.08)';cx.fill()}
      drawShip(cx,p.x,p.y,1,p.col,p.acc,p.id);
    }
    this.drawEffects(cx,false);
  }
  drDrop(cx,b){
    const pulse=1+Math.sin(b.ph*2)*.08;cx.save();cx.translate(b.x,b.y);cx.rotate(b.ph*.3);cx.scale(pulse,pulse);cx.shadowColor=b.c;cx.shadowBlur=16;
    cx.beginPath();cx.arc(0,0,15,0,6.28);cx.fillStyle='rgba(7,15,43,.92)';cx.fill();cx.strokeStyle=b.c;cx.lineWidth=1.6;cx.stroke();cx.shadowBlur=0;
    if(b.t==='burst'){
      cx.fillStyle=b.c;cx.beginPath();for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,r=i%2?5:11;i?cx.lineTo(Math.cos(a)*r,Math.sin(a)*r):cx.moveTo(Math.cos(a)*r,Math.sin(a)*r)}cx.closePath();cx.fill();
      cx.fillStyle='#fff5d0';cx.fillRect(-1.3,-6,2.6,12);
    }else if(b.t==='attack'){
      cx.strokeStyle=b.c;cx.lineWidth=2.5;cx.beginPath();cx.arc(0,0,8,0,6.28);cx.stroke();cx.fillStyle=b.c;cx.fillRect(-2,-7,4,14);cx.fillRect(-7,-2,14,4);cx.fillStyle='#fff';cx.beginPath();cx.arc(0,0,2,0,6.28);cx.fill();
    }else{
      cx.beginPath();cx.moveTo(0,-10);cx.lineTo(8,-7);cx.lineTo(7,2);cx.quadraticCurveTo(5,8,0,11);cx.quadraticCurveTo(-5,8,-7,2);cx.lineTo(-8,-7);cx.closePath();cx.fillStyle=b.c+'66';cx.fill();cx.strokeStyle='#a9dcff';cx.lineWidth=1.5;cx.stroke();cx.beginPath();cx.moveTo(-4,0);cx.lineTo(-1,4);cx.lineTo(5,-4);cx.strokeStyle='#fff';cx.lineWidth=2;cx.stroke();
    }
    cx.restore();
  }
  drEn(cx,e){
    const s=e.sz,now=performance.now()/1000;cx.save();cx.translate(e.x,e.y);cx.rotate(e.t==='zigzag'?Math.sin(e.ph)*.3:e.t==='asteroid'?e.rot:0);cx.lineJoin='round';cx.shadowColor=e.col;cx.shadowBlur=e.t==='mothership'?18:10;
    const art=ENEMY_VARIANT_ART[e.t]?.[e.artVariant]||ENEMY_ART[e.t];
    if(art?.complete&&art.naturalWidth){
      const size=s*2.35;cx.drawImage(art,-size/2,-size/2,size,size);cx.shadowBlur=0;
      this.drawEnemyHealth(cx,e);
      cx.restore();return;
    }
    const poly=pts=>{cx.beginPath();pts.forEach(([x,y],i)=>i?cx.lineTo(x*s,y*s):cx.moveTo(x*s,y*s));cx.closePath();cx.fillStyle=e.col;cx.fill();cx.strokeStyle='#ffffff88';cx.lineWidth=1.2;cx.stroke()};
    if(e.t==='basic'){
      poly([[0,1],[-.9,-.8],[-.35,-.55],[0,-1],[.35,-.55],[.9,-.8]]);
      cx.shadowBlur=0;cx.fillStyle='#fff';cx.beginPath();cx.ellipse(0,-.05*s,.18*s,.34*s,0,0,6.28);cx.fill();
    }else if(e.t==='zigzag'){
      poly([[0,-1],[-.28,-.25],[-1,0],[-.25,.28],[0,1],[.25,.28],[1,0],[.28,-.25]]);
      cx.shadowBlur=0;cx.strokeStyle='#fff';cx.lineWidth=2;cx.beginPath();cx.moveTo(-.55*s,0);cx.lineTo(0,-.4*s);cx.lineTo(.55*s,0);cx.lineTo(0,.4*s);cx.stroke();
    }else if(e.t==='asteroid'){
      const shape=[[0,-1], [.55,-.88],[.82,-.55],[1,-.1],[.75,.3],[.82,.7],[.25,.93],[-.18,1],[-.48,.72],[-.91,.55],[-.78,.08],[-1,-.35],[-.55,-.82]];
      cx.beginPath();shape.forEach(([x,y],i)=>i?cx.lineTo(x*s,y*s):cx.moveTo(x*s,y*s));cx.closePath();cx.fillStyle='#776d63';cx.fill();cx.strokeStyle='#d3c2a5';cx.lineWidth=1.5;cx.stroke();cx.shadowBlur=0;
      cx.fillStyle='#514a44';cx.beginPath();cx.ellipse(-.34*s,-.25*s,.2*s,.13*s,-.4,0,6.28);cx.fill();cx.beginPath();cx.ellipse(.35*s,.35*s,.15*s,.1*s,.3,0,6.28);cx.fill();
      cx.strokeStyle='#b4a18a';cx.lineWidth=1.2;cx.beginPath();cx.moveTo(-.7*s,.1*s);cx.lineTo(-.25*s,.28*s);cx.lineTo(-.05*s,.12*s);cx.moveTo(.18*s,-.68*s);cx.lineTo(.05*s,-.25*s);cx.lineTo(.3*s,-.05*s);cx.stroke();
    }else if(e.t==='shooter'){
      poly([[0,-1],[-.75,-.4],[-1,.45],[-.35,.25],[0,.75],[.35,.25],[1,.45],[.75,-.4]]);
      cx.shadowBlur=0;cx.fillStyle='#fff';for(const x of [-.62,.62]){cx.beginPath();cx.arc(x*s,.38*s,2.2,0,6.28);cx.fill()}
    }else if(e.t==='tank'){
      rrect(cx,-.86*s,-.62*s,1.72*s,1.24*s,5);cx.fillStyle=e.col;cx.fill();cx.strokeStyle='#ff9eaa';cx.lineWidth=2;cx.stroke();cx.shadowBlur=0;
      cx.fillStyle='#57101f';cx.fillRect(-.62*s,-.13*s,1.24*s,.44*s);cx.fillStyle='#ffb3c1';for(const x of [-.48,-.16,.16,.48])cx.fillRect(x*s,-.06*s,.08*s,.3*s);
      cx.fillStyle='#fff';cx.fillRect(-.16*s,-.78*s,.32*s,.42*s);
    }else if(e.t==='mothership'){
      cx.rotate(Math.sin(now)*.025);
      poly([[-1,.18],[-.87,-.18],[-.7,-.12],[-.58,-.54],[-.35,-.38],[-.2,-.76],[0,-1],[.2,-.76],[.35,-.38],[.58,-.54],[.7,-.12],[.87,-.18],[1,.18],[.74,.12],[.58,.65],[.28,.48],[0,.72],[-.28,.48],[-.58,.65],[-.74,.12]]);
      cx.shadowBlur=0;cx.fillStyle='#521c3a';cx.fillRect(-.52*s,-.12*s,1.04*s,.38*s);cx.fillStyle='#ff709b';
      for(const x of [-.72,-.48,-.24,0,.24,.48,.72]){cx.beginPath();cx.arc(x*s,.13*s,Math.max(2,s*.035),0,6.28);cx.fill()}
      cx.fillStyle='#251329';cx.fillRect(-.16*s,-.68*s,.32*s,.55*s);cx.fillStyle='#ffd2e0';cx.fillRect(-.055*s,-.63*s,.11*s,.46*s);
    }
    this.drawEnemyHealth(cx,e);cx.restore();
  }
  drawEnemyHealth(cx,e){
    const w=e.t==='mothership'?Math.min(this.w*.8,Math.max(170,e.sz*3)):Math.max(30,e.sz*2.2),h=e.t==='mothership'?6:4,y=e.sz+9;
    const total=e.mhp+e.mshield,shieldW=total?w*e.shield/total:0,hullW=total?w*e.hp/total:0;
    cx.save();cx.shadowBlur=0;cx.fillStyle='rgba(12,8,22,.88)';cx.fillRect(-w/2,y,w,h);
    if(shieldW>0){cx.fillStyle='#41c9ff';cx.fillRect(-w/2,y,shieldW,h)}
    cx.fillStyle=e.hp>e.mhp*.3?'#ff6c98':'#ff3159';cx.fillRect(-w/2+shieldW,y,hullW,h);cx.restore();
    if(e.t==='mothership'){
      cx.save();cx.shadowBlur=0;cx.fillStyle='#d6e7ff';cx.font='600 7px Orbitron, monospace';cx.textAlign='center';
      cx.fillText(`SHIELD ${Math.ceil(e.shield).toLocaleString()}  ·  HULL ${Math.ceil(e.hp).toLocaleString()}`,0,y-3);cx.restore();
    }
  }
  pause(){if(this.state!=='playing')return;this.state='paused';bgm.pause();cancelAnimationFrame(this.raf);$('pause-overlay').classList.remove('hidden')}
  resume(){$('pause-overlay').classList.add('hidden');this.state='playing';bgm.play();this.lt=performance.now();this.raf=requestAnimationFrame(t=>this.loop(t))}
  cleanInputs(){window.removeEventListener('keydown',this.keyDown);window.removeEventListener('keyup',this.keyUp);this.keys.clear();this.tt=null}
  quit(){this.state='idle';bgm.stop();cancelAnimationFrame(this.raf);this.cleanInputs();$('pause-overlay').classList.add('hidden');renderLevels();showScr('level-select-screen')}
  win(){
    this.state='idle';bgm.stop();cancelAnimationFrame(this.raf);this.cleanInputs();sfx.play('win');
    const{reward,bonuses}=calcReward(this.lv,this.hits,Date.now()-this.t0);
    P.cash+=reward;P.totalCash+=reward;P.cleared++;
    if(this.stageIndex<CFG.STAGES-1)P.stage=this.stageIndex+1;else if(this.lv<CFG.MAX_LVL){P.level=this.lv+1;P.stage=0}else{P.level=CFG.MAX_LVL+1;P.stage=0}
    saveP();cloudSave();showComplete(this.lv,this.stageIndex,reward,bonuses);refreshDash();
  }
  lose(){this.state='idle';bgm.stop();cancelAnimationFrame(this.raf);this.cleanInputs();sfx.play('fail');showFail('Your aircraft was destroyed')}
}

/* ===== EVENT BINDINGS ===== */
function bind(){
  $('btn-login-email').onclick=()=>{const e=$('login-email').value.trim(),p=$('login-pass').value;if(!e||!p)return toast('Fill all fields','var(--danger)');doLogin(e,p)};
  $('btn-login-google').onclick=doGoogle;
  $('btn-show-register').onclick=()=>{$('login-card').classList.add('hidden');$('register-card').classList.remove('hidden');$('register-card').style.display='flex'};
  $('btn-show-login').onclick=()=>{$('register-card').classList.add('hidden');$('register-card').style.display='none';$('login-card').classList.remove('hidden')};
  $('btn-register').onclick=()=>{const n=$('reg-name').value.trim(),e=$('reg-email').value.trim(),p=$('reg-pass').value;if(!n||!e||!p)return toast('Fill all fields','var(--danger)');if(p.length<6)return toast('Min 6 characters','var(--danger)');doReg(e,p,n)};

  $('btn-continue').onclick=()=>{if(P.level<=CFG.MAX_LVL&&!(P.level===CFG.MAX_LVL&&P.stage>=CFG.STAGES))showPrestage(P.level,P.stage);else toast('All missions complete!','var(--gold)')};
  $('btn-levels').onclick=()=>{renderLevels();showScr('level-select-screen')};
  $('btn-hangar').onclick=()=>{renderHangar();showScr('aircraft-screen');setTimeout(()=>document.getElementById('aircraft-list')?.scrollTo({top:0}),200)};
  $('btn-profile').onclick=()=>{renderProfProg();showScr('profile-screen')};
  $('btn-logout').onclick=doLogout;
  $('btn-settings').onclick=()=>showScr('settings-screen');

  $('btn-levels-back').onclick=()=>showScr('dashboard-screen');
  $('btn-hangar-back').onclick=()=>showScr('dashboard-screen');
  $('btn-open-upgrades').onclick=()=>document.getElementById('upgrade-panel')?.scrollIntoView({behavior:'smooth',block:'start'});
  $('btn-prestage-back').onclick=()=>{renderLevels();showScr('level-select-screen')};
  $('btn-profile-back').onclick=()=>showScr('dashboard-screen');
  $('btn-settings-back').onclick=()=>showScr('dashboard-screen');

  $('btn-start-stage').onclick=()=>{sfx.init();showScr('game-screen');game=new Game($('game-canvas'));game.init(pLvl,pStg);bgm.play();setTimeout(()=>{if(game?.state==='playing')game.rs()},220);$('hud-cash').textContent=P.cash.toLocaleString()};
  $('btn-pause').onclick=()=>{if(game)game.pause()};
  $('btn-resume').onclick=()=>{if(game)game.resume()};
  $('btn-quit-stage').onclick=()=>{if(game)game.quit()};

  $('btn-next-stage').onclick=()=>{let nl=pLvl,ns=pStg+1;if(ns>=CFG.STAGES){nl++;ns=0}showPrestage(nl,ns)};
  $('btn-complete-levels').onclick=()=>{renderLevels();showScr('level-select-screen')};
  $('btn-retry').onclick=()=>{sfx.init();showScr('game-screen');game=new Game($('game-canvas'));game.init(pLvl,pStg);bgm.play();setTimeout(()=>{if(game?.state==='playing')game.rs()},220);$('hud-cash').textContent=P.cash.toLocaleString()};
  $('btn-fail-levels').onclick=()=>{renderLevels();showScr('level-select-screen')};

  $('btn-sfx-toggle').onclick=()=>{sfx.on=!sfx.on;saveAudioPrefs();syncAudioToggles()};
  $('btn-music-toggle').onclick=()=>{bgm.on=!bgm.on;if(bgm.on&&game?.state==='playing')bgm.play();else bgm.stop();saveAudioPrefs();syncAudioToggles()};
  $('btn-vib-toggle').onclick=function(){this.dataset.on=String(this.dataset.on!=='true')};
  $('btn-reset-data').onclick=()=>{if(confirm('Reset all progress? Cannot be undone.')){P=defP();saveP();doLogout()}};

  window.addEventListener('resize',()=>{if(starsBg)starsBg.rs();if(game&&game.state==='playing')game.rs()});
}

/* ===== BOOTSTRAP ===== */
let starsBg;
document.addEventListener('DOMContentLoaded',()=>{
  starsBg=new StarsBG($('starfield-bg'));
  let lt=performance.now();
  (function a(t){starsBg.up(Math.min((t-lt)/1000,.05));lt=t;requestAnimationFrame(a)})(lt);
  bind();
  loadAudioPrefs();syncAudioToggles();
  if(P.email){refreshDash();landingTarget='dashboard-screen'}
  const loaderCanvas=$('loader-ship');if(loaderCanvas)drawShip(loaderCanvas.getContext('2d'),90,90,2,SHIPS[0].color,SHIPS[0].accent,0);
  $('btn-skip-intro').onclick=finishLandingIntro;
  const loaderStart=performance.now();
  (function loaderTick(now){
    if(curScr!=='loading-screen')return;
    const pct=Math.min(100,Math.floor((now-loaderStart)/2700*100));$('loader-percent').textContent=String(pct).padStart(2,'0')+'%';
    $('loader-status-text').textContent=pct<32?'CALIBRATING FLIGHT SYSTEMS':pct<68?'SCANNING OUTER RIM':'WEAPONS ONLINE · PILOT LINK READY';
    if(pct<100)requestAnimationFrame(loaderTick);
  })(loaderStart);
  introTimer=setTimeout(finishLandingIntro,2900);
  if(FB_CONFIG.apiKey)loadFirebase().then(()=>{if(fbReady){
    fbAuth.onAuthStateChanged(async u=>{if(u){const c=await cloudLoad();if(c){Object.assign(P,c);saveP();refreshDash()}}});
    fbAuth.getRedirectResult().then(async r=>{if(r.user)await authOK(r.user,r.user.displayName)}).catch(()=>{});
  }});
});
