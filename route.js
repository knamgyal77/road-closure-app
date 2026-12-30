// Places, routes and closure matching. Used by trip-planner.html and admin.html.
{
const{utc,addDays,windows,hm,periods,mapped,dayOff,isStretch,line,lineKm,toSegment,dist}=window.closures;

// ---- Places ----
// Main towns and passes (OpenStreetMap positions): name, dzongkhag, lat, lng, other spellings
const PLACES=[
  ['Thimphu','Thimphu',27.4714,89.6337,'Thimpu'],['Paro','Paro',27.4308,89.4130,''],['Paro International Airport','Paro',27.4032,89.4234,'Airport'],
  ['Phuentsholing','Chukha',26.8640,89.3837,'Phuntsholing,Pling'],['Punakha','Punakha',27.5843,89.8593,''],['Khuruthang','Punakha',27.5508,89.8708,'Kuruthang'],
  ['Wangdue Phodrang','Wangdue Phodrang',27.4883,89.9006,'Wangduephodrang,Wangdi,Bajo'],['Trongsa','Trongsa',27.5016,90.5076,'Tongsa'],
  ['Bumthang (Jakar)','Bumthang',27.5496,90.7527,'Jakar,Chamkhar,Bumthang'],['Mongar','Mongar',27.2763,91.2375,'Monggar'],['Trashigang','Trashigang',27.3313,91.5521,'Tashigang'],
  ['Samdrup Jongkhar','Samdrup Jongkhar',26.8007,91.5052,'SJ'],['Gelephu','Sarpang',26.8704,90.4856,'Gelegphu'],['Sarpang','Sarpang',26.8640,90.2670,'Sarbhang'],
  ['Zhemgang','Zhemgang',27.2164,90.6579,'Shemgang'],['Tsirang (Damphu)','Tsirang',27.0062,90.1241,'Damphu,Chirang,Tsirang'],['Haa','Haa',27.3880,89.2810,'Ha'],
  ['Samtse','Samtse',26.8990,89.0990,'Samchi'],['Lhuentse','Lhuentse',27.6645,91.1883,'Lhuntse,Lhuntshi'],['Trashiyangtse','Trashiyangtse',27.6110,91.4980,'Tashiyangtse,Yangtse'],
  ['Pemagatshel','Pemagatshel',27.0380,91.4030,'Pema Gatshel'],['Gasa','Gasa',27.9050,89.7280,''],['Dagana','Dagana',27.0740,89.8790,'Daga'],
  ['Autsho','Lhuentse',27.4440,91.1733,''],['Babesa','Thimphu',27.4345,89.6506,''],['Bondey','Paro',27.3902,89.4335,'Bonde'],['Chele La','Paro',27.3699,89.3467,'Chelela'],
  ['Chendebji','Trongsa',27.4862,90.3350,''],['Damji','Gasa',27.8115,89.7184,'Damjee'],['Dochu La','Thimphu',27.4901,89.7490,'Dochula'],['Dorokha','Samtse',26.9975,89.2107,''],
  ['Drametse','Mongar',27.3168,91.4359,'Dramitse'],['Duksum','Trashiyangtse',27.4359,91.5736,'Doksum'],['Gedu','Chukha',26.9223,89.5239,''],['Gomtu','Samtse',26.8189,89.1864,''],
  ['Gyelposhing','Mongar',27.2283,91.1976,'Gyalpoizhing,Gyalpozhing'],['Hongtsho','Thimphu',27.4876,89.7232,''],['Jomotsangkha','Samdrup Jongkhar',26.8948,92.1085,'Daifam'],
  ['Kanglung','Trashigang',27.2873,91.5261,''],['Khaling','Trashigang',27.2046,91.6004,''],['Khasadrapchu','Thimphu',27.3802,89.5938,''],['Kilikhar','Mongar',27.2604,91.2634,''],
  ['Kuenga Rabten','Trongsa',27.4111,90.5188,'Kinga Rabten'],['Lingmethang','Mongar',27.2610,91.1714,'Lingmithang'],['Lobesa','Punakha',27.5154,89.8664,'Lobeysa'],
  ['Nganglam','Pemagatshel',26.8363,91.2516,'Nganglam'],['Nobding','Wangdue Phodrang',27.5455,90.1512,''],['Panbang','Zhemgang',26.8504,90.9617,''],['Pasakha','Chukha',26.8415,89.4456,''],
  ['Phobjikha','Wangdue Phodrang',27.4853,90.1649,'Phobjika,Gangtey'],['Rangjung','Trashigang',27.3605,91.6695,''],['Rukubji','Wangdue Phodrang',27.5132,90.2764,''],
  ['Sengor','Mongar',27.3625,91.0317,''],['Sipsu','Samtse',27.0073,88.8799,'Tashicholing,Tashichhoeling'],['Tala','Chukha',26.8615,89.5610,''],
  ['Ura','Bumthang',27.4789,90.9057,''],['Wamrong','Trashigang',27.1370,91.5712,''],['Yadi','Mongar',27.2877,91.3718,''],['Yongkola','Mongar',27.3074,91.1632,'Yongkhala']
].map(([name,dz,lat,lng,also])=>({name,area:dz+' dzongkhag',lat,lng,keys:[name,...also.split(',')].filter(Boolean).map(plain)}));
function plain(s){return s.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'')}

