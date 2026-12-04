const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const W=480,H=640,FONT='"Press Start 2P",monospace';
let state='menu',keys={},muted=false,touching=false,touchX=null;
let best=0;try{best=+localStorage.getItem('astro_best')||0}catch(e){}
let p,bullets,eBullets,enemies,powers,parts,score,lives,level,kills,spawnT,banner,shake,combo,comboT;
const stars=Array.from({length:90},()=>({x:Math.random()*W,y:Math.random()*H,s:Math.random()*2+.5}));

// ---------- som ----------
let ac=null;
function beep(f,d,type,vol){
  if(muted)return;
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    const o=ac.createOscillator(),g=ac.createGain();
    o.type=type||'square';o.frequency.value=f;g.gain.value=vol||.05;
    o.connect(g);g.connect(ac.destination);
    o.frequency.exponentialRampToValueAtTime(Math.max(40,f*.4),ac.currentTime+d);
    g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);
    o.start();o.stop(ac.currentTime+d);
  }catch(e){}
}

function reset(){
  p={x:W/2,y:H-60,w:34,h:30,cd:0,shield:0,triple:0,inv:0};
  bullets=[];eBullets=[];enemies=[];powers=[];parts=[];
  score=0;lives=3;level=1;kills=0;spawnT=40;shake=0;combo=0;comboT=0;
  banner={t:110,txt:'NÍVEL 1'};
}
function start(){reset();state='play';beep(520,.25,'triangle',.06)}

const TYPES={
  basic:{w:28,h:24,hp:1,v:1,pts:10,col:'#ff5a4e'},
  zig:{w:28,h:28,hp:1,v:.9,pts:20,col:'#b98cff'},
  shooter:{w:32,h:26,hp:2,v:.6,pts:30,col:'#ffa53a'},
  tank:{w:46,h:36,hp:6,v:.45,pts:60,col:'#4fd18b'}
};
function spawn(){
  const r=Math.random();let t='basic';
  if(level>=2&&r<.35)t='zig';
  if(level>=3&&r<.18)t='shooter';
  if(level>=4&&r>.92)t='tank';
  const d=TYPES[t],x=40+Math.random()*(W-80);
  enemies.push({t,x,base:Math.min(W-80,Math.max(80,x)),y:-30,w:d.w,h:d.h,hp:d.hp,max:d.hp,vy:(1.3+level*.18)*d.v,ph:Math.random()*6,cd:50+Math.random()*80,flash:0});
}
function boom(x,y,col,n){
  for(let i=0;i<n;i++){const a=Math.random()*6.28,s=Math.random()*3.5+.5;
    parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:30+Math.random()*20,col})}
}
const hit=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;

function hurt(){
  if(p.inv>0)return;
  if(p.shield>0){p.shield=0;p.inv=40;beep(300,.2,'sawtooth');return}
  lives--;p.inv=120;shake=14;combo=0;boom(p.x,p.y,'#7fe3ff',30);beep(110,.5,'sawtooth',.08);
  if(lives<=0){state='over';if(score>best){best=score;try{localStorage.setItem('astro_best',best)}catch(e){}}}
}

