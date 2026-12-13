import {publicTapeReader} from "./public-solana-tape.js?v=burn1";
import {officialRows,setOfficialActions,walletActionName} from "./live-candles.js?v=ohlc1";
import {walletDetails,actionReceipt} from "./inspection.js";
const api="https://hertzline-market-feed.vercel.app/api/creator";
const el=id=>document.getElementById(id);
function value(id,n,digits){
  const [whole,frac]=Number.isFinite(n)?n.toLocaleString("en-US",{minimumFractionDigits:digits,maximumFractionDigits:digits}).split("."):["\u2014"];
  el(id+"I").textContent=whole;el(id+"F").textContent=frac?"."+frac:"";
}
const actionTypes={buy:4,support:2,step:1,return:3,burn:5};

const compactUsd = new Intl.NumberFormat("en-US", {style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2});
const priceUsd = new Intl.NumberFormat("en-US", {style:"currency",currency:"USD",maximumSignificantDigits:5});

function addPublicMarketSummary() {
  const summary = document.createElement("div");
  summary.className = "public-market-summary";
  summary.setAttribute("aria-label", "Public SOL pool data");
  summary.hidden = true;
  const fields = [
    ["Price", "price", priceUsd],
    ["Pool volume · 24h", "volume", compactUsd],
    ["Pool liquidity", "liquidity", compactUsd],
    ["Market cap", "marketCap", compactUsd],
    ["FDV", "fdv", compactUsd]
  ].map(([label,key,format]) => {
    const item = document.createElement("span");
    item.append(label + " ");
    const value = document.createElement("strong");
    item.append(value);
    summary.append(item);
    return {item,value,key,format};
  });
  const links = [
    ["SOL pool", "https://www.geckoterminal.com/solana/pools/"],
    ["Token on Solscan", "https://solscan.io/token/"]
  ].map(([label,base]) => {
    const link = document.createElement("a");
    link.textContent = label;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    summary.append(link);
    return {link,base};
  });
  document.querySelector(".stats").after(summary);
  return {
    update(data) {
      const pool = data?.publicPool;
      summary.hidden = !pool;
      if (!pool) return;
      for (const {item,value,key,format} of fields) {
        const number = pool[key];
        item.hidden = !Number.isFinite(number);
        value.textContent = item.hidden ? "" : format.format(number);
      }
      links[0].link.href = links[0].base + encodeURIComponent(pool.address);
      links[1].link.href = links[1].base + encodeURIComponent(data.mint);
    },
    remove() { summary.remove(); }
  };
}
export function start(mint,initial){
  const marketSummary=addPublicMarketSummary();
  const abort=new AbortController(), timers=new Set();
  let coin,metrics,tape,known=new Map(),ordered=[],usd=null,reset=true;
  const readPublicTape=publicTapeReader(mint,abort.signal);
  document.body.classList.add("beat-feed");el("beatStat").classList.remove("wait");
  document.querySelectorAll(".stats .k").forEach((n,i)=>n.textContent=["Creator fees","Volume by Hertzline","Burned","Total supply","Next hertz"][i]);
  for(const id of ["fee","vol","burn","sup","nb"])value(id,null,0);
  for(const id of ["feeS","volS","burnS","supS"])el(id).textContent="";
  el("feeU").textContent=el("volU").textContent="SOL";el("highUnit").textContent="%";el("lowUnit").textContent="M";
  el("chartMessage").hidden=false;el("chartMessage").querySelector("strong").textContent="Loading Hertzline chart";
  el("fhT").textContent="Hertzline trades";el("fhT").title="Market trades for "+mint;
  el("nbK").title="Hertzline execution status";el("marketStatus").hidden=true;
  el("tm").querySelectorAll("i").forEach(p=>p.classList.remove("on"));
  const onReceipt=e=>{if(coin)actionReceipt(mint,e.detail,coin);};
  document.addEventListener("hertz-receipt",onReceipt);
  el("walletDetails").hidden=false;el("walletDetails").onclick=()=>walletDetails(metrics);
  const receipt=el("latestMM");
  receipt.hidden=true;
  const nextValue=el("nbI").parentElement;
  nextValue.classList.add("execution-state");
  nextValue.querySelector(".u").hidden=true;
  const checkLabel=document.createElement("div");
  checkLabel.className="s";
  const pips=el("tm");
  pips.replaceWith(checkLabel);
  setOfficialActions([]);
  officialRows([],true,null,"HERTZLINE");
  const history=el("mmHistory"),feed=history.closest(".feed");
  const legendKey=document.querySelector(".legend").firstElementChild;
  const toggle=document.createElement("button");
  toggle.type="button";toggle.className="mm-filter";toggle.innerHTML=legendKey.innerHTML;
  toggle.setAttribute("aria-controls","mmHistory");toggle.setAttribute("aria-pressed","false");
  toggle.title="Show finalized Hertzline wallet actions";
  legendKey.replaceWith(toggle);
  function showHistory(show){
    feed.classList.toggle("mm-filtered",show);
    history.hidden=!show;
    toggle.setAttribute("aria-pressed",String(show));
  }
  toggle.onclick=()=>showHistory(history.hidden);
  history.textContent="Checking finalized MM actions?";
  let previousActions="";
  function updateHistory(actions,coin){
    if(!Array.isArray(actions))return;
    const key=JSON.stringify([coin.decimals,coin.symbol,actions]);
    if(key===previousActions)return;
    setOfficialActions(actions,Boolean(previousActions));
    previousActions=key;
    const rows=[];
    for(const action of actions){
      if(!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(action.hash))continue;
      const row=document.createElement("a");
      row.href="https://solscan.io/tx/"+action.hash;row.target="_blank";row.rel="noopener noreferrer";
      const time=document.createElement("time");time.dateTime=new Date(action.time).toISOString();
      time.textContent=new Date(action.time).toLocaleTimeString([], {hour12:false});
      time.title=new Date(action.time).toLocaleString();
      const kind=document.createElement("b");kind.textContent=walletActionName(action.action||"trade",action.source);
      const size=document.createElement("span");
      if(action.action==="burn" && action.rawTokens!=null){
        size.textContent=(Number(action.rawTokens)/10**coin.decimals).toLocaleString("en-US",{maximumFractionDigits:6})+" "+coin.symbol;
      }else if(action.sol!=null){size.textContent=action.sol.toLocaleString("en-US",{maximumFractionDigits:9})+" SOL";}
      row.onclick=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();actionReceipt(mint,action.hash,coin);};
      row.append(time,kind,size);rows.push(row);
    }
    history.replaceChildren(...rows);
    if(!rows.length)history.textContent="No finalized MM actions found yet.";
  }
  const stateLabels={idle:"Watching",checked:"Checked",submitted:"Submitted",waiting_confirmation:"Confirming",waiting_fees:"Waiting for fees",waiting_market:"Waiting for market",waiting_fee_payer:"Waiting for SOL",review_required:"In review",budget_limit:"SOL budget"};
  function renderNextCheck(){
    const now=Date.now(), checked=metrics?.checkedAt, next=metrics?.nextCheckAt;
    const fresh=Number.isFinite(checked) && now-checked<150000;
    const left=Number.isFinite(next)?Math.ceil((next-now)/1000):null;
    let label="Awaiting scan", caption="Executor status";
    if(fresh){
      const state=stateLabels[metrics.mmState]||"Checked";
      if(metrics.pending){
        label="Confirming";caption="Awaiting onchain confirmation";
      }else if(metrics.scanning){
        label="Scanning";caption="Checking market and inventory";
      }else if(left!==null && left>0){
        label=String(left); caption="Next check / "+state;
      }else if(left!==null && left>=-30){
        label="Due"; caption="Awaiting scan result";
      }else{
        label=state; caption=left===null?"Last scan "+new Date(checked).toLocaleTimeString([],{hour12:false}):"Scan update delayed";
      }
    }else if(checked)caption="Last scan "+new Date(checked).toLocaleTimeString([],{hour12:false});
    el("nbI").textContent=label;
    el("nbF").textContent="";
    nextValue.querySelector(".u").hidden=!(fresh && left>0 && !metrics.pending && !metrics.scanning);
    checkLabel.textContent=caption;
    nextValue.title=checked?"Last executor scan: "+new Date(checked).toLocaleString():"Waiting for an executor update";
  }
  const clock=setInterval(renderNextCheck,500);
  function renderStats(){
    if(!coin||!metrics)return;
    const supply=Number(coin.supply)/10**coin.decimals,initial=Number(coin.initialSupply)/10**coin.decimals;
    // Both the indexed fees and unswept market balance are independently proven lower bounds.
    // They can overlap. Never add them together.
    const counted=metrics.fees==null?null:Number(metrics.fees);
    const unswept=coin.marketFees==null?null:Number(coin.marketFees);
    const lifetime=metrics.feesScope==="lifetime" && counted!==null && counted>=(unswept??0);
    const rawFees=counted===null && unswept===null?null:Math.max(counted??0,unswept??0);
    const fees=rawFees===null?null:rawFees/1e9,volume=metrics.volume==null?null:Number(metrics.volume)/1e9;
    const dollars=n=>n!=null&&usd?"$"+(usd*n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
    value("fee",fees,5);value("vol",volume,3);value("burn",initial>0?(initial-supply)/initial*100:null,4);value("sup",supply/1e6,3);
    if(!lifetime && fees!==null)el("feeI").prepend("\u2265");
    el("feeS").textContent=lifetime?dollars(fees):fees==null?"Verifying lifetime fees":"Lifetime total indexing";
    el("feeS").title=lifetime?"Fees earned since launch":"Lower bound from verified trade fees and the on-chain unswept balance.";
    el("volS").textContent=volume==null?"Verifying MM trades":dollars(volume);
    el("volS").title="Finalized swap volume executed by the Hertzline operator for this mint.";
    el("burnS").textContent=Math.floor(initial-supply).toLocaleString("en-US")+" "+coin.symbol;el("supS").textContent=coin.symbol;
    renderNextCheck();
    updateHistory(metrics.actions,coin);
    const last=metrics.actions?.find(a=>/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(a.hash));
    if(last){
      receipt.href="https://solscan.io/tx/"+last.hash;
      receipt.textContent=walletActionName(last.action||"trade",last.source)+" "+(last.sol?last.sol.toFixed(4)+" SOL ":"")+"\u2197";
      receipt.title="Latest finalized MM action ? "+new Date(last.time).toLocaleString();
      receipt.hidden=false;
    }
    el("nbK").title=metrics.mmState?"Hertzline executor: "+metrics.mmState:"No MM execution is scheduled for this market.";
    el("cv").dataset.quote=usd?"USD":"SOL";
    el("cv").setAttribute("aria-label",coin.symbol+" unit price in "+(usd?"USD":"SOL"));
    el("fhT").textContent="$"+coin.symbol+" trades";
  }
  function renderRows(){
    if(!coin||(!tape&&!metrics?.actions?.length))return;
    const actions=new Map((metrics?.actions||[]).filter(a=>a.action!=="burn").map(a=>[a.hash,a]));
    el("cv").dataset.quote=usd?"USD":"SOL";
    el("cv").setAttribute("aria-label",coin.symbol+" unit price in "+(usd?"USD":"SOL"));
    let relabel=false;
    for(const t of tape?.trades||[]){
      const amount=t.amount??t.rawTokens/10**coin.decimals;
      if(!(amount>0&&t.sol>0))continue;
      const verified=actions.get(t.hash),operator=!!(t.operator||verified);
      const type=actionTypes[verified?.action||t.action]||(operator&&t.buy?4:0);
      const prior=known.get(t.key);
      if(prior&&prior.type!==type)relabel=true;
      known.set(t.key,{...t,amount,price:t.price||t.sol/amount,type,operator});
    }
    // Keep confirmed operator fills even after they leave the market feed's rolling window.
    const marketHashes=new Set([...known.values()].filter(t=>!t.key.startsWith("mm/")).map(t=>t.hash));
    for(const a of actions.values()){
      const key="mm/"+a.hash;
      if(marketHashes.has(a.hash)){if(known.delete(key))relabel=true;continue;}
      const amount=Number(a.rawTokens)/10**coin.decimals;
      if(amount>0 && a.sol>0)known.set(key,{...a,key,amount,price:a.sol/amount,type:actionTypes[a.action]||0});
    }
    for(const e of metrics?.actions||[]){
      if(e.action!=="burn")continue;
      const at=[...known.values()].filter(t=>t.time<=e.time&&t.price>0&&t.sol>0).sort((a,b)=>b.time-a.time)[0];
      if(at)known.set(e.hash+"/burn",{...e,key:e.hash+"/burn",type:5,buy:false,amount:0,sol:0,price:at.price,burned:Number(e.rawTokens)/10**coin.decimals});
    }
    const rows=[...known.values()].sort((a,b)=>a.time-b.time||(a.slot??Number.MAX_SAFE_INTEGER)-(b.slot??Number.MAX_SAFE_INTEGER)||(a.index||0)-(b.index||0)||(a.event||0)-(b.event||0)||Number(a.type===5)-Number(b.type===5));
    if(rows.length>4096){rows.splice(0,rows.length-3072);known=new Map(rows.map(t=>[t.key,t]));reset=true;}
    if(!rows.length)return;
    const rebuild=reset||relabel||ordered.some((t,i)=>t.key!==rows[i]?.key);
    officialRows(rebuild?rows:rows.slice(ordered.length),rebuild,usd,coin.symbol);
    reset=false;ordered=rows;
    el("chartMessage").hidden=true;
  }
  function refresh(action,delay,accept){
    async function tick(){
      if(abort.signal.aborted)return;
      const started=performance.now();
      try{
        if(!document.hidden){
          const r=await fetch(api+"?action="+action+"&mint="+mint,{cache:"no-store",signal:AbortSignal.any([abort.signal,AbortSignal.timeout(15000)])});
          if(!r.ok)throw Error();
          const data=await r.json();
          if(abort.signal.aborted)return;
          if(data?.mint!==mint||(action==="official-tape"&&!Array.isArray(data.trades)))throw Error("Market response does not match the requested mint");
          accept(data);if(action==="official-metrics")walletDetails(metrics,true);
        }
      }catch{
        if(!abort.signal.aborted&&action==="official-tape"){
            try{
              const publicTape=await readPublicTape();
              if(!abort.signal.aborted)accept(publicTape);
            }catch{
              if(!abort.signal.aborted){el("marketStatus").textContent="Reconnecting";el("marketStatus").hidden=false;}
            }
          }
      }
      if(!abort.signal.aborted){const timer=setTimeout(()=>{timers.delete(timer);tick();},Math.max(200,delay-(performance.now()-started)));timers.add(timer);}
    }
    tick();
  }
  if(initial?.mint===mint&&initial.metrics?.coin?.mint===mint&&initial.tape?.mint===mint){
    metrics=initial.metrics;coin=metrics.coin;tape=initial.tape;usd=tape.usd;
    renderStats();renderRows();
    if(!tape.trades.length)el("chartMessage").querySelector("strong").textContent="Waiting for the first confirmed swap";
  }
  refresh("official-tape",1000,data=>{
    if(tape?.source!==data.source&&tape){known.clear();ordered=[];reset=true;}
    tape=data;if((!coin||!metrics)&&data.coin)coin=data.coin;usd=data.usd>0?data.usd:null;
    if(coin)el("fhT").textContent="$"+coin.symbol+" trades";
    if(!ordered.length&&!tape.trades.length)el("chartMessage").querySelector("strong").textContent="Waiting for the first confirmed swap";
    if(data.noPool)el("chartMessage").querySelector("strong").textContent="Waiting for a SOL trading pool";
    el("marketStatus").textContent=data.delayed?"Reconnecting":data.source==="gecko"?"GeckoTerminal":"";
    el("marketStatus").hidden=!data.delayed&&data.source!=="gecko";
    marketSummary.update(data);
    if(data.source==="gecko"&&!metrics){
      const supply=data.coin.totalSupply;
      value("sup",Number.isFinite(supply)?supply/1e6:null,3);
      el("supS").textContent=Number.isFinite(supply)?data.coin.symbol:"Supply unavailable";
      el("feeS").textContent="Creator fees unavailable";
      el("volS").textContent="Operator volume unavailable";
      const burn=data.coin.burn;
      value("burn",burn?.percent,4);
      const burnNote=el("burnS");
      if(burn){
        const issuance=document.createElement("a");
        issuance.href="https://solscan.io/tx/"+burn.signature;
        issuance.target="_blank";
        issuance.rel="noopener noreferrer";
        issuance.title="Verified fixed issuance transaction";
        issuance.textContent=Math.floor(burn.amount).toLocaleString("en-US")+" "+data.coin.symbol;
        burnNote.replaceChildren(issuance);
      }else{
        burnNote.textContent="Burn records unavailable";
      }
      el("nbI").textContent="Unavailable";
      el("nbF").textContent="";
      checkLabel.textContent="Executor data unavailable";
    }
    renderStats();renderRows();
  });
  refresh("official-metrics",6500,data=>{metrics=data;coin=data.coin;renderStats();renderRows();});
  return ()=>{marketSummary.remove();document.removeEventListener("hertz-receipt",onReceipt);el("walletDetails").hidden=true;abort.abort();clearInterval(clock);checkLabel.replaceWith(pips);showHistory(false);toggle.replaceWith(legendKey);receipt.hidden=true;nextValue.classList.remove("execution-state");nextValue.querySelector(".u").hidden=false;for(const timer of timers)clearTimeout(timer);};
}