function findPlaces(text){
  const t=plain(text);
  if(!t)return text.trim()?[]:PLACES.slice(0,8);
  const rank=p=>Math.min(...p.keys.map(k=>k===t?0:k.startsWith(t)?1:k.includes(t)&&t.length>2?2:9));
  return PLACES.map(p=>({p,r:rank(p)})).filter(x=>x.r<9).sort((a,b)=>a.r-b.r).slice(0,8).map(({p,r})=>Object.assign(p,{exact:r===0}));
}
// Nominatim allows searches a person asks for, but not suggestions on every key press
async function searchPlaces(text){
  const q=new URLSearchParams({q:text,countrycodes:'bt',format:'jsonv2',limit:'10','accept-language':'en'});
  const r=await fetch('https://nominatim.openstreetmap.org/search?'+q,{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('Place search '+r.status);
  const seen=new Set();
  // A whole district or gewog has no useful point to drive to
  return(await r.json()).filter(f=>f.name&&!['state','county','country','region'].includes(f.addresstype)).map(f=>({name:f.name,
    area:f.display_name.split(', ').slice(1).filter(x=>x!=='Bhutan'&&!/^\d+$/.test(x)).slice(-2).join(', '),lat:+f.lat,lng:+f.lon}))
    .filter(p=>!seen.has(p.name+p.area)&&seen.add(p.name+p.area)).slice(0,6);
}

// ---- Geometry ----
function nearest(p,pts){
  let best={km:Infinity};
  for(let i=1;i<pts.length;i++){const s=toSegment(p,pts[i-1],pts[i]);if(s.km<best.km)best={km:s.km,i,t:s.t}}
  return best;
}
function decode(s){
  const out=[];let i=0,lat=0,lng=0;
  const next=()=>{let r=0,sh=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);return r&1?~(r>>1):r>>1};
  while(i<s.length){lat+=next();lng+=next();out.push([lat/1e6,lng/1e6])}
  return out;
}

// Bhutan's border with India, simplified (OpenStreetMap), lng lat
const BORDER=`88.746 27.143,88.802 27.139,88.834 27.115,88.870 27.109,88.881 27.062,88.870 26.995,88.877 26.946,88.923 26.993,88.952 26.970,88.945 26.933,88.980 26.917,89.022 26.941,
  89.049 26.916,89.047 26.898,89.070 26.904,89.096 26.892,89.100 26.843,89.133 26.807,89.176 26.819,89.262 26.815,89.318 26.852,89.379 26.862,89.390 26.842,89.440 26.840,
  89.467 26.804,89.558 26.814,89.566 26.800,89.621 26.777,89.650 26.777,89.622 26.738,89.625 26.723,89.658 26.719,89.671 26.740,89.726 26.723,89.752 26.735,89.772 26.702,
  89.811 26.711,89.862 26.701,89.865 26.736,89.969 26.722,90.191 26.768,90.184 26.799,90.201 26.835,90.230 26.859,90.300 26.849,90.344 26.873,90.356 26.901,90.373 26.902,
  90.416 26.904,90.548 26.816,90.700 26.770,90.995 26.791,91.054 26.780,91.097 26.822,91.235 26.813,91.339 26.781,91.378 26.796,91.408 26.839,91.494 26.792,91.627 26.821,
  91.692 26.807,91.825 26.864,91.859 26.913,91.894 26.920,91.987 26.861,92.057 26.850,92.103 26.869,92.119 26.908,92.113 26.951,92.121 26.961,92.103 27.004,92.078 27.018,
  92.082 27.041,92.045 27.052,92.031 27.080,92.027 27.169,92.057 27.188,92.072 27.235,92.038 27.258,92.067 27.277,92.104 27.268,92.125 27.282,92.125 28.4,88.746 28.4`.trim().split(/,\s*/).map(s=>s.split(' ').map(Number).reverse());
function inside([y,x]){
  let c=false;
  for(let i=0,j=BORDER.length-1;i<BORDER.length;j=i++){
    const[yi,xi]=BORDER[i],[yj,xj]=BORDER[j];
    if(yi>y!==yj>y&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;
  }
  return c;
}
// Some roads hug the border, so only stretches well outside it count
function goesAbroad(pts){
  let out=0,last=pts[0],step=0;
  for(const p of pts){
    const d=dist(last,p);step+=d;last=p;
    if(step<.5)continue;
    if(!inside(p)&&nearest(p,BORDER).km>2)out+=step;
    step=0;
  }
  return out>=10;
}

// ---- Routes (Valhalla on OpenStreetMap data, free, at most one request a second) ----
const oops=m=>Object.assign(new Error(m),{userMessage:m});
async function ask(from,to,more){
  const q={locations:[from,to].map(p=>({lat:p.lat,lon:p.lng})),costing:'auto',units:'kilometers',
    costing_options:{auto:{country_crossing_penalty:43200}},...more}; // keeps routes inside Bhutan when a road exists
  const r=await fetch('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify(q)),{signal:AbortSignal.timeout(30000)});
  const j=await r.json().catch(()=>({}));
  if(r.status===429)throw oops('The route service is busy. Try again in a minute.');
  if(!r.ok||!j.trip){
    if(r.status===400)throw oops('No road route was found between these places. Try the nearest town.');
    throw new Error('Route service '+r.status);
  }
  return j;
}
async function getRoutes(from,to){
  const j=await ask(from,to,{alternates:2});
  const all=[j.trip,...(j.alternates||[]).map(a=>a.trip)].map(t=>build(t,from,to));
  // Any route inside Bhutan comes first. One through India is only worth showing if it is quicker.
  const home=all.filter(x=>!x.india),abroad=all.filter(x=>x.india).sort((a,b)=>a.minutes-b.minutes);
  home.sort((a,b)=>a.minutes-b.minutes);
  return home.length?[...home,...abroad.filter(x=>x.minutes<home[0].minutes).slice(0,1)]:abroad.slice(0,1);
}
// Drops points that a straight line would pass within tol km of
function simplify(pts,tol){
  const keep=new Uint8Array(pts.length),todo=[[0,pts.length-1]];keep[0]=keep[pts.length-1]=1;
  while(todo.length){
    const[a,b]=todo.pop();let far=0,at=0;
    for(let i=a+1;i<b;i++){const d=toSegment(pts[i],pts[a],pts[b]).km;if(d>far){far=d;at=i}}
    if(far>tol){keep[at]=1;todo.push([a,at],[at,b])}
  }
  return pts.filter((_,i)=>keep[i]);
}
// The road between the two ends of a closed stretch, small enough to save with the closure
async function roadBetween(from,to){
  const t=(await ask(from,to)).trip,pts=decode(t.legs[0].shape);
  let tol=.01,path=simplify(pts,tol);
  while(path.length>1500)path=simplify(pts,tol*=2);
  return{path:path.map(p=>p.map(x=>+x.toFixed(5))),km:t.summary.length,off:Math.max(dist([from.lat,from.lng],pts[0]),dist([to.lat,to.lng],pts.at(-1)))};
}
function build(t,from,to){
  const leg=t.legs[0],pts=decode(leg.shape),mins=new Float64Array(pts.length),names={};
  let done=0;
  for(const m of leg.maneuvers){
    const a=m.begin_shape_index,b=m.end_shape_index;
    let total=0;for(let i=a+1;i<=b;i++)total+=dist(pts[i-1],pts[i]);
    let d=0;for(let i=a+1;i<=b;i++){d+=dist(pts[i-1],pts[i]);mins[i]=done+m.time/60*(total?d/total:1)}
    done+=m.time/60;
    for(const n of m.street_names||[]){const k=n.replace(/^([A-Z]+)[- ]?(\d+\w?)$/,'$1 $2');names[k]=(names[k]||0)+m.length} // AH-48 and AH48 are one road
  }
  const km=t.summary.length;
  const via=Object.entries(names).filter(([,l])=>l>km*.15).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' and ');
  return{pts,mins,km,minutes:t.summary.time/60,via,india:goesAbroad(pts),
    offStart:dist([from.lat,from.lng],pts[0]),offEnd:dist([to.lat,to.lng],pts.at(-1))};
}

// ---- Closures along a route ----
const ON=1,NEAR=3; // km from the route line
const toAbs=(date,min)=>+utc(date)/6e4+min;
const fromAbs=a=>({date:new Date(Math.floor(a/1440)*864e5).toISOString().slice(0,10),min:((a%1440)+1440)%1440});
const lastEnd=c=>c.kind==='once'?toAbs(c.openDate,hm(c.openTime)):toAbs(c.to,Math.max(...windows(c).map(w=>hm(w.open))));

const driveAt=(route,s)=>route.mins[s.i-1]+(route.mins[s.i]-route.mins[s.i-1])*s.t;
// The part of a closed stretch that the route drives along, as minutes from the start.
// Only touching it at a junction doesn't count, but leaves it close enough for the "check these" list.
function overlap(c,route){
  const l=line(c),total=lineKm(l),step=Math.max(.1,total/200),tight=c.path?.1:ON;
  let km=Infinity,shared=0,a=Infinity,b=-Infinity;
  const look=p=>{
    const s=nearest(p,route.pts);km=Math.min(km,s.km);
    if(s.km<=tight){const d=driveAt(route,s);shared+=step;a=Math.min(a,d);b=Math.max(b,d)}
  };
  // Without a saved path only the two ends are known to be on the road
  if(!c.path){look(l[0]);look(l[1]);return shared?{km,drive:a,through:b-a}:{km}}
  let left=0;look(l[0]);
  for(let i=1;i<l.length;i++){
    const d=dist(l[i-1],l[i]);let at=left;
    for(;at<=d&&d;at+=step)if(at)look([0,1].map(k=>l[i-1][k]+(l[i][k]-l[i-1][k])*at/d));
    left=at-d;
  }
  return shared>Math.min(.4,total/2)?{km,drive:a,through:b-a}:{km};
}
// on: closures to drive through, in order. near: ones close by, or with no location, that a person should check.
function onRoute(route,rows,start){
  const on=[],near=[];
  for(const c of rows){
    if(lastEnd(c)<=start)continue;
    if(!mapped(c)){near.push({c,km:null});continue}
    const s=isStretch(c)?overlap(c,route):nearest([c.lat,c.lng],route.pts);
    if(s.drive!=null)on.push({c,drive:s.drive,through:s.through});
    else if(s.km<=ON&&!isStretch(c))on.push({c,drive:driveAt(route,s),through:0});
    else if(s.km<=NEAR)near.push({c,km:s.km});
  }
  on.sort((a,b)=>a.drive-b.drive);near.sort((a,b)=>(a.km??99)-(b.km??99));
  return{on,near};
}
// Closed spans [from,to] in absolute minutes for some days from a date, joined when they touch
function spans(c,date,days){
  const out=[];
  for(let i=0;i<days;i++){
    const d=addDays(date,i);
    for(const[a,b]of periods(c,d).sort((x,y)=>x[0]-y[0])){
      const s=toAbs(d,a),e=toAbs(d,b),last=out.at(-1);
      if(last&&s<=last[1])last[1]=Math.max(last[1],e);else out.push([s,e]);
    }
  }
  return out;
}
// through is the driving time inside a closed stretch: the road must stay open until you are out.
// Drives the route from a start time. Waiting at one closure makes you later at the next.
function simulate(on,start,minutes){
  let wait=0;
  const stops=on.map(({c,drive,through})=>{
    const arrive=start+drive+wait,margin=Math.min(90,Math.max(15,drive*.15));
    // A one-off closure can last for weeks, so its end is read from the entry itself
    const list=c.kind==='once'?[[toAbs(c.closeDate,hm(c.closeTime)),toAbs(c.openDate,hm(c.openTime))]]
      :spans(c,c.from>fromAbs(arrive).date?c.from:addDays(fromAbs(arrive).date,-1),15); // long enough to look past days off
    const cur=list.find(([a,b])=>arrive>=a&&arrive<b);
    if(cur){const w=cur[1]-arrive;wait+=w;return{c,arrive,group:'closed',opens:cur[1],wait:w}}
    const span=list.find(([a,b])=>a<=arrive+through+margin&&b>arrive-margin);
    if(span)return{c,arrive,group:'soon',span};
    const day=fromAbs(arrive).date;
    return{c,arrive,group:'open',off:c.kind==='daily'&&day>=c.from&&day<=c.to?dayOff(c,day):'',nextClose:list.find(([a])=>a>arrive)?.[0]};
  });
  return{stops,wait,end:start+minutes+wait};
}
// A daytime start, the same day or the next, that clearly cuts the waiting
function betterStart(on,start,minutes,from){
  const cost=s=>{const r=simulate(on,s,minutes);return{start:s,wait:r.wait,cost:r.wait+15*r.stops.filter(x=>x.group==='soon').length}};
  const cur=cost(start);
  if(cur.wait<=20)return null;
  const day=toAbs(fromAbs(start).date,0);
  for(const d of[day,day+1440]){
    let best=null;
    for(let s=d+240;s<=d+1200;s+=15){
      if(s<from)continue;
      const x=cost(s);
      if(!best||x.cost<best.cost||x.cost===best.cost&&Math.abs(s-start)<Math.abs(best.start-start))best=x;
    }
    if(best&&best.wait<=cur.wait/2&&cur.wait-best.wait>=20)return best;
  }
  return null;
}
window.routes={roadBetween,findPlaces,searchPlaces,getRoutes,onRoute,simulate,betterStart,toAbs,fromAbs};
}
