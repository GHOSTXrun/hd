import { beatRows, beatValuation, units } from "./candles.js?v=execution2";

const snapshotURL = "https://hertzline-market-feed.vercel.app/beat-snapshot";
const mint = "3yEaiiDXzAsvSkEpoksMH6UPMhoMym1bwDTfqyd4pump";
const el = id => document.getElementById(id);
const set = (id, value) => { el(id).textContent = value; };
const format = (n, digits) => n.toLocaleString("en-US", {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const labels = ["Creator fees", "Volume by Hertzline", "Burned", "Total supply", "Next hertz"];
function referenceLabels(){
document.querySelectorAll(".stats .k").forEach((node,i) => node.textContent = labels[i]);
units("BEAT","SOL");
set("feeU","SOL");
set("volU","SOL");
set("highUnit","%");
set("lowUnit","M");
el("cv").setAttribute("aria-label","Heartbeat $BEAT market cap area chart in USD");
el("fhT").title = "Reference market: Heartbeat ($BEAT)";
document.body.classList.add("beat-feed");
el("cv").dataset.quote="USD";
}

let initialSupply, circulating, solUsd, totals;
let sequence = 0, loaded = false, fetching = false, paused = false;
let socket, retry, reconnectDelay = 1500;
function value(id, number, digits) {
  const [whole, fraction] = format(number,digits).split(".");
  set(id+"I",whole);
  set(id+"F",fraction ? "."+fraction : "");
}
function renderTotals() {
  value("fee",totals.fees,5);
  value("vol",totals.volume,3);
  value("burn",100*totals.burned/initialSupply,4);
  value("sup",circulating/1e6,3);
  set("feeS","$"+format(totals.fees*solUsd,2));
  set("volS","$"+format(totals.volume*solUsd,0));
  set("burnS",format(Math.floor(totals.burned),0)+" BEAT");
  set("supS","BEAT");
}
function readTotals(view,offset) {
  return {fees:view.getFloat64(offset,true),volume:view.getFloat64(offset+8,true),
    burned:view.getFloat64(offset+16,true)};
}
function renderPhase(beat) {
  const waiting = beat?.at > 0;
  el("beatStat").classList.toggle("wait",waiting);
  set("nbK",waiting ? (beat.phase==="resting" ? "Heart wakes at" : "Heart starts at") : "Next hertz");
  if (waiting) {
    const progress = Math.min(100,Math.max(0,Math.floor(100*beat.fees/beat.at)));
    set("bwV",format(beat.at,4));
    set("bwS",format(beat.fees,4)+" SOL in fees · "+progress+"%");
    el("bwBar").style.width=progress+"%";
  }
}
function disconnect() {
  if (socket) {
    socket.onclose=socket.onmessage=socket.onerror=null;
    socket.close();
    socket=null;
  }
}
function feedStatus(message) {
  const status = el("marketStatus");
  status.textContent = message;
  status.hidden = !message;
}
function retrySnapshot() {
  disconnect();
  if (paused) return;
  feedStatus(loaded ? "Reconnecting" : "Retrying Hertzline chart");
  clearTimeout(retry);
  retry=setTimeout(refresh,reconnectDelay);
  reconnectDelay=Math.min(reconnectDelay*2,15000);
}
function subscribe() {
  socket=new WebSocket("wss://hrtbt.fun/ws?c=main&from="+sequence);
  socket.binaryType="arraybuffer";
  socket.onclose=retrySnapshot;
  socket.onerror=()=>socket?.close();
  socket.onmessage=({data})=>{
    if (typeof data==="string") {
      const msg=JSON.parse(data);
      if (msg.t==="resync") return retrySnapshot();
      if (msg.t!=="coin" || (msg.info?.mint && msg.info.mint!==mint)) return;
      if (msg.info?.circ>0) circulating=msg.info.circ;
      if (msg.solUsd>0) solUsd=msg.solUsd;
      if (msg.info) renderPhase(msg.info.beat);
      beatValuation(circulating,solUsd);
      renderTotals();
      return;
    }
    const frame=new DataView(data);
    if (frame.byteLength<32 || frame.getUint8(0)!==1) return retrySnapshot();
    const count=frame.getUint8(1), first=frame.getUint32(4,true);
    if (frame.byteLength!==32+32*count || first>sequence) return retrySnapshot();
    const skip=sequence-first;
    if (skip>=count) return;
    beatRows(frame,8+32*skip,count-skip,sequence,false);
    sequence=first+count;
    totals=readTotals(frame,8+32*count);
    renderTotals();
    reconnectDelay=1500;
    feedStatus("");
    if (+el("cv").dataset.trades>64000) retrySnapshot();
  };
}
async function refresh() {
  if (paused || fetching) return;
  fetching=true;
  try {
    const response=await fetch(snapshotURL,{cache:"no-store",signal:AbortSignal.timeout(10000)});
    if (!response.ok || response.headers.get("x-hb-mint")!==mint) throw Error("Unexpected market");
    const snapshot=new DataView(await response.arrayBuffer());
    if (paused) return;
    if (snapshot.byteLength<64 || snapshot.getUint32(0,true)!==825246280) throw Error("Invalid snapshot");
    const count=snapshot.getUint32(4,true), first=snapshot.getUint32(8,true);
    if (!count || snapshot.byteLength!==64+count*32) throw Error("Incomplete market snapshot");
    initialSupply=snapshot.getFloat64(48,true);
    circulating=Number(response.headers.get("x-hb-circ")) || initialSupply;
    solUsd=snapshot.getFloat64(56,true);
    totals=readTotals(snapshot,24);
    renderTotals();
    renderPhase(JSON.parse(decodeURIComponent(response.headers.get("x-hb-beat") || "null")));
    beatValuation(circulating,solUsd);
    beatRows(snapshot,64,count,first,true);
    sequence=first+count;
    loaded=true;
    el("chartMessage").hidden=true;
    feedStatus("Connecting live feed");
    subscribe();
  } catch {
    retrySnapshot();
  } finally { fetching=false; }
}
window.addEventListener("pagehide",()=>{paused=true;clearTimeout(retry);disconnect();});
window.addEventListener("pageshow",e=>{if(e.persisted&&document.body.classList.contains("launch-pending"))setReferenceActive(true);});
export function setReferenceActive(active){
  paused=!active;
  if(active)referenceLabels();
  if(paused){clearTimeout(retry);disconnect();}else if(!loaded||!socket)refresh();
}
