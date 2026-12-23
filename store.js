/* Where the closet is saved.
   On claude.ai the page uses the storage claude.ai gives it. Anywhere else (the Home Screen app from GitHub)
   everything stays on this phone, in the browser's own database, and is never sent anywhere. */
const Store=(()=>{
const onClaude=!!(window.claude&&window.claude.use),urls={},subs=[];let idb=null,docs={};
const ask=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const done=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||Error("Not saved"))});
async function open(){
  const r=indexedDB.open("closet",1);r.onupgradeneeded=()=>{r.result.createObjectStore("docs");r.result.createObjectStore("photos")};idb=await ask(r);
  const t=idb.transaction(["docs","photos"]),D=t.objectStore("docs"),P=t.objectStore("photos");
  const [k,v,pk,pv]=await Promise.all([ask(D.getAllKeys()),ask(D.getAll()),ask(P.getAllKeys()),ask(P.getAll())]);
  k.forEach((x,i)=>docs[x]=v[i]);pk.forEach((x,i)=>urls[x]=URL.createObjectURL(pv[i]));
}
const snap=p=>({exists:p in docs,id:p.split("/")[1],data:()=>docs[p]});
const all=c=>({docs:Object.keys(docs).filter(k=>k.startsWith(c+"/")).map(snap)});
const watch=(get,f)=>{subs.push(()=>f(get()));f(get())};
const local={
  doc:p=>({async set(v){const t=idb.transaction("docs","readwrite");t.objectStore("docs").put(v,p);await done(t);docs[p]=v;navigator.storage?.persist?.().catch(()=>{})},onSnapshot(f){watch(()=>snap(p),f)}}),
  collection:c=>({onSnapshot(f){watch(()=>all(c),f)}})
};
const photos={async upload(blob){const id="p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),t=idb.transaction("photos","readwrite");t.objectStore("photos").put(blob,id);
  try{await done(t)}catch(e){throw Error("The photo didn't save. Your phone may be out of space.")}urls[id]=URL.createObjectURL(blob);return {id}}};
const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});
return {
  onClaude,
  photo:id=>onClaude?"/_blob/"+encodeURIComponent(id):urls[id]||"",
  async start(){if(onClaude)return {db:await window.claude.use("db"),assets:window.claude.use("assets")};await open();return {db:local,assets:Promise.resolve(photos)}},
  /* one file with every piece, wear and photo */
  async backup(){const t=idb.transaction("photos"),P=t.objectStore("photos"),[k,v]=await Promise.all([ask(P.getAllKeys()),ask(P.getAll())]),out={app:"closet",version:1,docs,photos:{}};
    for(let i=0;i<k.length;i++)out.photos[k[i]]=await b64(v[i]);return new Blob([JSON.stringify(out)],{type:"application/json"})},
  async restore(file){
    const o=JSON.parse(await file.text()),ok=k=>/^(items\/[\w-]{1,80}|log\/\d{4}-\d\d|config\/main)$/.test(k);
    if(o.app!=="closet"||typeof o.docs!=="object"||!Object.keys(o.docs).every(ok))throw Error("That isn't a closet backup.");
    const pics=[];for(const [k,u] of Object.entries(o.photos||{})){const m=/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(u);if(m)pics.push([k,new Blob([Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0))],{type:m[1]})])}
    const t=idb.transaction(["docs","photos"],"readwrite"),D=t.objectStore("docs"),P=t.objectStore("photos");D.clear();P.clear();
    for(const k in o.docs)D.put(o.docs[k],k);for(const [k,b] of pics)P.put(b,k);await done(t);
  }
};
})();
