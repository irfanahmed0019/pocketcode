(function(){
const $=s=>document.querySelector(s);
const KEY="pocketcode.project.v1";
let S=load()||fresh("html");
let cm,docs={},errCount=0,timer;

function fresh(t){const T=TEMPLATES[t];return{name:t+"-project",files:{...T.files},open:Object.keys(T.files),active:Object.keys(T.files)[0]}}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));return s&&s.files&&Object.keys(s.files).length?s:null}catch(e){return null}}
function save(){localStorage.setItem(KEY,JSON.stringify(S))}
function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,2600)}
function mode(n){const e=n.split(".").pop().toLowerCase();return{html:"htmlmixed",htm:"htmlmixed",css:"css",js:"javascript",jsx:"javascript",mjs:"javascript",json:{name:"javascript",json:true},vue:"htmlmixed",md:"markdown"}[e]||"text/plain"}

function initEditor(){
  cm=CodeMirror.fromTextArea($("#editor"),{theme:"material-darker",lineNumbers:true,lineWrapping:false,tabSize:2,indentWithTabs:false,indentUnit:2,autoCloseBrackets:true,autoCloseTags:true,matchBrackets:true,
    inputStyle:"contenteditable",
    extraKeys:{Tab:c=>c.somethingSelected()?c.indentSelection("add"):c.replaceSelection("  ","end"),"Shift-Tab":c=>c.indentSelection("subtract"),"Ctrl-Enter":run,"Cmd-Enter":run,"Ctrl-S":()=>{save();toast("Saved")},"Cmd-S":()=>{save();toast("Saved")}}});
  cm.on("change",()=>{S.files[S.active]=cm.getValue();save();if($("#autoRun").checked){clearTimeout(timer);timer=setTimeout(run,700)}});
  openFile(S.active);
}
function openFile(n){
  if(!S.files[n])n=Object.keys(S.files)[0];
  S.active=n;if(!S.open.includes(n))S.open.push(n);
  if(!docs[n])docs[n]=CodeMirror.Doc(S.files[n],mode(n));
  cm.swapDoc(docs[n]);renderFiles();cm.focus&&0;save();
}
function renderFiles(){
  $("#projName").textContent=S.name;
  const ul=$("#fileList");ul.innerHTML="";
  Object.keys(S.files).sort().forEach(n=>{
    const li=document.createElement("li");if(n===S.active)li.className="on";
    li.innerHTML=`<span></span><button aria-label="File options">⋯</button>`;li.firstChild.textContent=n;
    li.firstChild.onclick=()=>{openFile(n);$("#files").classList.remove("open")};
    li.lastChild.onclick=()=>fileMenu(n);ul.appendChild(li)});
  S.open=S.open.filter(n=>S.files[n]);
  const bar=$("#openTabs");bar.innerHTML="";
  S.open.forEach(n=>{const b=document.createElement("button");b.textContent=n;if(n===S.active)b.className="on";b.onclick=()=>openFile(n);bar.appendChild(b)});
}
function fileMenu(n){
  dialog(`<h3></h3><button id="a1">Rename</button><button id="a2">Delete</button><button class="ghost" id="a3">Cancel</button>`,d=>{
    d.querySelector("h3").textContent=n;
    d.querySelector("#a1").onclick=()=>{const m=prompt("New name",n);close();if(m&&m!==n&&!S.files[m]){S.files[m]=S.files[n];delete S.files[n];delete docs[n];S.open=S.open.map(x=>x===n?m:x);if(S.active===n)S.active=m;openFile(S.active);run()}};
    d.querySelector("#a2").onclick=()=>{close();if(Object.keys(S.files).length<2)return toast("Keep at least one file");if(confirm("Delete "+n+"?")){delete S.files[n];delete docs[n];S.open=S.open.filter(x=>x!==n);openFile(S.active===n?Object.keys(S.files)[0]:S.active);run()}};
    d.querySelector("#a3").onclick=close})
}
$("#btnNewFile").onclick=()=>{const n=(prompt("File name (e.g. about.html, util.js)")||"").trim();if(!n)return;if(!/^[\w\-./]+$/.test(n))return toast("Use letters, numbers, - _ . only");if(S.files[n])return toast("That file exists");S.files[n]="";docs[n]=null;openFile(n);$("#files").classList.remove("open")};

