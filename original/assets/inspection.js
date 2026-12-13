const endpoint="https://hertzline-market-feed.vercel.app/api/creator";
const panel=document.createElement("dialog");panel.className="audit-dialog";
panel.setAttribute("aria-labelledby","auditTitle");
const header=document.createElement("header"),title=document.createElement("h2"),close=document.createElement("button"),body=document.createElement("div");
title.id="auditTitle";close.type="button";close.textContent="Close";close.onclick=()=>panel.close();
header.append(title,close);panel.append(header,body);document.body.append(panel);
let latest=0;
function open(name){title.textContent=name;body.replaceChildren();if(!panel.open)panel.showModal();return ++latest;}
function text(value){const p=document.createElement("p");p.textContent=value;body.append(p);}
function fields(entries){
  const dl=document.createElement("dl");
  for(const [label,value] of entries){const dt=document.createElement("dt"),dd=document.createElement("dd");
    dt.textContent=label;dd.textContent=value;dl.append(dt,dd);}
  body.append(dl);
}
function txLink(sig,label,parent=body){const a=document.createElement("a");a.textContent=label;
  a.href="https://solscan.io/tx/"+sig;a.target="_blank";a.rel="noopener noreferrer";parent.append(a);}
const fmt=(value,decimals=0)=>value==null?"Unavailable":(Number(value)/10**decimals).toLocaleString("en-US",{maximumFractionDigits:Math.min(decimals,9)});
const sol=value=>value==null?"Unavailable":fmt(value,9)+" SOL";
const when=time=>time?new Date(time).toLocaleString():"Unavailable";
async function fetchData(query){
  const r=await fetch(endpoint+"?"+new URLSearchParams(query),{cache:"no-store",signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error("Data unavailable. Reopen to retry.");return r.json();
}
export function walletDetails(metrics,refresh=false){
  if(refresh){
    if(!panel.open||title.textContent!=="Official MM wallet")return;
    body.replaceChildren();
  }else open("Official MM wallet");
  const d=metrics?.decision;
  fields([["Last completed check",when(metrics?.checkedAt)],["Executor",metrics?.pending?"Awaiting confirmation":metrics?.scanning?"Scanning":metrics?.mmState||"Awaiting status"],
    ["Next scheduled check",metrics?.nextCheckAt>Date.now()?when(metrics.nextCheckAt):"Awaiting schedule"]]);
  if(d && d.value!=null)fields([["Available trading SOL",sol(d.cash)],["Inventory value",sol(d.value)],
    ["Inventory share",d.share==null?"Unavailable":d.share.toFixed(2)+"%"],["Buy / Step target",d.target+"%"],
    ["Verified external flow",d.flow||"No qualifying signal reported"],["Last decision",d.reason||"Awaiting decision"]]);
  else text("Inventory details are published when the executor evaluates this market.");
  if(metrics?.pending)txLink(metrics.pending.signature,"Pending transaction ↗");
  const groups=metrics?.budget?.groups;
  if(groups){text("Rolling 24-hour execution");fields([["Project and reserve slots used",metrics.budget.count+" / 12"],
    ...["fee_distribution","fee_split","liquidity","buyback_burn"].map(k=>[k.replaceAll("_"," "),String(groups[k]?.count||0)+" receipts"]) ]);}
}
export async function actionReceipt(mint,signature,coin){
  if(!signature)return;
  const version=open("Onchain action receipt");text("Loading finalized balances…");
  try{const r=await fetchData({action:"action-receipt",mint,signature});if(version!==latest)return;
    body.replaceChildren();const token=n=>fmt(n,coin.decimals)+" "+coin.symbol;
    fields([["Action",r.kind.replace(/^official_/,"").replaceAll("_"," ")],["Finalized",when(r.time)],["Slot",String(r.slot)],
      ["Swap quote",r.sol==null?"No swap":r.sol+" SOL"],["Tokens swapped",r.tokens==null?"No swap":token(r.tokens)],
      ...(r.tokens!=null&&["buy","support","official_buy","official_support","buyback_burn"].includes(r.kind)?[["Purchase retained after same-transaction burn",token(BigInt(r.tokens)-BigInt(r.burned))]]:[]),["Operator tokens before",token(r.before)],["Operator tokens after",token(r.after)],
      ["Burned in this transaction",token(r.burned)],...(r.reserved!=null?[["Set aside from this buy",token(r.reserved)]]:[])]);
    if(r.reserved!=null&&!r.settledBurn)text("Awaiting a fully matched inventory burn in the finalized receipt journal.");
    if(r.settledBurn){txLink(r.settledBurn,"Inventory burn covering this allocation ↗");text("Allocation matched in purchase order.");}
    txLink(signature,"View finalized transaction ↗");
  }catch{if(version!==latest)return;body.replaceChildren();text("Receipt details are currently unavailable.");txLink(signature,"Inspect transaction on Solscan ↗");}
}
export async function projectLedger(mint,offset=0){
  const version=open("Project funds");text("Reading finalized project records…");
  try{const d=await fetchData({action:"project-ledger",mint,offset});if(version!==latest)return;
    body.replaceChildren();
    fields([["Creator fees earned · lifetime index",sol(d.earned)],["Distributed · indexed receipts",sol(d.totals.distributed)],
      ["Available liquidity wallet balance",sol(d.balance)],["SOL deposited into pool",sol(d.totals.poolSOL)],
      ["SOL transferred to reserve",sol(d.totals.reserveSOL)],["Finalized records indexed",d.indexed+" / "+d.count],
      ["Last project check",when(d.projectsCheckedAt)],["Project status",d.waitReason||(d.projectState||"Awaiting scan").replaceAll("_"," ")],["First tracked receipt",when(d.from)],["Checked",when(d.asOf)]]);
    for(const r of d.rows){const p=document.createElement("p");txLink(r.signature,r.kind.replaceAll("_"," ")+" · "+when(r.time)+" ↗",p);
      const amount=r.poolSOL??r.distributed??r.reserveSOL;if(amount!=null)p.append(" · "+sol(amount));if(r.indexing)p.append(" · Indexing");body.append(p);}
    if(d.next!=null||offset){for(const [label,next] of [["Previous",offset-24],["Next",d.next]]){if(next==null||next<0)continue;
      const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>projectLedger(mint,next);body.append(b);}}
  }catch(e){if(version===latest){body.replaceChildren();text(e.message);}}
}
