'use strict';
const $=s=>document.querySelector(s),main=$('main'),v=$('video'),canvas=$('#still'),live=$('#flight');
const ctx=canvas.getContext('2d',{alpha:false}),FPS=60,last=3359;
const limit=n=>Math.max(0,Math.min(last,n));
const frames=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tour=$('#tour');
let travel=1;
function measure(){travel=Math.max(1,tour.offsetHeight-main.offsetHeight)}
const range=()=>travel;
measure();
let current=0,target=0,displayed=-1,tick=0,lastY=0,stamp=0,playing=false,dir=1,settle=0;
history.scrollRestoration='manual';
function ease(x,a,b){
  const r=Math.min(1,Math.max(0,(x-a)/(b-a)));return r*r*(3-2*r);
}
// Keep important details inside both laptop and portrait crops.
function frameView(i){
  const aspect=innerWidth/innerHeight;
  const x=50+14*ease(i,1770,1930)-14*ease(i,1980,2110)+14*ease(i,2430,2670)-14*ease(i,2820,2900)+17*ease(i,3260,3340);
  const y=50-50*ease(i,865,988)+50*ease(i,1028,1150)-46*ease(i,1450,1510)+46*ease(i,1540,1610)
    -50*ease(i,1650,1730)+50*ease(i,2090,2180)-50*ease(i,2490,2630)+50*ease(i,2840,2920)-43*ease(i,3290,3350);
  main.style.setProperty('--x',x+'%');main.style.setProperty('--y',y+'%');
  const title=aspect<.8&&i<275;
  const board=ease(i,347,390)*(1-ease(i,474,556));
  const arrival=ease(i,854,961)*(1-ease(i,1030,1110));
  const portrait=useCamera()&&aspect<1.20&&!film;
  const aquarium=(portrait?ease(i,2923,2949):ease(i,2850,2925))*(1-ease(i,3240,3300));
  // Extend the projected deck vertically on phones. Bring the framing back
  // to the shared aquarium perspective before the koi leaves the mosaic.
  portraitScale=portrait?1+(Math.max(1,1.44/aspect)-1)*ease(i,2868,2910)*(1-aquarium)*(1-ease(i,2949,2950)):1;
  const room=ease(i,3090,3150)*(1-ease(i,3240,3300));
  const framing=Math.max(board,arrival,aquarium,room);
  const reframe=aspect<1.32&&framing>0;
  main.classList.toggle('establish',reframe);
  if(reframe){
    const full=16/9/aspect,half=50/full;
    const close=board>0?1.13:aquarium>0?1.61-.44*ease(i,3055,3150):1.29;
    main.style.setProperty('--fit',full+(Math.min(full,close)-full)*framing);
    main.style.setProperty('--feather',half+'%');
    main.style.setProperty('--solid',half*(1-(aquarium>0?.27:board>0?.23:.055)*framing)+'%');
    main.style.setProperty('--ambience',room>0?'url(media/room.webp)':aquarium>0?'url(media/tank.webp)':board>0?'url(scrub/0447.webp)':'url(scrub/0993.webp)');
    main.style.setProperty('--y','50%');
  }
  main.classList.toggle('title',title);
  if(title){
    const full=16/9/aspect, half=100/full*.5;
    const u=ease(i,245,275),dark=ease(i,105,159);
    main.style.setProperty('--fit',2.07+(full-2.07)*u);
    main.style.setProperty('--feather',half+'%');
    main.style.setProperty('--solid',half*(.69+.31*u)+'%');
    main.style.setProperty('--glow','rgb('+[52-40*dark,117-91*dark,168-121*dark].join(',')+')');
    main.style.setProperty('--shade','rgb('+[16-14*dark,41-36*dark,73-61*dark].join(',')+')');
  }
}
// Keep one native scroll document. The sticky stage releases only after the skyline resolves.
const startFrame=215;
const stops=[[startFrame,0],[500,.084],[1380,.349],[2340,.592],[2820,.749],[2960,.811],[3085,.864],[3205,.922],[last,1]];
function mapRange(value,from,to){
  const n=stops.findIndex(pair=>pair[from]>=value);
  if(n===-1)return stops.at(-1)[to];
  if(n===0)return stops[0][to];
  const a=stops[n-1],b=stops[n];
  return a[to]+(value-a[from])*(b[to]-a[to])/(b[from]-a[from]);
}
function follow(n){
  const y=Math.round(mapRange(n,0,1)*travel);
  if(y!==lastY||scrollY!==y){scrollTo(0,y);lastY=scrollY}
  if(main.style.transform||document.body.classList.contains('reading'))pageState();
}
const chapters={home:startFrame,billboard:430,avenue:716,lobby:1365,lift:1380,lounge:1980,bar:2339,pool:2340,water:2819,dive:2820,overhead:2916,koi:2941,tank:3064,suite:3181,balcony:last};
const cap=$('.caption'),header=$('header'),menu=$('nav'),modal=$('dialog');
const cards=[
  [0,251,'Hotel Vesper','New York','Enter the hotel','play','home',''],
  [623,799,'Midtown Manhattan','The city<br><em>lights up.</em>','Arrive at Vesper','play','avenue','Follow the yellow cabs to our door.'],
  [1240,1425,'The lobby','An evening<br><em>begins.</em>','Take the lift','play','lobby','Follow the light from the marble floor to the rooftop.'],
  [2180,2356,'Sky Lounge','One more<br><em>round.</em>','Visit the pool','play','bar','A seat at the brass bar, with Manhattan stretching out beyond it.'],
  [2635,2823,'Rooftop infinity pool','A midnight<br><em>swim.</em>','Follow the koi','play','water','Watch the Chrysler Building shimmer across the water.'],
  [3150,3238,'Corner King Suite','Room to<br><em>unwind.</em>','Step outside','play','suite',''],
  [3343,3360,'Hotel Vesper  ·  New York','Manhattan,<br><em>after dark.</em>','Discover the hotel','hotel','balcony','A private balcony above Midtown. The whole city at your feet.']
];
let info=null,action='',camera,loading=false,liveFrom=2620,ambient=0,lastPose=-1,requested=-1;
let idleTimer,film=false,lastRender=-1;
const flightTextures=['pool','roof','fish','room','tank','balcony'];
const warmTextures=new Map();
function caption(){
  const opening=current<501;
  document.body.classList.toggle('opening',opening);
  const inert=opening||document.body.classList.contains('clean');
  if(header.inert!==inert)header.inert=inert;
  if(opening&&menu.classList.contains('open'))nav(false);
  const next=cards.find(([a,b])=>current>=a&&current<=b);
  const show=!!next&&(!playing||next[6]!=='home')&&Math.abs(current-target)<100;
  cap.classList.toggle('in-motion',playing&&next?.[6]!=='balcony');
  if(show&&info!==next){
    info=next;action=next[5];
    cap.classList.toggle('intro',next[6]==='home');
    cap.classList.toggle('room',next[6]==='suite');
    $('.caption small').textContent=next[2];
    $('h1').innerHTML=next[3].split('<br>').map(line=>'<span class="line"><span>'+line+'</span></span>').join('');
    $('.caption p').textContent=next[7];
    $('.action span').textContent=next[4];
  }
  if(show&&!reduced.matches){
    const u=(current-next[0])/(next[1]-next[0]);
    cap.style.setProperty('--drift',((.5-u)*(next[6]==='home'?0:24)).toFixed(2)+'px');
  }
  if(cap.inert===show){cap.classList.toggle('show',show);cap.inert=!show}
  document.body.classList.toggle('arrived',current>=3330||scrollY>range());
}
function pageState(){
  const delta=scrollY-range();
  document.body.classList.toggle('reading',delta>innerHeight*.55);
  if(delta>0&&document.body.classList.contains('clean'))clean();
  // Only the skyline recedes. The page and the scrollbar stay under native control.
  main.style.transform=delta>0&&!reduced.matches?'translate3d(0,'+Math.min(delta,innerHeight)*.28+'px,0)':'';
}
function script(src){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');tag.onload=resolve;tag.onerror=reject;tag.src=src;
    document.head.append(tag);
  });
}
async function prepare(){
  if(loading||reduced.matches||document.hidden)return;
  loading=true;
  try{
    let textures;
    if(touchViewport.matches){
      // Ask for any remaining textures after the forward clip has a head start.
      textures=await Promise.all(flightTextures.map(warmTexture));
    }
    window.photos=Object.fromEntries(flightTextures.map((key,index)=>[key,textures?.[index]||flightTexture(key)]));
    await Promise.all([script('water.js'),script('flight.bundle.js')]);
    const render=await createFlight(live);delete window.photos;
    warmTextures.clear();
    for(const t of [0,4,9]){
      await new Promise(requestAnimationFrame);render(t,t);
    }
    camera=render;
    lastPose=-1;wake();
  }catch(err){
    delete window.photos;
    warmTextures.clear();
    camera=null;
    console.warn('Using the rendered frames.',err.message);
  }
}
function flightTexture(key){return 'media/'+key+'.webp'}
function warmTexture(key){
  if(!warmTextures.has(key)){
    const img=new Image();
    img.fetchPriority='low';
    img.src=flightTexture(key);
    // Three.js can retry the URL if the speculative request fails.
    warmTextures.set(key,img.decode().then(()=>img,()=>null));
  }
  return warmTextures.get(key);
}
live.addEventListener('webglcontextlost',e=>{e.preventDefault();camera=null;requested=-1;wake()});
const stills=new Set([215, 430, 716, 1000, 1365, 1380, 1980, 1990, 2339, 2340, 2819, 2820, 2916, 2941, 3011, 3064, 3181, 3359]);
function path(i,kind){
  const name=String(i).padStart(4,'0');
  return kind==='frames'&&stills.has(i)?'frames/'+name+'.jpg':'scrub/'+name+'.webp';
}
function view(node){
  if(node.hidden){
    segments.hide(node);
    canvas.hidden=node!==canvas;v.hidden=node!==v;live.hidden=node!==live;
    node.hidden=false;
  }
}
function paint(i,img,high=false){
  if(playing||requested<0||(!high&&displayed===i))return;
  if(Math.abs(requested-i)>Math.abs(requested-displayed)&&!canvas.hidden)return;
  ctx.drawImage(img,0,0,1920,1080);displayed=i;view(canvas);
}
function load(i){
  if(i<0||i>last||frames.has(i))return;
  const img=new Image();img.decoding='async';frames.set(i,img);
  img.src=path(i,'scrub');
  img.decode().then(()=>{
    if(frames.get(i)!==img)return;
    img.ready=true;
    if(requested===i||(Math.abs(requested-i)<Math.abs(requested-displayed)&&Math.abs(requested-i)<5))paint(i,img);
  }).catch(()=>frames.delete(i));
}
function preview(i,stride){
  if(!leg&&current===target&&scenic.includes(i)){
    if(requested===i&&settle)return;
    clearTimeout(settle);requested=i;settle=-1;
    const shot=new Image();shot.decoding='async';shot.src=path(i,'frames');
    shot.decode().then(()=>{
      if(requested===i&&!playing&&!leg)paint(i,shot,true);
    }).catch(()=>{if(requested===i)load(i)});
    return;
  }
  // Interpolate cached adjacent exposures for small trackpad movements.
  // Leave large changes sharp and always resolve to a full-size still.
  const low=Math.floor(current),a=frames.get(low),b=frames.get(low+1);
  if(stride>0&&stride<1&&current!==target&&a?.ready&&b?.ready){
    ctx.drawImage(a,0,0,1920,1080);ctx.globalAlpha=current-low;
    ctx.drawImage(b,0,0,1920,1080);ctx.globalAlpha=1;
    displayed=i;view(canvas);
  }
  if(i===requested&&(current!==target||settle))return;
  requested=i;
  const img=frames.get(i);
  if(img?.ready)paint(i,img);else load(i);
  for(const n of frames.keys())if(Math.abs(n-i)>17)frames.delete(n);
  const step=Math.min(5,Math.max(1,Math.round(stride)));
  for(let j=1;j<=3;j++)load(i+dir*j*step);
  if(step<3){load(i+dir);load(i-dir);load(i+dir*4)}
  clearTimeout(settle);settle=0;
  if(current!==target)return;
  settle=setTimeout(async()=>{
    if(requested!==i||playing)return;
    const high=new Image();high.src=path(i,'frames');
    try{await high.decode()}catch{return}
    if(requested===i)paint(i,high,true);
  },90);
}
function useCamera(){return camera&&!reduced.matches&&current>=liveFrom}
// A gesture travels one complete shot. A second gesture can queue one
// neighbour. Native scrolling resumes at the end of the pinned stage.
const scenic=[215,430,716,1000,1365,1990,2339,2819,2916,3011,3064,3181,last];
let leg=null,pending=0,wheelAt=-Infinity,carry=0,nativeTimer;
function nearest(n){return scenic.reduce((a,b)=>Math.abs(b-n)<Math.abs(a-n)?b:a)}
function neighbour(n,d){
  return (d>0?scenic.find(f=>f>n+.1):scenic.findLast(f=>f<n-.1))??(d>0?last:startFrame);
}
function glide(to){
  const distance=Math.abs(to-current);
  pause();target=to;
  if(reduced.matches||distance<.15){seek(to);return}
  dir=Math.sign(to-current);
  const duration=620+distance*5.7;
  leg={from:current,to,elapsed:0,duration};
  segments.start(leg);
  stamp=performance.now();wake();
}
function advance(d){
  if(leg&&d===Math.sign(leg.to-leg.from)){pending=d;return}
  glide(neighbour(current,d));
}
function advanceFrame(dt){
  const move=leg;
  if(move.clip?.node.hidden&&Math.min(move.from,move.to)>=2819&&camera){
    segments.stop();
    move.clip=null;
  }
  let u;
  if(move.clip){
    u=segments.progress(move);
    if(u===null)return;
  }else{
    move.elapsed+=Math.min(dt,34);
    u=Math.min(1,move.elapsed/move.duration);
    const r=.17,k=Math.min(u,1-u);
    const ramp=(k<r?k*k/(2*r):k-r/2)/(1-r);
    current=move.from+(move.to-move.from)*(u<.5?ramp:1-ramp);
  }
  if(!touchViewport.matches)follow(current);
  if(u>=1){
    segments.stop();
    const queued=pending;
    leg=null;current=target=move.to;pending=0;
    follow(current);
    const textureIndex=scenic.indexOf(current)-1;
    if(touchViewport.matches&&current>move.from&&!loading&&!reduced.matches
      &&!navigator.connection?.saveData&&textureIndex>=0&&textureIndex<flightTextures.length){
      warmTexture(flightTextures[textureIndex]);
    }
    if(current===2819)segments.warmPoolFallback();
    if(queued&&neighbour(current,queued)!==current)advance(queued);
  }
}
function canGuide(d){
  return !modal.open&&!reduced.matches&&scrollY<=range()+1&&
    (leg||playing||(d>0?current<last-.1:current>startFrame+.1));
}
addEventListener('wheel',e=>{
  const d=Math.sign(e.deltaY);
  if(!d||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!canGuide(d))return;
  e.preventDefault();
  const now=performance.now(), gap=now-wheelAt;
  wheelAt=now;
  if(gap>155||Math.sign(carry)!==d||(!leg&&Math.abs(e.deltaY)>=4))carry=0;
  const previous=Math.abs(carry);
  carry+=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?innerHeight:1);
  if(previous<7&&Math.abs(carry)>=7)advance(d);
},{passive:false});
const touchViewport=matchMedia('(pointer: coarse)');
let finger=null,claimed=false;
addEventListener('touchstart',e=>{
  claimed=false;
  finger=e.touches.length===1?e.touches[0].clientY:null;
},{passive:true});
addEventListener('touchmove',e=>{
  if(e.touches.length!==1||modal.open)return;
  if(claimed){if(e.cancelable)e.preventDefault();return}
  if(finger===null)return;
  const dy=finger-e.touches[0].clientY;
  if(!canGuide(Math.sign(dy)))return;
  if(e.cancelable)e.preventDefault();
  if(Math.abs(dy)>=12){claimed=true;advance(Math.sign(dy))}
},{passive:false});