function update(dt){
  for(const s of stars){s.y+=s.s*dt*(state==='play'?1.4:.6);if(s.y>H){s.y=0;s.x=Math.random()*W}}
  if(state!=='play')return;
  // jogador
  const sp=5.2*dt;
  if(keys.ArrowLeft||keys.a)p.x-=sp;
  if(keys.ArrowRight||keys.d)p.x+=sp;
  if(touchX!==null)p.x+=Math.max(-sp,Math.min(sp,touchX-p.x));
  p.x=Math.max(p.w/2,Math.min(W-p.w/2,p.x));
  p.cd-=dt;p.shield=Math.max(0,p.shield-dt);p.triple=Math.max(0,p.triple-dt);p.inv=Math.max(0,p.inv-dt);
  if((keys[' ']||touching)&&p.cd<=0){
    const v=[0];if(p.triple>0)v.push(-2.2,2.2);
    for(const vx of v)bullets.push({x:p.x,y:p.y-18,w:4,h:12,vx,vy:-10});
    p.cd=p.triple>0?11:9;beep(900,.06,'square',.02);
  }
  // spawn
  spawnT-=dt;
  if(spawnT<=0){spawn();spawnT=Math.max(18,62-level*5)+Math.random()*20}
  // tiros
  for(const b of bullets){b.x+=b.vx*dt;b.y+=b.vy*dt}
  bullets=bullets.filter(b=>b.y>-20&&b.x>-10&&b.x<W+10);
  for(const b of eBullets){b.x+=b.vx*dt;b.y+=b.vy*dt;if(hit(b,p)){b.dead=1;hurt()}}
  eBullets=eBullets.filter(b=>!b.dead&&b.y<H+20);
  // inimigos
  for(const e of enemies){
    e.y+=e.vy*dt;e.ph+=.05*dt;e.flash=Math.max(0,e.flash-dt);
    if(e.t==='zig')e.x=e.base+Math.sin(e.ph)*70;
    if(e.t==='shooter'||e.t==='tank'){
      e.cd-=dt;
      if(e.cd<=0&&e.y>0&&e.y<H-150){
        const a=Math.atan2(p.y-e.y,p.x-e.x);
        eBullets.push({x:e.x,y:e.y+10,w:8,h:8,vx:Math.cos(a)*3.6,vy:Math.sin(a)*3.6});
        e.cd=e.t==='tank'?70:110;
      }
    }
    for(const b of bullets){
      if(!b.dead&&hit(b,e)){b.dead=1;e.hp--;e.flash=5;boom(b.x,b.y,'#fff3a0',4);
        if(e.hp<=0){
          e.dead=1;combo++;comboT=90;
          const bonus=Math.min(combo,10);
          score+=TYPES[e.t].pts*level+(bonus>1?bonus*5:0);
          kills++;boom(e.x,e.y,TYPES[e.t].col,e.t==='tank'?40:18);beep(180,.18,'square',.05);
          if(Math.random()<(e.t==='tank'?.6:.1)){
            const r=Math.random();
            powers.push({x:e.x,y:e.y,w:22,h:22,k:r<.45?'T':r<.85?'S':'+'});
          }
        }
      }
    }
    if(!e.dead&&hit(e,p)){e.dead=1;boom(e.x,e.y,TYPES[e.t].col,18);hurt()}
    if(!e.dead&&e.y>H+20){e.dead=1;score=Math.max(0,score-15);combo=0}
  }
  bullets=bullets.filter(b=>!b.dead);
  enemies=enemies.filter(e=>!e.dead);
  comboT-=dt;if(comboT<=0)combo=0;
  // power-ups
  for(const u of powers){
    u.y+=1.8*dt;
    if(hit(u,p)){u.dead=1;beep(660,.3,'triangle',.07);
      if(u.k==='T')p.triple=600;
      if(u.k==='S')p.shield=600;
      if(u.k==='+')lives=Math.min(5,lives+1);
    }
  }
  powers=powers.filter(u=>!u.dead&&u.y<H+20);
  // partículas
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.96;q.vy*=.96;q.life-=dt}
  parts=parts.filter(q=>q.life>0);
  // nível
  if(kills>=8+level*4){level++;kills=0;banner={t:110,txt:'NÍVEL '+level};beep(440,.4,'triangle',.07);setTimeout(()=>beep(660,.4,'triangle',.07),150)}
  if(banner.t>0)banner.t-=dt;
  shake=Math.max(0,shake-dt);
}

