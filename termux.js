/* PocketCode: Termux terminal bridge client. Local only: ws://127.0.0.1:8765 */
(function(){
const $=s=>document.querySelector(s);
const box=$("#termBox");if(!box||!window.Terminal)return;
const PORT=8765,TOKEN_K="pc.tmx.token",MODE_K="pc.tmx.mode";
const INTENT="intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.termux;S.browser_fallback_url=https%3A%2F%2Ff-droid.org%2Fpackages%2Fcom.termux%2F;end";
const SETUP="curl -fsSL https://pocketcode.vercel.app/termux-setup.sh | bash";
let ws=null,state="off",tx=null,fit=null,poll=null,pollEnd=0,wantOpen=false;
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
    c.innerHTML=`<h3>Connect a real Linux terminal</h3><p>Termux is a free app that gives your phone a real terminal with C, Rust, Python and Node. Set it up once.</p>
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
    w.onmessage=e=>{if(tx)tx.write(e.data instanceof ArrayBuffer?new Uint8Array(e.data):e.data)};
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
function attach(){
  if(!tx){
    tx=new Terminal({fontSize:13,cursorBlink:true,convertEol:false,theme:{background:"#1e1e1e"},fontFamily:"ui-monospace,Menlo,Consolas,monospace"});
    fit=new FitAddon.FitAddon();tx.loadAddon(fit);tx.open($("#tmxTerm"));
    tx.onData(d=>{if(ws&&ws.readyState===1)ws.send(d)});
    tx.onResize(({cols,rows})=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({t:"resize",cols,rows}))});
    new ResizeObserver(()=>{if(state==="on")try{fit.fit()}catch(e){}}).observe($("#tmxTerm"));
  }else tx.reset();
  $("#term").hidden=true;$("#tmxTerm").hidden=false;
  setTimeout(()=>{fit.fit();if(ws&&ws.readyState===1)ws.send(JSON.stringify({t:"resize",cols:tx.cols,rows:tx.rows}));tx.focus()},60);
}
$("#tmxDisc").onclick=()=>{try{ws&&ws.close()}catch(e){}ws=null;stop();setState("off");toast("Disconnected from Termux")};
$("#tmxSend").onclick=()=>{
  const S=window.__S&&window.__S();if(!S||!ws)return;
  const base=(S.name||"project").replace(/[^\w.-]+/g,"-");let n=0;
  for(const [p,c] of Object.entries(S.files)){ws.send(JSON.stringify({t:"write",path:base+"/"+p,b64:btoa(unescape(encodeURIComponent(c)))}));n++}
  ws.send(`cd ~/pocketcode/${base} && ls\r`);toast(n+" files sent to ~/pocketcode/"+base);tx&&tx.focus();
};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&mode()==="termux"&&state==="off"&&token()&&!poll)tryConnect(true)});
// opening the Terminal tab triggers a silent auto-connect
document.querySelectorAll('[data-v=terminal]').forEach(b=>b.addEventListener("click",()=>{if(mode()==="termux"&&state==="off"&&token())tryConnect(true);setTimeout(()=>fit&&state==="on"&&fit.fit(),80)}));
setState("off");setMode(mode());
})();
