import {lastOfficial} from "./live-official-ca.js";
let generation=0, activeMint, reference, stop;
async function selectMarket(config){
  if(!config||config.officialMint===activeMint)return;
  activeMint=config.officialMint;

  const version=++generation;
  stop?.();stop=null;
  reference?.setReferenceActive(false);
  if(activeMint){
    const {start}=await import("./live-official-market.js?v=supply1");
    if(version===generation){
      stop=start(activeMint,config.snapshot);

    }
  }else{
    reference=await import("./beat-market.js?v=execution2");
    if(version===generation)reference.setReferenceActive(true);
  }
}
if(new URLSearchParams(location.search).get("view")==="chart-preview"){
  await import("./chart-preview.js?v=plotpins1");

}
else{
  window.addEventListener("hertzline:official",e=>selectMarket(e.detail));
  selectMarket(lastOfficial());
}
