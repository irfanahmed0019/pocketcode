(function(){
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY="pocketcode.studio.v1";
const isMobile=()=>innerWidth<900;
let S=load()||blank();function blank(){return {name:"workspace",tpl:"blank",files:{},open:[],active:null}}
let saveT;function saveSoon(){clearTimeout(saveT);saveT=setTimeout(save,400)}addEventListener("pagehide",()=>{try{save()}catch(e){}}); // {name, tpl, files:{path:content}, open:[], active}
let editor, models={}, collapsed={}, wc=null, shellInput=null, term=null, fit=null, wcState="off", serverUrl=null, tm, syncT;

function load(){try{const s=JSON.parse(localStorage.getItem(KEY));return s&&s.files?s:null}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("Storage full");return}remember();try{window.dispatchEvent(new Event("pc:save"))}catch(e){}}
function remember(){if(!Object.keys(S.files).length)return;try{const j=JSON.stringify(S);if(j.length>1500000)return;localStorage.setItem("pc.ws."+S.name,j);let r=JSON.parse(localStorage.getItem("pc.recent")||"[]");if(r[0]!==S.name){r=[S.name].concat(r.filter(x=>x!==S.name)).slice(0,5);localStorage.setItem("pc.recent",JSON.stringify(r))}}catch(e){}}
function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(tm);tm=setTimeout(()=>t.hidden=true,2600)}
const lang=p=>({js:"javascript",jsx:"javascript",mjs:"javascript",ts:"typescript",tsx:"typescript",json:"json",html:"html",vue:"html",css:"css",scss:"scss",md:"markdown",svg:"xml"}[p.split(".").pop().toLowerCase()]||"plaintext");
/* ---------- on-demand CDN loading (phone boot stays light) ---------- */
function loadScriptOnce(src){return new Promise((ok,bad)=>{if(document.querySelector('script[data-src="'+src+'"]'))return ok();const s=document.createElement("script");s.src=src;s.dataset.src=src;s.onload=ok;s.onerror=()=>bad(new Error("load "+src));document.head.appendChild(s)})}
let jszipP;function ensureJSZip(){if(window.JSZip)return Promise.resolve();if(!jszipP)jszipP=loadScriptOnce("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");return jszipP}
let monacoP;function ensureMonaco(){if(monacoP)return monacoP;monacoP=new Promise((ok,bad)=>{if(!document.querySelector('link[data-name="vs/editor/editor.main"]')){const l=document.createElement("link");l.rel="stylesheet";l.dataset.name="vs/editor/editor.main";l.href="https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs/editor/editor.main.css";document.head.appendChild(l)}loadScriptOnce("https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs/loader.js").then(ok,bad)});return monacoP}


/* ---------- views ---------- */
function setView(v){
  document.body.dataset.view=v;
  $$("#activity button,#bottomnav button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));
  if(v==="terminal"||v==="preview"){panelTab(v);setTimeout(()=>fit&&fit.fit(),50)}
  if(v==="git"){$("#tree").hidden=true;$("#gitPane").hidden=false;$("#sideTitle").textContent="PUBLISH"}
  else if(v==="files"){$("#tree").hidden=false;$("#gitPane").hidden=true;$("#sideTitle").textContent="EXPLORER"}
  if(v==="editor"&&editor)setTimeout(()=>editor.layout(),30);
}
function panelTab(p){["#btnReloadPrev","#btnOpenPrev"].forEach(s=>{const e=$(s);if(e)e.style.display=p==="preview"?"":"none"});$$("#panelTabs [data-p]").forEach(b=>b.classList.toggle("on",b.dataset.p===p));$("#termBox").hidden=p!=="terminal";$("#prevBox").hidden=p!=="preview";if(p==="terminal")setTimeout(()=>fit&&fit.fit(),30)}
$$("#activity button,#bottomnav button").forEach(b=>b.onclick=()=>{
  const v=b.dataset.v;
  if(!isMobile()){ if(v==="files"||v==="git")return setView(v); if(v==="terminal"||v==="preview")return panelTab(v); return editor&&editor.focus() }
  setView(v)});
$$("#panelTabs [data-p]").forEach(b=>b.onclick=()=>panelTab(b.dataset.p));
$("#btnExplorer").onclick=()=>setView("files");

/* ---------- file tree ---------- */
function tree(){const root={d:{},f:[]};Object.keys(S.files).sort().forEach(p=>{const parts=p.split("/");let n=root;parts.slice(0,-1).forEach(d=>{n.d[d]=n.d[d]||{d:{},f:[],path:(n.path?n.path+"/":"")+d};n=n.d[d]});n.f.push(p)});return root}
function renderTree(){
  const box=$("#tree");box.innerHTML="";
  if(!Object.keys(S.files).length){box.innerHTML=`<div class="nofolder"><div class="nfh">NO FOLDER OPENED</div><p>You have not yet opened a folder.</p><button data-n="folder">Open Folder</button><button data-n="recent">Open Recent</button><p>You can open a repository from GitHub without cloning.</p><button data-n="repo">Open Remote Repository</button><button data-n="files">Open File</button><button data-n="new">New File</button></div>`;const A=startActions();box.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>A[b.dataset.n]());$("#projName").textContent="Workspace";return}
  (function walk(n,depth){
    Object.keys(n.d).sort().forEach(k=>{const d=n.d[k];const r=row(depth,(collapsed[d.path]?"▸":"▾"),k,false,()=>{collapsed[d.path]=!collapsed[d.path];renderTree()},d.path,true);box.appendChild(r);if(!collapsed[d.path])walk(d,depth+1)});
    n.f.forEach(p=>box.appendChild(row(depth,"",p.split("/").pop(),p===S.active,()=>{openFile(p);if(isMobile())setView("editor")},p,false)));
  })(tree(),0);
  $("#projName").textContent=S.name;
}
function row(depth,ico,name,on,click,path,isDir){
  const open=ico==="▾";
  const r=document.createElement("div");r.className="row"+(on?" on":"");r.style.paddingLeft=(6+depth*16)+"px";r.setAttribute("role","treeitem");if(isDir)r.setAttribute("aria-expanded",open);
  const chev=isDir?`<svg class="chev${open?" open":""}" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`:'<span class="chev sp"></span>';
  const icon=isDir?`<svg class="fi" viewBox="0 0 16 16"><path d="${open?"M1.5 4.5h4l1 1.5h8v6.5h-13z":"M1.5 3.5h4.5l1 1.5h7.5v7.5h-13z"}" fill="${open?"#dcb67a":"#c09553"}"/></svg>`:fileBadge(name);
  r.innerHTML=chev+`<span class="ico">${icon}</span><span class="nm"></span><button class="dots" aria-label="Options">⋯</button>`;
  r.children[2].textContent=name;r.onclick=e=>{if(e.target.classList.contains("dots"))return;click()};
  r.children[3].onclick=e=>{e.stopPropagation();itemMenu(path,isDir)};
  if(depth>0){let g="";for(let k=0;k<depth;k++)g+=`<i class="ig" style="left:${14+k*16}px"></i>`;r.insertAdjacentHTML("afterbegin",g)}
  return r}
const FB={js:["JS","#f1e05a","#222"],mjs:["JS","#f1e05a","#222"],jsx:["JSX","#61dafb","#222"],ts:["TS","#3178c6","#fff"],tsx:["TSX","#3178c6","#fff"],json:["{}","#cbcb41","#222"],html:["<>","#e44d26","#fff"],css:["#","#42a5f5","#fff"],scss:["#","#cd6799","#fff"],md:["M↓","#519aba","#fff"],py:["PY","#3776ab","#fff"],c:["C","#5c6bc0","#fff"],h:["H","#5c6bc0","#fff"],cpp:["C+","#00599c","#fff"],rs:["RS","#dea584","#222"],java:["J","#e76f00","#fff"],go:["GO","#00add8","#fff"],sh:["$","#4eaa25","#fff"],vue:["V","#41b883","#fff"],svg:["◇","#ffb13b","#222"]};
function fileBadge(n){const e=(n.split(".").pop()||"").toLowerCase();const b=FB[e]||["≡","#6d8086","#fff"];return `<span class="fb" style="background:${b[1]};color:${b[2]}">${b[0]}</span>`}
function fileIcon(n){return ""}
function itemMenu(path,isDir){
  sheet(`<h3></h3><button class="opt" id="m1"><b>Rename</b></button><button class="opt" id="m2"><b>Delete</b></button><button class="cancel">Cancel</button>`,d=>{
    d.querySelector("h3").textContent=path;
    d.querySelector(".cancel").onclick=closeSheet;
    d.querySelector("#m1").onclick=()=>{closeSheet();const n=prompt("New path",path);if(n&&n!==path)rename(path,n.replace(/^\/+/,""),isDir)};
    d.querySelector("#m2").onclick=()=>{closeSheet();if(confirm("Delete "+path+(isDir?" and everything in it":"")+"?"))del(path,isDir)}})}