function pause(){
  segments.stop();
  leg=null;pending=0;clearTimeout(nativeTimer);
  velocity=0;
  playing=film=false;v.pause();requested=-1;displayed=-1;lastPose=-1;
}
function seek(i){
  pause();dir=i<current?-1:1;current=target=Math.max(startFrame,limit(i));follow(current);wake();
}
async function play(){
  if(playing||leg){glide(nearest(current));return}
  if(current>=last-.01){navigate('#hotel');return}
  // Browsers may center a focused control before its scroll event arrives.
  // Start the film from the visible composition, even with a pending focus scroll.
  clearTimeout(nativeTimer);follow(current);
  playing=true;requested=-1;film=!useCamera();
  if(film){
    v.currentTime=current/FPS;
    try{await v.play()}catch{if(playing&&film)seek(current);return}
  }
  stamp=performance.now();wake();
}
let velocity=0,portraitScale=1;
function wake(){if(!tick&&!document.hidden)tick=requestAnimationFrame(draw)}
function draw(now){
  tick=0;
  const dt=Math.min(48,Math.max(0,now-stamp));stamp=now;
  const before=current;
  if(leg){ advanceFrame(dt) }else if(playing){
    if(film){
      if(!v.seeking&&v.readyState>=2){current=limit(v.currentTime*FPS);view(v)}
      if(useCamera()){film=false;v.pause()}
    }else current=limit(current+dt*.06);
    target=current;
    if(!touchViewport.matches||current>=last)follow(current);
    if(current>=last)pause();
  }else{
    const diff=target-current;
    if(diff!==0)dir=Math.sign(diff);
    // Exact critically damped spring, independent of the display refresh rate.
    // Clear residual momentum when the user reverses direction.
    if(velocity*diff<0)velocity=0;
    const omega=.019, decay=Math.exp(-omega*dt), slope=velocity-omega*diff;
    const remaining=(diff-slope*dt)*decay;
    velocity=(velocity-omega*slope*dt)*decay;
    if(reduced.matches||Math.abs(remaining)<.016||remaining*diff<=0){
      current=target;velocity=0;
    }else current=target-remaining;
  }
  const visible=scrollY<travel+innerHeight*.80;
  const flightReady=touchViewport.matches
    ? current>=1990&&!film&&segments.canPrepareFlight()
    : current>=1990;
  if(visible&&flightReady&&!loading)prepare();
  const moved=before!==current||lastPose!==current;
  if(moved){frameView(current);lastPose=current}
  if(useCamera()&&!film&&!leg?.clip&&visible){
    requested=-1;
    const t=(current-2820)/60;
    const resting=!playing&&current===target&&before===current&&!live.hidden;
    if(resting)ambient+=dt*.001;
    if(!resting||now-lastRender>=(t<=1.85?15:31)){
      camera(t,t+ambient,portraitScale);view(live);lastRender=now;
    }
  }else if(!playing&&!leg?.clip&&visible)preview(Math.round(current),Math.abs(current-before));
  if(moved||!useCamera()||!visible||playing||!info)caption();
  if(leg||playing||target!==current||(useCamera()&&visible&&!modal.open))wake();
}
modal.addEventListener('close',wake);
v.onended=()=>{if(film)seek(last)};
main.addEventListener('click',e=>{if(!e.target.closest('.caption'))play()});
main.addEventListener('pointermove',()=>{
  clearTimeout(idleTimer);main.classList.remove('idle');
  idleTimer=setTimeout(()=>main.classList.toggle('idle',playing),1400);
});
addEventListener('scroll',()=>{
  if(Math.abs(scrollY-lastY)<.5||modal.open)return;
  if(playing||leg)pause();
  lastY=scrollY;
  const y=scrollY/range();
  target=limit(mapRange(y,1,0));
  clearTimeout(nativeTimer);
  if(y>=1)current=last;
  else if(!reduced.matches)nativeTimer=setTimeout(()=>glide(nearest(target)),110);
  pageState();wake();
},{passive:true});
addEventListener('resize',()=>{
  measure();
  frameView(current);
  if(!document.body.classList.contains('reading')&&scrollY<range())follow(current);
  pageState();wake();
});
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({navigationUI:'hide'});
  }catch{$('.expand').hidden=true}
}
function clean(){
  const hidden=document.body.classList.toggle('clean');
  header.inert=hidden;cap.hidden=hidden;
}
function nav(open){
  menu.classList.toggle('open',open);$('.menu').setAttribute('aria-expanded',String(open));
}
$('.menu').onclick=()=>nav(!menu.classList.contains('open'));
$('.expand').onclick=fullscreen;
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||modal.open)return;
  if(e.code==='Escape'){nav(false);if(document.body.classList.contains('clean'))clean()}
  if(scrollY>range()&&!['KeyF','KeyH'].includes(e.code))return;
  if(e.code==='Space'&&!e.target.closest('a,button,summary')){e.preventDefault();if(!e.repeat)play()}
  if(e.code==='KeyF'&&!e.repeat)fullscreen();
  if(e.code==='KeyH'&&!e.repeat)clean();
  if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key)){
    const d=['ArrowRight','ArrowDown','PageDown'].includes(e.key)?1:-1;
    if(canGuide(d)){e.preventDefault();if(!e.repeat)advance(d)}
  }
  if(e.key==='End'||e.key==='Home'){e.preventDefault();seek(e.key==='Home'?0:last)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(playing)pause()}else wake()});
