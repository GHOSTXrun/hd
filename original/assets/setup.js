const field = id => document.getElementById(id);
const form = field("lf");
const nameField = field("fName");
const symbolField = field("fSym");
const custom = field("fBuy");
const presets = [...form.querySelectorAll("[data-buy]")];
let firstBuy = "0";
let previewURL;

function preview() {
  field("pvName").textContent = nameField.value.trim() || "Coin name";
  field("pvSym").textContent = "$" + (symbolField.value.trim().toUpperCase() || "TICKER");
  field("sPair").textContent = (symbolField.value.trim().toUpperCase() || "TICKER") + "/SOL";
  field("sBuy").textContent = firstBuy && Number(firstBuy) > 0 ? firstBuy + " SOL" : "None";
}
form.addEventListener("input", () => { field("st").textContent = ""; preview(); });
presets.forEach(button => button.addEventListener("click", () => {
  firstBuy = button.dataset.buy;
  custom.value = "";
  custom.setCustomValidity("");
  presets.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  field("st").textContent = "";
  preview();
}));
custom.addEventListener("input", () => {
  firstBuy = custom.value.trim() || "0";
  custom.setCustomValidity(/^\d+(\.\d{1,9})?$/.test(firstBuy) && Number.isFinite(Number(firstBuy)) ? "" : "Enter a positive SOL amount or zero, with up to nine decimals.");
  presets.forEach(item => item.setAttribute("aria-pressed", String(!custom.value && item.dataset.buy === "0")));
  preview();
});
field("fImg").addEventListener("change", event => {
  const image = event.target.files[0];
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = undefined;
  const valid = image && ["image/png","image/jpeg","image/gif","image/webp"].includes(image.type) && image.size <= 4 * 1024 * 1024;
  event.target.setCustomValidity(image && !valid ? "Choose a supported image under 4 MB." : "");
  if (valid) previewURL = URL.createObjectURL(image);
  for (const id of ["picBox","pvImg"]) field(id).style.backgroundImage = previewURL ? "url(" + previewURL + ")" : "";
  field("pvImg").querySelector("img").hidden = Boolean(previewURL);
  field("picName").textContent = valid ? image.name : "Image";
  if (!event.target.validity.valid) event.target.reportValidity();
});
function useImage(file) {
  if (!file) return;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  field("fImg").files = transfer.files;
  field("fImg").dispatchEvent(new Event("change"));
}
field("pic").addEventListener("dragover", event => { event.preventDefault(); field("pic").classList.add("over"); });
field("pic").addEventListener("dragleave", () => field("pic").classList.remove("over"));
field("pic").addEventListener("drop", event => {
  event.preventDefault(); field("pic").classList.remove("over"); useImage(event.dataTransfer.files[0]);
});
document.addEventListener("paste", event => {
  const file = Array.from(event.clipboardData?.files || []).find(file => file.type.startsWith("image/"));
  if (file) { event.preventDefault(); useImage(file); }
});
form.addEventListener("submit", event => {
  event.preventDefault();
  field("connectWallet").click();
});
preview();
