/* JobPilot - core logic (pure functions exported for tests) */
const TECH = ["python","sql","javascript","typescript","html","css","react","node.js","java","c++","c#","flask","django","fastapi","streamlit","tensorflow","keras","pytorch","scikit-learn","pandas","numpy","opencv","nlp","nltk","computer vision","deep learning","machine learning","cnn","transfer learning","llm","rag","prompt engineering","generative ai","langchain","huggingface","power bi","tableau","excel","git","github","docker","kubernetes","aws","azure","gcp","rest api","api","mongodb","mysql","postgresql","linux","ci/cd","agile","data analysis","data science","data visualization","etl","spark","hadoop","jupyter","chatbot","pwa","testing","automation","selenium","communication","problem solving","teamwork","ollama","chromadb","vector database","mlops","statistics","regression","classification","clustering","research","deployment","microservices","oop","data structures","algorithms"];
const STOP = new Set("the and for with you our are will have has this that from your their who can all any not but use used using work team role job years year experience must should able including other more strong good skills skill knowledge ability required preferred responsibilities requirements looking join company about etc within across new help well also into out per via over such may least plus based related understanding working develop developing development build building".split(" "));

function resumeText(p){return JSON.stringify(p).toLowerCase();}
function hasTerm(text,t){
  const esc=t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return new RegExp("(^|[^a-z0-9+#])"+esc+"($|[^a-z0-9+#])","i").test(text);
}
function extractKeywords(jd){
  const low=jd.toLowerCase(), out=new Map();
  for(const t of TECH) if(hasTerm(low,t)) out.set(t,(out.get(t)||0)+3);
  const freq={};
  (low.match(/[a-z][a-z0-9+#.\-]{2,}/g)||[]).forEach(w=>{w=w.replace(/[.\-]+$/,"");if(!STOP.has(w))freq[w]=(freq[w]||0)+1;});
  Object.entries(freq).filter(([w,n])=>n>=3&&!out.has(w)).forEach(([w,n])=>out.set(w,n));
  return [...out.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30).map(x=>x[0]);
}
function analyze(jd,profile){
  const kws=extractKeywords(jd), txt=resumeText(profile);
  const matched=kws.filter(k=>hasTerm(txt,k)), missing=kws.filter(k=>!hasTerm(txt,k));
  return {kws,matched,missing,score:kws.length?Math.round(100*matched.length/kws.length):0};
}
function jobScore(job,profile){
  const base=(job.title+" "+(job.description||"")).toLowerCase(), txt=resumeText(profile);
  const kws=extractKeywords(base);
  let s=(job.description&&kws.length)?100*kws.filter(k=>hasTerm(txt,k)).length/kws.length:40;
  const t=job.title.toLowerCase();
  if(/junior|fresher|intern|associate|entry|trainee|graduate/.test(t)) s+=15;
  if(/senior|lead|principal|staff|manager|architect|head|sr\b|iii|ii\b/.test(t)) s-=30;
  if(/python|ml|machine learning|ai\b|data|software|developer|full ?stack/.test(t)) s+=20;
  return Math.max(0,Math.min(100,Math.round(s)));
}
function tailorLocal(profile,jd,title){
  const kws=extractKeywords(jd), p=JSON.parse(JSON.stringify(profile));
  const hits=s=>kws.filter(k=>hasTerm(s.toLowerCase(),k)).length;
  p.skills=p.skills.map(([g,v])=>[g,v.split(/,\s*/).sort((a,b)=>hits(b)-hits(a)).join(", ")]);
  p.skills.sort((a,b)=>hits(b[1])-hits(a[1]));
  p.projects.sort((a,b)=>hits(JSON.stringify(b))-hits(JSON.stringify(a)));
  p.experience.forEach(x=>x.bullets.sort((a,b)=>hits(b)-hits(a)));
  if(title) p.headline=title+" | "+(profile.headline.split("|")[1]||"").trim();
  return p;
}
async function tailorAI(profile,jd,title,key,model){
  const sys="You tailor resumes for ATS. Rules: output ONLY one JSON object, no prose. Same schema as the input resume plus a 'gaps' array of strings. Never invent employers, dates, degrees, certifications, tools or experience. You may reorder sections/bullets, reword bullets using the job description's exact keywords ONLY where the candidate's existing content supports them, and rewrite the summary. Keywords the candidate does not have go ONLY in 'gaps' with a short note on how to learn or evidence them. Keep it concise enough for one A4 page. Use plain text, no markdown.";
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model,max_tokens:4000,system:sys,messages:[{role:"user",content:"JOB TITLE: "+title+"\n\nJOB DESCRIPTION:\n"+jd+"\n\nRESUME JSON:\n"+JSON.stringify(profile)}]})});
  if(!r.ok) throw new Error("API "+r.status+": "+(await r.text()).slice(0,200));
  const t=(await r.json()).content.map(c=>c.text||"").join("");
  const m=t.match(/\{[\s\S]*\}/); if(!m) throw new Error("No JSON in reply");
  return JSON.parse(m[0]);
}
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function renderResume(p){
  const c=p.contact, ul=a=>"<ul>"+a.map(b=>"<li>"+esc(b)+"</li>").join("")+"</ul>";
  return `<h1>${esc(p.name)}</h1><div class="c">${esc(p.headline)}</div>
<div class="c">${[c.location,c.email||"[email]",c.phone||"[phone]",c.linkedin,c.github].map(esc).join(" | ")}</div>
<h2>Professional Summary</h2><div>${esc(p.summary)}</div>
<h2>Technical Skills</h2>${p.skills.map(([g,v])=>`<div><b>${esc(g)}:</b> ${esc(v)}</div>`).join("")}
<h2>Experience</h2>${p.experience.map(x=>`<div class="r"><span><b>${esc(x.title)}</b>, ${esc(x.org)}</span><span>${esc(x.dates)}</span></div>${ul(x.bullets)}`).join("")}
<h2>Projects</h2>${p.projects.map(x=>`<div><b>${esc(x.name)}</b></div>${ul(x.bullets)}`).join("")}
<h2>Apps Created</h2>${p.apps.map((a,i)=>`<div>${i+1}. ${esc(a)}</div>`).join("")}
<h2>Education</h2>${p.education.map(([a,b,d])=>`<div class="r"><span><b>${esc(a)}</b>, ${esc(b)}</span><span>${esc(d)}</span></div>`).join("")}
<h2>Certifications &amp; Achievements</h2>${ul(p.certifications)}`;
}
if(typeof module!=="undefined"){module.exports={extractKeywords,analyze,jobScore,tailorLocal,renderResume,hasTerm};}
else{
/* ---------- UI ---------- */
const $=id=>document.getElementById(id), LS=localStorage;
const get=(k,d)=>{try{return JSON.parse(LS.getItem(k))??d}catch{return d}};
let DEFAULT=null, profile=null, JOBS=[], tailored=null;
const settings=Object.assign({url:"jobs.json",min:0,model:"claude-sonnet-5-5",key:""},get("jp_settings",{}));

async function init(){
  DEFAULT=await (await fetch("profile.json")).json();
  profile=get("jp_profile",null)||DEFAULT;
  $("s-url").value=settings.url;$("s-min").value=settings.min;$("s-model").value=settings.model;$("s-key").value=settings.key;
  paintProfile();await loadJobs();
  if("serviceWorker" in navigator){
    const reg=await navigator.serviceWorker.register("sw.js");
    try{const ps=await navigator.serviceWorker.ready; if(ps.periodicSync) await ps.periodicSync.register("jobs-daily",{minInterval:12*3600*1000});}catch{}
  }
}
function paintProfile(){
  $("c-email").value=profile.contact.email;$("c-phone").value=profile.contact.phone;$("c-headline").value=profile.headline;
  $("profile-json").value=JSON.stringify(profile,null,1);$("resume-base").innerHTML=renderResume(profile);
}
async function loadJobs(){
  try{
    const d=await (await fetch(settings.url+(settings.url.includes("?")?"&":"?")+"t="+Date.now(),{cache:"no-store"})).json();
    JOBS=d.jobs||[];$("updated").textContent="Updated "+(d.updated||"").slice(0,16).replace("T"," ");
    notifyNew();
  }catch(e){$("updated").textContent="Offline - showing last data";}
  paintJobs();
}
function ageDays(j){const t=Date.parse(j.posted.length<=10?j.posted+"T00:00:00Z":j.posted);return (Date.now()-t)/864e5;}
function paintJobs(){
  const w=+$("win").value,q=$("q").value.toLowerCase();
  const list=JOBS.filter(j=>ageDays(j)<=w&&(j.title+j.company+j.location).toLowerCase().includes(q))
    .map(j=>({...j,s:jobScore(j,profile)})).sort((a,b)=>b.s-a.s);
  $("jobs").innerHTML=list.length?list.map(j=>`<div class="job"><span class="score ${j.s>=60?"hi":""}">${j.s}%</span>
   <h3>${esc(j.title)}</h3><div class="meta">${esc(j.company)} - ${esc(j.location)} - ${esc(j.posted.slice(0,10))}</div>
   <div class="row"><a href="${esc(j.url)}" target="_blank" rel="noopener">Open on Indeed</a><button class="ghost" data-tailor="${esc(j.id)}">Tailor resume</button></div></div>`).join("")
   :`<div class="card">No jobs in this window. Try a wider range, or tap Refresh.</div>`;
}
async function notifyNew(){
  if(Notification.permission!=="granted")return;
  const seen=new Set(get("jp_seen",[]));
  const fresh=JOBS.filter(j=>ageDays(j)<=1&&!seen.has(j.id)&&jobScore(j,profile)>=settings.min);
  JOBS.forEach(j=>seen.add(j.id));LS.setItem("jp_seen",JSON.stringify([...seen]));
  if(fresh.length){const reg=await navigator.serviceWorker.ready;
    reg.showNotification(fresh.length+" new job"+(fresh.length>1?"s":"")+" (last 24h)",{body:fresh.slice(0,3).map(j=>j.title+" - "+j.company).join("\n"),icon:"icon-192.png",tag:"jobs"});}
}
function printEl(id){
  let a=$("printArea");if(!a){a=document.createElement("div");a.id="printArea";document.body.appendChild(a);}
  a.innerHTML=`<div class="resume">${$(id).innerHTML}</div>`;window.print();
}
function showAnalysis(a){
  $("analysis").hidden=false;
  $("analysis").innerHTML=`<h2>ATS keyword match: ${a.score}%</h2>`+a.matched.map(k=>`<span class="chip m">${esc(k)}</span>`).join("")+a.missing.map(k=>`<span class="chip x">${esc(k)}</span>`).join("")+`<p class="hint">Green = already in your resume. Red = in the JD but not in your resume; add only if you genuinely have it.</p>`;
}
function showTailored(p){tailored=p;$("tailored-card").hidden=false;$("resume-tailored").innerHTML=renderResume(p);
  $("gaps").innerHTML=(p.gaps&&p.gaps.length)?"<p class=hint><b>Gaps:</b> "+p.gaps.map(esc).join("; ")+"</p>":"";
  const a=analyze($("jd").value,p);showAnalysis(a);}
function go(t){document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.id==="tab-"+t));
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.tab===t));scrollTo(0,0);}