// ---------- desenho ----------
function ship(x,y,blink){
  if(blink)return;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#ff9a3c';ctx.fillRect(-6,13,4,4+Math.random()*6);ctx.fillRect(2,13,4,4+Math.random()*6);
  ctx.fillStyle='#e8f4f8';
  ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(17,13);ctx.lineTo(6,9);ctx.lineTo(-6,9);ctx.lineTo(-17,13);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3aa7d6';ctx.fillRect(-15,6,6,6);ctx.fillRect(9,6,6,6);
  ctx.fillStyle='#7fe3ff';ctx.beginPath();ctx.ellipse(0,-2,4,7,0,0,6.28);ctx.fill();
  ctx.restore();
}
function enemy(e){
  ctx.save();ctx.translate(e.x,e.y);
  const c=e.flash>0?'#ffffff':TYPES[e.t].col;ctx.fillStyle=c;
  if(e.t==='basic'){
    ctx.beginPath();ctx.moveTo(-14,-12);ctx.lineTo(14,-12);ctx.lineTo(0,12);ctx.closePath();ctx.fill();
    ctx.fillStyle='#1b0c0c';ctx.fillRect(-7,-7,4,4);ctx.fillRect(3,-7,4,4);
  }else if(e.t==='zig'){
    ctx.rotate(e.ph);ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(14,0);ctx.lineTo(0,14);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='#1b0c2a';ctx.fillRect(-4,-4,8,8);
  }else if(e.t==='shooter'){
    ctx.beginPath();ctx.ellipse(0,0,16,10,0,0,6.28);ctx.fill();
    ctx.fillStyle='#ffe0a8';ctx.beginPath();ctx.ellipse(0,-6,8,6,0,3.14,6.28);ctx.fill();
    ctx.fillStyle='#1b120a';ctx.fillRect(-3,6,6,8);
  }else{
    ctx.fillRect(-23,-14,46,26);ctx.fillStyle='#2b7a52';ctx.fillRect(-23,8,46,6);
    ctx.fillStyle='#103322';ctx.fillRect(-14,-6,8,6);ctx.fillRect(6,-6,8,6);ctx.fillRect(-4,12,8,8);
    ctx.fillStyle='#333';ctx.fillRect(-23,-22,46,4);
    ctx.fillStyle='#4fd18b';ctx.fillRect(-23,-22,46*e.hp/e.max,4);
  }
  ctx.restore();
}
function txt(s,x,y,size,col,align){ctx.font=size+'px '+FONT;ctx.fillStyle=col;ctx.textAlign=align||'center';ctx.fillText(s,x,y)}