reduced.addEventListener('change',()=>{pause();wake()});
const rooms=[
  ['Corner King Suite','A freestanding bath beside the window, a planted aquarium and a private balcony for two.','72 m²  ·  1 king bed  ·  2 guests','Separate soaking tub and rain shower','Private terrace facing the Chrysler Building','Plan your stay','media/room.webp'],
  ['Skyline King','Wake up to two walls of glass. A velvet reading chair looks out over the towers of Midtown.','42 m²  ·  1 king bed  ·  2 guests','Walk-in rain shower and heated floor','Corner windows and a reading nook','Plan your stay','media/suite.webp'],
  ['Midtown Twin','Two queen beds, separate reading lights and space for everyone to settle in after a day in the city.','48 m²  ·  2 queen beds  ·  4 guests','Double vanity and walk-in shower','Window desk and connecting rooms on request','Plan your stay','media/twin.webp']
];
let roomIndex=0;
const spaces={
  rooms:rooms[0],
  dining:['Sky Lounge','Take a seat at the curved brass bar or settle into a crimson velvet booth overlooking Midtown.','Breakfast from 7 to 11 am','Dinner and small plates from 6 to 11 pm','Cocktails until 1 am  ·  Evening attire','Visit the lounge'],
  rooftop:['Infinity Pool','Follow the glass-tile koi across the pool floor or linger in the shade of the red maple.','Daily from 7 am to 11 pm  ·  Hotel guests','Towels and sun loungers included','Private cabanas by reservation','Visit the pool']
};
const spaceNames=Object.keys(spaces);
function selectSpace(name){
  const entry=spaces[name],slot=spaceNames.indexOf(name);
  $('.paging').hidden=$('.room-list').hidden=slot!==0;
  $('.paging span').textContent='0'+(roomIndex+1)+' / 03';
  const shot=$('figure img');
  if(shot.getAttribute('src')!==rooms[roomIndex][6]){
    shot.src=rooms[roomIndex][6];shot.alt=rooms[roomIndex][0]+' overlooking Midtown';
    if(!reduced.matches)shot.animate([{opacity:.35,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:610});
  }
  document.querySelectorAll('[data-room]').forEach((el,i)=>el.setAttribute('aria-pressed',i===roomIndex));
  document.querySelectorAll('[data-space]').forEach((btn,index)=>btn.setAttribute('aria-pressed',String(index===slot)));
  document.querySelectorAll('figure img').forEach((img,index)=>img.hidden=index!==slot);
  $('.featurecopy small').textContent=['Stay','Eat & drink','Swim'][slot];
  $('.featurecopy h2').textContent=entry[0];
  $('.featurecopy p').textContent=entry[1];
  $('.featurecopy ul').replaceChildren(...entry.slice(2,5).map(s=>{const li=document.createElement('li');li.textContent=s;return li}));
  $('.discover').textContent=entry[5];
  $('.discover').onclick=()=>slot===0?panel('form'):navigate(slot===1?'#bar':'#water');
}
function detailsPage(name,smooth){
  if(playing||leg)pause();
  if(current!==last)seek(last);
  const hotel=name==='hotel';
  if(spaceNames.includes(name))selectSpace(name);
  const block=$(hotel?'#hotel':['amenities','location'].includes(name)?'#'+name:'#collection');
  const top=scrollY+block.getBoundingClientRect().top-header.offsetHeight+2;
  scrollTo({top,behavior:smooth&&!reduced.matches?'smooth':'instant'});
  if(smooth)block.focus({preventScroll:true});
}
function go(hash,smooth=false){
  const name=hash.slice(1);
  nav(false);
  if(name==='hotel'||name==='amenities'||name==='location'||spaceNames.includes(name))return detailsPage(name,smooth);
  const i=Object.hasOwn(chapters,name)?chapters[name]:0;
  document.activeElement?.blur();seek(reduced.matches&&!name?last:i);
}
function navigate(hash){
  history.replaceState(null,'',location.pathname+hash);go(hash,true);
}
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();navigate(a.hash);a.blur();
});
document.querySelectorAll('[data-space]').forEach(btn=>btn.onclick=()=>{
  selectSpace(btn.dataset.space);history.replaceState(null,'',location.pathname+'#'+btn.dataset.space);
});
addEventListener('hashchange',()=>go(location.hash));
$('.action').onclick=e=>{e.stopPropagation();e.currentTarget.blur();if(action==='hotel')navigate('#hotel');else play()};
selectSpace('rooms');
if(!document.fullscreenEnabled)$('.expand').hidden=true;
const first=Object.hasOwn(chapters,location.hash.slice(1))?chapters[location.hash.slice(1)]:(location.hash||reduced.matches?last:startFrame);
if(first!==last||location.hash==='#balcony')v.poster=path(first,'frames');
frameView(first);go(location.hash);

