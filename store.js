// Shared closure storage (Supabase), used by every page.
// Reading is a plain request, so travellers don't download the Supabase library.
{
const cfg=window.SUPABASE_CONFIG;
const LIB='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
const LIB_HASH='sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p';
const timeout=()=>AbortSignal.timeout(15000);

// The pages use camelCase names and HH:MM times
const FIELDS={id:'id',road:'road',site:'site',lat:'lat',lng:'lng',endLat:'end_lat',endLng:'end_lng',path:'path',reason:'reason',notes:'notes',kind:'kind',
  closeDate:'close_date',closeTime:'close_time',openDate:'open_date',openTime:'open_time',from:'from_date',to:'to_date',windows:'windows',days:'days',skipHolidays:'skip_holidays'};
const toRow=c=>Object.fromEntries(Object.entries(FIELDS).map(([a,b])=>[b,c[a]??null]));
function fromRow(r){
  const c={updatedAt:r.updated_at};
  for(const[a,b]of Object.entries(FIELDS))if(r[b]!=null)c[a]=b.endsWith('_time')?r[b].slice(0,5):r[b];
  return c;
}

// Attached when the library loads, so that sign-in still works if the first load failed
let onUserChange=null,onUserError=null;
function watchUser(s){
  let last;
  s.auth.onAuthStateChange((ev,session)=>{
    const user=session?.user||null;
    if(last===(user?.id??null))return; // token refresh, nothing changed
    last=user?.id??null;
    if(!user)return onUserChange?.({user:null,role:null});
    // Supabase calls made inside this callback can deadlock, so step out of it first
    setTimeout(async()=>{
      try{
        const a=check(await s.from('road_closure_admins').select('role').eq('user_id',user.id).abortSignal(timeout()));
        if(last===user.id)onUserChange?.({user,role:a[0]?.role??null});
      }catch(e){last=undefined;onUserError?.(e)}
    });
  });
}

let clientP=null;
function client(){
  // Forget a failed load, so that the next call tries again
  return clientP??=new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src=LIB;s.integrity=LIB_HASH;s.crossOrigin='anonymous';
    s.onload=()=>{
      const c=window.supabase.createClient(cfg.url,cfg.key,{auth:{storageKey:'roadClosures.auth'}});
      watchUser(c);ok(c);
    };
    s.onerror=()=>{s.remove();no(new Error('The sign-in library could not load. Check the connection.'))};
    document.head.append(s);
  }).catch(e=>{clientP=null;throw e});
}
const check=({data,error})=>{if(error)throw error;return data};

window.closureStore={
  configured:!!cfg,
  // Pass a date to leave out closures that ended before it
  async load(since){
    const q=new URLSearchParams({select:'*',order:'updated_at.desc'});
    if(since)q.set('or',`(open_date.gte.${since},to_date.gte.${since})`);
    const r=await fetch(cfg.url+'/rest/v1/road_closures?'+q,{headers:{apikey:cfg.key},cache:'no-store',signal:timeout()});
    if(!r.ok)throw new Error('Closures could not be loaded ('+r.status+')');
    return(await r.json()).map(fromRow);
  },
  // [{day,name}] in date order
  async holidays(){
    const r=await fetch(cfg.url+'/rest/v1/road_closure_holidays?select=day,name&order=day',{headers:{apikey:cfg.key},cache:'no-store',signal:timeout()});
    if(!r.ok)throw new Error('Holidays could not be loaded ('+r.status+')');
    return r.json();
  },
  async saveHoliday(day,name){const s=await client();check(await s.from('road_closure_holidays').upsert({day,name}).abortSignal(timeout()))},
  async removeHoliday(day){const s=await client();check(await s.from('road_closure_holidays').delete().eq('day',day).abortSignal(timeout()))},
  async save(id,c){const s=await client();check(await s.from('road_closures').upsert(toRow({...c,id})).abortSignal(timeout()))},
  async remove(id){const s=await client();check(await s.from('road_closures').delete().eq('id',id).abortSignal(timeout()))},
  // Calls back with {user, role} (role is admin, editor or null) on every sign-in change
  onUser(cb,onError){onUserChange=cb;onUserError=onError;client().catch(onError)},
  async signIn(email,password){const s=await client();check(await s.auth.signInWithPassword({email,password}))},
  // 'local' keeps the same login signed in to the project tracker
  async signOut(){const s=await client();check(await s.auth.signOut({scope:'local'}))},
  async changePassword(password){const s=await client();check(await s.auth.updateUser({password}))},
  // Managing users needs a secret key, so it runs in the road-closure-users function
  async users(action,body={}){
    const s=await client(),{data,error}=await s.functions.invoke('road-closure-users',{body:{...body,action},signal:timeout()});
    if(!error)return data;
    const said=await error.context?.json?.().catch(()=>null);
    throw new Error(said?.error||'The server is not answering. Try again.');
  }
};
}