/* ---------- preview ---------- */
function bundle(){
  let html=S.files["index.html"];
  if(html==null){const h=Object.keys(S.files).find(f=>f.endsWith(".html"));html=h?S.files[h]:"<p style='font-family:sans-serif;padding:20px'>Add an index.html file.</p>"}
  const get=p=>{p=p.replace(/^\.?\//,"").split(/[?#]/)[0];return S.files[p]};
  html=html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,(m,h)=>{const c=get(h);return c!=null&&/stylesheet/i.test(m)?`<style>${c}</style>`:m});
  html=html.replace(/<script\b([^>]*?)src=["']([^"']+)["']([^>]*)><\/script>/gi,(m,a,s,b)=>{const c=get(s);if(c==null)return m;return`<script ${(a+b).replace(/\s+/g," ").trim()}>${c.replace(/<\/script/gi,"<\\/script")}<\/script>`});
  const spy=`<script>(function(){function p(t,a){try{parent.postMessage({pc:1,t:t,m:Array.prototype.map.call(a,function(x){try{return typeof x==="object"?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(" ")},"*")}catch(e){}}
["log","warn","error","info"].forEach(function(k){var o=console[k];console[k]=function(){p(k,arguments);o.apply(console,arguments)}});
window.addEventListener("error",function(e){p("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")])});
window.addEventListener("unhandledrejection",function(e){p("error",["Unhandled: "+(e.reason&&e.reason.message||e.reason)])});})();<\/script>`;
  return /<head[^>]*>/i.test(html)?html.replace(/<head[^>]*>/i,m=>m+spy):spy+html;
}
function run(){errCount=0;$("#errCount").textContent="";$("#console").textContent="";$("#preview").srcdoc=bundle()}
window.addEventListener("message",e=>{const d=e.data;if(!d||!d.pc)return;const c=$("#console");const l=document.createElement("div");l.className=d.t==="error"?"e":d.t==="warn"?"w":"";l.textContent=(d.t==="error"?"✖ ":"› ")+d.m;c.appendChild(l);c.scrollTop=1e9;if(d.t==="error"){errCount++;$("#errCount").textContent="("+errCount+")"}});
$("#btnRun").onclick=()=>{run();setView("preview")};
$("#btnReload").onclick=run;
$("#btnConsole").onclick=()=>{const c=$("#console");c.hidden=!c.hidden};

/* ---------- views / chrome ---------- */
function setView(v){$("#main").dataset.view=v;document.querySelectorAll("#mobTabs button").forEach(b=>b.classList.toggle("on",b.dataset.view===v));if(v==="code")setTimeout(()=>cm.refresh(),30)}
document.querySelectorAll("#mobTabs button").forEach(b=>b.onclick=()=>{setView(b.dataset.view);if(b.dataset.view==="preview")run()});
$("#btnFiles").onclick=()=>$("#files").classList.toggle("open");
$("#keyRow").onclick=e=>{const b=e.target.closest("button");if(!b)return;e.preventDefault();if(b.dataset.act==="undo")cm.undo();else if(b.dataset.act==="redo")cm.redo();else cm.replaceSelection(b.dataset.i==="\t"?"  ":b.dataset.i,"end");cm.focus()};
$("#keyRow").addEventListener("mousedown",e=>e.preventDefault());
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();run()}});

function dialog(html,init){const d=$("#dlgBody");d.innerHTML=html;$("#dlg").hidden=false;init&&init(d);$("#dlg").onclick=e=>{if(e.target.id==="dlg")close()}}
function close(){$("#dlg").hidden=true;$("#menu").hidden=true}
$("#btnMenu").onclick=()=>$("#menu").hidden=false;
$("#menu").onclick=e=>{const m=e.target.dataset.m;if(e.target.id==="menu"||m==="close")return close();if(!m)return;close();({new:newProject,zip:zip,github:github,vercel:vercel,help:help,fs:fs})[m]()};

function newProject(){dialog(`<h3>New project</h3><p>This replaces the current project on this phone. Download the ZIP first if you want to keep it.</p>
${Object.entries(TEMPLATES).map(([k,t])=>`<button data-t="${k}">${t.name}</button>`).join("")}<button class="ghost" id="c">Cancel</button>`,d=>{
  d.querySelector("#c").onclick=close;
  d.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{S=fresh(b.dataset.t);docs={};close();openFile(S.active);run();setView("code")})})}