function inDir(p,dir,isDir){return isDir?p===dir||p.startsWith(dir+"/"):p===dir}
function rename(path,n,isDir){Object.keys(S.files).filter(p=>inDir(p,path,isDir)).forEach(p=>{const np=n+p.slice(path.length);S.files[np]=S.files[p];delete S.files[p];if(models[p]){models[p].dispose();delete models[p]}wcMove(p,np);S.open=S.open.map(x=>x===p?np:x);if(S.active===p)S.active=np});afterChange()}
function del(path,isDir){Object.keys(S.files).filter(p=>inDir(p,path,isDir)).forEach(p=>{delete S.files[p];if(models[p]){models[p].dispose();delete models[p]}wcRm(p);S.open=S.open.filter(x=>x!==p)});if(!S.files[S.active])S.active=S.open[0]||Object.keys(S.files)[0]||null;afterChange()}
function afterChange(){save();renderTree();openFile(S.active)}
$("#btnNewFile").onclick=()=>{const n=(prompt("File path (e.g. src/Header.jsx)")||"").trim().replace(/^\/+/,"");if(!n)return;if(S.files[n]!=null)return toast("Already exists");S.files[n]="";wcWrite(n,"");openFile(n);if(isMobile())setView("editor")};
$("#btnNewFolder").onclick=()=>{const n=(prompt("Folder name")||"").trim().replace(/^\/+|\/+$/g,"");if(!n)return;const p=n+"/.gitkeep";S.files[p]="";wcWrite(p,"");renderTree();save()};

/* ---------- editor ---------- */
const isTouch=()=>isMobile()||matchMedia("(pointer:coarse)").matches;
let cmView=null,cmCur=null,edMode="monaco",simTa=null,simCur=null;
function onModelChange(p,txt){S.files[p]=txt;saveSoon();wcWriteDebounced(p);if(!wc&&$("#autoStatic")&&S.tpl==="static")staticPreview()}
function cmModel(p){
  const m={path:p,state:PCM.makeState(S.files[p]||"",p,txt=>onModelChange(p,txt),(l,c)=>{$("#stPos").textContent=`Ln ${l}, Col ${c}`}),
    dispose(){if(cmCur===m)cmCur=null},
    cur(){return cmCur===m&&cmView?cmView.state:m.state},
    getValue(){return this.cur().doc.toString()},
    getValueInRange(r){return this.cur().doc.sliceString(r.from,r.to)},
    getFullModelRange(){return {from:0,to:this.cur().doc.length}},
    setText(t){if(cmCur===m&&cmView)cmView.dispatch({changes:{from:0,to:cmView.state.doc.length,insert:t}});else m.state=m.state.update({changes:{from:0,to:m.state.doc.length,insert:t}}).state}};
  const ld=PCM.langLoader(p);if(ld)ld().then(ext=>{const eff=PCM.lang.reconfigure(ext);if(cmCur===m&&cmView)cmView.dispatch({effects:eff});else m.state=m.state.update({effects:eff}).state}).catch(()=>{});
  return m}
function simModel(p){const m={path:p,text:S.files[p]||"",dispose(){if(simCur===m)simCur=null},
  cur(){return simCur===m&&simTa?simTa.value:m.text},getValue(){return this.cur()},
  getValueInRange(r){return this.cur().slice(r.from,r.to)},getFullModelRange(){return {from:0,to:this.cur().length}},
  setText(t){m.text=t;if(simCur===m&&simTa)simTa.value=t}};return m}
function modelFor(p){if(!models[p]){if(edMode==="cm")models[p]=cmModel(p);else if(edMode==="simple")models[p]=simModel(p);else{models[p]=monaco.editor.createModel(S.files[p]||"",lang(p),monaco.Uri.parse("file:///"+p));models[p].onDidChangeContent(()=>onModelChange(p,models[p].getValue()))}}return models[p]}
function initSimple(reason){
  try{if(cmView){cmView.destroy();cmView=null}}catch(e){}
  Object.values(models).forEach(m=>{try{m.dispose()}catch(e){}});models={};cmCur=null;
  const host=$("#monaco");host.innerHTML="";edMode="simple";
  const ta=document.createElement("textarea");simTa=ta;ta.id="simpleEd";
  ["autocapitalize:none","autocorrect:off","autocomplete:off","spellcheck:false","enterkeyhint:enter","data-gramm:false","wrap:soft"].forEach(x=>{const [k,v]=x.split(":");ta.setAttribute(k,v)});
  host.appendChild(ta);
  const pos=()=>{const v=ta.value,i=ta.selectionStart,before=v.slice(0,i),ln=before.split("\n").length;$("#stPos").textContent=`Ln ${ln}, Col ${i-before.lastIndexOf("\n")}`};
  ta.addEventListener("input",()=>{if(simCur){simCur.text=ta.value;onModelChange(simCur.path,ta.value)}pos()});
  ["keyup","click","focus"].forEach(ev=>ta.addEventListener(ev,pos));
  ta.addEventListener("keydown",e=>{if(e.key==="Tab"){e.preventDefault();document.execCommand("insertText",false,"  ")}});
  const edit=(from,to,text)=>{ta.focus();ta.setSelectionRange(from,to);if(!document.execCommand("insertText",false,text)){ta.setRangeText(text,from,to,"end");ta.dispatchEvent(new Event("input"))}};
  editor={focus(){ta.focus()},layout(){},
    setModel(m){if(simCur&&simCur!==m)simCur.text=ta.value;simCur=m;ta.value=m.text;ta.scrollTop=0;try{ta.setSelectionRange(0,0)}catch(e){}pos()},
    getModel(){return simCur},
    getSelection(){return {from:ta.selectionStart,to:ta.selectionEnd,isEmpty:()=>ta.selectionStart===ta.selectionEnd}},
    getPosition(){const v=ta.value,i=ta.selectionStart,b=v.slice(0,i);return {lineNumber:b.split("\n").length,column:i-b.lastIndexOf("\n")}},
    setPosition(p){const L=ta.value.split("\n");let off=0;for(let k=0;k<p.lineNumber-1&&k<L.length;k++)off+=L[k].length+1;const i=Math.min(off+p.column-1,ta.value.length);ta.setSelectionRange(i,i)},
    executeEdits(src,ed){const e=ed[0];edit(e.range.from,e.range.to,e.text)},
    trigger(src,act,arg){ta.focus();if(act==="undo")document.execCommand("undo");else if(act==="redo")document.execCommand("redo");else if(act==="type"&&arg)document.execCommand("insertText",false,arg.text)},
    addAction(){},getDomNode(){return host},updateOptions(){},onDidChangeCursorPosition(){}};
  window.__editor=editor;
  if(reason){try{localStorage.setItem("pc.edlog",reason)}catch(e){}toast("Simple editor active")}
  S.open=S.open||[];openFile(S.active||Object.keys(S.files)[0]);
}
function initCM(){
  if(localStorage.getItem("pc.editor")==="simple")return initSimple();
  let done=false;const bail=r=>{if(done)return;done=true;console.warn("CM fallback:",r);initSimple("cm:"+r)};
  const guard=setTimeout(()=>bail("timeout"),9000);
  import("/cm/cm.js?v=11").then(()=>{
    clearTimeout(guard);
    const host=$("#monaco");host.innerHTML="";
    cmView=new PCM.EditorView({parent:host,state:PCM.EditorState.create({doc:""})});
    edMode="cm";
    editor={
      focus(){cmView.focus()},layout(){cmView.requestMeasure()},
      setModel(m){if(cmCur&&cmCur!==m)cmCur.state=cmView.state;cmCur=m;cmView.setState(m.state);const h=m.state.selection.main.head,l=m.state.doc.lineAt(h);$("#stPos").textContent=`Ln ${l.number}, Col ${h-l.from+1}`},
      getModel(){return cmCur},
      getSelection(){const r=cmView.state.selection.main;return {from:r.from,to:r.to,isEmpty:()=>r.empty}},
      getPosition(){const h=cmView.state.selection.main.head,l=cmView.state.doc.lineAt(h);return {lineNumber:l.number,column:h-l.from+1}},
      setPosition(p){const l=cmView.state.doc.line(Math.min(p.lineNumber,cmView.state.doc.lines));const pos=Math.min(l.from+p.column-1,l.to);cmView.dispatch({selection:{anchor:pos},scrollIntoView:true})},
      executeEdits(src,ed){const e=ed[0],r=e.range;cmView.dispatch({changes:{from:r.from,to:r.to,insert:e.text},selection:{anchor:r.from+e.text.length},scrollIntoView:true,userEvent:"input"})},
      trigger(src,act,arg){if(act==="undo")PCM.undo(cmView);else if(act==="redo")PCM.redo(cmView);else if(act==="type"&&arg)cmView.dispatch(cmView.state.replaceSelection(arg.text),{scrollIntoView:true,userEvent:"input.type"})},
      addAction(){},getDomNode(){return host},updateOptions(){},onDidChangeCursorPosition(){}};
    window.__editor=editor;
    S.open=S.open||[];openFile(S.active||Object.keys(S.files)[0]);
    // health check: the editor must really be on screen, otherwise use the simple editor
    const check=n=>setTimeout(()=>{if(done)return;try{
      const ed=$("#editorBox").getBoundingClientRect(),c=cmView.dom.getBoundingClientRect(),ct=cmView.contentDOM;
      const visible=ed.height>0&&getComputedStyle($("#monaco")).display!=="none"&&$("#welcome").hidden;
      if(!visible){if(n<6)return check(n+1);return}
      if(!(c.height>40&&ct&&ct.isContentEditable&&cmView.dom.isConnected&&cmView.dom.querySelector(".cm-line")))return bail("render h="+Math.round(c.height));
      done=true;clearTimeout(guard)}catch(e){bail("check "+e.message)}},700);
    window.__cmRecheck=()=>{if(!done)check(0)};check(0);
  }).catch(e=>bail("load "+(e&&e.message||e)));
}

