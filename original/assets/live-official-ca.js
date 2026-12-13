const element=document.getElementById("officialCA");
const endpoint=new URL("../../market-config.json",import.meta.url);
let current=null,timer=0,inflight=false,active=true;
const valid=config=>config&&Number.isSafeInteger(config.revision)&&config.revision>=0&&
  (config.officialMint===null||/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(config.officialMint));
function apply(config){
  if(!valid(config)||current&&current.revision>=config.revision)return;
  current=config;
  const mint=config.officialMint;
  const testLabel=mint&&/^[A-Z0-9]{1,12}$/.test(config.testSymbol||"")?config.testSymbol:null;
  const symbol=document.createElement("b");symbol.textContent=testLabel?"$"+testLabel+" · Test":"$HERTZLINE";
  element.replaceChildren(symbol,mint?mint.slice(0,4)+"…"+mint.slice(-4):"TBA");
  element.title=mint||"Official mint to be announced";
  element.setAttribute("aria-label",mint?"View "+(testLabel||"HERTZLINE")+" mint "+mint:"HERTZLINE mint to be announced");
  if(mint)element.href="https://solscan.io/token/"+mint;else element.removeAttribute("href");
  element.dataset.revision=String(config.revision);
  window.dispatchEvent(new CustomEvent("hertzline:official",{detail:config}));
}
async function refresh(){
  clearTimeout(timer);
  if(!active||document.hidden||inflight)return;
  inflight=true;
  try{
    const response=await fetch(endpoint,{cache:"no-store",signal:AbortSignal.timeout(4000)});
    if(response.ok)apply(await response.json());
  }catch{}finally{inflight=false;if(active&&!document.hidden)timer=setTimeout(refresh,2000);}
}
export const lastOfficial=()=>current;
if(element&&!document.body.classList.contains("coin-terminal")){
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pagehide",()=>{active=false;clearTimeout(timer);});
  window.addEventListener("pageshow",()=>{active=true;refresh();});refresh();
}