async function zip(){const z=new JSZip();Object.entries(S.files).forEach(([n,c])=>z.file(n,c));const b=await z.generateAsync({type:"blob"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=S.name+".zip";a.click();toast("ZIP downloaded")}

function help(){dialog(`<h3>How it works</h3><ul><li>Write HTML, CSS, JS, React or Vue in the editor. Your Bluetooth keyboard works as normal (Ctrl/Cmd+Enter runs, Tab indents).</li><li>The preview updates as you type. Errors show under <b>Console</b>.</li><li>Your project is saved on this phone automatically.</li><li><b>Push to GitHub</b> and <b>Deploy to Vercel</b> talk to those services directly using a token you paste once. The phone only sends your files. Vercel's cloud hosts the site, so nothing heavy runs on your phone.</li><li>React and Vue work without a build step (loaded from a CDN in the browser).</li></ul><button class="pri" id="c">Got it</button>`,d=>d.querySelector("#c").onclick=close)}

/* ---------- GitHub ---------- */
function github(){
  dialog(`<h3>Push to GitHub</h3>
  <p><b>One-time setup (30 seconds):</b></p>
  <ol><li>Tap <a href="https://github.com/settings/tokens/new?scopes=repo&description=PocketCode&default_expires_at=none" target="_blank" rel="noopener"><b>Create token</b></a>. It is already filled in. Scroll down, tap <b>Generate token</b>, copy it.</li><li>Come back here and tap <b>Paste</b>.</li></ol>
  <p>Saved only on this phone, so next time it is one tap.</p>
  <label>GitHub token<div class="row"><input id="gt" type="password" autocomplete="off" placeholder="ghp_..."><button class="pasteb" id="pg" style="width:auto;margin:6px 0 0">Paste</button></div></label>
  <label>Repository name<input id="gr" placeholder="my-first-site"></label>
  <label>Commit message<input id="gm" value="Update from PocketCode"></label>
  <p id="gs"></p>
  <div class="row"><button class="ghost" id="c">Cancel</button><button class="pri" id="go">Push</button></div>`,d=>{
    d.querySelector("#pg").onclick=async()=>{try{d.querySelector("#gt").value=(await navigator.clipboard.readText()).trim()}catch(e){toast("Long-press the box and paste")}};
    d.querySelector("#gt").value=localStorage.getItem("pc.gh")||"";
    d.querySelector("#gr").value=localStorage.getItem("pc.ghrepo")||S.name;
    d.querySelector("#c").onclick=close;
    d.querySelector("#go").onclick=async()=>{
      const tok=d.querySelector("#gt").value.trim(),repo=d.querySelector("#gr").value.trim().replace(/[^\w.\-]/g,"-"),msg=d.querySelector("#gm").value||"Update";
      const st=d.querySelector("#gs");const say=(t,c)=>{st.className=c||"";st.textContent=t};
      if(!tok||!repo)return say("Token and repository name are needed","bad");
      localStorage.setItem("pc.gh",tok);localStorage.setItem("pc.ghrepo",repo);
      const H={Authorization:"Bearer "+tok,Accept:"application/vnd.github+json","Content-Type":"application/json"};
      const api=(p,o)=>fetch("https://api.github.com"+p,Object.assign({headers:H},o));
      try{
        say("Checking token...");let r=await api("/user");if(!r.ok)throw new Error("Token not accepted ("+r.status+")");const user=(await r.json()).login;
        say("Looking for "+user+"/"+repo+"...");r=await api(`/repos/${user}/${repo}`);
        if(r.status===404){say("Creating repository...");r=await api("/user/repos",{method:"POST",body:JSON.stringify({name:repo,private:false,description:"Built with PocketCode"})});if(!r.ok)throw new Error("Could not create repo ("+r.status+")")}
        else if(!r.ok)throw new Error("Repo check failed ("+r.status+")");
        let i=0;const names=Object.keys(S.files);
        for(const n of names){i++;say(`Uploading ${i}/${names.length}: ${n}`);
          let sha;const g=await api(`/repos/${user}/${repo}/contents/${encodeURI(n)}`);if(g.ok)sha=(await g.json()).sha;
          const b64=btoa(unescape(encodeURIComponent(S.files[n])));
          const p=await api(`/repos/${user}/${repo}/contents/${encodeURI(n)}`,{method:"PUT",body:JSON.stringify({message:msg,content:b64,sha})});
          if(!p.ok)throw new Error("Upload failed for "+n+" ("+p.status+")")}
        st.className="ok";st.innerHTML=`Pushed ${names.length} files. <a target="_blank" rel="noopener" href="https://github.com/${user}/${repo}">Open repo</a><button class="pri" style="margin-top:10px" onclick="window.open('https://vercel.com/new/import?s='+encodeURIComponent('https://github.com/${user}/${repo}'),'_blank')">Next: Deploy this repo on Vercel</button>`;
      }catch(e){say(e.message,"bad")}}})
}

/* ---------- Vercel ---------- */
function vercel(){
  dialog(`<h3>Deploy to Vercel</h3>
  <p><b>One-time setup:</b></p>
  <ol><li>Tap <a href="https://vercel.com/account/tokens" target="_blank" rel="noopener"><b>Open Vercel tokens</b></a> (sign in with GitHub, free).</li><li>Tap <b>Create</b>, name it PocketCode, copy the token, come back and tap <b>Paste</b>.</li></ol>
  <p>No token yet? Skip this: use <b>Push to GitHub</b>, then its <b>Deploy this repo on Vercel</b> button.</p>
  <label>Vercel token<div class="row"><input id="vt" type="password" autocomplete="off"><button class="pasteb" id="pv" style="width:auto;margin:6px 0 0">Paste</button></div></label>
  <label>Project name<input id="vn"></label>
  <p id="vs"></p>
  <div class="row"><button class="ghost" id="c">Cancel</button><button class="pri" id="go">Deploy</button></div>`,d=>{
    d.querySelector("#vt").value=localStorage.getItem("pc.vc")||"";
    d.querySelector("#pv").onclick=async()=>{try{d.querySelector("#vt").value=(await navigator.clipboard.readText()).trim()}catch(e){toast("Long-press the box and paste")}};
    d.querySelector("#vn").value=localStorage.getItem("pc.vcname")||S.name;
    d.querySelector("#c").onclick=close;
    d.querySelector("#go").onclick=async()=>{
      const tok=d.querySelector("#vt").value.trim(),name=d.querySelector("#vn").value.trim().toLowerCase().replace(/[^a-z0-9\-]/g,"-").slice(0,50);
      const st=d.querySelector("#vs");const say=(t,c)=>{st.className=c||"";st.textContent=t};
      if(!tok||!name)return say("Token and project name are needed","bad");
      localStorage.setItem("pc.vc",tok);localStorage.setItem("pc.vcname",name);
      try{say("Sending files to Vercel...");
        const files=Object.entries(S.files).map(([file,data])=>({file,data}));
        const r=await fetch("https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1",{method:"POST",headers:{Authorization:"Bearer "+tok,"Content-Type":"application/json"},body:JSON.stringify({name,files,target:"production",projectSettings:{framework:null,buildCommand:"",outputDirectory:"."}})});
        const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||("Deploy failed ("+r.status+")"));
        const url="https://"+j.url;st.className="ok";st.innerHTML=`Deploying... <a target="_blank" rel="noopener" href="${url}">${j.url}</a>`;
        for(let i=0;i<30;i++){await new Promise(x=>setTimeout(x,2000));const s=await(await fetch("https://api.vercel.com/v13/deployments/"+j.id,{headers:{Authorization:"Bearer "+tok}})).json();
          if(s.readyState==="READY"){const alias=(s.alias&&s.alias[0])||j.url;st.innerHTML=`Live! <a target="_blank" rel="noopener" href="https://${alias}">https://${alias}</a>`;return}
          if(s.readyState==="ERROR"||s.readyState==="CANCELED")throw new Error("Vercel build failed")}
      }catch(e){say(e.message,"bad")}}})
}

initEditor();run();
function fs(){let z=+(localStorage.getItem("pc.fs")||14);z=z>=20?12:z+2;localStorage.setItem("pc.fs",z);applyFs();toast("Text size "+z)}
function applyFs(){const z=localStorage.getItem("pc.fs")||14;document.querySelector(".CodeMirror").style.fontSize=z+"px";cm.refresh()}
window.__fs=fs;applyFs();
if(window.visualViewport){const f=()=>{document.body.style.height=visualViewport.height+"px";cm.refresh()};visualViewport.addEventListener("resize",f)}
if(innerWidth>=900)setView("code");
})();
