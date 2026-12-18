const V="jobpilot-v1",SHELL=["./","index.html","style.css","app.js","manifest.webmanifest","profile.json","icon-192.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  if(u.pathname.endsWith("jobs.json")){e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put("jobs.json",c));return r;}).catch(()=>caches.match("jobs.json")));return;}
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
self.addEventListener("periodicsync",e=>{if(e.tag==="jobs-daily")e.waitUntil(check());});
async function check(){
  try{
    const d=await (await fetch("jobs.json?t="+Date.now(),{cache:"no-store"})).json();
    const c=await caches.open(V),prev=await c.match("seen-ids"),seen=new Set(prev?await prev.json():[]);
    const fresh=d.jobs.filter(j=>!seen.has(j.id)&&(Date.now()-Date.parse(j.posted.length<=10?j.posted+"T00:00:00Z":j.posted))<864e5);
    await c.put("seen-ids",new Response(JSON.stringify(d.jobs.map(j=>j.id))));
    if(fresh.length)await self.registration.showNotification(fresh.length+" new job(s) in last 24h",{body:fresh.slice(0,3).map(j=>j.title+" - "+j.company).join("\n"),icon:"icon-192.png",tag:"jobs"});
  }catch{}
}
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.openWindow("./"));});