function openFile(p){
  const w=$("#welcome");setTimeout(()=>window.__cmRecheck&&window.__cmRecheck(),50);
  if(!p||S.files[p]==null){w.hidden=false;showWelcome();renderTabs();return}
  w.hidden=true;S.active=p;if(!S.open.includes(p))S.open.push(p);
  if(editor){editor.setModel(modelFor(p))}
  renderTabs();renderTree();save();$("#crumbs").textContent=p.split("/").join("  ›  ");$("#stLang").textContent=lang(p)}
function renderTabs(){const t=$("#tabs");t.innerHTML="";S.open=S.open.filter(p=>S.files[p]!=null);S.open.forEach(p=>{const d=document.createElement("div");d.className="tab"+(p===S.active?" on":"");d.innerHTML=`<span></span><span class="x" aria-label="Close">×</span>`;d.firstChild.textContent=p.split("/").pop();d.onclick=e=>{if(e.target.classList.contains("x")){S.open=S.open.filter(x=>x!==p);if(S.active===p)S.active=S.open[S.open.length-1]||null;openFile(S.active);return}openFile(p)};t.appendChild(d)})}
function initEditor(){
  if(isTouch()&&!window.__cmFail)return initCM();
  ensureMonaco().then(()=>initMonaco()).catch(()=>{window.__cmFail=1;initCM()})}
function initMonaco(){
  require.config({paths:{vs:"https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs"}});
  window.MonacoEnvironment={getWorkerUrl:()=>"data:text/javascript;charset=utf-8,"+encodeURIComponent(`self.MonacoEnvironment={baseUrl:"https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/"};importScripts("https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs/base/worker/workerMain.js");`)};
  require(["vs/editor/editor.main"],()=>{
    monaco.editor.defineTheme("pc",{base:"vs-dark",inherit:true,rules:[],colors:{"editor.background":"#1e1e1e"}});
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({noSemanticValidation:true,noSyntaxValidation:false});
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({jsx:monaco.languages.typescript.JsxEmit.Preserve,allowNonTsExtensions:true,target:monaco.languages.typescript.ScriptTarget.ESNext});
    editor=monaco.editor.create($("#monaco"),{theme:"pc",automaticLayout:true,minimap:{enabled:innerWidth>=1300,maxColumn:60,scale:1},fontSize:isMobile()?14:14,lineHeight:22,fontFamily:'"Roboto Mono","Droid Sans Mono",Menlo,Consolas,"Courier New",monospace',tabSize:2,scrollBeyondLastLine:false,wordWrap:isMobile()?"on":"off",padding:{top:8},smoothScrolling:true,renderLineHighlight:"all",bracketPairColorization:{enabled:true},fixedOverflowWidgets:true,accessibilitySupport:"off"});
    editor.onDidChangeCursorPosition(e=>$("#stPos").textContent=`Ln ${e.position.lineNumber}, Col ${e.position.column}`);
    editor.addAction({id:"pc.run",label:"PocketCode: Run project",keybindings:[monaco.KeyMod.CtrlCmd|monaco.KeyCode.Enter],run:run});
    editor.addAction({id:"pc.publish",label:"PocketCode: Publish (GitHub + Vercel)",run:publishAll});editor.addAction({id:"pc.push",label:"PocketCode: Push to GitHub",run:githubSheet});
    editor.addAction({id:"pc.deploy",label:"PocketCode: Deploy to Vercel",run:vercelSheet});
    editor.addAction({id:"pc.codespace",label:"PocketCode: Open in GitHub Codespaces",run:codespace});
    editor.addAction({id:"pc.zip",label:"PocketCode: Download ZIP",run:zip});
    editor.addAction({id:"pc.search",label:"PocketCode: Search in files",keybindings:[monaco.KeyMod.CtrlCmd|monaco.KeyMod.Shift|monaco.KeyCode.KeyF],run:searchSheet});
    const touch=isMobile()||matchMedia("(pointer:coarse)").matches;
    if(touch)editor.updateOptions({
      acceptSuggestionOnEnter:"off",acceptSuggestionOnCommitCharacter:false,tabCompletion:"off",snippetSuggestions:"none",
      wordBasedSuggestions:"currentDocument",suggestSelection:"recentlyUsedByPrefix",quickSuggestionsDelay:300,
      quickSuggestions:false,suggestOnTriggerCharacters:false,
      suggest:{matchOnWordStartOnly:true,showSnippets:false,showKeywords:true,showWords:true,preview:false,filterGraceful:false,localityBonus:true,insertMode:"replace",showStatusBar:false,maxVisibleSuggestions:6},
      parameterHints:{enabled:false},hover:{enabled:false},occurrencesHighlight:"off",selectionHighlight:false,matchBrackets:"near",
      renderLineHighlight:"line",smoothScrolling:false,bracketPairColorization:{enabled:false},guides:{indentation:false,bracketPairs:false},
      folding:false,glyphMargin:false,lineNumbersMinChars:3,codeLens:false,links:false,colorDecorators:false,minimap:{enabled:false},formatOnType:false,formatOnPaste:false,lightbulb:{enabled:"off"}});
    const ta=editor.getDomNode().querySelector("textarea");
    if(ta){ta.setAttribute("autocapitalize","none");ta.setAttribute("autocorrect","off");ta.setAttribute("autocomplete","off");ta.setAttribute("spellcheck","false");ta.setAttribute("enterkeyhint","enter");ta.setAttribute("data-gramm","false")}
    window.__editor=editor;
    S.open=S.open||[];openFile(S.active||Object.keys(S.files)[0]);
  });
}
$("#keyRow").addEventListener("mousedown",e=>e.preventDefault());
function moveCaret(dir){
  if(edMode==="cm"&&cmView){
    const st=cmView.state,sel=st.selection.main;let pos=sel.head;
    if(dir==="left")pos=sel.from===sel.to?Math.max(0,pos-1):sel.from;
    else if(dir==="right")pos=sel.from===sel.to?Math.min(st.doc.length,pos+1):sel.to;
    else if(dir==="home")pos=st.doc.lineAt(pos).from;
    else if(dir==="end")pos=st.doc.lineAt(pos).to;
    else{const line=st.doc.lineAt(pos),col=pos-line.from,target=line.number+(dir==="up"?-1:1);
      if(target<1||target>st.doc.lines){cmView.focus();return}
      const L=st.doc.line(target);pos=L.from+Math.min(col,L.length)}
    cmView.dispatch({selection:{anchor:pos},scrollIntoView:true});cmView.focus();return}
  if(edMode==="simple"&&simTa){
    const ta=simTa,v=ta.value,i=ta.selectionStart,j=ta.selectionEnd;let n=i;
    if(dir==="left")n=i===j?Math.max(0,i-1):i;
    else if(dir==="right")n=i===j?Math.min(v.length,i+1):j;
    else if(dir==="home")n=v.lastIndexOf("\n",i-1)+1;
    else if(dir==="end"){const e=v.indexOf("\n",i);n=e<0?v.length:e}
    else{const ls=v.lastIndexOf("\n",i-1)+1,col=i-ls;
      if(dir==="up"){if(ls===0){ta.focus();return}const pls=v.lastIndexOf("\n",ls-2)+1;n=Math.min(pls+col,ls-1)}
      else{let e=v.indexOf("\n",i);if(e<0){ta.focus();return}const nes=v.indexOf("\n",e+1);n=Math.min(e+1+col,nes<0?v.length:nes)}}
    ta.focus();ta.setSelectionRange(n,n);return}
  if(edMode==="monaco"&&editor){editor.trigger("kb",{left:"cursorLeft",right:"cursorRight",up:"cursorUp",down:"cursorDown"}[dir],null);editor.focus()}}
