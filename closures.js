// Closure times, table and map parts shared by the pages.
{
// ---- Time (Bhutan is UTC+6, no daylight saving) ----
function now(){
  const d=new Date(Date.now()+6*3600000),iso=d.toISOString();
  return{date:iso.slice(0,10),stamp:iso.slice(0,16),min:d.getUTCHours()*60+d.getUTCMinutes()};
}
const utc=s=>new Date(s+'T00:00:00Z');
const addDays=(s,n)=>new Date(+utc(s)+n*864e5).toISOString().slice(0,10);
const hm=t=>{const[a,b]=t.split(':');return +a*60+ +b};
const fmtDate=s=>utc(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const fmtT=t=>{let[h,m]=t.split(':').map(Number);const ap=h<12?'am':'pm';h=h%12||12;return h+(m?':'+String(m).padStart(2,'0'):'')+' '+ap};
const gap=min=>{const h=Math.floor(min/60),m=min%60;return[h&&h+' h',m&&m+' min'].filter(Boolean).join(' ')};
const windows=c=>[...c.windows].sort((a,b)=>a.close.localeCompare(b.close));

// An entry with missing times must never be shown as open, so it is dropped and reported.
const isDate=s=>/^\d{4}-\d\d-\d\d$/.test(s),isTime=s=>/^\d\d:\d\d$/.test(s);
function valid(c){
  if(!c||!c.id||!c.road)return false;
  if(c.kind==='once')return isDate(c.closeDate)&&isTime(c.closeTime)&&isDate(c.openDate)&&isTime(c.openTime);
  return c.kind==='daily'&&isDate(c.from)&&isDate(c.to)&&Array.isArray(c.windows)&&c.windows.length>0&&c.windows.every(w=>w&&isTime(w.close)&&isTime(w.open))
    &&(c.days==null||Array.isArray(c.days)&&c.days.length>0&&c.days.every(d=>d>=1&&d<=7));
}

// ---- Days a daily closure applies ----
// Government holidays as day → name. null means the list could not be loaded:
// closures then count as running on holidays, so a road is never wrongly shown as open.
let holidays=null;
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const weekday=day=>utc(day).getUTCDay()||7;
// Why a closure does not apply on a day inside its dates: the weekday or holiday name. '' when it applies.
function dayOff(c,day){
  if(c.days&&!c.days.includes(weekday(day)))return DAYS[weekday(day)-1];
  return c.skipHolidays&&holidays?.get(day)||'';
}
const applies=(c,day)=>day>=c.from&&day<=c.to&&!dayOff(c,day);
// The first day from `day` on that it applies, or null
function nextDay(c,day){
  for(let d=day>c.from?day:c.from;d<=c.to;d=addDays(d,1))if(!dayOff(c,d))return d;
  return null;
}
function daysText(c){
  const on=c.days?[...new Set(c.days)].sort():[1,2,3,4,5,6,7],off=[1,2,3,4,5,6,7].filter(d=>!on.includes(d));
  const t=!off.length?'Every day':on.join()==='1,2,3,4,5'?'Monday to Friday':off.length===1?'Every day except '+DAYS[off[0]-1]
    :on.length===1?'Every '+DAYS[on[0]-1]:on.map(d=>DAYS[d-1].slice(0,3)).join(', ');
  return t+(c.skipHolidays?', not on government holidays':'');
}

// Closed periods on one day, in minutes from midnight
function periods(c,day){
  if(c.kind==='daily')return!applies(c,day)?[]:windows(c).map(w=>[hm(w.close),hm(w.open)]);
  if(day<c.closeDate||day>c.openDate)return[];
  const a=day===c.closeDate?hm(c.closeTime):0,b=day===c.openDate?hm(c.openTime):1440;
  return b>a?[[a,b]]:[];
}
// State right now: group is closed | soon | open | later | ended.
// label is the short state, next is what happens after it.
function status(c,n){
  const at=(day,t)=>fmtT(t)+(day===n.date?'':day===addDays(n.date,1)?' tomorrow':', '+fmtDate(day));
  const left=(day,t)=>{const m=(utc(day)-utc(n.date))/6e4+hm(t)-n.min;return m<1440?', in '+gap(m):''};
  const closed=(day,t)=>({group:'closed',label:'Closed now',next:'Opens '+at(day,t)+left(day,t)});
  const soon=t=>({group:'soon',label:'Open now',next:'Closes '+fmtT(t)+left(n.date,t)});
  const later=(day,t)=>({group:'later',label:'Coming up',next:'Closes '+at(day,t)});
  if(c.kind==='once'){
    if(n.stamp>=c.openDate+'T'+c.openTime)return{group:'ended'};
    if(n.stamp>=c.closeDate+'T'+c.closeTime)return closed(c.openDate,c.openTime);
    return c.closeDate===n.date?soon(c.closeTime):later(c.closeDate,c.closeTime);
  }
  if(n.date>c.to)return{group:'ended'};
  const ws=windows(c),first=ws[0],off=n.date>=c.from&&dayOff(c,n.date);
  if(applies(c,n.date)){
    const cur=ws.find(w=>n.min>=hm(w.close)&&n.min<hm(w.open));
    if(cur)return closed(n.date,cur.open);
    const next=ws.find(w=>hm(w.close)>n.min);
    if(next)return soon(next.close);
  }
  const day=nextDay(c,addDays(n.date,1));
  if(!day)return{group:'ended'};
  if(n.date<c.from)return later(day,first.close);
  return{group:'open',label:'Open now',next:(off?'No closure today ('+off+'). ':'')+'Closes '+at(day,first.close)};
}
const datesText=c=>c.kind==='once'?'One-off closure':daysText(c)+', '+fmtDate(c.from)+' to '+fmtDate(c.to)+(c.from.slice(0,4)===c.to.slice(0,4)?'':' '+c.to.slice(0,4));
const minT=m=>m===1440?'midnight':fmtT(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
const periodText=ps=>ps.map(([a,b])=>a===0&&b===1440?'all day':a===0?'until '+minT(b):b===1440?'from '+minT(a):minT(a)+' to '+minT(b)).join(' and ');

// ---- Data: shared storage when set up, else this browser's test closures ----
const KEY='roadClosures.v1'; // the key the admin page saves under
const store=window.closureStore,mode=new URLSearchParams(location.search).has('demo')?'demo':store?.configured?'live':'test';
function demoRows(){
  const t=now().date,at=new Date().toISOString();
  const x=(id,road,site,lat,lng,reason,notes,when)=>({id,road,site,lat,lng,reason,notes,updatedAt:at,...when});
  return[
    x('d1','Thimphu–Phuentsholing Highway','Near Chukha',27.07,89.56,'Landslide / roadblock','Use the marked waiting area. Emergency vehicles are let through.',{kind:'once',closeDate:addDays(t,-1),closeTime:'18:00',openDate:addDays(t,1),openTime:'10:00'}),
    x('d2','Gelephu–Trongsa Highway','Near Zhemgang',27.21,90.66,'Road widening / construction','Light vehicles may pass between 12 pm and 1 pm.',{kind:'daily',from:addDays(t,-5),to:addDays(t,20),windows:[{close:'08:30',open:'12:00'},{close:'13:00',open:'17:00'}]}),
    x('d3','East–West Lateral Road (Trongsa–Bumthang)','Yotong La',27.51,90.58,'Snow or ice','',{kind:'daily',from:addDays(t,-2),to:addDays(t,3),windows:[{close:'19:00',open:'23:30'}]}),
    x('d4','Paro–Haa Road (Chele La)','Chele La pass',27.37,89.35,'Bridge work','',{kind:'once',closeDate:addDays(t,2),closeTime:'09:00',openDate:addDays(t,2),openTime:'16:00'})
  ];
}
async function loadHolidays(){
  if(mode!=='live')return holidays=new Map();
  try{holidays=new Map((await store.holidays()).map(h=>[h.day,h.name]))}
  catch(e){console.error(e)} // keeps the last list, if there was one
  return holidays;
}
// Closures that have not ended before today. Ones with incomplete times are counted, not shown.
async function loadClosures(){
  const[all]=await Promise.all([mode==='demo'?demoRows():mode==='live'?store.load(now().date):JSON.parse(localStorage.getItem(KEY)||'[]'),loadHolidays()]);
  if(!Array.isArray(all))throw new Error('Unexpected data');
  const rows=all.filter(valid),skipped=all.length-rows.length;
  if(skipped)console.warn(skipped+' incomplete closure entries were skipped');
  return{rows,skipped};
}
function warning({loaded,loadError,skipped}){
  const msg=[];
  if(loadError)msg.push(loaded?'Could not refresh. The closures below may be out of date.':'Closure information could not be loaded. Do not assume roads are open. The page will keep trying.');
  if(mode==='demo')msg.push('Example data only. These closures are not real.');
  else if(mode==='test')msg.push('Preview only, not yet for travel planning. This page shows closures saved by the admin page in this same browser.');
  if(loaded&&!holidays)msg.push('The holiday list could not be loaded, so closures are shown as if they also apply on government holidays.');
  if(skipped)msg.push(skipped===1?'1 closure has incomplete times and is not shown.':skipped+' closures have incomplete times and are not shown.');
  return msg.join(' ');
}

// ---- Table ----
const MARK={closed:'✕',soon:'!',open:'✓',later:'•'};
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
const mapped=c=>Number.isFinite(c.lat)&&Number.isFinite(c.lng);
// ---- Stretches ----
const RAD=Math.PI/180;
// Distance in km from p to the line a-b, and how far along it (0 to 1). Points are [lat,lng].
function toSegment(p,a,b){
  const kx=111.32*Math.cos(p[0]*RAD),ky=110.95;
  const ax=(a[1]-p[1])*kx,ay=(a[0]-p[0])*ky,dx=(b[1]-a[1])*kx,dy=(b[0]-a[0])*ky,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/len)):0;
  return{km:Math.hypot(ax+t*dx,ay+t*dy),t};
}
const dist=(a,b)=>toSegment(a,b,b).km;
const lineKm=l=>l.reduce((s,p,i)=>i?s+dist(l[i-1],p):0,0);
const isStretch=c=>mapped(c)&&Number.isFinite(c.endLat)&&Number.isFinite(c.endLng);
// The closed road as points: its saved path, or a straight line when that is missing
function line(c){
  const p=c.path;
  return Array.isArray(p)&&p.length>1&&p.every(x=>Array.isArray(x)&&Number.isFinite(x[0])&&Number.isFinite(x[1]))?p:[[c.lat,c.lng],[c.endLat,c.endLng]];
}
// Where the pin goes: the place itself, or halfway along the stretch
function middle(c){
  if(!isStretch(c))return[c.lat,c.lng];
  const l=line(c);let left=lineKm(l)/2;
  for(let i=1;i<l.length;i++){const d=dist(l[i-1],l[i]);if(d&&left<=d)return[0,1].map(k=>l[i-1][k]+(l[i][k]-l[i-1][k])*left/d);left-=d}
  return l[0];
}
const kmText=km=>(km<10?Math.max(.1,km).toFixed(1).replace(/\.0$/,''):Math.round(km))+' km';
const stretchText=c=>c.path?'Stretch of about '+kmText(lineKm(line(c))):'Stretch of road';
const gmaps=c=>isStretch(c)?'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+c.lat+','+c.lng+'&destination='+c.endLat+','+c.endLng
  :'https://www.google.com/maps/search/?api=1&query='+c.lat+','+c.lng;

function links(c,onShow){
  const b=el('div','links'),s=el('button','','Show on map'),a=el('a','','Google Maps');
  s.type='button';s.addEventListener('click',()=>onShow(c.id));
  a.href=gmaps(c);a.target='_blank';a.rel='noopener';
  if(onShow)b.append(s);b.append(a);return b;
}
// One closure is one tbody, with a row for each time the road closes that day.
// With mark set, the period that is closed at the moment `at` {date,min} is highlighted.
function closure({c,group,label,next,at},{mark,onShow,heading}){
  const tb=el('tbody');tb.dataset.id=c.id;
  const times=c.kind==='daily'?windows(c).map(w=>[[w.close],[w.open]]):[[[c.closeTime,c.closeDate],[c.openTime,c.openDate]]];
  const state=()=>{const f=document.createDocumentFragment();f.append(el('span','chip k-'+group,label),el('span','next',next));return f};
  const about=()=>{const f=document.createDocumentFragment();f.append(el('span','sub',datesText(c)));if(c.reason)f.append(el('span','sub',c.reason));if(c.notes)f.append(el('span','notes',c.notes));return f};
  times.forEach(([close,open],i)=>{
    const tr=el('tr');
    if(!i){
      const th=el('th');th.scope='rowgroup';th.rowSpan=times.length;
      th.append(el('span','road',c.road));if(c.site)th.append(el('span','sub',c.site));if(isStretch(c))th.append(el('span','sub',stretchText(c)));
      if(!heading){const nar=el('div','narrow');nar.append(state());th.append(nar)}
      tr.append(th);
    }
    if(mark&&c.kind==='daily'&&at.date>=c.from&&at.date<=c.to){
      if(dayOff(c,at.date)||at.min>=hm(open[0]))tr.className='is-past';else if(at.min>=hm(close[0]))tr.className='is-now';
    }else if(mark&&c.kind==='once'&&group==='closed')tr.className='is-now';
    for(const[t,d]of[close,open]){const td=el('td','t');td.append(el('span','time',fmtT(t)));if(d)td.append(el('small','',fmtDate(d)));tr.append(td)}
    if(!i)for(const x of[state(),about(),mapped(c)?links(c,onShow):'']){const td=el('td','wide');td.rowSpan=times.length;td.append(x);tr.append(td)}
    tb.append(tr);
  });
  // On a phone the details go in a row of their own, under the times
  const more=el('tr','narrow more'),td=el('td');td.colSpan=3;
  if(heading)td.append(state()); // longer than a plain status, so it needs the full width
  td.append(about());if(mapped(c))td.append(links(c,onShow));
  more.append(td);tb.append(more);
  return tb;
}
function sheet(title,items,opt){
  const t=el('table','sheet'),h=el('thead'),r=el('tr');
  t.append(el('caption','vh',title));
  for(const[name,cls]of[['Road','w-road'],['Closes at','w-t'],['Opens at','w-t'],[opt.heading||'Status','wide w-st'],['Details','wide'],['Location','wide w-map']]){const th=el('th',cls,name);th.scope='col';r.append(th)}
  h.append(r);t.append(h,...items.map(x=>closure(x,opt)));return t;
}
// ---- Map (Leaflet, free layers, no key) ----
const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/',LAYER_KEY='roadClosures.layer';
const esri=(name,opt)=>L.tileLayer(ESRI+name+'/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,...opt});
const OSM='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const LAYERS={
  // OpenStreetMap blocks its tiles on pages opened straight from a file, so use Esri's there.
  Map:()=>location.protocol==='file:'?esri('World_Street_Map',{attribution:'Tiles &copy; Esri and contributors'})
    :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:OSM}),
  // Esri's road overlay is left out: its roads are kilometres off in Bhutan.
  // Outside the towns there are no pictures closer than zoom 17, so enlarge those
  Satellite:()=>L.layerGroup([esri('World_Imagery',{maxNativeZoom:17,attribution:'Imagery &copy; Esri, Vantor, Earthstar Geographics, GIS User Community'}),
    esri('Reference/World_Boundaries_and_Places')]),
  Terrain:()=>L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:19,maxNativeZoom:17,
    attribution:OSM+', SRTM. Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'}),
};
// Buttons to switch the picture under the closures. The choice is remembered on this device.
function addLayers(map){
  const bar=el('div','layers'),made={};let on=null;
  bar.setAttribute('role','group');bar.setAttribute('aria-label','Map layer');
  const show=name=>{
    if(on)made[on].remove();
    on=name;(made[name]??=LAYERS[name]()).addTo(map);
    for(const b of bar.children)b.setAttribute('aria-pressed',b.textContent===name);
  };
  for(const name of Object.keys(LAYERS)){
    const b=el('button','',name);b.type='button';bar.append(b);
    b.addEventListener('click',()=>{show(name);try{localStorage.setItem(LAYER_KEY,name)}catch{}});
  }
  const c=L.control({position:'topright'});c.onAdd=()=>{L.DomEvent.disableClickPropagation(bar);return bar};c.addTo(map);
  L.Popup.mergeOptions({autoPanPaddingTopLeft:[5,58]}); // keep popups clear of the buttons
  let saved=null;try{saved=localStorage.getItem(LAYER_KEY)}catch{}
  show(Object.hasOwn(LAYERS,saved)?saved:'Map');
}
function baseMap(box){
  if(!window.L){box.textContent='The map could not load. Closures are listed below.';box.style.cssText='height:auto;min-height:0;padding:16px';return null}
  const map=L.map(box,{maxBounds:[[26.3,88.3],[28.7,92.6]],minZoom:7}).setView([27.45,90.45],8);
  addLayers(map);
  return map;
}
const COLOR={closed:'#b3261e',soon:'#c07a00',open:'#1b6642',later:'#516070'};
// The closed stretch as a thick line. Nothing for a single place.
const stretch=(c,group)=>isStretch(c)&&L.featureGroup([L.polyline(line(c),{color:'#fff',weight:11}),L.polyline(line(c),{color:COLOR[group],weight:7,dashArray:c.path?null:'8 10'})]);
const pin=(c,group)=>L.marker(middle(c),{title:c.road+', '+(c.site||''),alt:c.road+', '+(c.site||''),zIndexOffset:group==='closed'?500:0,
  icon:L.divIcon({className:'',html:`<div class="pin p-${group}">${MARK[group]}</div>`,iconSize:[24,24],iconAnchor:[12,12]})});

window.closures={addLayers,datesText,loadHolidays,DAYS,dayOff,nextDay,daysText,KEY,mode,now,utc,addDays,hm,fmtDate,fmtT,gap,windows,periods,status,periodText,loadClosures,warning,MARK,el,mapped,sheet,baseMap,pin,stretch,isStretch,line,lineKm,stretchText,gmaps,toSegment,dist};
}