function draw(){
  ctx.save();
  if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  ctx.fillStyle='#0c1418';ctx.fillRect(-20,-20,W+40,H+40);
  for(const s of stars){ctx.fillStyle=s.s>2?'#ffffff':'#5d7480';ctx.fillRect(s.x,s.y,s.s,s.s)}

  if(state==='menu'){
    ship(W/2,300,false);
    txt('ASTRO',W/2,170,34,'#f2c14e');txt('DEFESA',W/2,215,34,'#f2c14e');
    txt('Defenda a galáxia!',W/2,370,11,'#e8f4f8');
    const l=[['#ff5a4e','Batedor   10'],['#b98cff','Zigue-zague 20'],['#ffa53a','Atirador  30'],['#4fd18b','Tanque    60']];
    l.forEach((r,i)=>{ctx.fillStyle=r[0];ctx.fillRect(140,402+i*24,12,12);txt(r[1],164,413+i*24,10,'#cfe0e6','left')});
    if(Math.floor(Date.now()/500)%2)txt('ENTER PARA JOGAR',W/2,540,13,'#ffffff');
    txt('RECORDE: '+best,W/2,590,10,'#7fe3ff');
    ctx.restore();return;
  }

  for(const u of powers){
    const col={T:'#f2c14e',S:'#7fe3ff','+':'#ff7eb6'}[u.k];
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(u.x,u.y,11+Math.sin(Date.now()/120)*1.5,0,6.28);ctx.fill();
    txt(u.k,u.x,u.y+5,11,'#0c1418');
  }
  ctx.fillStyle='#fff3a0';for(const b of bullets)ctx.fillRect(b.x-2,b.y-6,4,12);
  ctx.fillStyle='#ff4e6a';for(const b of eBullets){ctx.beginPath();ctx.arc(b.x,b.y,4,0,6.28);ctx.fill()}
  enemies.forEach(enemy);
  for(const q of parts){ctx.globalAlpha=Math.max(0,q.life/45);ctx.fillStyle=q.col;ctx.fillRect(q.x-2,q.y-2,4,4)}
  ctx.globalAlpha=1;
  ship(p.x,p.y,p.inv>0&&Math.floor(p.inv/5)%2===0&&state==='play');
  if(p.shield>0){ctx.strokeStyle='rgba(127,227,255,'+(p.shield<120&&Math.floor(p.shield/8)%2?.2:.8)+')';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,26,0,6.28);ctx.stroke()}

  // HUD
  txt(String(score).padStart(6,'0'),12,28,14,'#ffffff','left');
  txt('NV '+level,W/2,28,11,'#f2c14e');
  for(let i=0;i<lives;i++){ctx.fillStyle='#ff7eb6';ctx.save();ctx.translate(W-20-i*22,22);ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(8,6);ctx.lineTo(-8,6);ctx.closePath();ctx.fill();ctx.restore()}
  let yy=50;
  if(p.triple>0){ctx.fillStyle='#f2c14e';ctx.fillRect(12,yy,p.triple/600*80,5);txt('T',100,yy+6,8,'#f2c14e','left');yy+=12}
  if(p.shield>0){ctx.fillStyle='#7fe3ff';ctx.fillRect(12,yy,p.shield/600*80,5);txt('S',100,yy+6,8,'#7fe3ff','left')}
  if(combo>1)txt('COMBO x'+Math.min(combo,10),W-12,56,10,'#ffa53a','right');
  if(banner.t>0&&state==='play'){ctx.globalAlpha=Math.min(1,banner.t/30);txt(banner.txt,W/2,H/2-40,24,'#f2c14e');ctx.globalAlpha=1}

  if(state==='pause'){ctx.fillStyle='rgba(12,20,24,.7)';ctx.fillRect(0,0,W,H);txt('PAUSADO',W/2,H/2,24,'#ffffff');txt('P PARA CONTINUAR',W/2,H/2+40,10,'#cfe0e6')}
  if(state==='over'){
    ctx.fillStyle='rgba(12,20,24,.8)';ctx.fillRect(0,0,W,H);
    txt('FIM DE JOGO',W/2,220,26,'#ff5a4e');
    txt('PONTOS: '+score,W/2,290,14,'#ffffff');
    txt('NÍVEL: '+level,W/2,320,12,'#f2c14e');
    txt(score>=best&&score>0?'NOVO RECORDE!':'RECORDE: '+best,W/2,360,12,'#7fe3ff');
    if(Math.floor(Date.now()/500)%2)txt('ENTER PARA JOGAR DE NOVO',W/2,440,11,'#ffffff');
  }
  ctx.restore();
}

let last=performance.now();
function loop(now){
  const dt=Math.min((now-last)/16.67,3);last=now;
  update(dt);draw();requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function togglePause(){if(state==='play')state='pause';else if(state==='pause')state='play'}
addEventListener('keydown',e=>{
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if([' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
  keys[k]=true;
  if(k==='Enter'&&(state==='menu'||state==='over'))start();
  if(k==='p')togglePause();
  if(k==='m')muted=!muted;
});
addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=false});
addEventListener('blur',()=>{keys={};if(state==='play')state='pause'});

function tx(ev){const r=cv.getBoundingClientRect();return (ev.touches[0].clientX-r.left)/r.width*W}
cv.addEventListener('touchstart',ev=>{ev.preventDefault();if(state==='menu'||state==='over'){start();return}touching=true;touchX=tx(ev)},{passive:false});
cv.addEventListener('touchmove',ev=>{ev.preventDefault();touchX=tx(ev)},{passive:false});
cv.addEventListener('touchend',()=>{touching=false;touchX=null});
document.getElementById('bStart').addEventListener('click',e=>{e.target.blur();start()});
document.getElementById('bPause').addEventListener('click',e=>{e.target.blur();togglePause()});
