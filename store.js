// Shared closure storage (Firebase), used by index.html and public.html.
// All closures are in one Firestore document, site/closures, as items.{id}. A visit then
// costs one read however many closures there are, which matters for the free daily limit.
{
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
let appP=null,dbP=null,authP=null;
// Forget a failed load, so that the next call tries again
const once=(get,set,make)=>{if(!get())set(make().catch(e=>{set(null);throw e}));return get()};
const app=()=>once(()=>appP,v=>appP=v,async()=>(await import(SDK+'firebase-app.js')).initializeApp(window.FIREBASE_CONFIG));
const db=()=>once(()=>dbP,v=>dbP=v,async()=>{
  const[a,m]=await Promise.all([app(),import(SDK+'firebase-firestore.js')]),d=m.getFirestore(a);
  if(window.FIREBASE_EMULATOR)m.connectFirestoreEmulator(d,'127.0.0.1',8080);
  return{m,d,ref:m.doc(d,'site','closures')};
});
const auth=()=>once(()=>authP,v=>authP=v,async()=>{
  const[a,m]=await Promise.all([app(),import(SDK+'firebase-auth.js')]),x=m.getAuth(a);
  if(window.FIREBASE_EMULATOR)m.connectAuthEmulator(x,'http://127.0.0.1:9099',{disableWarnings:true});
  return{m,x};
});

window.closureStore={
  configured:!!window.FIREBASE_CONFIG,
  // Calls onRows(rows, stale) now and on every change. stale means the connection is down.
  // onError means nothing could be read, and the watch has ended if ended is true.
  async watch(onRows,onError){
    try{
      const{m,ref}=await db();
      m.onSnapshot(ref,{includeMetadataChanges:true},s=>{
        const stale=s.metadata.fromCache;
        // Offline, a missing document means "unknown", not "no closures"
        if(!s.exists()&&stale)return onError(new Error('No connection'),false);
        onRows(Object.entries((s.data()||{}).items||{}).map(([id,c])=>({...c,id})),stale);
      },e=>onError(e,true));
    }catch(e){onError(e,true)}
  },
  async save(id,c){
    const{m,ref}=await db();
    // updateDoc replaces the whole entry; a merge would keep old one-off dates after a switch to daily
    try{await m.updateDoc(ref,new m.FieldPath('items',id),c)}
    catch(e){if(e.code!=='not-found')throw e;await m.setDoc(ref,{items:{[id]:c}},{merge:true})}
  },
  async remove(id){const{m,ref}=await db();await m.updateDoc(ref,new m.FieldPath('items',id),m.deleteField())},
  // Calls back with {user, admin} on every sign-in change
  async onUser(cb,onError){
    try{
      const{m,x}=await auth();
      m.onAuthStateChanged(x,async user=>{
        if(!user)return cb({user:null,admin:false});
        try{const f=await db();const s=await f.m.getDoc(f.m.doc(f.d,'admins',user.uid));if(x.currentUser===user)cb({user,admin:s.exists()})}
        catch(e){onError(e)}
      });
    }catch(e){onError(e)}
  },
  async signIn(email,pw){const{m,x}=await auth();await m.signInWithEmailAndPassword(x,email,pw)},
  async signOut(){const{m,x}=await auth();await m.signOut(x)},
  async resetPassword(email){const{m,x}=await auth();await m.sendPasswordResetEmail(x,email)}
};
}