$("#keyRow").onclick=e=>{const b=e.target.closest("button");if(!b||!editor)return;if(b.dataset.act){const a=b.dataset.act;
  if(/^(left|right|up|down|home|end)$/.test(a))return moveCaret(a);
  if(a==="ctrl")return ctrlMenu();
  if(a==="esc"){if(!$("#sheet").hidden)return closeSheet();const ai=$("#aiPanel");if(ai&&!ai.hidden)return ai.hidden=true;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();return}
  editor.trigger("kb",a,null);return editor.focus()}
  const i=b.dataset.i;if(b.dataset.b){const sel=editor.getSelection();editor.executeEdits("kb",[{range:sel,text:i}]);const p=editor.getPosition();editor.setPosition({lineNumber:p.lineNumber,column:p.column-1})}else editor.trigger("kb","type",{text:i});editor.focus()};
function palette(){
  const A=startActions();
  const cmds=[["Search in files",()=>searchSheet()],["Go to line",()=>gotoLine()],["New File",()=>A.new()],["Open File",()=>A.files()],["Open Folder",()=>A.folder()],["Open Repository",()=>A.repo()],["Open ZIP",()=>A.zip()],["Go to Terminal",()=>setView("terminal")],["Go to Preview",()=>setView("preview")],["Publish",()=>setView("git")],["Download ZIP",()=>zip()],["Switch editor Simple / Auto",()=>{localStorage.setItem("pc.editor",localStorage.getItem("pc.editor")==="simple"?"auto":"simple");save();location.reload()}]];
  const items=Object.keys(S.files).sort().map(p=>["Go to file: "+p,()=>{openFile(p);if(isMobile())setView("editor")}]).concat(cmds);
  sheet(`<h3>Commands</h3><input id="palQ" class="in" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="Type to filter" style="width:100%;box-sizing:border-box;margin-bottom:8px"><div id="palL" style="max-height:50vh;overflow:auto"></div><button class="cancel">Close</button>`,d=>{
    const q=d.querySelector("#palQ"),L=d.querySelector("#palL");d.querySelector(".cancel").onclick=closeSheet;
    const draw=()=>{const f=q.value.toLowerCase();L.innerHTML="";items.filter(i=>i[0].toLowerCase().includes(f)).slice(0,40).forEach(i=>{const b=document.createElement("button");b.className="opt";b.innerHTML="<b></b>";b.firstChild.textContent=i[0];b.onclick=()=>{closeSheet();i[1]()};L.appendChild(b)})};
    q.oninput=draw;draw();
  });
}
$("#btnPalette").onclick=()=>{if(edMode==="monaco"&&editor){if(isMobile())setView("editor");editor.focus();editor.trigger("ui","editor.action.quickCommand",null)}else palette()};

/* ---------- phone editing shortcuts (Ctrl menu) ---------- */
const cmActive=()=>edMode==="cm"&&!!cmView;
function ctrlMenu(){
  if(!cmActive())return toast("These shortcuts are for the phone editor");
  const items=[["Undo","undo","Ctrl+Z"],["Redo","redo","Ctrl+Y"],["Select all","all","Ctrl+A"],["Duplicate line","dup","Ctrl+D"],["Move line up","up","Alt+Up"],["Move line down","down","Alt+Down"],["Indent","indent","Tab"],["Outdent","outdent","Shift+Tab"],["Comment / uncomment","comment","Ctrl+/"],["Go to line","goto","Ctrl+G"],["Save now","save","Ctrl+S"]];
  sheet(`<h3>Ctrl shortcuts</h3><p>One tap instead of holding Ctrl on a phone keyboard.</p><div class="ctrlG">`+items.map(([l,a,k])=>`<button data-a="${a}"><b>${l}</b><span>${k}</span></button>`).join("")+`</div><button class="cancel">Close</button>`,d=>{
    d.querySelector(".cancel").onclick=closeSheet;
    d.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{const a=b.dataset.a;if(a==="goto"){closeSheet();return gotoLine()}closeSheet();ctrlDo(a)});
  });
}
function ctrlDo(a){
  if(!cmActive())return;
  const st=cmView.state,sel=st.selection.main;
  if(a==="undo")return PCM.undo(cmView);
  if(a==="redo")return PCM.redo(cmView);
  if(a==="all"){cmView.dispatch({selection:{anchor:0,head:st.doc.length}});return cmView.focus()}
  if(a==="save"){save();return toast("Saved on this device")}
  const first=st.doc.lineAt(sel.from),last=st.doc.lineAt(sel.to),lines=[];
  for(let n=first.number;n<=last.number;n++)lines.push(st.doc.line(n));
  if(a==="dup"){const text=st.sliceDoc(first.from,last.to),off=sel.head-first.from;cmView.dispatch({changes:{from:last.to,insert:"\n"+text},selection:{anchor:last.to+1+off},scrollIntoView:true});return cmView.focus()}
  if(a==="indent"||a==="outdent"){const ch=lines.map(L=>{if(a==="indent")return {from:L.from,insert:"  "};const m=/^ +/.exec(L.text);if(!m)return null;return {from:L.from,to:L.from+Math.min(2,m[0].length),insert:""}}).filter(Boolean);if(ch.length)cmView.dispatch({changes:ch});return cmView.focus()}
  if(a==="comment"){const p=(cmCur&&cmCur.path)||"",html=/\.(html?|vue|svg)$/i.test(p),open=html?"<!-- ":"// ",close=html?" -->":"";
    const isC=lines.every(L=>L.text.slice(/^\s*/.exec(L.text)[0].length).startsWith(open)),ch=[];
    lines.forEach(L=>{const ind=/^\s*/.exec(L.text)[0].length;
      if(/^\s*<[!?]/i.test(L.text))return;
      if(isC){const t=L.text.slice(ind+open.length);ch.push({from:L.from,to:L.to,insert:L.text.slice(0,ind)+(close&&t.endsWith(close)?t.slice(0,-close.length):t)})}
      else{ch.push({from:L.from+ind,insert:open});if(close)ch.push({from:L.to,insert:close})}});
    cmView.dispatch({changes:ch});return cmView.focus()}
  if(a==="up"||a==="down"){const L=st.doc.lineAt(sel.head),off=sel.head-L.from;
    if(a==="up"){if(L.number===1)return;const P=st.doc.line(L.number-1);
      cmView.dispatch({changes:[{from:P.from,insert:L.text+"\n"},{from:L.from,to:L.to,insert:P.text}],selection:{anchor:P.from+Math.min(off,L.text.length)},scrollIntoView:true});return cmView.focus()}
    if(L.number===st.doc.lines)return;const N=st.doc.line(L.number+1);
    cmView.dispatch({changes:[{from:L.from,to:L.to,insert:N.text},{from:N.from,to:N.to,insert:L.text}],selection:{anchor:L.from+Math.min(off,L.text.length)},scrollIntoView:true});return cmView.focus()}
}
function gotoLine(){
  const total=cmActive()?cmView.state.doc.lines:0;
  sheet(`<h3>Go to line</h3>${total?`<p>This file has ${total} lines.</p>`:""}<input id="gl" type="number" inputmode="numeric" min="1" placeholder="Line number"><button class="go" id="glo">Go</button><button class="cancel">Close</button>`,d=>{
    const inp=d.querySelector("#gl");d.querySelector(".cancel").onclick=closeSheet;
    const go=()=>{const n=parseInt(inp.value,10);if(!n||n<1)return;closeSheet();
      if(cmActive()){const L=cmView.state.doc.line(Math.min(n,cmView.state.doc.lines));cmView.dispatch({selection:{anchor:L.from},scrollIntoView:true});cmView.focus()}
      else if(editor){editor.setPosition({lineNumber:n,column:1});editor.focus()}};
    d.querySelector("#glo").onclick=go;inp.onkeydown=e=>{if(e.key==="Enter")go()};inp.focus()});
}
/* ---------- search across files ---------- */
function searchFiles(q){
  const qq=q.toLowerCase(),out=[];
  for(const p of Object.keys(S.files).sort()){
    const lines=(S.files[p]||"").split("\n");
    for(let i=0;i<lines.length;i++){const t=lines[i];if(t.toLowerCase().indexOf(qq)<0)continue;
      out.push({p,n:i+1,text:t.trim().slice(0,120)});if(out.length>=300)return out}
  }
  return out;
}
function searchSheet(){
  sheet(`<h3>Search in files</h3><input id="sfq" type="text" placeholder="Text to find in your project" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" style="width:100%;box-sizing:border-box"><p id="sfn" class="muted">Type at least 2 letters</p><div id="sfl" style="max-height:52vh;overflow:auto"></div><button class="cancel">Close</button>`,d=>{
    const q=d.querySelector("#sfq"),L=d.querySelector("#sfl"),N=d.querySelector("#sfn");d.querySelector(".cancel").onclick=closeSheet;let t=null;
    const run=()=>{const v=q.value.trim();L.innerHTML="";
      if(v.length<2){N.textContent="Type at least 2 letters";return}
      const res=searchFiles(v);N.textContent=res.length?res.length+(res.length>=300?"+ matches (first 300 shown)":" matches"):"No matches";
      let cur="";
      res.forEach(r=>{if(r.p!==cur){cur=r.p;const h=document.createElement("div");h.className="muted";h.style.cssText="padding:9px 4px 2px;font-size:11px;letter-spacing:.06em";h.textContent=cur;L.appendChild(h)}
        const b=document.createElement("button");b.className="opt";
        const bb=document.createElement("b");bb.textContent="Line "+r.n;
        const sp=document.createElement("span");sp.textContent=r.text||"(blank line)";
        b.appendChild(bb);b.appendChild(sp);
        b.onclick=()=>{closeSheet();openFile(r.p);setView("editor");setTimeout(()=>{try{editor.setPosition({lineNumber:r.n,column:1});editor.focus()}catch(e){}},60)};
        L.appendChild(b)});
    };
    q.oninput=()=>{clearTimeout(t);t=setTimeout(run,160)};q.focus();
  });
}

