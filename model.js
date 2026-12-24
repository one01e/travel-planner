'use strict';

const Planner = (() => {
  const uid = () => [...crypto.getRandomValues(new Uint8Array(10))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const categories = ['관광','맛집','카페','숙소','이동','주차','쇼핑','기타'];
  const dateAt = (start, i) => new Date(Date.parse(start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
  const validDate = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && dateAt(s,0)===s;
  function duration(start,end) {
    if(!validDate(start)||!validDate(end)) throw Error('출발일과 도착일을 확인해 주세요.');
    const n = 1+(Date.parse(end)-Date.parse(start))/86400000;
    if(n<1 || n>365) throw Error('출발일부터 1~365일 사이의 여행을 입력해 주세요.');
    return n;
  }
  function resize(trip, n) {
    if(trip.days.slice(n).some(d=>d.entries.length || d.name || d.note))
      throw Error('줄어드는 날짜에 일정이나 메모가 있어요. 먼저 옮기거나 삭제해 주세요.');
    trip.days=Array.from({length:n},(_,i)=>trip.days[i]||{name:'',note:'',entries:[]});
  }
  const web = s => {
    try {const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password ? u.href : ''} catch {return ''}
  };
  function coords(s) {
    if(!s) return null;
    const a=String(s).split(',').map(v=>v.trim());
    if(a.length!==2||a.some((v,i)=>!v||!Number.isFinite(+v)||Math.abs(+v)>(i?180:90))) throw Error('위도와 경도를 쉼표로 구분해 주세요.');
    return a.map(Number);
  }

  // Accept only plain planner fields, including for files received from others.
  function validate(t) {
    const bad=()=>{throw Error('여행계획에서 저장한 여행 파일을 선택해 주세요.')};
    if(!t||!validDate(t.start)||!Array.isArray(t.days)||!t.days.length||t.days.length>365||!Array.isArray(t.checks))bad();
    const str=(v='',required=false)=>{
      if(typeof v!=='string'||v.length>8000||(required&&!v.trim()))bad();
      return v.trim();
    };
    const ident=v=>{if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(v))bad();return v};
    const seen=new Set();
    const key=v=>{if(seen.has(v))bad();seen.add(v);return ident(v)};
    const days=t.days.map(d=>{
      if(!Array.isArray(d.entries))bad();
      return {name:str(d.name),note:str(d.note),stay:d.stay?ident(d.stay):'',entries:d.entries.map(p=>{
        const a={id:key(p.id),name:str(p.name,true),ref:p.ref?ident(p.ref):'',cat:categories.includes(p.cat)?p.cat:'기타',
          source:web(p.source),naver:web(p.naver),coords:coords(p.coords),official:!!p.official,option:!!p.option,fav:!!p.fav,mapOnly:p.mapOnly===true};
        for (const k of ['slot','time','region','address','description','phone','caution','kids','qualifier','hours'])a[k]=str(p[k]);
        return a;
      })};
    });
    return {id:ident(t.id),name:str(t.name,true),map:t.map==='google'?'google':'naver',start:t.start,days,
      revision:Number.isSafeInteger(t.revision)&&t.revision>=0?t.revision:0,
      checks:t.checks.map(c=>({id:key(c.id),group:str(c.group)||'준비물',name:str(c.name,true),done:!!c.done}))};
  }
  const bytes = str=>Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  async function decodePublished(envelope,secret) {
    const k=await crypto.subtle.importKey('raw',bytes(secret),'AES-GCM',false,['decrypt']);
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(envelope.iv)},k,bytes(envelope.data));
    const raw=JSON.parse(new TextDecoder().decode(plain));
    const latest=raw.latest;
    if(latest&&(!/^[a-f0-9]{20}$/.test(latest.id)||!/^[-_a-zA-Z0-9]{43}$/.test(latest.key)||latest.id===raw.id))
      throw Error('전용 링크를 확인해 주세요.');
    return {trip:validate(raw),latest:latest?{id:latest.id,key:latest.key}:null};
  }
  async function unseal(envelope,secret){return (await decodePublished(envelope,secret)).trip}
  async function readPublished(id,key,fetchEnvelope){
    const original=await decodePublished(await fetchEnvelope(id),key);
    if(original.trip.id!==id)throw Error('여행 파일이 일치하지 않아요.');
    if(!original.latest)return original.trip;
    try{
      const target=original.latest;
      const canonical=await decodePublished(await fetchEnvelope(target.id),target.key);
      if(canonical.trip.id!==target.id||canonical.latest||canonical.trip.revision<original.trip.revision)
        throw Error('최신 여행 파일을 확인해 주세요.');
      return {...canonical.trip,id};
    }catch{return original.trip}
  }
  function publishedShape(trip){
    return JSON.stringify(validate(trip),(key,value)=>
      ['revision','map','done','fav'].includes(key)?undefined:value);
  }
  function mergePublished(current,latest){
    const next=validate(latest);
    if(!current)return next;
    next.map=current.map;
    const checks=new Map(current.checks.map(c=>[c.id,c.done]));
    const favorites=new Map(current.days.flatMap(d=>d.entries).map(p=>[p.id,p.fav]));
    for(const check of next.checks)if(checks.has(check.id))check.done=checks.get(check.id);
    for(const place of next.days.flatMap(d=>d.entries))if(favorites.has(place.id))place.fav=favorites.get(place.id);
    return next;
  }
  return {uid, categories, dateAt, duration, resize, validate, unseal, decodePublished, readPublished, publishedShape, mergePublished, coords, web};
})();
if (typeof module!=='undefined') module.exports=Planner;
