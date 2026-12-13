import {lastOfficial} from "./official-ca.js?v=launchmask1";
let generation=0, activeMint, reference, stop;
function setPending(pending){
  document.body.classList.toggle("launch-pending",pending);
  for(const panel of document.querySelectorAll("[data-market-panel]"))panel.inert=pending;
}
async function selectMarket(config){
  if(!config||config.officialMint===activeMint)return;
  activeMint=config.officialMint;
  setPending(true);
  const version=++generation;
  stop?.();stop=null;
  reference?.setReferenceActive(false);
  if(activeMint){
    const {start}=await import("./official-market.js?v=execution2");
    if(version===generation){
      stop=start(activeMint,config.snapshot);
      setPending(false);
    }
  }else{
    reference=await import("./beat-market.js?v=execution2");
    if(version===generation)reference.setReferenceActive(true);
  }
}
if(new URLSearchParams(location.search).get("view")==="chart-preview"){
  await import("./chart-preview.js?v=plotpins1");
  setPending(false);
}
else{
  window.addEventListener("hertzline:official",e=>selectMarket(e.detail));
  selectMarket(lastOfficial());
}
