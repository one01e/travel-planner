'use strict';
const {uid, categories, dateAt, duration, resize, validate, readPublished, publishedShape, mergePublished, coords, web}=Planner;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[<>&'"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c]));
const paths={
 logo:'M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 down:'m6 9 6 6 6-6',next:'m9 5 7 7-7 7',plus:'M5 12h14M12 5v14',close:'m6 6 12 12M6 18 18 6',
 cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm2-3v6m10-6v6M3 11h18M8 15h3m3 0h2M8 18h3',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 bag:'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M6 6h12q2 0 2 2v10q0 2-2 2H6q-2 0-2-2V8q0-2 2-2ZM8 10v6m8-6v6m-9 4v2m10-2v2',
 check:'m3 6 2 2 4-5m-6 15 2 2 4-5M12 6h9m-9 12h9M12 12h9',
 edit:'m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zM14 5l5 5',
 car:'M3 16v-4l3-7h12l3 7v6H3zM4 11h16M6 15h2m8 0h2M5 18v2m14-2v2',
 bed:'M2 5v15m20 0v-8q0-3-3-3h-7v7M2 16h20M9 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 coffee:'M3 6h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zm14 2h2a3 3 0 0 1 0 6h-2M3 22h16M7 2v1m5-1v1',
 food:'M5 3v6a3 3 0 0 0 6 0V3M8 3v18m11-18q-5 2-4 11h4m0-11v18',
 camera:'M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Zm12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 star:'m12 2 3.1 6.4 7 1-5.1 5 1.2 7L12 18l-6.2 3.4 1.2-7-5.1-5 7-1z',
 up:'m6 14 6-6 6 6',save:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
 open:'M4 8v13h16V8M12 15V2m-5 5 5-5 5 5',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
 more:'M4 12h.1M12 12h.1M20 12h.1',note:'M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8m-8 4h4',
 arrow:'M5 19 19 5M5 5h14v14',tick:'m4 13 5 5L20 6'
};
function ico(k,n=20){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='more'?4:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.pin}"/></svg>`}
const action=(a,label,c='',id='',attr='')=>`<button type="button" class="${c}" data-act="${a}" data-id="${esc(id)}" ${attr}>${label}</button>`;
const iconBtn=(a,k,title,id='',c='')=>action(a,ico(k),`icon ${c}`,id,`aria-label="${esc(title)}" title="${esc(title)}"`);
const link=(url,label,c='')=>web(url)?`<a href="${esc(web(url))}" class="${c}" target="_blank" rel="noopener noreferrer">${label}</a>`:'';
const tabs=[['일정','cal'],['장소','pin'],['지도','logo'],['준비물','check']];
const fmt=s=>`${+s.slice(5,7)}/${+s.slice(-2)} (${'일월화수목금토'[new Date(s).getUTCDay()]})`;
const dates=t=>`${t.start.replaceAll('-','.')}${t.days.length>1?' – '+dateAt(t.start,t.days.length-1).slice(t.start.slice(0,4)===dateAt(t.start,t.days.length-1).slice(0,4)?5:0).replaceAll('-','.'):''}`;
const len=t=>t.days.length===1?'당일치기':`${t.days.length-1}박 ${t.days.length}일`;
const dayNow=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const storageKey='travel-planner:1';
const launchPattern=/^#open=([a-f0-9]{20})\.([a-zA-Z0-9_-]{43})$/;
let launchLinks=Object.create(null);
let publishedShapes=Object.create(null);
let ready=false,refreshing=false;
let trips=[],trip=null,day=0,tab=0,filter='전체',query='',region='',mapDay=0,map=null,toastTimer,previous='';
const dialog=$('#dialog');
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;toastTimer=setTimeout(()=>$('#toast').textContent='',2800)}
function warn(s){$('#error').hidden=false;$('#error').textContent=s}
function save(){
  try{
    const str=JSON.stringify({active:trip?.id,trips,launchLinks,publishedShapes});
    if((localStorage.getItem(storageKey)||'')!==previous){warn('다른 탭에서 내용이 바뀌었어요. 이 화면의 변경은 저장되지 않으니 파일로 내보낸 뒤 새로고침해 주세요.');return false}
    localStorage.setItem(storageKey,str);previous=str;return true
  }catch{warn('이 브라우저에 저장하지 못했어요. 닫기 전에 내 여행에서 파일로 저장해 주세요.');return false}
}
function updateLaunchURL(hash=''){
  if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
}
function choose(t,syncURL=true){
  trip=t;day=t?Math.max(0,t.days.findIndex((d,i)=>dateAt(t.start,i)===dayNow())):0;
  mapDay=day;tab=0;query=region='';filter='전체';
  if(syncURL)updateLaunchURL(t?launchLinks[t.id]||'':'');
}
async function openLink(input){
  const hash=input?input.slice(input.indexOf('#')):location.hash;
  if(!hash)return;
  const parts=launchPattern.exec(hash);
  if(!parts)throw Error('전용 링크가 잘렸어요. 주소 전체를 다시 열어 주세요.');
  const [,id,key]=parts;
  let existing=trips.find(a=>a.id===id);
  try{
    if(navigator.onLine===false)throw Error('오프라인');
    const latest=await readPublished(id,key,fetchEnvelope);
    const result=applyPublished(latest);
    existing=result.trip;
    if(result.backedUp)toast('최신 일정으로 갱신했어요. 이전 저장본은 내 여행에 있어요.');
  }catch{
    if(!existing||launchLinks[id]!==hash)
      throw Error('일정을 열지 못했어요. 인터넷 연결을 확인하고 원래 전용 링크로 다시 열어 주세요.');
  }
  launchLinks[id]=hash;
  choose(existing);
  $('#error').hidden=true;
  if(!input)save();
}
async function fetchEnvelope(id){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
    const response=await fetch(`./${id}.json?check=${Date.now()}`,{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error('일정을 불러올 수 없어요.');
    return await response.json();
  }finally{clearTimeout(timeout)}
}
function applyPublished(latest){
  const index=trips.findIndex(t=>t.id===latest.id),existing=trips[index];
  if(existing&&(existing.revision||0)>=latest.revision)return {trip:existing,changed:false};
  const next=mergePublished(existing,latest),shape=publishedShape(latest);
  let backedUp=false;
  if(existing){
    const oldShape=publishedShape(existing);
    if(oldShape!==shape&&oldShape!==publishedShapes[latest.id]){
      trips.push({...existing,id:uid(),name:existing.name+' (업데이트 전 저장본)',revision:0});
      backedUp=true;
    }
    trips[index]=next;
  }else trips.unshift(next);
  publishedShapes[next.id]=shape;
  return {trip:next,changed:true,backedUp};
}
async function refreshActive(){
  if(!ready||refreshing||document.hidden||dialog.open||navigator.onLine===false||!trip)return;
  const hash=launchLinks[trip.id],parts=launchPattern.exec(hash||'');
  if(!parts)return;
  const [,id,key]=parts;
  refreshing=true;
  try{
    const latest=await readPublished(id,key,fetchEnvelope);
    if(dialog.open||trip?.id!==id||launchLinks[id]!==hash||(localStorage.getItem(storageKey)||'')!==previous)return;
    const result=applyPublished(latest);
    if(!result.changed)return;
    trip=result.trip;
    day=Math.min(day,trip.days.length-1);
    if(mapDay!==-1)mapDay=Math.min(mapDay,trip.days.length-1);
    if(save())toast(result.backedUp?'최신 일정으로 갱신했어요. 이전 저장본은 내 여행에 있어요.':'최신 일정으로 갱신했어요.');
    render();
  }catch{/* Offline or temporary failure: keep the last saved trip. */}
  finally{refreshing=false}
}
async function init(){
  try{
    previous=localStorage.getItem(storageKey)||'';
    if(previous){
      const db=JSON.parse(previous);
      trips=db.trips.map(validate);
      for(const t of trips){
        const link=db.launchLinks?.[t.id];
        if(typeof link==='string'&&launchPattern.exec(link)?.[1]===t.id)launchLinks[t.id]=link;
        const shape=db.publishedShapes?.[t.id];
        if(typeof shape==='string')publishedShapes[t.id]=shape;
      }
      choose(trips.find(a=>a.id===db.active)||trips[0]||null,false);
    }
  }catch{warn('저장된 여행을 읽지 못했어요. 브라우저의 저장 공간과 설정을 확인해 주세요.');previous='!'}
  try{
    if(location.hash)await openLink();
    else if(trip&&launchLinks[trip.id]){updateLaunchURL(launchLinks[trip.id]);await openLink()}
  }catch(e){warn(e.message)}
  render();ready=true;
}
const entries=()=>trip.days.flatMap(d=>d.entries);
const find=id=>entries().find(p=>p.id===id);
const dayOf=p=>trip.days.findIndex(d=>d.entries.includes(p));
const base=p=>find(p.ref)||p;
const mapUrl=(item,provider=trip.map)=>{
  const p=base(item);
  const q=encodeURIComponent(p.id==='1226-2'?'오동도 동백열차 매표소 오동도로 116':p.address||p.name);
  if(provider==='google')return 'https://www.google.com/maps/search/?api=1&query='+(p.coords?p.coords.join(','):q);
  return p.naver||'https://map.naver.com/p/search/'+q;
};
function mapLink(p){
  return link(mapUrl(p),ico('pin',16)+'지도','maplink');
}
function hero(){
  return `<section class="hero">${iconBtn('settings','more','여행 설정','','heroMore')}
    <h1>${esc(trip.name)}</h1><p>${ico('cal',17)}${dates(trip)} <span>${len(trip)}</span></p></section>
  <nav aria-label="여행 메뉴">${tabs.map(([n,k],i)=>action('tab',ico(k)+n,tab===i?'active':'',i,`aria-pressed="${tab===i}"`)).join('')}</nav>`;
}
function dateRow(i,mode='day'){
  const chip=(label,j)=>action(mode,label,i===j?'chosen':'',j,`aria-pressed="${i===j}"`);
  return `<div class="dates">${mode==='mapDay'?chip('전체',-1):''}${trip.days.map((_,j)=>chip(`${j+1}일차 <span>${fmt(dateAt(trip.start,j))}</span>`,j)).join('')}</div>`;
}
const catIcon=p=>`<span class="symbol s${categories.indexOf(p.cat)}">${ico(({맛집:'food',카페:'coffee',숙소:'bed',이동:'car',관광:'camera',기타:'note',쇼핑:'bag'})[p.cat],19)}</span>`;
function row(p,schedule=false){
  const main=`<span class="summary"><strong>${esc(p.name)}${p.option?'<em>선택</em>':''}</strong><small>${esc(schedule?(p.time||p.address||p.description||p.cat):[p.cat,p.address||p.time].filter(Boolean).join(' · '))}</small></span>`;
  return `<article class="stop ${schedule?'timed':''}">
  ${action('detail',(schedule?`<span class="slot">${esc(p.slot||'미정')}</span>`:'')+catIcon(p)+main,'stopMain',p.id)}
  ${schedule?mapLink(p):iconBtn('fav','star',p.fav?'저장 해제':'장소 저장',p.id,p.fav?'on':'')}
  ${iconBtn('detail','next',p.name+' 상세',p.id,'detailArrow')}</article>`
}
function progress(){
  const total=trip.checks.length,n=trip.checks.filter(c=>c.done).length;
  return `<div class="progressText"><b>${n} <small>/ ${total}개</small></b><span>${total?Math.round(100*n/total):0}%</span></div><progress value="${n}" max="${total||1}"></progress>`;
}
function schedule(){
  const d=trip.days[day],stops=d.entries.filter(p=>!p.mapOnly);
  const linkedStay=find(d.stay),stay=stops.find(p=>p.cat==='숙소')||(!linkedStay?.mapOnly&&linkedStay);
  const note=`<div class="memo"><div class="bar"><h3>${ico('note',19)} 하루 메모</h3>${iconBtn('dayEdit','edit','하루 메모 수정')}</div>${d.note?`<p>${esc(d.note)}</p>`:action('dayEdit','메모 추가','quiet')}</div>`;
  return `<div class="columns"><section class="timeline">${dateRow(day)}
    <div class="bar heading"><h2>${esc(d.name||`${day+1}일차`)} ${iconBtn('dayEdit','edit','일차 제목 편집')}</h2>${action('add',ico('plus',18)+'일정 추가','add')}</div>
    <div class="stops">${stops.map(p=>row(p,true)).join('')||empty('아직 일정이 없어요.','add','첫 일정 추가')}</div>
    ${trip.days.length>day+1?action('day',`다음 날 · ${fmt(dateAt(trip.start,day+1))} ${ico('next',16)}`,'forward',day+1):''}</section>
    <aside>${note}${stay?`<div class="stay"><h3>${ico('bed')} 숙소</h3>${action('detail',esc(stay.name)+ico('next',17),'stayName',stay.id)}<p>${esc(stay.time||stay.address)}</p></div>`:''}
    <div class="packed">${action('tab','준비물 '+ico('next',17),'bar',3)}${progress()}</div></aside></div>`;
}
const empty=(msg,a,n)=>`<div class="empty"><p>${msg}</p>${a?action(a,ico('plus',18)+n,'outline'):''}</div>`;

function places(){
  const regions=[...new Set(entries().map(p=>p.region).filter(Boolean))];
  return `<section class="block"><div class="bar"><h2>장소 모아보기</h2>${action('add',ico('plus',18)+'일정 추가','add')}</div>
    <div class="search">${ico('search')}<input id="query" type="search" placeholder="장소, 주소, 메모 검색" aria-label="장소 검색" value="${esc(query)}">
    ${regions.length?`<select id="region" aria-label="지역"><option value="">모든 지역</option>${options(regions,region)}</select>`:''}</div>
    <div class="filters">${['전체','저장한 곳',...categories.filter(c=>entries().some(p=>!p.ref&&p.cat===c))].map(c=>action('filter',esc(c),filter===c?'chosen':'',c)).join('')}</div><div id="results" class="results">${results()}</div></section>`;
}
function results(){
  const list=entries().filter(p=>!p.ref&&(!region||p.region===region)&&(filter==='전체'||(filter==='저장한 곳'?p.fav:p.cat===filter))&&[p.name,p.region,p.address,p.time,p.description].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  return list.map(p=>row(p)).join('')||empty(filter==='저장한 곳'?'별표를 누르면 이곳에 모여요.':'조건에 맞는 장소가 없어요.');
}
function checks(){
  return `<section class="block checkarea"><div class="bar"><h2>준비물</h2>${action('checkAdd',ico('plus',18)+'항목 추가','add')}</div>
  <div id="progress">${progress()}</div>
  ${[...new Set(trip.checks.map(c=>c.group))].map(g=>{
    const list=trip.checks.filter(c=>c.group===g);
    return `<section class="group"><h3>${esc(g)}</h3>${list.map(c=>`<div class="checkrow"><label><input type="checkbox" data-check="${c.id}" ${c.done?'checked':''}><span>${esc(c.name)}</span></label>${iconBtn('checkEdit','edit','항목 편집',c.id)}</div>`).join('')}</section>`
  }).join('')||empty('챙길 물건이나 미리 확인할 일을 적어 두세요.','checkAdd','첫 항목 추가')}</section>`
}
const mapEntries=()=> (mapDay===-1?entries():trip.days[mapDay].entries).filter(p=>!p.ref);
function mapView(){
  const list=mapEntries();
  return `<section class="block">${dateRow(mapDay,'mapDay')}<div class="mapGrid"><div id="map"><p>지도 불러오는 중…</p></div>
  <div class="pins">${list.map((p,i)=>`<div class="stop">${action(p.coords?'pin':'detail',`<b class="marker">${i+1}</b>${esc(p.name)}`,'pin',p.id)}${mapLink(p)}${iconBtn('detail','next',p.name+' 상세',p.id)}</div>`).join('')||empty('이날의 장소가 없어요.','add','일정 추가')}</div></div></section>`;
}
let leaflet, markers={};
function getLeaflet(){
  if(!leaflet)leaflet=new Promise((yes,no)=>{
    const script=document.createElement('script'),css=document.createElement('link');
    script.src='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
    script.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
    script.crossOrigin='anonymous';script.onload=yes;script.onerror=no;
    css.rel='stylesheet';css.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
    document.head.append(css,script);
  });
  return leaflet;
}
async function renderMap(){
  const el=$('#map'),list=mapEntries(),points=list.filter(p=>p.coords);
  const fallback=msg=>el.innerHTML=`<p>${msg}</p>`;
  if(!points.length)return fallback('일정에 좌표를 입력하면 지도에 표시돼요. 장소별 지도 버튼으로도 검색할 수 있어요.');
  try{
    await getLeaflet();if(!el.isConnected)return;
    el.replaceChildren();markers={};
    map=L.map(el,{scrollWheelZoom:false});
    const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
    layer.on('tileerror',()=>{if(el.isConnected&&!el.querySelector('.mapError'))el.insertAdjacentHTML('beforeend','<span class="mapError">지도를 불러오지 못했어요. 장소별 지도 버튼을 이용하세요.</span>')});
    layer.addTo(map);
    map.fitBounds(points.map(p=>p.coords),{padding:[32,32],maxZoom:15});
    list.forEach((p,i)=>{
      if(!p.coords)return;
      const node=document.createElement('button');node.textContent=p.name;node.onclick=()=>detail(p);
      const icon=L.divIcon({html:`<b class="marker">${i+1}</b>`,className:'numberpin',iconSize:[30,30]});
      markers[p.id]=L.marker(p.coords,{title:p.name,icon}).addTo(map).bindPopup(node);
    });
  }catch{leaflet=null;fallback('지도 연결이 어려워요. 장소별 지도 버튼을 이용하세요.')}
}
function home(){
  return `<section class="hero welcome"><h1>나의 여행</h1><p>${trips.length?'이 기기에 저장한 여행 '+trips.length+'개':'여행 이름과 날짜부터 정해 보세요.'}</p></section>
    <section class="library"><div class="links tools">${action('pasteLink',ico('arrow',17)+'전용 링크 열기','outline')}${action('import',ico('open',17)+'파일 불러오기','outline')}</div>
    <div class="bar" style="margin-top:24px"><h2>${trips.length?'여행 목록':'첫 여행 만들기'}</h2></div>
    ${trips.length?tripButtons():tripFields(null)}
    <p class="hint">여행은 이 브라우저에 저장돼요. 다른 기기에서는 전용 링크를 열거나 저장한 여행 파일을 불러오세요.</p></section>`;
}
function tripButtons(){return trips.map(t=>action('select',`<span><strong>${esc(t.name)}</strong><small>${dates(t)} · ${len(t)}</small></span>${ico(t===trip?'tick':'next')}`,'tripRow',t.id)).join('')}
function render(top=false){
  map?.remove();map=null;
  $('#top').innerHTML=`<div class="header">${action('home',`<i>${ico('logo',23)}</i>여행계획`,'brand')}<div>${action('trips',ico('bag',18)+'내 여행'+ico('down',14),'mine')}${action('new',ico('plus',18)+'새 여행','primary')}</div></div>`;
  $('#main').innerHTML=trip?hero()+[schedule,places,mapView,checks][tab]():home();
  document.title=trip?trip.name+' | 여행계획':'여행계획';
  if(trip&&tab===2)renderMap();
  for(const el of all('.chosen')){
    const outer=el.parentElement;
    outer.scrollLeft=el.offsetLeft-outer.offsetLeft-(outer.clientWidth-el.offsetWidth)/2;
  }
  if(top)window.scrollTo(0,0);
}
function modal(title,inner){
  dialog.innerHTML=`<div class="bar modalHead"><h2 id="dialogTitle">${esc(title)}</h2>${iconBtn('close','close','닫기')}</div><div class="modalBody">${inner}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function detail(p){
  const v=base(p),d=dayOf(p);
  const fields=[['주소',v.address],['운영 시간',v.hours],['상세 정보',v.description],['아이 동반',v.kids],['참고',v.caution],['전화',v.phone]];
  const phone=v.phone?.match(/[\d-]{8,}/)?.[0];
  const buttons=[link(mapUrl(p,'naver'),v.naver?'네이버 플레이스':'네이버 지도 검색','naver'),link(mapUrl(p,'google'),'Google 지도','outline'),link(v.source,(v.official?'공식 안내':'관련 링크')+ico('arrow',15),'outline'),phone?`<a class="outline" href="tel:${phone}">전화</a>`:''];
  if(trip.map==='google')buttons.reverse();
  modal(p.name,`<div class="bar"><strong>${fmt(dateAt(trip.start,d))}　${esc(p.slot)} · ${esc(v.cat)}</strong>${iconBtn('fav','star','장소 저장',v.id,v.fav?'on':'')}</div>
    <p class="intro">${esc(p.time)}</p><div class="links">${buttons.join('')}</div>
    <dl>${fields.filter(([,text])=>text&&text!=='-').map(([name,text])=>`<dt>${name}</dt><dd>${esc(text)}</dd>`).join('')}</dl>
    <div class="bar editTools">${action('edit',ico('edit',17)+(p.mapOnly?'장소 편집':'일정 편집'),'outline',p.id)}${p.mapOnly?'':`<div>${iconBtn('up','up','위로 이동',p.id)}${iconBtn('down','down','아래로 이동',p.id)}</div>`}</div>`)
}
const options=(arr,x)=>arr.map(v=>`<option ${v===x?'selected':''}>${esc(v)}</option>`).join('');
function field(label,key,val='',attrs='',type='text'){
  return `<label>${label}<input name="${key}" type="${type}" value="${esc(val)}" ${attrs}></label>`;
}
const area=(label,key,val)=>`<label>${label}<textarea rows="3" name="${key}" maxlength="4000">${esc(val)}</textarea></label>`;
const form=(type,id,body,submit='저장')=>`<form data-form="${type}" data-id="${id||''}">${body}<p class="invalid" role="alert"></p><div class="actions">${id?action('remove','삭제','danger',id):''}<button class="primary">${submit}</button></div></form>`;
function tripFields(t){
  return form('trip',t?.id,field('여행 이름','name',t?.name,'required maxlength="64" placeholder="예) 부산 여행"')+
  `<div class="pair">${field('출발일','start',t?.start||dayNow(),'required','date')}${field('마지막 날','end',t?dateAt(t.start,t.days.length-1):dayNow(),'required','date')}</div>
  <label>기본 지도<select name="map"><option value="naver">네이버 지도</option><option value="google" ${t?.map==='google'?'selected':''}>Google 지도</option></select></label>
  ${t?'<p class="hint">출발일을 바꾸면 일차별 일정이 함께 이동해요. 직접 입력한 메모 속 날짜는 그대로 유지돼요.</p>':''}`,t?'저장':'여행 만들기');
}
function entryFields(p={}){
  const fields=`<label>날짜<select name="day">${trip.days.map((_,i)=>`<option value="${i}" ${i===(p.id?dayOf(p):tab===2&&mapDay!==-1?mapDay:day)?'selected':''}>${i+1}일차　${fmt(dateAt(trip.start,i))}</option>`).join('')}</select></label>
   ${field('장소 또는 일정','name',p.name,'required maxlength="120" placeholder="장소 이름"')}
   <div class="pair">${field('시간대','slot',p.slot,'maxlength="24" placeholder="오후 또는 14:00"')}<label>분류<select name="cat">${options(categories,p.cat)}</select></label></div>
   ${field('일정 메모','time',p.time,'maxlength="500" placeholder="예약 시간, 주차 정보 등"')}
   <label class="inline"><input type="checkbox" name="option" ${p.option?'checked':''}>선택 일정</label>
   <label class="inline"><input type="checkbox" name="mapOnly" ${p.mapOnly?'checked':''}>일정에서 숨기고 장소·지도에 표시</label>
   ${p.ref?'':field('주소','address',p.address,'maxlength="300"')+
    `<details><summary>링크와 장소 정보</summary>
    ${field('네이버 플레이스 링크','naver',p.naver,'placeholder="https://"','url')}
    ${field('공식 홈페이지 또는 참고 링크','source',p.source,'placeholder="https://"','url')}
    ${field('지역','region',p.region)}${field('좌표 (위도, 경도)','coords',p.coords?.join(', '),'placeholder="35.1, 129.0"')}
    ${field('전화','phone',p.phone)}${field('운영 시간','hours',p.hours)}
    ${area('상세 정보','description',p.description)}${area('아이 동반','kids',p.kids)}${area('참고','caution',p.caution)}</details>`}`;
  modal(p.id?(p.mapOnly?'장소 편집':'일정 편집'):'일정 추가',form('entry',p.id,fields,p.id?'저장':'일정 추가'));
}

function checkFields(c={}){
  const groups=[...new Set(trip.checks.map(x=>x.group))];
  modal(c.id?'준비물 편집':'준비물 추가',form('check',c.id,field('항목','name',c.name,'required maxlength="500"')+field('묶음','group',c.group||'준비물','list="groups" maxlength="80"')+`<datalist id="groups">${options(groups)}</datalist>`));
}
function remove(type,id){
  if(type==='trip'){delete launchLinks[id];delete publishedShapes[id];trips=trips.filter(t=>t.id!==id);choose(trips[0]||null)}
  if(type==='entry'){
    for(const d of trip.days){
      d.entries=d.entries.filter(p=>p.id!==id);
      if(d.stay===id)d.stay='';
      d.entries.forEach(p=>{if(p.ref===id)p.ref=''});
    }
    region='';filter='전체';
  }
  if(type==='check')trip.checks=trip.checks.filter(c=>c.id!==id);
}
function finish(msg,top=false){
  dialog.close();
  if(save())toast(msg);
  render(top);
}
document.addEventListener('submit',async event=>{
  event.preventDefault();
  const f=event.target,{form:type,id}=f.dataset;
  const value=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,v.trim()]));
  try{
    if(type==='link'){
      if(!value.link.includes('#open='))throw Error('받은 전용 링크 전체를 붙여 넣으세요.');
      const submit=event.submitter;
      if(submit)submit.disabled=true;
      try{await openLink(value.link)}finally{if(submit)submit.disabled=false}
      finish('여행을 열었어요.',true);
      return;
    }
    if('name'in value&&!value.name)throw Error('이름을 입력해 주세요.');
    if(type==='trip'){
      const n=duration(value.start,value.end),t=id?trip:{id:uid(),days:[],checks:[]};
      resize(t,n);
      Object.assign(t,{name:value.name,start:value.start,map:value.map});
      if(!id)trips.unshift(t);
      choose(t);
    }
    if(type==='day')Object.assign(trip.days[day],value);
    if(type==='check'){
      value.group||='준비물';
      if(id)Object.assign(trip.checks.find(c=>c.id===id),value);
      else trip.checks.push({...value,id:uid(),done:false});
    }
    if(type==='entry'){
      for(const key of ['source','naver'])if(value[key]&&!web(value[key]))throw Error('http 또는 https로 시작하는 링크를 넣어 주세요.');
      if(value.coords!==undefined)value.coords=coords(value.coords);
      const p=id?find(id):{id:uid()},from=dayOf(p),to=+value.day;
      delete value.day;
      if(value.source!==p.source)p.official=false;
      Object.assign(p,value,{option:!!value.option,mapOnly:!!value.mapOnly});
      if(from!==to){
        if(from!==-1)trip.days[from].entries=trip.days[from].entries.filter(x=>x!==p);
        trip.days[to].entries.push(p);
      }
      day=mapDay=to;region=query='';filter='전체';
      if(!id)tab=0;
    }
    finish(id||type==='day'?'저장했어요.':'추가했어요.',type==='trip');
  }catch(e){f.querySelector('.invalid').textContent=e.message}
});
function exportTrip(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(trip,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;
  a.download=trip.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+trip.start+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function importTrip(file){
  if(!file)return;
  try{
    if(file.size>2000000)throw Error();
    const t=validate(JSON.parse(await file.text()));
    if(trips.some(x=>x.id===t.id)){t.id=uid();t.name+=' (사본)'}
    trips.unshift(t);choose(t);finish('여행을 불러왔어요.',true);
  }catch{toast('파일을 확인해 주세요. 여행계획에서 저장한 2MB 이하의 JSON 파일만 열 수 있어요.')}
}
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='query'){query=el.value;$('#results').innerHTML=results()}
  if(el.name==='start'&&el.value){
    const end=el.form.elements.end;
    if(!end.value||end.value<el.value)end.value=el.value;
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.check){
    trip.checks.find(c=>c.id===el.dataset.check).done=el.checked;
    save();$('#progress').innerHTML=progress();
  }
  if(el.id==='region'){region=el.value;$('#results').innerHTML=results()}
  if(el.id==='upload'){importTrip(el.files[0]);el.value=''}
});
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-act]');if(!b)return;
  const {act:a,id}=b.dataset;
  switch(a){
    case 'home':choose(null);render(true);break;
    case 'pasteLink':modal('전용 링크 열기',form('link','',field('여행 링크','link','','required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…#open=…"')+'<p class="hint">기존 전용 링크를 붙여 넣으세요. 인터넷에 연결되어 있으면 최신 배포 일정을 확인해요.</p>','여행 열기'));break;
    case 'trips':modal('내 여행',tripButtons()+action('new',ico('plus')+'새 여행','primary wide')+action('pasteLink',ico('arrow',17)+'전용 링크 열기','outline wide')+
      `<div class="links tools">${action('import',ico('open',16)+'파일 불러오기','outline')}${trip?action('export',ico('save',16)+'현재 여행 저장','outline'):''}</div><p class="hint">이 브라우저에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 여행별로 파일을 저장해 주세요. 내보낸 파일에는 일정과 메모가 그대로 포함돼요.</p>`);break;
    case 'select':choose(trips.find(t=>t.id===id));finish('여행을 열었어요.',true);refreshActive();break;
    case 'settings':modal('여행 설정',tripFields(trip));break;
    case 'new':modal('새 여행',tripFields(null));break;
    case 'import':$('#upload').click();break;
    case 'export':exportTrip();break;
    case 'close':dialog.close();break;
    case 'tab':tab=+id;if(tab===2)mapDay=day;render(true);break;
    case 'day':day=+id;render(true);break;
    case 'mapDay':mapDay=+id;render(true);break;
    case 'filter':filter=id;render();break;
    case 'detail':detail(find(id));break;
    case 'add':entryFields();break;
    case 'edit':entryFields(find(id));break;
    case 'checkAdd':checkFields();break;
    case 'checkEdit':checkFields(trip.checks.find(c=>c.id===id));break;
    case 'dayEdit':modal('하루 일정 편집',form('day','',field('일차 제목','name',trip.days[day].name,'maxlength="80"')+area('하루 메모','note',trip.days[day].note)));break;
    case 'pin':{
      if(!map||!markers[id]){detail(find(id));break}
      map.setView(find(id).coords,14);markers[id].openPopup();
      $('#map').scrollIntoView({block:'nearest'});break
    }
    case 'fav':{
      const p=find(id);p.fav=!p.fav;
      b.classList.toggle('on',p.fav);
      if(save())toast(p.fav?'장소를 저장했어요.':'저장을 해제했어요.');
      if(tab===1)$('#results').innerHTML=results();
      break
    }
    case 'up':case 'down':{
      const p=find(id),list=trip.days[dayOf(p)].entries,i=list.indexOf(p),visible=list.filter(x=>!x.mapOnly);
      const j=list.indexOf(visible[visible.indexOf(p)+(a==='up'?-1:1)]);
      if(p.mapOnly||j===-1){b.disabled=true;break}
      [list[i],list[j]]=[list[j],list[i]];finish('순서를 바꿨어요.');break
    }
    case 'remove':{
      const type=b.closest('form').dataset.form;
      const what=type==='trip'?'이 여행과 모든 일정, 준비물을':type==='entry'?'이 일정을':'이 항목을';
      modal('삭제 확인',`<p>${what} 이 기기에서 삭제할까요?</p><div class="actions">${action('close','취소','outline')}${action('confirm','삭제','danger',id,`data-kind="${type}"`)}</div>`);break
    }
    case 'confirm':remove(b.dataset.kind,id);finish('삭제했어요.',true);break;
  }
});
window.addEventListener('hashchange',async()=>{
  if(location.hash){try{await openLink();dialog.close();render(true)}catch(e){warn(e.message)}}
});
window.addEventListener('focus',refreshActive);
window.addEventListener('pageshow',refreshActive);
window.addEventListener('online',refreshActive);
document.addEventListener('visibilitychange',refreshActive);
dialog.addEventListener('close',refreshActive);
setInterval(refreshActive,60000);
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
init();