document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.tab));
document.querySelectorAll(".printbtn").forEach(b=>b.onclick=()=>printEl(b.dataset.target));
$("win").onchange=$("q").oninput=paintJobs;$("refresh").onclick=loadJobs;
$("jobs").onclick=e=>{const id=e.target.dataset.tailor;if(!id)return;const j=JOBS.find(x=>x.id===id);
  $("t-title").value=j.title;$("jd").value=j.description||"";go("tailor");if(!j.description)$("jd").placeholder="Open the job on Indeed, copy the description and paste it here.";};
$("save-profile").onclick=()=>{try{profile=JSON.parse($("profile-json").value);
  profile.contact.email=$("c-email").value;profile.contact.phone=$("c-phone").value;profile.headline=$("c-headline").value;
  LS.setItem("jp_profile",JSON.stringify(profile));paintProfile();paintJobs();alert("Saved");}catch(e){alert("Invalid JSON: "+e.message);}};
$("c-email").onchange=$("c-phone").onchange=$("c-headline").onchange=()=>$("save-profile").onclick();
$("reset-profile").onclick=()=>{if(confirm("Reset to default resume?")){LS.removeItem("jp_profile");profile=DEFAULT;paintProfile();}};
$("analyze").onclick=()=>{if(!$("jd").value.trim())return alert("Paste a job description");showAnalysis(analyze($("jd").value,profile));};
$("tailor-local").onclick=()=>{if(!$("jd").value.trim())return alert("Paste a job description");showTailored(tailorLocal(profile,$("jd").value,$("t-title").value));};
$("tailor-ai").onclick=async()=>{
  if(!$("jd").value.trim())return alert("Paste a job description");if(!settings.key)return alert("Add your Anthropic API key in Settings");
  const b=$("tailor-ai");b.textContent="Tailoring...";b.disabled=true;
  try{showTailored(await tailorAI(profile,$("jd").value,$("t-title").value,settings.key,settings.model));}
  catch(e){alert("AI tailoring failed: "+e.message);}finally{b.textContent="AI tailor";b.disabled=false;}};
$("save-settings").onclick=()=>{Object.assign(settings,{url:$("s-url").value,min:+$("s-min").value,model:$("s-model").value,key:$("s-key").value});
  LS.setItem("jp_settings",JSON.stringify(settings));loadJobs();alert("Saved");};
$("notif").onclick=async()=>{const r=await Notification.requestPermission();alert(r==="granted"?"Notifications on":"Permission "+r);};
init();
}
