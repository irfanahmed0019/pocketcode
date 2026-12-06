/* PocketCode: AI panel, Termux hand-off, Android app link. Keys stay on this device. */
(function(){
const $=s=>document.querySelector(s);
const K="pc.ai.v1";
const PRESETS={
  groq:{label:"Groq (free tier)",base:"https://api.groq.com/openai/v1",model:"llama-3.3-70b-versatile",link:"https://console.groq.com/keys"},
  gemini:{label:"Google Gemini (free tier)",base:"https://generativelanguage.googleapis.com/v1beta/openai",model:"gemini-2.0-flash",link:"https://aistudio.google.com/apikey"},
  openrouter:{label:"OpenRouter (free models)",base:"https://openrouter.ai/api/v1",model:"meta-llama/llama-3.3-70b-instruct:free",link:"https://openrouter.ai/keys"},
  custom:{label:"Custom (any OpenAI-compatible API)",base:"",model:"",link:""}
};
let cfg=(()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return {}}})();
let msgs=[],busy=false,ctrl=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function toast(m){const t=$("#toast");if(!t)return;t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,2400)}
function saveCfg(){localStorage.setItem(K,JSON.stringify(cfg))}
function ctx(){
  const S=window.__S&&window.__S();if(!S)return"";
  const ed=window.__editor;let sel="";try{const m=ed.getModel(),s=ed.getSelection();if(s&&!s.isEmpty())sel=m.getValueInRange(s)}catch(e){}
  const list=Object.keys(S.files).slice(0,60).join(", ");
  const cur=S.active&&S.files[S.active]!=null?S.files[S.active]:"";
  return `Project files: ${list}\nOpen file: ${S.active}\n----\n${cur.slice(0,12000)}\n----`+(sel?`\nSelected code:\n${sel.slice(0,4000)}`:"");
}
function panel(){
  let p=$("#aiPanel");if(p)return p;
  p=document.createElement("div");p.id="aiPanel";p.hidden=true;
  p.innerHTML=`<div class="ai-h"><b>AI assistant</b><span id="aiModel" class="muted"></span><div class="grow"></div><button class="mini" id="aiSet">Settings</button><button class="mini" id="aiClr">Clear</button><button class="mini" id="aiX">Close</button></div>
  <div id="aiLog"></div>
  <div class="ai-f"><label class="ai-ctx"><input type="checkbox" id="aiCtx" checked> Include open file</label>
  <div class="ai-in"><textarea id="aiTxt" rows="2" placeholder="Ask about your code, or say what to build"></textarea><button id="aiSend">Send</button></div></div>`;
  document.body.appendChild(p);
  $("#aiX").onclick=()=>p.hidden=true;
  $("#aiSet").onclick=settings;
  $("#aiClr").onclick=()=>{msgs=[];render()};
  $("#aiSend").onclick=send;
  $("#aiTxt").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();send()}});
  return p;
}
function render(){
  const L=$("#aiLog");
  if(!msgs.length){L.innerHTML=`<div class="ai-empty"><p><b>Bring your own AI.</b></p><p class="muted">Add a free API key (Groq or Gemini work on free plans) in Settings. The key is stored only on this device and sent only to the provider you pick.</p></div>`;return}
  L.innerHTML=msgs.map((m,i)=>`<div class="ai-m ${m.role}">${fmt(m.content,i)}</div>`).join("");
  L.querySelectorAll("[data-ins]").forEach(b=>b.onclick=()=>{const c=blocks[b.dataset.ins];insert(c)});
  L.querySelectorAll("[data-rep]").forEach(b=>b.onclick=()=>{const c=blocks[b.dataset.rep];replaceFile(c)});
  L.querySelectorAll("[data-cp]").forEach(b=>b.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(blocks[b.dataset.cp]).then(()=>toast("Copied"))});
  L.scrollTop=L.scrollHeight;
}
let blocks=[];
function fmt(t,i){
  if(i===0)blocks=[];
  return esc(t).replace(/```[a-zA-Z0-9]*\n([\s\S]*?)(```|$)/g,(m,code)=>{
    const raw=code.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
    const n=blocks.push(raw)-1;
    return `<pre><code>${code}</code></pre><div class="ai-act"><button data-ins="${n}">Insert at cursor</button><button data-rep="${n}">Replace file</button><button data-cp="${n}">Copy</button></div>`;
  }).replace(/\n/g,"<br>");
}
function insert(c){const ed=window.__editor;if(!ed)return;const s=ed.getSelection();ed.executeEdits("ai",[{range:s,text:c,forceMoveMarkers:true}]);ed.focus();$("#aiPanel").hidden=true;toast("Inserted")}
function replaceFile(c){const ed=window.__editor;if(!ed)return;if(!confirm("Replace the whole open file with this code? You can undo with the undo button."))return;const m=ed.getModel();ed.executeEdits("ai",[{range:m.getFullModelRange(),text:c}]);ed.focus();$("#aiPanel").hidden=true;toast("File replaced")}
function settings(){
  const sh=$("#sheet"),b=$("#sheetBody");
  const cur=cfg.preset||"groq";
  b.innerHTML=`<h3>AI settings</h3><p>Pick a provider and paste your own API key. It stays on this device.</p>
  <label>Provider</label><select id="aP" style="width:100%;padding:12px;border-radius:8px;background:#1e1e1e;color:#fff;border:1px solid #3c3c3c;font-size:15px">${Object.entries(PRESETS).map(([k,v])=>`<option value="${k}" ${k===cur?"selected":""}>${v.label}</option>`).join("")}</select>
  <label>API base URL</label><input id="aB" value="${esc(cfg.base||PRESETS[cur].base)}" autocapitalize="off">
  <label>Model</label><input id="aM" value="${esc(cfg.model||PRESETS[cur].model)}" autocapitalize="off">
  <label>API key</label><div class="r2"><input id="aK" type="password" value="${esc(cfg.key||"")}" autocapitalize="off" autocomplete="off"><button id="aPaste">Paste</button></div>
  <p id="aLink"></p><button class="go" id="aSave">Save</button><button class="cancel">Cancel</button>`;
  sh.hidden=false;sh.onclick=e=>{if(e.target.id==="sheet")sh.hidden=true};
  const upd=()=>{const p=PRESETS[$("#aP").value];$("#aLink").innerHTML=p.link?`Get a free key: <a href="${p.link}" target="_blank" rel="noopener">${p.link.replace("https://","")}</a>`:""};
  $("#aP").onchange=()=>{const p=PRESETS[$("#aP").value];$("#aB").value=p.base;$("#aM").value=p.model;upd()};upd();
  $("#aPaste").onclick=async()=>{try{$("#aK").value=(await navigator.clipboard.readText()).trim()}catch(e){toast("Long-press the box and paste")}};
  b.querySelector(".cancel").onclick=()=>sh.hidden=true;
  $("#aSave").onclick=()=>{cfg={preset:$("#aP").value,base:$("#aB").value.trim().replace(/\/+$/,""),model:$("#aM").value.trim(),key:$("#aK").value.trim()};saveCfg();sh.hidden=true;$("#aiModel").textContent=cfg.model||"";toast("Saved")};
}
async function send(){
  if(busy){ctrl&&ctrl.abort();return}
  const t=$("#aiTxt").value.trim();if(!t)return;
  if(!cfg.key||!cfg.base||!cfg.model){toast("Add your API key first");return settings()}
  $("#aiTxt").value="";
  const withCtx=$("#aiCtx").checked;
  msgs.push({role:"user",content:t});
  const out={role:"assistant",content:""};msgs.push(out);render();
  const sys="You are a coding assistant inside PocketCode, a mobile IDE. Be concise. Put code in fenced blocks. When you change a file, give the full updated file.";
  const hist=msgs.slice(0,-1).map(m=>({role:m.role,content:m.content}));
  if(withCtx)hist[hist.length-1].content=t+"\n\n[Context]\n"+ctx();
  busy=true;$("#aiSend").textContent="Stop";ctrl=new AbortController();
  try{
    const r=await fetch(cfg.base+"/chat/completions",{method:"POST",signal:ctrl.signal,headers:{"content-type":"application/json","authorization":"Bearer "+cfg.key},body:JSON.stringify({model:cfg.model,stream:true,messages:[{role:"system",content:sys},...hist]})});
    if(!r.ok){let e="";try{e=(await r.text()).slice(0,300)}catch(_){}throw new Error("HTTP "+r.status+" "+e)}
    const rd=r.body.getReader(),dec=new TextDecoder();let buf="";
    for(;;){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
      let i;while((i=buf.indexOf("\n"))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
        if(!line.startsWith("data:"))continue;const d=line.slice(5).trim();if(d==="[DONE]")continue;
        try{const j=JSON.parse(d);const c=j.choices&&j.choices[0]&&j.choices[0].delta&&j.choices[0].delta.content;if(c){out.content+=c;render()}}catch(_){}}}
    if(!out.content)out.content="(empty reply)";
  }catch(e){out.content+=(out.content?"\n\n":"")+(e.name==="AbortError"?"Stopped.":"Error: "+e.message+(String(e.message).includes("Failed to fetch")?" (check the base URL and your connection; some providers block browser calls)":""))}
  busy=false;ctrl=null;$("#aiSend").textContent="Send";render();
}
function openAI(){const p=panel();p.hidden=false;$("#aiModel").textContent=cfg.model||"";render();if(!cfg.key)setTimeout(settings,150)}
/* titlebar button */
const run=$("#btnRun");
if(run){const b=document.createElement("button");b.className="tb";b.id="btnAI";b.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span class="hide-m">AI</span>';b.onclick=openAI;run.parentNode.insertBefore(b,run)}
/* Termux hand-off: handled in the Terminal tab (termux.js) */
function termux(){const t=document.querySelector('#bottomnav [data-v=terminal]')||document.querySelector('#activity [data-v=terminal]');t&&t.click();setTimeout(()=>{const m=document.querySelector('#tmxBar [data-m=termux]');m&&m.click()},120)}
const gp=$("#gitPane");
if(gp){
  const add=(id,html,fn,cls)=>{const x=document.createElement("button");x.className="blk"+(cls?" "+cls:"");x.id=id;x.innerHTML=html;x.onclick=fn;gp.appendChild(x)};
  add("gAI","AI assistant (your own API key)",openAI);
  add("gTermux","Local terminal: connect Termux",termux);
  if(!/PocketCodeApp/.test(navigator.userAgent))add("gApk","Get the Android app (APK)",()=>{location.href="/PocketCode.apk"},"ghost");
}
})();
