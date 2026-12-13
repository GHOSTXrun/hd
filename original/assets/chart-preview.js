import { units, loadTrades, addTrades } from "./candles.js?v=plotpins1";

const el = id => document.getElementById(id);
document.body.dataset.preview = "true";
document.title = "Chart preview | Hertzline";
el("previewBar").hidden = false;
el("reserveView").hidden = true;
el("fhT").textContent = "Recorded BEAT/SOL trades";
el("cv").setAttribute("aria-label", "Historical BEAT/SOL area chart");
document.querySelector(".stats").setAttribute("aria-label", "Recorded sample statistics");
const labels = ["Last sample price", "Sample volume", "Sample high", "Sample low", "Trades shown"];
document.querySelectorAll(".stats .k").forEach((node, i) => node.textContent = labels[i]);
for (const id of ["feeU", "volU", "highUnit", "lowUnit"]) el(id).textContent = "SOL";
document.querySelector(".nb .u").textContent = "";
el("fhX").textContent = "Back to sample";
units("BEAT", "SOL");

try {
  const response = await fetch(new URL("./chart-sample.json", import.meta.url));
  if (!response.ok) throw Error("Sample unavailable");
  const { trades } = await response.json();
  const timestamp = new Date(trades.at(-1).time).toISOString().replace("T", " ").slice(0, 19);
  el("volS").textContent = "SOL traded in sample";
  el("marketStatus").textContent = "Historical sample";
  let shown = 0;
  let timer;
  function render(count) {
    if (shown === 0) loadTrades(trades.slice(0, count));
    else addTrades(trades.slice(shown, count));
    shown = count;
    const rows = trades.slice(0, count);
    const prices = rows.map(t => t.price);
    el("feeI").textContent = prices.at(-1).toPrecision(5);
    el("burnI").textContent = Math.max(...prices).toPrecision(5);
    el("supI").textContent = Math.min(...prices).toPrecision(5);
    el("volI").textContent = rows.reduce((v,t) => v + t.amount * t.price, 0).toFixed(3);
    el("nbI").textContent = String(shown);
    el("feeS").textContent = new Date(rows.at(-1).time).toISOString().slice(11,19) + " UTC";
  }
  render(trades.length);
  el("chartMessage").hidden = true;
  el("replay").disabled = false;
  el("burnS").textContent = timestamp.slice(0,10) + " UTC";
  el("replay").onclick = () => {
    clearInterval(timer);
    shown = 0;
    render(Math.min(30, trades.length));
    el("replay").disabled = true;
    timer = setInterval(() => {
      render(Math.min(shown + 5, trades.length));
      if (shown === trades.length) {
        clearInterval(timer);
        el("replay").disabled = false;
      }
    }, 200);
  };
} catch {
  el("chartMessage").firstElementChild.textContent = "Recorded trades unavailable";
  el("marketStatus").textContent = "Sample unavailable";
}
