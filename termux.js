/* PocketCode: Termux terminal bridge client. Local only: ws://127.0.0.1:8765 */
(function(){
const $=s=>document.querySelector(s);
const box=$("#termBox");if(!box||!window.Terminal)return;
const PORT=8765,TOKEN_K="pc.tmx.token",MODE_K="pc.tmx.mode";
const INTENT="intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.termux;S.browser_fallback_url=https%3A%2F%2Ff-droid.org%2Fpackages%2Fcom.termux%2F;end";
const SETUP="curl -fsSL https://pocketcode.vercel.app/termux-setup.sh | bash";
let caps=0,known={},pushed={},pending={},pullT=null,pushT=null,ws=null,state="off",tx=null,fit=null,poll=null,pollEnd=0,wantOpen=false;
const toast=m=>{const t=$("#toast");if(!t)return;t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,2600)};
const mode=()=>localStorage.getItem(MODE_K)||"sandbox";
const token=()=>localStorage.getItem(TOKEN_K)||"";

box.insertAdjacentHTML("afterbegin",`<div id="tmxBar"><div class="seg"><button data-m="sandbox">Sandbox</button><button data-m="termux"><i id="tmxDot"></i>Termux</button></div><div class="grow"></div><button class="mini" id="tmxSend" hidden>Send files</button><button class="mini" id="tmxDisc" hidden title="Disconnect Termux">Disconnect</button></div><div id="tmxTerm" hidden></div><div id="tmxCard" hidden></div>`);
const bar=$("#tmxBar");

function setState(s){state=s;$("#tmxDot").className=s;$("#tmxSend").hidden=$("#tmxDisc").hidden=s!=="on";render()}
function setMode(m){
  localStorage.setItem(MODE_K,m);
  bar.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===m));
  $("#term").hidden=m==="termux";$("#tmxTerm").hidden=!(m==="termux"&&state==="on");
  if(m==="termux"&&state!=="on"&&token())tryConnect(true);
  render();setTimeout(()=>{fit&&state==="on"&&m==="termux"&&fit.fit();window.dispatchEvent(new Event("resize"))},50);
}
bar.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>setMode(b.dataset.m));

function render(){
  const c=$("#tmxCard");
  const show=mode()==="termux"&&state!=="on";
  c.hidden=!show;if(!show)return;
  if(!token()){
    c.innerHTML=`<h3>Connect a real Linux terminal</h3><p>Termux is a free app that gives your phone a real Linux terminal with C, Rust, Python and Node, plus sudo and an optional Debian or Ubuntu (type debian or ubuntu). Set it up once.</p>
    <ol><li>Install <a href="https://f-droid.org/packages/com.termux/" target="_blank" rel="noopener">Termux from F-Droid</a>.</li><li>Open Termux, paste this command and press Enter:</li></ol>
    <div class="cmd"><code>${SETUP}</code><button id="tmxCopy">Copy</button></div>
    <p>3. It prints a pairing code. Type it here:</p>
    <div class="r2"><input id="tmxTok" placeholder="Pairing code" autocapitalize="characters" autocomplete="off"><button id="tmxPair">Connect</button></div>
    <button class="big sec" id="tmxOpen">Open Termux</button>`;
    $("#tmxCopy").onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(SETUP):Promise.reject()).then(()=>toast("Copied"),()=>toast("Long-press the command to copy"))};
    $("#tmxPair").onclick=()=>{const t=$("#tmxTok").value.trim().toUpperCase();if(!t)return toast("Enter the code from Termux");localStorage.setItem(TOKEN_K,t);tryConnect(false)};
    $("#tmxOpen").onclick=openTermux;
    return;
  }
  const busy=state==="connecting";
  c.innerHTML=`<div class="stat"><i class="${state}"></i>${busy?"Looking for Termux...":"Termux is not active"}</div>
  <p>${busy?"If Termux opens, come back to PocketCode. It reconnects by itself.":"Tap the button to start Termux and connect. Android can close Termux in the background; this brings it back."}</p>
  <button class="big" id="tmxConn">${busy?"Waiting... (tap to retry)":"Connect Termux"}</button>
  <button class="lnk" id="tmxRe">Set up again or change pairing code</button>`;
  $("#tmxConn").onclick=()=>tryConnect(false);
  $("#tmxRe").onclick=()=>{localStorage.removeItem(TOKEN_K);stop();setState("off")};
}
function openTermux(){location.href=INTENT}
function stop(){clearInterval(poll);poll=null;wantOpen=false}