/* ---------- sheets ---------- */
function sheet(html,init){$("#sheetBody").innerHTML=html;$("#sheet").hidden=false;init&&init($("#sheetBody"));$("#sheet").onclick=e=>{if(e.target.id==="sheet")closeSheet()}}
function closeSheet(){$("#sheet").hidden=true}
/* ---------- open / new (VS Code style) ---------- */
const SKIP=/^(node_modules|\.git|dist|build|\.next|\.cache|\.vercel)(\/|$)/;
const BIN=/\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|mp[34]|woff2?|ttf|otf|eot|apk|so|exe|bin|wasm|jar)$/i;
function recents(){try{return JSON.parse(localStorage.getItem("pc.recent")||"[]").filter(n=>localStorage.getItem("pc.ws."+n))}catch(e){return[]}}
function openRecent(name){try{const w=JSON.parse(localStorage.getItem("pc.ws."+name));Object.values(models).forEach(m=>m.dispose());models={};S=w;save();renderTree();openFile(S.active&&S.files[S.active]!=null?S.active:Object.keys(S.files).sort()[0]);if(wc)wc.mount(toTree(S.files)).catch(()=>{});if(isMobile())setView("editor")}catch(e){toast("Could not open that workspace")}}
function recentSheet(){const r=recents();if(!r.length)return toast("No recent folders yet");sheet("<h3>Open Recent</h3>"+r.map((n,i)=>`<button class="opt" data-r="${i}"><b>${n.replace(/[<>&]/g,"")}</b><span>Saved on this device</span></button>`).join("")+'<button class="cancel">Cancel</button>',d=>{d.querySelector(".cancel").onclick=closeSheet;d.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{closeSheet();openRecent(r[b.dataset.r])})})}
async function openRepo(){
  const v=(prompt("GitHub repository (owner/name)")||"").trim().replace(/^https?:\/\/github\.com\//,"").replace(/\.git$/,"").replace(/\/$/,"");
  if(!/^[\w.-]+\/[\w.-]+$/.test(v))return v&&toast("Use the form owner/name");
  toast("Downloading "+v+"...");
  try{const H={Accept:"application/vnd.github+json"};const t=localStorage.getItem("pc.gh");if(t)H.Authorization="Bearer "+t;
    let out=[];
    try{
      const r=await fetch("https://api.github.com/repos/"+v+"/zipball",{headers:H});if(!r.ok)throw new Error("zip "+r.status);
      await ensureJSZip();const z=await JSZip.loadAsync(await r.arrayBuffer());const names=Object.keys(z.files).filter(n=>!z.files[n].dir);const top=names[0].split("/")[0]+"/";
      for(const n of names){out.push({path:n.slice(top.length),file:await z.files[n].async("blob")})}
    }catch(e0){
      // the zip download is blocked by browser CORS rules on some setups: read the file tree and fetch text files one by one
      out=[];const rt=await fetch("https://api.github.com/repos/"+v+"/git/trees/HEAD?recursive=1",{headers:H});
      if(!rt.ok)throw new Error(rt.status===404?"Repository not found (private repos need your GitHub token from Publish)":rt.status===403?"GitHub rate limit hit, try again later or add your token in Publish":"GitHub error "+rt.status);
      const tj=await rt.json();const list=(tj.tree||[]).filter(x=>x.type==="blob"&&!SKIP.test(x.path)&&!BIN.test(x.path)&&(x.size||0)<300000).slice(0,400);
      if(!list.length)throw new Error("No text files found");
      toast("Downloading "+list.length+" files...");let i=0;
      const one=async()=>{while(i<list.length){const x=list[i++];try{
        const rr=t?await fetch("https://api.github.com/repos/"+v+"/git/blobs/"+x.sha,{headers:{Accept:"application/vnd.github.raw",Authorization:"Bearer "+t}}):await fetch("https://raw.githubusercontent.com/"+v+"/HEAD/"+x.path.split("/").map(encodeURIComponent).join("/"));
        if(rr.ok)out.push({path:x.path,file:await rr.blob()})}catch(e){}}};
      await Promise.all([one(),one(),one(),one(),one(),one()]);
      if(!out.length)throw new Error("Could not download files");
    }
    await load_(out,v.split("/")[1],true);
    if(t){localStorage.setItem("pc.ghrepo",v.split("/")[1])}
  }catch(e){toast(e.message||"Could not download that repository")}}
function startActions(){return {folder:openFolder,files:openFiles,new:()=>$("#btnNewFile").click(),zip:openZip,repo:openRepo,recent:recentSheet}}
function showWelcome(){
  const w=$("#welcome");const r=recents();
  w.innerHTML=`<div class="wl vs"><h2>PocketCode</h2><h3>Start</h3>
  <a data-w="new">New File...</a><a data-w="files">Open File...</a><a data-w="folder">Open Folder...</a><a data-w="repo">Open Repository...</a><a data-w="zip">Open ZIP...</a>
  <h3>Recent</h3>${r.length?r.map((n,i)=>`<a data-rc="${i}">${n.replace(/[<>&]/g,"")}</a>`).join(""):'<p class="muted">You have no recent folders, <a data-w="folder">open a folder</a> to start.</p>'}
  <p class="muted">Run your code in the Terminal tab. Publish sends it to GitHub and Vercel.</p></div>`;
  const A=startActions();w.querySelectorAll("[data-w]").forEach(b=>b.onclick=()=>A[b.dataset.w]());w.querySelectorAll("[data-rc]").forEach(b=>b.onclick=()=>openRecent(r[b.dataset.rc]));
}
function pickInput(id,attrs,onfiles){
  let i=document.getElementById(id);
  if(!i){i=document.createElement("input");i.type="file";i.id=id;i.style.display="none";Object.entries(attrs).forEach(([k,v])=>i.setAttribute(k,v));document.body.appendChild(i);i.onchange=()=>{const f=[...i.files];i.value="";f.length&&i._cb(f)}}
  i._cb=onfiles;i.click();
}
async function load_(list,name,replace){
  let n=0,skipped=0;const add={};
  for(const {path,file} of list){
    if(!path||SKIP.test(path)||BIN.test(path)||file.size>1500000){skipped++;continue}
    try{const t=await file.text();if(t.includes("\u0000")){skipped++;continue}add[path]=t;n++}catch(e){skipped++}}
  if(!n){toast("No text files found"+(skipped?" ("+skipped+" skipped)":""));return}
  if(replace){Object.values(models).forEach(m=>m.dispose());models={};S={name:(name||"workspace").replace(/[^\w.-]+/g,"-"),tpl:"blank",files:{},open:[],active:null}}
  Object.assign(S.files,add);
  const first=S.files["index.html"]?"index.html":S.files["src/App.jsx"]?"src/App.jsx":S.files["src/main.jsx"]?"src/main.jsx":S.files["main.js"]?"main.js":Object.keys(add).sort()[0];
  save();renderTree();openFile(first);
  if(wc)wc.mount(toTree(S.files)).catch(()=>{});
  if(isMobile())setView("editor");
  toast("Opened "+n+" file"+(n>1?"s":"")+(skipped?", skipped "+skipped+" (binary or large)":""));
}
async function walkDir(h,base,out){
  for await(const [name,e] of h.entries()){
    const path=base?base+"/"+name:name;
    if(SKIP.test(path))continue;
    if(e.kind==="directory")await walkDir(e,path,out);else out.push({path,file:await e.getFile()});
  }
}
window.__folderPicked=o=>{load_((o.files||[]).map(f=>({path:f.path,file:{size:f.text.length,text:async()=>f.text}})),o.name,true)};
async function openFolder(){
  if(window.AndroidApp&&window.AndroidApp.pickFolder){window.AndroidApp.pickFolder();return}
  if(window.showDirectoryPicker){
    try{const h=await showDirectoryPicker();const out=[];await walkDir(h,"",out);return load_(out,h.name,true)}catch(e){if(e.name==="AbortError")return}
  }
  pickInput("pcDir",{webkitdirectory:"",multiple:""},async files=>{
    const rel=files.some(f=>f.webkitRelativePath);
    const top=rel?files[0].webkitRelativePath.split("/")[0]:"workspace";
    if(!rel)toast("This phone's file picker cannot open folders. Select all the files, or use Open ZIP.");
    load_(files.map(f=>({path:rel?f.webkitRelativePath.split("/").slice(1).join("/"):f.name,file:f})),top,true)});
}
function openFiles(){pickInput("pcFiles",{multiple:""},files=>load_(files.map(f=>({path:f.name,file:f})),"workspace",!Object.keys(S.files).length))}
function openZip(){pickInput("pcZip",{accept:".zip,application/zip"},async fs=>{
  try{await ensureJSZip();const z=await JSZip.loadAsync(fs[0]);const out=[];const names=Object.keys(z.files).filter(n=>!z.files[n].dir);
    const top=names.length&&names.every(n=>n.split("/").length>1&&n.split("/")[0]===names[0].split("/")[0])?names[0].split("/")[0]+"/":"";
    for(const n of names){const b=await z.files[n].async("blob");out.push({path:n.slice(top.length),file:b})}
    load_(out,fs[0].name.replace(/\.zip$/i,""),true)}catch(e){toast("Could not read that ZIP")}})}
function newWorkspace(){Object.values(models).forEach(m=>m.dispose());models={};S=blank();save();renderTree();openFile(null);if(isMobile())setView("editor")}
$("#btnMore").onclick=()=>sheet(`<h3>Project</h3><button class="opt" id="o5"><b>Open Folder</b><span>From your phone files</span></button><button class="opt" id="o6"><b>Open File</b><span>One or more files</span></button><button class="opt" id="o7"><b>Open ZIP</b></button><button class="opt" id="o1"><b>New empty workspace</b><span>Clears this project on this device</span></button><button class="opt" id="o2"><b>Publish</b><span>GitHub, Vercel, Codespaces</span></button><button class="opt" id="o3"><b>Download ZIP</b></button><button class="opt" id="o8"><b>Editor: ${localStorage.getItem("pc.editor")==="simple"?"Simple (on)":"Auto"}</b><span>Tap to switch. Simple is a plain text box, always works.</span></button><button class="opt" id="o4"><b>About &amp; limits</b></button><button class="cancel">Close</button>`,d=>{
  d.querySelector(".cancel").onclick=closeSheet;
  d.querySelector("#o1").onclick=()=>{closeSheet();if(confirm("Clear the current workspace? Download the ZIP first if you want to keep it."))newWorkspace()};
  d.querySelector("#o5").onclick=()=>{closeSheet();openFolder()};d.querySelector("#o6").onclick=()=>{closeSheet();openFiles()};d.querySelector("#o7").onclick=()=>{closeSheet();openZip()};
  d.querySelector("#o2").onclick=()=>{closeSheet();setView("git")};d.querySelector("#o3").onclick=()=>{closeSheet();zip()};d.querySelector("#o4").onclick=()=>{closeSheet();about()};d.querySelector("#o8").onclick=()=>{localStorage.setItem("pc.editor",localStorage.getItem("pc.editor")==="simple"?"auto":"simple");save();location.reload()}});
function about(){sheet(`<h3>How it runs</h3><p><b>On this device:</b> a real Node.js and npm run inside your browser (WebContainers). It works on Chrome and Edge, and needs a phone with enough memory. Heavy installs make a phone warm.</p><p><b>In the cloud (free):</b> Push to GitHub, then Deploy to Vercel to build in Vercel's cloud, or open a full cloud VS Code in GitHub Codespaces (free monthly hours, billed only if you add a card).</p><p>Not supported: Python, Java, Docker, native npm packages, databases that need a server.</p><button class="cancel">Close</button>`,d=>d.querySelector(".cancel").onclick=closeSheet)}

/* ---------- WebContainer runtime ---------- */
function toTree(files){const root={};Object.entries(files).forEach(([p,c])=>{const parts=p.split("/");let n=root;parts.slice(0,-1).forEach(d=>{n[d]=n[d]||{directory:{}};n=n[d].directory});n[parts[parts.length-1]]={file:{contents:c}}});return root}
function status(t,c){const s=$("#stRuntime");s.textContent="● "+t;s.style.opacity=c?1:.85}
function initTerm(){term=new Terminal({fontSize:13,fontFamily:"ui-monospace,Menlo,Consolas,monospace",theme:{background:"#1e1e1e"},convertEol:true,cursorBlink:true,scrollback:3000});fit=new FitAddon.FitAddon();term.loadAddon(fit);term.open($("#term"));setTimeout(()=>fit.fit(),50);addEventListener("resize",()=>fit.fit());term.writeln("\x1b[1mSandbox terminal\x1b[0m\r\nThe in-browser sandbox is not available in this build.\r\nTap the Termux tab above and connect for a real shell (gcc, python, node, git).\r\n")}
async function bootWC(){
  if(wc)return wc;
  if(!window.crossOriginIsolated)throw new Error("This browser tab is not cross-origin isolated, so the on-device Node runtime cannot start. Try Chrome or Edge, or use Codespaces.");
  status("Booting Node...");term.writeln("Booting Node.js in your browser...");
  const {WebContainer}=await import("https://cdn.jsdelivr.net/npm/@webcontainer/api@1.5.1/+esm");
  wc=await WebContainer.boot({coep:"credentialless"});
  await wc.mount(toTree(S.files));
  wc.on("server-ready",(port,url)=>{serverUrl=url;$("#preview").src=url;$("#prevUrl").textContent=url;status("Running on port "+port,1);toast("Preview ready");if(isMobile()){setView("preview")}else panelTab("preview")});
  wc.on("error",e=>term.writeln("\x1b[31m"+(e.message||e)+"\x1b[0m"));
  const proc=await wc.spawn("jsh",{terminal:{cols:term.cols||80,rows:term.rows||24}});
  proc.output.pipeTo(new WritableStream({write(d){term.write(d)}}));
  shellInput=proc.input.getWriter();term.onData(d=>shellInput.write(d));
  term.onResize(({cols,rows})=>proc.resize({cols,rows}));
  status("Node ready",1);return wc}
async function run(){if(!S.files["index.html"]){toast("No index.html to preview. Run your code in the Terminal tab.");return}staticPreview();if(isMobile())setView("preview");else panelTab("preview")}
$("#btnRun").onclick=run;
$("#btnReloadPrev").onclick=()=>{const f=$("#preview");if(!S.files["package.json"]||!serverUrl)staticPreview();else f.src=f.src};
$("#btnOpenPrev").onclick=()=>{if(serverUrl)window.open(serverUrl,"_blank")};
function wcWrite(p,c){if(!wc)return;const dir=p.split("/").slice(0,-1).join("/");(dir?wc.fs.mkdir(dir,{recursive:true}):Promise.resolve()).then(()=>wc.fs.writeFile(p,c)).catch(()=>{})}
function wcWriteDebounced(p){if(!wc)return;clearTimeout(syncT);syncT=setTimeout(()=>wcWrite(p,S.files[p]),250)}
function wcRm(p){if(wc)wc.fs.rm(p,{force:true}).catch(()=>{})}
function wcMove(a,b){if(!wc)return;wcRm(a);wcWrite(b,S.files[b])}
function banner(t){const b=$("#banner");b.textContent=t;b.hidden=false}
/* static preview (no Node needed) */
function staticPreview(){
  let html=S.files["index.html"]||"<p style='font-family:sans-serif;padding:20px'>Add an index.html</p>";const get=p=>S.files[p.replace(/^\.?\//,"")];
  html=html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,(m,h)=>{const c=get(h);return c!=null&&/stylesheet/i.test(m)?`<style>${c}</style>`:m});
  html=html.replace(/<script\b([^>]*?)src=["']([^"']+)["']([^>]*)><\/script>/gi,(m,a,s,b)=>{const c=get(s);return c==null?m:`<script ${(a+b).trim()}>${c.replace(/<\/script/gi,"<\\/script")}<\/script>`});
  $("#preview").removeAttribute("src");$("#preview").srcdoc=html;$("#prevUrl").textContent="Static preview (no install needed)";panelTab("preview");status("Static preview",1)}

/* ---------- publish ---------- */
const src=()=>{const e=Object.entries(S.files).filter(([p])=>!SKIP.test(p)&&!/(^|\/)\.env(\.|$)/.test(p));if(!S.files[".gitignore"])e.push([".gitignore","node_modules\ndist\n.env\n.env.*\n.vercel\n.DS_Store\n"]);return e};
async function zip(){await ensureJSZip();const z=new JSZip();src().forEach(([p,c])=>z.file(p,c));const b=await z.generateAsync({type:"blob"});if(window.AndroidApp){const r=new FileReader();r.onload=()=>{window.AndroidApp.saveFile(S.name+".zip",String(r.result).split(",")[1]);toast("Saved to Downloads")};r.readAsDataURL(b);return}const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=S.name+".zip";a.click();toast("ZIP downloaded")}
function paste(id){return async()=>{try{$(id).value=(await navigator.clipboard.readText()).trim()}catch(e){toast("Long-press the box and paste")}}}
function githubSheet(){
  sheet(`<h3>Push to GitHub</h3><p><b>One time:</b></p><ol><li>Tap <a target="_blank" rel="noopener" href="https://github.com/settings/tokens/new?scopes=repo&description=PocketCode&default_expires_at=none"><b>Create token</b></a>. Scopes are filled in. Generate it and copy it.</li><li>Come back and tap <b>Paste</b>. It is saved on this device only.</li></ol>
  <label>GitHub token</label><div class="r2"><input id="gt" type="password" autocomplete="off" placeholder="ghp_..."><button id="gp">Paste</button></div>
  <label>Repository name</label><input id="gr"><label>Commit message</label><input id="gm" value="Update from PocketCode"><p id="gs"></p><button class="go" id="go">Push</button><button class="cancel">Cancel</button>`,d=>{
   $("#gt").value=localStorage.getItem("pc.gh")||"";$("#gr").value=localStorage.getItem("pc.ghrepo")||S.name;$("#gp").onclick=paste("#gt");d.querySelector(".cancel").onclick=closeSheet;
   $("#go").onclick=pushGithub})}
async function pushGithub(){
  const PF=window.__pf;window.__pf=null;const tok=PF?PF.tok:$("#gt").value.trim(),repo=(PF?PF.repo:$("#gr").value).trim().replace(/[^\w.\-]/g,"-"),msg=PF?PF.msg:($("#gm").value||"Update");const st=PF?PF.st:$("#gs");const say=(t,c)=>{st.className=c||"";st.textContent=t};
  if(!tok||!repo)return say("Token and repository name are needed","bad");localStorage.setItem("pc.gh",tok);localStorage.setItem("pc.ghrepo",repo);
  const H={Authorization:"Bearer "+tok,Accept:"application/vnd.github+json","Content-Type":"application/json"};const api=(p,o)=>fetch("https://api.github.com"+p,Object.assign({headers:H},o));
  const b64=s=>btoa(unescape(encodeURIComponent(s)));
  try{
    say("Checking token...");let r=await api("/user");if(!r.ok)throw new Error("Token not accepted ("+r.status+")");const user=(await r.json()).login;
    r=await api(`/repos/${user}/${repo}`);
    if(r.status===404){say("Creating repository...");r=await api("/user/repos",{method:"POST",body:JSON.stringify({name:repo,private:false,description:"Built with PocketCode"})});if(!r.ok)throw new Error("Could not create repo ("+r.status+")")}else if(!r.ok)throw new Error("Repo check failed ("+r.status+")");
    let ref=await api(`/repos/${user}/${repo}/git/ref/heads/main`);
    if(!ref.ok){say("Starting repository...");const c=await api(`/repos/${user}/${repo}/contents/README.md`,{method:"PUT",body:JSON.stringify({message:"Initial commit",content:b64("# "+repo+"\n\nBuilt with PocketCode.\n")})});if(!c.ok)throw new Error("Could not initialise repo ("+c.status+")");ref=await api(`/repos/${user}/${repo}/git/ref/heads/main`);if(!ref.ok)throw new Error("Could not find the main branch")}
    const head=(await ref.json()).object.sha;const hc=await (await api(`/repos/${user}/${repo}/git/commits/${head}`)).json();
    const files=src();const tree=[];let i=0;
    for(const [p,c] of files){say(`Uploading ${++i}/${files.length}: ${p}`);const br=await api(`/repos/${user}/${repo}/git/blobs`,{method:"POST",body:JSON.stringify({content:b64(c),encoding:"base64"})});if(!br.ok)throw new Error("Upload failed for "+p+" ("+br.status+")");tree.push({path:p,mode:"100644",type:"blob",sha:(await br.json()).sha})}
    say("Committing...");const tr=await api(`/repos/${user}/${repo}/git/trees`,{method:"POST",body:JSON.stringify({base_tree:hc.tree.sha,tree})});if(!tr.ok)throw new Error("Tree failed ("+tr.status+")");
    const cm=await api(`/repos/${user}/${repo}/git/commits`,{method:"POST",body:JSON.stringify({message:msg,tree:(await tr.json()).sha,parents:[head]})});if(!cm.ok)throw new Error("Commit failed ("+cm.status+")");
    const up=await api(`/repos/${user}/${repo}/git/refs/heads/main`,{method:"PATCH",body:JSON.stringify({sha:(await cm.json()).sha})});if(!up.ok)throw new Error("Could not update main ("+up.status+")");
    localStorage.setItem("pc.ghuser",user);const repoId=(await (await api(`/repos/${user}/${repo}`)).json()).id;st.className="ok";
    st.innerHTML=`Pushed ${files.length} files. <a target="_blank" rel="noopener" href="https://github.com/${user}/${repo}">Open repo</a><br><a target="_blank" rel="noopener" href="https://vercel.com/new/import?s=${encodeURIComponent("https://github.com/"+user+"/"+repo)}">Deploy it on Vercel (no token)</a> · <a target="_blank" rel="noopener" href="https://codespaces.new/${user}/${repo}">Open in Codespaces</a>`;
    return {user,repo,repoId};
  }catch(e){say(e.message,"bad")}}
function publishAll(){
  sheet(`<h3>Publish</h3><p>One tap: pushes your code to GitHub, then creates a Vercel project linked to that repo, builds it in Vercel's cloud and gives you a live link. Later pushes redeploy automatically.</p>
  <p><b>One time:</b> <a target="_blank" rel="noopener" href="https://github.com/settings/tokens/new?scopes=repo&description=PocketCode&default_expires_at=none"><b>Create GitHub token</b></a> and <a target="_blank" rel="noopener" href="https://vercel.com/account/tokens"><b>Create Vercel token</b></a>, copy each and tap Paste. Your Vercel account needs the GitHub connection (Vercel asks once).</p>
  <label>GitHub token</label><div class="r2"><input id="gt" type="password" autocomplete="off"><button id="gp">Paste</button></div>
  <label>Vercel token</label><div class="r2"><input id="vt" type="password" autocomplete="off"><button id="vp">Paste</button></div>
  <label>Project name</label><input id="gr"><input id="gm" type="hidden" value="Publish from PocketCode"><p id="gs"></p><button class="go" id="go">Publish</button><button class="cancel">Cancel</button>`,d=>{
   $("#gt").value=localStorage.getItem("pc.gh")||"";$("#vt").value=localStorage.getItem("pc.vc")||"";$("#gr").value=localStorage.getItem("pc.ghrepo")||S.name;$("#gp").onclick=paste("#gt");$("#vp").onclick=paste("#vt");d.querySelector(".cancel").onclick=closeSheet;
   $("#go").onclick=async()=>{const st=$("#gs");const vt=$("#vt").value.trim();if(!vt)return(st.className="bad",st.textContent="Vercel token is needed");localStorage.setItem("pc.vc",vt);
    const r=await pushGithub();if(!r)return;const say=(t,c)=>{st.className=c||"";st.innerHTML=t};
    try{say("GitHub done. Linking Vercel...","ok");const V={Authorization:"Bearer "+vt,"Content-Type":"application/json"};
      const isVite=!!(S.files["package.json"]&&/"vite"/.test(S.files["package.json"]));const name=r.repo.toLowerCase();
      let pr=await fetch("https://api.vercel.com/v10/projects",{method:"POST",headers:V,body:JSON.stringify({name,framework:isVite?"vite":null,gitRepository:{type:"github",repo:r.user+"/"+r.repo}})});
      if(!pr.ok&&pr.status!==409){const e=await pr.json();throw new Error((e.error&&e.error.message)||"Could not link Vercel")}
      const dr=await fetch("https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1",{method:"POST",headers:V,body:JSON.stringify({name,project:name,target:"production",gitSource:{type:"github",repoId:r.repoId,ref:"main"}})});const j=await dr.json();if(!dr.ok)throw new Error((j.error&&j.error.message)||"Deploy failed");
      for(let i=0;i<90;i++){await new Promise(x=>setTimeout(x,2500));const s=await(await fetch("https://api.vercel.com/v13/deployments/"+j.id,{headers:V})).json();
        if(s.readyState==="READY"){const a=(s.alias&&s.alias[0])||j.url;localStorage.setItem("pc.pub",JSON.stringify({user:r.user,repo:r.repo,name,url:"https://"+a}));renderPub();say(`Live: <a target="_blank" rel="noopener" href="https://${a}">https://${a}</a><br>Repo: <a target="_blank" rel="noopener" href="https://github.com/${r.user}/${r.repo}">github.com/${r.user}/${r.repo}</a>`,"ok");return}
        if(s.readyState==="ERROR"||s.readyState==="CANCELED")throw new Error("Vercel build failed. Open the project on vercel.com for the log.");say("Building in the cloud... ("+(s.readyState||"queued").toLowerCase()+")","ok")}
    }catch(e){say(e.message+` <a target="_blank" rel="noopener" href="https://vercel.com/new/import?s=${encodeURIComponent("https://github.com/"+r.user+"/"+r.repo)}">Connect on Vercel manually</a>`,"bad")}}})}
function codespace(){const u=localStorage.getItem("pc.ghuser"),r=localStorage.getItem("pc.ghrepo");if(!u||!r){toast("Push to GitHub first");return githubSheet()}window.open(`https://codespaces.new/${u}/${r}`,"_blank")}
function vercelSheet(){
  sheet(`<h3>Deploy to Vercel</h3><p>Vercel builds your project in its cloud (npm install and build run there, not on your phone) and gives you a link.</p><p><b>One time:</b> open <a target="_blank" rel="noopener" href="https://vercel.com/account/tokens"><b>Vercel tokens</b></a>, create one, copy it, then tap Paste.</p>
  <label>Vercel token</label><div class="r2"><input id="vt" type="password" autocomplete="off"><button id="vp">Paste</button></div><label>Project name</label><input id="vn"><p id="vs"></p><button class="go" id="go">Deploy</button><button class="cancel">Cancel</button>`,d=>{
   $("#vt").value=localStorage.getItem("pc.vc")||"";$("#vn").value=localStorage.getItem("pc.vcname")||S.name;$("#vp").onclick=paste("#vt");d.querySelector(".cancel").onclick=closeSheet;$("#go").onclick=deploy})}
async function deploy(){
  const tok=$("#vt").value.trim(),name=$("#vn").value.trim().toLowerCase().replace(/[^a-z0-9\-]/g,"-").slice(0,50);const st=$("#vs");const say=(t,c)=>{st.className=c||"";st.textContent=t};
  if(!tok||!name)return say("Token and project name are needed","bad");localStorage.setItem("pc.vc",tok);localStorage.setItem("pc.vcname",name);
  const isVite=!!(S.files["package.json"]&&/"vite"/.test(S.files["package.json"]));
  try{say("Sending files to Vercel...");
    const body={name,files:src().map(([file,data])=>({file,data})),target:"production",projectSettings:isVite?{framework:"vite"}:{framework:null,buildCommand:"",outputDirectory:"."}};
    const r=await fetch("https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1",{method:"POST",headers:{Authorization:"Bearer "+tok,"Content-Type":"application/json"},body:JSON.stringify(body)});const j=await r.json();
    if(!r.ok)throw new Error((j.error&&j.error.message)||("Deploy failed ("+r.status+")"));
    st.className="ok";st.textContent="Building in the cloud...";
    for(let i=0;i<90;i++){await new Promise(x=>setTimeout(x,2500));const s=await(await fetch("https://api.vercel.com/v13/deployments/"+j.id,{headers:{Authorization:"Bearer "+tok}})).json();
      if(s.readyState==="READY"){const a=(s.alias&&s.alias[0])||j.url;st.innerHTML=`Live: <a target="_blank" rel="noopener" href="https://${a}">https://${a}</a>`;return}
      if(s.readyState==="ERROR"||s.readyState==="CANCELED")throw new Error("Vercel build failed. Check the project on vercel.com for the log.");say("Building in the cloud... ("+(s.readyState||"queued").toLowerCase()+")")}
    throw new Error("Still building. Check vercel.com for the result.")
  }catch(e){say(e.message,"bad")}}
$("#gPush").onclick=githubSheet;$("#gAll").onclick=publishAll;$("#gDeploy").onclick=vercelSheet;$("#gCodespace").onclick=codespace;$("#gZip").onclick=zip;
const bFind=$("#btnFind");if(bFind)bFind.onclick=searchSheet;

/* ---------- boot ---------- */
if(S)renderTree();
initTerm();initEditor();try{const rm=()=>{try{window.monaco&&monaco.editor.remeasureFonts()}catch(e){}};document.fonts&&document.fonts.ready.then(()=>setTimeout(rm,200));setTimeout(rm,1500)}catch(e){}setView("editor");
if(!window.crossOriginIsolated)status("Runtime needs Chrome/Edge (static preview works)",0);
window.__S=()=>S;
window.__ext=(p,text)=>{const isNew=S.files[p]==null;S.files[p]=text;const m=models[p];
  if(m){if(m.setText)m.setText(text);else if(m.setValue)m.setValue(text);else delete models[p]}
  if(isNew){renderTree();renderTabs&&renderTabs()}save()};
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
let dip=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();dip=e;const b=document.createElement("button");b.className="tb";b.textContent="Install app";b.onclick=async()=>{dip.prompt();await dip.userChoice;b.remove()};$("#titlebar").insertBefore(b,$("#btnRun"))});

