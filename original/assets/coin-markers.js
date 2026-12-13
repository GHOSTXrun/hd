const types={
  launch:["Launch","M2 9V1l6 1.5L2 5","Token creation confirmed on Solana."],
  buy:["Buy","M5 9V1.5m-3 3 3-3 3 3","A confirmed purchase of this token."],
  sell:["Sell","M5 1v7.5m-3-3 3 3 3-3","A confirmed sale of this token."],
  support:["Support","M1.5 8.5h7M5 6.5v-5m-2 2 2-2 2 2","The MM bought tokens and burned part of the purchase in the same transaction."],
  step:["Step","M1 7h3V4h3V1h2","The MM sold tokens to reduce excess inventory."],
  return:["Return","M8.5 2v3H2m2.5-2.5L2 5l2.5 2.5","The MM sold tokens after inventory crossed the upper risk threshold."],
  liquidity:["Liquidity","M5 1v8M1 5h8","A confirmed project liquidity deposit."],
  burn:["Burn","M5.5 1c.5 2-1.7 2.7-.8 4.3.8-.2 1.3-1 1.5-1.7 1 .9 1.8 2 1.6 3.2-.2 1.4-1.3 2.3-2.8 2.3S2.3 8 2.3 6.5C2.3 4.7 4 3.7 5.5 1Z","A confirmed burn of this token."]
};
const layer=document.getElementById("coinMarkers"),detail=document.getElementById("markerInfo");
function icon(type){
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 10 10");svg.setAttribute("aria-hidden","true");svg.setAttribute("class","operation-icon "+type);
  path.setAttribute("d",types[type][1]);svg.append(path);return svg;
}
function show(...contents){detail.replaceChildren(...contents);detail.hidden=false;}
for(const [type,[name,,description]] of Object.entries(types)){
  const button=document.createElement("button");button.type="button";button.title=description;
  button.dataset.type=type;button.append(icon(type),name);button.onclick=()=>show(description);
  document.getElementById("markerLegend").append(button);
}
document.addEventListener("click",e=>{if(!e.target.closest("#markerInfo,#coinMarkers,#markerLegend"))detail.hidden=true;});
document.addEventListener("keydown",e=>{if(e.key==="Escape")detail.hidden=true;});
let previous="";
export function drawMarkers(events,x,y,lane,left,right,only){
  const groups=[];
  for(const e of events){
    if(!types[e.type]||(only&&!e.operator))continue;
    const px=Math.round(Math.min(right,Math.max(left,x(e.time)))),py=Math.round(e.value!=null?y(e.value):lane);
    const nearby=groups.find(g=>Math.abs(g.x-px)<22&&Math.abs(g.y-py)<22);
    if(nearby)nearby.events.push(e);else groups.push({x:px,y:py,events:[e]});
  }
  const key=JSON.stringify(groups);if(key===previous)return;previous=key;
  layer.replaceChildren();detail.hidden=true;
  for(const group of groups){
    const first=group.events[0],b=document.createElement("button");b.type="button";b.className="coin-pin";
    b.dataset.type=first.type;b.style.left=group.x+"px";b.style.top=group.y+"px";
    const label=types[first.type][0];b.append(icon(first.type));
    if(group.events.length>1)b.append("+"+(group.events.length-1));
    const title=label+" · "+new Date(first.time).toLocaleString();b.title=title;b.setAttribute("aria-label",title);
    b.onclick=()=>show(...group.events.map(event=>{
      const a=document.createElement("a");a.href="https://solscan.io/tx/"+event.signature;a.target="_blank";a.rel="noopener noreferrer";
      a.textContent=types[event.type][0]+" · "+new Date(event.time).toLocaleString()+" ↗";return a;
    }));layer.append(b);
  }
}
