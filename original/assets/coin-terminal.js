import {projectLedger} from "./inspection.js";
import {drawMarkers} from "./coin-markers.js?v=actions2";
const id=new URLSearchParams(location.search).get("mint")||"";
const official=new URLSearchParams(location.search).get("official")==="1";
if(official&&window.parent!==window){document.body.classList.add("embedded-market");document.querySelector(".coin-links a:last-child").target="_top";}
const valid=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id);
const $=id=>document.getElementById(id);
const fmt=(v,n=3)=>v==null||!Number.isFinite(v)?"—":v.toLocaleString("en-US",{maximumFractionDigits:n});
const clock=t=>new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
const intervals=[1,5,15,30,60,180,300,900,3600,0];
let interval=0,coin=null,trades=null,only=false,pointer=null,busy=false;
let operations=[];
const cv=$("cv"),ctx=cv.getContext("2d");
function message(text){$("chartMessage").hidden=!text;$("chartMessage").firstElementChild.textContent=text;}
function capForTrade(t){return coin?.supply&&t.rawTokens>0?t.sol*Number(coin.supply)/t.rawTokens:null;}
function points(){
  if(!coin)return [];
  const all=(Array.isArray(coin.points)?coin.points:[]).map(([t,v])=>({t,v}));
  for(const trade of trades||[]){const v=capForTrade(trade);if(Number.isFinite(v))all.push({t:trade.time,v,trade});}
  all.sort((a,b)=>a.t-b.t);
  if(!interval)return all;
  const bins=new Map();for(const p of all)bins.set(Math.floor(p.t/(interval*1000)),p);
  return [...bins.values()];
}
function draw(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2);
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const data=points();if(!data.length)return;
  const left=w<520?18:40,right=w-76,top=65,bottom=h-29;
  const swaps=(trades||[]).map(t=>({...t,type:t.action||(t.buy?"buy":"sell"),value:capForTrade(t)})).filter(e=>Number.isFinite(e.value));
  const first=coin.points?.[0]?.[0]??data[0].t;
  const events=[...operations.filter(e=>e.time>=first-300000),...swaps];
  const values=data.map(p=>p.v).concat(swaps.map(t=>t.value)),low=Math.min(...values),high=Math.max(...values),pad=Math.max((high-low)*.12,Math.abs(high)*.001,1e-10);
  const lo=low-pad,hi=high+pad;
  const times=events.map(e=>e.time);
  const t0=Math.min(data[0].t,...times),t1=Math.max(data.at(-1).t,...times);
  const x=t=>t0===t1?(left+right)/2:left+(right-left)*(t-t0)/(t1-t0);
  const y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
  ctx.font='11px "Geist Mono",monospace';ctx.fillStyle="#868b94";ctx.lineWidth=1;
  for(let i=0;i<=4;i++){const value=lo+(hi-lo)*i/4,py=y(value);ctx.strokeStyle="#202226";ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(right,py);ctx.stroke();ctx.fillText(fmt(value,4),right+6,py+4);}
  for(let i=0;i<(w<540?2:4);i++){const f=i/(w<540?1:3);if(t0===t1&&i)break;ctx.textAlign=i===0?"left":"right";ctx.fillText(clock(t0+(t1-t0)*f),left+(right-left)*f,h-8);}ctx.textAlign="left";
  ctx.fillText("Implied market cap · SOL",left,top-12);
  const line=new Path2D();data.forEach((p,i)=>i?line.lineTo(x(p.t),y(p.v)):line.moveTo(x(p.t),y(p.v)));
  const fill=new Path2D(line);fill.lineTo(x(data.at(-1).t),bottom);fill.lineTo(x(data[0].t),bottom);fill.closePath();
  const grad=ctx.createLinearGradient(0,top,0,bottom);grad.addColorStop(0,"rgba(228,235,245,.24)");grad.addColorStop(1,"rgba(228,235,245,.015)");
  ctx.fillStyle=grad;ctx.fill(fill);ctx.strokeStyle="#e4ebf5";ctx.lineWidth=1.6;ctx.stroke(line);
  drawMarkers(events,x,y,bottom-12,left,right,only);
  const pt=pointer==null?data.at(-1):data.reduce((a,b)=>Math.abs(x(b.t)-pointer)<Math.abs(x(a.t)-pointer)?b:a);
  ctx.fillStyle="#f2f3f4";ctx.beginPath();ctx.arc(x(pt.t),y(pt.v),3,0,Math.PI*2);ctx.fill();
  if(pointer!=null){const str=clock(pt.t)+" · "+fmt(pt.v,6)+" SOL",sw=ctx.measureText(str).width;const px=Math.max(left,Math.min(right-sw-12,x(pt.t)-sw/2));
    ctx.fillStyle="#24272c";ctx.fillRect(px,top+3,sw+12,20);ctx.fillStyle="#f2f3f4";ctx.fillText(str,px+6,top+17);}
}
for(const n of intervals){
  const b=document.createElement("button");b.type="button";b.textContent=n===0?"All":n<60?n+"s":n===3600?"1h":n/60+"m";
  b.setAttribute("aria-pressed",String(n===interval));b.onclick=()=>{interval=n;for(const item of $("tf").children)item.setAttribute("aria-pressed",String(item===b));draw();};
  $("tf").append(b);
}
new ResizeObserver(draw).observe(cv);
cv.onpointermove=e=>{pointer=e.clientX-cv.getBoundingClientRect().left;draw();};cv.onpointerleave=()=>{pointer=null;draw();};
function feed(){
  const root=$("tradeList");root.replaceChildren();
  const burns=operations.filter(e=>e.type==="burn").map(e=>({...e,action:"burn"}));
  const visible=[...(trades||[]),...burns].filter(t=>!only||t.operator).sort((a,b)=>b.time-a.time);
  if(!visible.length){const p=document.createElement("p");p.className="empty-feed";
    p.textContent=trades===null?"Trade data unavailable. Retrying…":only?"No recent Hertzline swaps.":"No swaps in the latest market transactions.";root.append(p);return;}
  for(const t of visible){
    const a=document.createElement("a");a.className="r";a.href="https://solscan.io/tx/"+t.signature;a.target="_blank";a.rel="noopener noreferrer";
    const action=t.action||(t.buy?"buy":"sell");
    const value=action==="burn"?fmt(Number(t.rawTokens)/10**coin.decimals,4)+" "+coin.symbol:fmt(t.sol,5)+" SOL";
    for(const [name,label] of [["t",clock(t.time)],["w",t.wallet?t.wallet.slice(0,4)+"…"+t.wallet.slice(-4):"—"],["a",value],[t.buy?"buy":"sell",action[0].toUpperCase()+action.slice(1)]]){
      const span=document.createElement("span");span.className=name;span.textContent=label;
      if(name==="w"&&t.operator){const img=document.createElement("img");img.width=16;img.height=8;img.className="wallet-mark";img.src=new URL("./wallet-mark.svg?v=pulse1",import.meta.url);img.alt="Hertzline";span.prepend(img);}
      a.append(span);
    }
    root.append(a);
  }
}
$("only").onclick=()=>{only=!only;$("only").setAttribute("aria-pressed",String(only));feed();draw();};
const ca=document.createElement("button");ca.type="button";ca.className="ca";ca.textContent="Token CA";document.querySelector(".brand-links .ca").replaceWith(ca);
ca.disabled=!valid;ca.title=id;
ca.onclick=async()=>{try{await navigator.clipboard.writeText(id);ca.textContent="Copied";setTimeout(showCA,1200);}catch{window.prompt("Copy token mint",id);}};
function showCA(){ca.textContent=(coin?"$"+coin.symbol+"  ":"")+id.slice(0,4)+"…"+id.slice(-4);}
function render(){
  document.title=coin.name+" · Hertzline";showCA();$("feedTitle").textContent="$"+coin.symbol+" trades";$("symbol").textContent=coin.symbol;
  $("fees").textContent=fmt(trades?.reduce((s,t)=>s+t.creatorFee,0),5);
  $("volume").textContent=fmt(trades?.reduce((s,t)=>s+(t.operator?t.sol:0),0),4);
  const supply=Number(coin.supply),initial=Number(coin.initialSupply),unit=10**coin.decimals;
  $("supply").textContent=fmt(supply/unit/1e6);$("burn").textContent=fmt(initial>0?(initial-supply)*100/initial:null,4);
  $("burnedTokens").textContent=Number.isFinite(unit)?fmt((initial-supply)/unit,2)+" "+coin.symbol:"Since creation";
  $("balance").textContent=fmt(coin.walletSol,5);$("venue").textContent=coin.venue;
  const wallet=$("wallet");wallet.href="https://solscan.io/account/"+coin.wallet;wallet.title=coin.wallet;wallet.hidden=false;
  $("shortWallet").textContent=coin.wallet.slice(0,4)+"…"+coin.wallet.slice(-4);
  $("feedScope").textContent="Recent";
  $("trade").href="https://pump.fun/coin/"+id;$("trade").hidden=false;
  message(points().length?"":"Waiting for a price observation");feed();draw();
}
async function update(){
  if(!valid){message("Invalid token mint");return;}if(busy)return;busy=true;
  try{
    const res=await fetch("https://hertzline-market-feed.vercel.app/api/creator?action=terminal&mint="+id+(official?"&official=1":""),{signal:AbortSignal.timeout(25000)});
    if(res.status===404){message("Launch not found");return;}if(!res.ok)throw Error();
    const data=await res.json();if(data.coin.mint!==id)throw Error();
    coin=data.coin;trades=data.trades;operations=data.events||[];render();
  }catch{if(!coin)message("Market unavailable. Retrying…");else $("feedScope").textContent="Updates delayed";}
  finally{busy=false;}
}
update();setInterval(()=>{if(!document.hidden)update();},20000);

const funds=document.getElementById("projectFunds");
funds.hidden=!valid||official;funds.onclick=()=>projectLedger(id);
if(valid&&!official&&location.hash==="#funds")projectLedger(id);