/* ---------- publish status card ---------- */
function renderPub(){
  const box=$("#pubCard");if(!box)return;let p=null;try{p=JSON.parse(localStorage.getItem("pc.pub")||"null")}catch(e){}
  if(!p||!localStorage.getItem("pc.gh")){box.hidden=true;return}
  box.hidden=false;
  box.innerHTML=`<div class="pubh">Connected</div><div class="pubr">GitHub: <a target="_blank" rel="noopener" href="https://github.com/${p.user}/${p.repo}">${p.user}/${p.repo}</a></div><div class="pubr">Live: <a target="_blank" rel="noopener" href="${p.url}">${p.url.replace("https://","")}</a></div><div class="pubr" id="pubStat">Deploy status: checking...</div><button class="blk" id="pubPush">Push changes</button><button class="blk" id="pubCopy">Copy live link</button><button class="blk ghost" id="pubRef">Refresh status</button><p id="pubSt" class="muted"></p>`;
  $("#pubRef").onclick=()=>pubStatus(p);
  $("#pubCopy").onclick=async()=>{try{await navigator.clipboard.writeText(p.url);toast("Live link copied")}catch(e){toast(p.url)}};
  $("#pubPush").onclick=async()=>{const st=$("#pubSt");window.__pf={tok:localStorage.getItem("pc.gh"),repo:p.repo,msg:"Update from PocketCode",st};const r=await pushGithub();if(r){st.className="ok";st.textContent="Pushed. Vercel is building the new version...";setTimeout(()=>pubStatus(p,true),4000)}};
  pubStatus(p);
}
async function pubStatus(p,poll){
  const el=$("#pubStat");if(!el)return;const vt=localStorage.getItem("pc.vc");if(!vt){el.textContent="Deploy status: add your Vercel token (Publish) to see this";return}
  try{const r=await fetch("https://api.vercel.com/v6/deployments?app="+encodeURIComponent(p.name)+"&limit=1",{headers:{Authorization:"Bearer "+vt}});if(!r.ok)throw 0;const d=(await r.json()).deployments[0];
    if(!d){el.textContent="Deploy status: no deployments yet";return}
    const st=d.state||d.readyState||"";const map={READY:"Live",BUILDING:"Building",QUEUED:"Queued",INITIALIZING:"Starting",ERROR:"Failed",CANCELED:"Canceled"};
    el.textContent="Deploy status: "+(map[st]||st)+" ("+new Date(d.created).toLocaleTimeString()+")";
    if(poll&&(st==="BUILDING"||st==="QUEUED"||st==="INITIALIZING"||Date.now()-d.created<20000))setTimeout(()=>pubStatus(p,true),4000)
  }catch(e){el.textContent="Deploy status: could not read (check Vercel token)"}
}
renderPub();
})();
