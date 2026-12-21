'use strict';
// A single room per reservation. Calendar keys represent hotel-local dates.
// Arithmetic uses integer cents and UTC day numbers to avoid DST drift.
const DAY=86400000, storeKey='vesper.demo.stays.v1';
const baseRates=[645,335,425],capacity=[2,2,4];
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const today=()=>Date.parse(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date()))/DAY;
const dateLabel=(n,long=false)=>new Date(n*DAY).toLocaleDateString('en-US',{
  timeZone:'UTC',month:'short',day:'numeric',...(long?{year:'numeric'}:{weekday:'short'})});
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const dates=$('#dates'),{arrival,departure,guests}=dates.elements;
let memory=[],transient=false,reviewing=null;
function readStays(){
  if(transient)return memory;
  try{
    const data=JSON.parse(localStorage.getItem(storeKey)||'[]');
    return Array.isArray(data)?data.filter(b=>b&&Number.isInteger(b.i)&&rooms[b.i]&&
      Number.isInteger(b.a)&&Number.isInteger(b.d)&&b.a>0&&b.a<100000&&b.d>b.a&&b.d-b.a<=30&&
      Number.isInteger(b.g)&&Number.isInteger(b.total)&&/^VS-[0-9A-F]{8}$/.test(b.id)):[];
  }catch{transient=true;return memory}
}
function saveStays(list){
  memory=list;
  try{localStorage.setItem(storeKey,JSON.stringify(list))}catch{transient=true}
}
function quote(i,a,d,g,list){
  let subtotal=0,left=Infinity;
  const nights=[];
  for(let day=a;day<d;day++){
    const date=new Date(day*DAY),weekend=[5,6].includes(date.getUTCDay());
    const peak=[5,8,11].includes(date.getUTCMonth());
    const inventory=[1+(day%2),3+(day%4),1+(day%3)][i];
    const blocked=(i===0&&date.getUTCDate()===15)||(i===2&&date.getUTCDate()===25);
    const booked=list.filter(b=>b.i===i&&day>=b.a&&day<b.d).length;
    left=Math.min(left,blocked?0:Math.max(0,inventory-booked));
    const rate=baseRates[i]*(100+(weekend?20:0)+(peak?15:0))+Math.max(0,g-2)*3500;
    nights.push({day,rate,weekend,peak});
    subtotal+=rate;
  }
  const discount=d-a>=3?Math.round(subtotal*.1):0;
  const tax=Math.round((subtotal-discount)*.15);
  return {i,a,d,g,nights,subtotal,discount,tax,total:subtotal-discount+tax,left,eligible:g<=capacity[i]};
}
function updateDates(){
  arrival.min=iso(today());arrival.max=iso(today()+365);
  const a=arrival.valueAsNumber/DAY;
  if(!Number.isInteger(a))return;
  departure.min=iso(a+1);departure.max=iso(a+30);
  if(!departure.value||departure.value<=arrival.value)departure.value=iso(a+1);
}
arrival.value=iso(today()+1);departure.value=iso(today()+3);updateDates();
function chooseRoom(i){
  roomIndex=(i+rooms.length)%rooms.length;
  spaces.rooms=rooms[roomIndex];selectSpace('rooms');
}
document.querySelectorAll('[data-turn]').forEach(el=>el.onclick=()=>chooseRoom(roomIndex+Number(el.dataset.turn)));
document.querySelectorAll('[data-room]').forEach(el=>el.onclick=()=>chooseRoom(Number(el.dataset.room)));
function stage(id,title){
  for(const name of ['search','review','receipt','saved'])$('#'+name).hidden=name!==id;
  $('#heading').textContent=title;
  $('#notice').textContent='';
  $('#history').hidden=id==='saved';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  $('#heading').focus({preventScroll:true});
}
function panel(mode='form'){
  nav(false);
  if(leg||playing){seek(nearest(current))}
  if(mode==='saved')return showSaved();
  stage('search','Find your room');
  updateDates();search();
}
const stayText=b=>dateLabel(b.a,true)+' – '+dateLabel(b.d,true)+' · '+(b.d-b.a)+' night'+(b.d-b.a===1?'':'s')+' · '+b.g+' guest'+(b.g===1?'':'s');
function search(){
  const result=$('#rates');
  result.replaceChildren();
  const a=arrival.valueAsNumber/DAY,d=departure.valueAsNumber/DAY,g=Number(guests.value);
  if(!dates.checkValidity()||a<today()||d<=a||d-a>30){
    result.textContent='Choose a future stay of 1 to 30 nights within the next year.';return;
  }
  const list=readStays();
  const choices=[roomIndex,...[0,1,2].filter(i=>i!==roomIndex)].map(i=>quote(i,a,d,g,list));
  const available=choices.filter(q=>q.eligible&&q.left);
  result.innerHTML='<p class="rates-title">'+(available.length?stayText(choices[0]):'No rooms for this stay. Try different dates or fewer guests.')+'</p>';
  for(const q of choices){
    const i=q.i,can=q.left&&q.eligible;
    const row=document.createElement('div');row.className='rate';
    const status=!q.eligible?'Sleeps up to '+capacity[i]:!q.left?'Sold out for these dates':q.left+' left · '+money(Math.round((q.subtotal-q.discount)/(d-a)))+' avg / night';
    row.innerHTML='<img src="'+rooms[i][6].replace('.webp','-thumb.webp')+'" alt=""><div><h3>'+rooms[i][0]+'</h3><span>'+status+'</span></div>'+
      (can?'<div class="amount">'+money(q.total)+'<span>Stay total</span></div><button class="gold">Select</button>':'<div class="unavailable">Unavailable</div>');
    if(can){
      row.querySelector('button').setAttribute('aria-label','Select '+rooms[i][0]);
      row.querySelector('button').onclick=()=>review(q);
    }
    result.append(row);
  }
  result.insertAdjacentHTML('beforeend','<p class="fine">'+(d-a>=3?'10% long-stay discount applied. ':'')+'Totals include a simulated 15% tax. Friday and Saturday nights are 20% higher. June, September and December add 15% of the base rate. Each guest beyond two adds $35 per night.</p>');
}
function review(q){
  reviewing=q;stage('review','Review your stay');
  const line=(key,val)=>'<div class="sum"><span>'+key+'</span><b>'+money(val)+'</b></div>';
  $('#review').innerHTML='<h3>'+rooms[q.i][0]+'</h3><p>'+stayText(q)+'</p>'+
    '<details '+(q.d-q.a<=4?'open':'')+'><summary>Nightly rates</summary>'+
    q.nights.map(n=>line(dateLabel(n.day)+(n.weekend?' · Weekend':'')+(n.peak?' · Peak':'') ,n.rate)).join('')+'</details>'+
    line('Room subtotal',q.subtotal)+(q.discount?line('Long-stay savings · 10%',-q.discount):'')+
    line('Simulated tax · 15%',q.tax)+'<div class="grand">'+line('Total in USD',q.total)+'</div>'+
    '<p>Check in from 3 pm and check out by noon. Free cancellation until 3 pm New York time on '+dateLabel(q.a-1,true)+'.</p>'+
    '<div class="booking-actions"><button id="edit">Change dates</button><button class="gold" id="confirm">Confirm demo reservation</button></div>';
  $('#edit').onclick=()=>panel();
  $('#confirm').onclick=confirmStay;
}
function confirmStay(){
  const q=reviewing;if(!q)return;
  reviewing=null;
  const list=readStays(),fresh=quote(q.i,q.a,q.d,q.g,list);
  if(!fresh.left||!fresh.eligible||fresh.total!==q.total||q.a<today()){
    panel();$('#notice').textContent='Availability changed. Please choose again.';return;
  }
  const id='VS-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0').toUpperCase();
  const {i,a,d,g,total}=q;
  saveStays([{id,i,a,d,g,total},...list]);
  stage('receipt','Demo confirmed');
  $('#receipt').innerHTML='<div class="ref"><small>Confirmation number</small><h3>'+id+'</h3></div>'+
    '<h3>'+rooms[i][0]+'</h3><p>'+stayText(q)+'</p><div class="sum"><b>'+money(total)+' USD</b><span>Paid $0.00</span></div>'+
    '<p>Arrival from 3 pm · Departure by noon<br>Saved in this '+(transient?'tab':'browser')+' only. No room has been booked or charged.</p><button class="gold" id="done">Return to hotel</button>';
  $('#done').onclick=()=>modal.close();
}
function showSaved(){
  stage('saved','My demo stays');
  const list=readStays(),box=$('#saved');
  box.innerHTML=list.length?'':'<p>No demo reservations in this browser yet.</p>';
  list.forEach(b=>{
    const item=document.createElement('div');item.className='saved-item';
    item.innerHTML='<small>'+b.id+'</small><h3>'+rooms[b.i][0]+'</h3><p>'+stayText(b)+' · '+money(b.total)+'</p><button>Cancel demo stay</button>';
    const btn=item.querySelector('button');
    btn.onclick=()=>{
      btn.textContent='Confirm cancellation';
      btn.onclick=()=>{
        saveStays(readStays().filter(x=>x.id!==b.id));showSaved();
        $('#notice').textContent='Demo stay cancelled. The room is available again.';
      };
    };
    box.append(item);
  });
  box.insertAdjacentHTML('beforeend','<button class="gold" id="newStay">Find a room</button>');
  $('#newStay').onclick=()=>panel();
}
dates.onsubmit=e=>{e.preventDefault();updateDates();search()};
dates.onchange=e=>{if(e.target===arrival)updateDates();search()};
$('#plan').onclick=()=>panel();
document.querySelectorAll('.start-plan').forEach(b=>b.onclick=()=>panel());
$('.offer-link').onclick=()=>{arrival.value=iso(today()+1);departure.value=iso(today()+4);panel()};
$('#history').onclick=showSaved;
$('#my-stays').onclick=()=>panel('saved');
$('.close').onclick=()=>modal.close();
window.addEventListener('storage',e=>{
  if(e.key!==storeKey||!modal.open)return;
  if(!$('#search').hidden)search();
  if(!$('#saved').hidden)showSaved();
});