function connect(){
  return new Promise(res=>{
    let done=false,w;
    try{w=new WebSocket(`ws://127.0.0.1:${PORT}/ws?token=${encodeURIComponent(token())}`)}catch(e){return res(false)}
    w.binaryType="arraybuffer";
    const fail=()=>{if(!done){done=true;res(false)}};
    const t=setTimeout(()=>{try{w.close()}catch(e){}fail()},2500);
    w.onerror=fail;
    w.onclose=()=>{clearTimeout(t);if(!done){fail();return}if(ws===w){ws=null;if(state==="on"){setState("off");toast("Termux disconnected")}}};
    w.onopen=()=>{clearTimeout(t);done=true;ws=w;res(true)};
    w.onmessage=e=>{if(typeof e.data==="string"&&e.data.startsWith('{"t":')){try{ctl(JSON.parse(e.data))}catch(x){}return}if(tx)tx.write(e.data instanceof ArrayBuffer?new Uint8Array(e.data):e.data)};
  });
}
async function tryConnect(silent){
  if(state==="on")return;
  setState("connecting");
  if(await connect()){stop();attach();setState("on");return}
  setState("off");
  if(silent)return;
  // not running: open Termux, then keep retrying for a minute while the user returns
  wantOpen=true;pollEnd=Date.now()+60000;setState("connecting");
  openTermux();
  clearInterval(poll);
  poll=setInterval(async()=>{
    if(state==="on"){stop();return}
    if(Date.now()>pollEnd){stop();setState("off");toast("Could not reach Termux. Check the pairing code and that setup finished.");return}
    if(document.visibilityState!=="visible")return;
    if(await connect()){stop();attach();setState("on")}
  },1500);
}
const sendRaw=d=>{if(ws&&ws.readyState===1)ws.send(d)};
let ctrlOn=false;
function setupKeys(){
  const T=$("#tmxTerm");T.classList.add("k");
  const coarse=matchMedia("(pointer:coarse)").matches;
  const ta=tx.textarea;if(ta&&coarse){ta.setAttribute("inputmode","none");ta.setAttribute("autocomplete","off");ta.setAttribute("autocorrect","off");ta.setAttribute("autocapitalize","off");ta.setAttribute("spellcheck","false")}
  T.insertAdjacentHTML("afterend",`<div id="tmxKeys"><div class="kr"><button data-k="\x1b" class="kb">Esc</button><button data-k="\t" class="kb">Tab</button><button id="tmxCtrl" class="kb">Ctrl</button><button data-k="\x1b[D" class="kb">&larr;</button><button data-k="\x1b[B" class="kb">&darr;</button><button data-k="\x1b[A" class="kb">&uarr;</button><button data-k="\x1b[C" class="kb">&rarr;</button></div></div>`);
  const K=$("#tmxKeys"),cb=$("#tmxCtrl");
  K.addEventListener("mousedown",e=>{if(e.target.tagName==="BUTTON")e.preventDefault()});
  K.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.id==="tmxCtrl"){ctrlOn=!ctrlOn;b.classList.toggle("on",ctrlOn);return}
    const k=b.dataset.k;if(k!=null)sendRaw(k);if(coarse&&hin)hin.focus()});
  if(!coarse)return;
  // phones: a hidden plain text field. We diff its value after every input event, so composing text, corrections and
  // committed words all reach Termux as backspaces + new characters, even when Gboard rewrites the word.
  T.insertAdjacentHTML("beforeend",`<input id="tmxHin" type="text" name="pcterm-cmd" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" inputmode="text" enterkeyhint="send" data-lpignore="true" data-1p-ignore="true" aria-label="terminal input">`);
  const hin=$("#tmxHin"),SEN="        ";let prevU="",comp=false;
  const reset=()=>{hin.value=SEN;prevU="";try{hin.setSelectionRange(SEN.length,SEN.length)}catch(e){}};
  reset();
  const emit=t=>{if(!t)return;if(ctrlOn){ctrlOn=false;cb.classList.remove("on");const c=t.slice(-1).toLowerCase();if(c>="a"&&c<="z"){sendRaw(String.fromCharCode(c.charCodeAt(0)-96));return}if(c==="[")return sendRaw("\x1b")}sendRaw(t.replace(/\r?\n/g,"\r"))};
  const sync=()=>{
    const v=hin.value;let u;
    if(v.startsWith(SEN))u=v.slice(SEN.length);
    else if(prevU===""&&v.length<SEN.length&&v.trim()===""){sendRaw("\x7f");reset();return}
    else u=v.replace(/^ +/,"");
    let p=0;const m=Math.min(prevU.length,u.length);while(p<m&&prevU[p]===u[p])p++;
    const del=prevU.length-p,add=u.slice(p);
    if(del)sendRaw("\x7f".repeat(del));
    if(add)emit(add);
    prevU=u;
    if(!comp&&(u.length>40||/\s$/.test(u)))reset();
  };
  T.addEventListener("click",()=>hin.focus());
  hin.addEventListener("keydown",e=>{
    const m={Enter:"\r",Tab:"\t",Escape:"\x1b",ArrowUp:"\x1b[A",ArrowDown:"\x1b[B",ArrowLeft:"\x1b[D",ArrowRight:"\x1b[C"}[e.key];
    if(m){e.preventDefault();sendRaw(m);reset();return}
    if(e.key==="Backspace"&&!comp&&prevU===""){e.preventDefault();sendRaw("\x7f")}
  });
  hin.addEventListener("beforeinput",e=>{if(e.inputType==="insertLineBreak"||e.inputType==="insertParagraph"){e.preventDefault();sendRaw("\r");reset()}});
  hin.addEventListener("compositionstart",()=>{comp=true});
  hin.addEventListener("compositionend",()=>{comp=false;sync()});
  hin.addEventListener("input",sync);
  hin.addEventListener("focus",()=>{if(!comp&&hin.value!==SEN+prevU)reset()});
  window.__tmxFocus=()=>hin.focus();
}
function attach(){
  if(!tx){
    tx=new Terminal({fontSize:13,cursorBlink:true,convertEol:false,theme:{background:"#1e1e1e"},fontFamily:"ui-monospace,Menlo,Consolas,monospace"});
    fit=new FitAddon.FitAddon();tx.loadAddon(fit);tx.open($("#tmxTerm"));
    tx.onData(d=>{if(ws&&ws.readyState===1)ws.send(d)});
    setupKeys();
    tx.onResize(({cols,rows})=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({t:"resize",cols,rows}))});
    new ResizeObserver(()=>{if(state==="on")try{fit.fit()}catch(e){}}).observe($("#tmxTerm"));
  }else tx.reset();
  $("#term").hidden=true;$("#tmxTerm").hidden=false;startSync();
  setTimeout(()=>{fit.fit();if(ws&&ws.readyState===1)ws.send(JSON.stringify({t:"resize",cols:tx.cols,rows:tx.rows}));if(!matchMedia("(pointer:coarse)").matches)tx.focus()},60);
}
$("#tmxDisc").onclick=()=>{clearInterval(pullT);try{ws&&ws.close()}catch(e){}ws=null;stop();setState("off");toast("Disconnected from Termux")};
/* ---- project sync: app <-> ~/pocketcode/<project> ---- */
const SK=window.__S;const proj=()=>{const S=SK&&SK();return ((S&&S.name)||"project").replace(/[^\w.-]+/g,"-")};
const b64=c=>btoa(unescape(encodeURIComponent(c)));
const sendJ=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
function pushFile(p,c){sendJ({t:"write",path:proj()+"/"+p,b64:b64(c)});pushed[p]=c}
function pushDiff(){const S=SK&&SK();if(!S||state!=="on")return;let n=0;for(const [p,c] of Object.entries(S.files)){if(pushed[p]!==c){pushFile(p,c);n++}}return n}
function startSync(){
  const S=SK&&SK();if(!S)return;known={};pushed={};pending={};caps=0;
  const base=proj();let n=0;for(const [p,c] of Object.entries(S.files)){pushFile(p,c);n++}
  if(ws&&ws.readyState===1)ws.send(`clear; mkdir -p ~/pocketcode/${base} && cd ~/pocketcode/${base} && ls\r`);
  clearInterval(pullT);pullT=setInterval(pull,2500);
  setTimeout(()=>{const nt=$("#tmxNote");if(nt)nt.hidden=caps>=2||state!=="on"},900);
  if(n)toast(n+" files ready in ~/pocketcode/"+base);
}
function pull(){if(state!=="on"||caps<2||document.visibilityState!=="visible")return;sendJ({t:"list",dir:proj()})}
let pulled=0,pt=null;
function ctl(m){
  if(m.t==="hello"){caps=m.v||2;const nt=$("#tmxNote");if(nt)nt.hidden=true;return}
  if(m.t==="w"){known[m.p.split("/").slice(1).join("/")]=m.m;return}
  if(m.t==="files"){let reads=0;for(const [p,mt] of m.files){if(known[p]===mt||pending[p]===mt)continue;if(reads>=40)break;pending[p]=mt;reads++;sendJ({t:"read",path:proj()+"/"+p})}return}
  if(m.t==="file"){
    const p=m.path.split("/").slice(1).join("/");known[p]=m.m;delete pending[p];
    let text;try{const bin=atob(m.b64);if(bin.indexOf("\0")>=0)return;text=decodeURIComponent(escape(bin))}catch(e){return}
    const S=SK();if(pushed[p]===text||S.files[p]===text){pushed[p]=text;return}
    pushed[p]=text;if(window.__ext)window.__ext(p,text);pulled++;clearTimeout(pt);pt=setTimeout(()=>{toast(pulled+" file"+(pulled>1?"s":"")+" updated from the terminal");pulled=0},700);
  }
}
window.addEventListener("pc:save",()=>{clearTimeout(pushT);pushT=setTimeout(pushDiff,500)});
$("#tmxSend").onclick=()=>{const n=pushDiff()||0;const S=SK();if(S&&ws)ws.send(`cd ~/pocketcode/${proj()} && ls\r`);toast("Synced to ~/pocketcode/"+proj())};
bar.insertAdjacentHTML("afterend",`<div id="tmxNote" hidden>Files you make in the terminal will come back to the app after you update the helper. <button class="mini" id="tmxUpd">Copy update command</button></div>`);
$("#tmxUpd").onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(SETUP):Promise.reject()).then(()=>toast("Copied. Paste it in Termux, then reconnect"),()=>toast("Long-press to copy"))};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&mode()==="termux"&&state==="off"&&token()&&!poll)tryConnect(true)});
// opening the Terminal tab triggers a silent auto-connect
document.querySelectorAll('[data-v=terminal]').forEach(b=>b.addEventListener("click",()=>{if(mode()==="termux"&&state==="off"&&token())tryConnect(true);setTimeout(()=>fit&&state==="on"&&fit.fit(),80)}));
setState("off");setMode(mode());
})();