// The short intro ends on the exact plate that starts scroll navigation.
// Progress accounts for the intro and the decoded frames needed at handoff.
function welcome(){
  const cover=$('#arrival'),intro=document.createElement('video');
  let done=false,scheduled=0,ready=0;
  function finish(){
    if(done)return;
    done=true;cancelAnimationFrame(scheduled);
    document.body.classList.remove('loading');
    intro.pause();
    cover.addEventListener('transitionend',()=>cover.remove(),{once:true});
    setTimeout(()=>cover.remove(),900);
  }
  if(location.hash||reduced.matches){
    finish();cover.remove();
    if(!reduced.matches&&current===startFrame)segments.warmFrom(current);
    return;
  }
  intro.muted=true;intro.playsInline=true;intro.setAttribute('aria-hidden','true');
  intro.src='assets/arrival.mp4';intro.poster=path(0,'scrub');cover.prepend(intro);
  intro.addEventListener('canplaythrough',()=>segments.warmFrom(current),{once:true});
  intro.addEventListener('ended',()=>segments.warmFrom(current),{once:true});
  const prep=[startFrame];
  for(const i of prep){
    const frame=new Image();frame.src=path(i,i===startFrame?'frames':'scrub');
    frame.decode().then(()=>{ready++}).catch(()=>{ready++});
  }
  function meter(){
    if(done)return;
    const portion=intro.ended?1:Math.min(.99,intro.currentTime/(intro.duration||2.25));
    const progress=Math.floor(100*portion*(.78+.22*ready/prep.length));
    cover.style.setProperty('--amount',progress+'%');
    $('output').textContent=progress+'%';
    if(progress>=100){setTimeout(finish,120);return}
    scheduled=requestAnimationFrame(meter);
  }
  for(const type of ['wheel','touchstart','keydown','pointerdown','scroll'])window.addEventListener(type,finish,{once:true,passive:true});
  intro.play().catch(finish);meter();setTimeout(finish,6000);
}
welcome();


