requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("ready")));

document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (link.origin !== location.origin || link.target || link.hasAttribute("download") || (link.pathname === location.pathname && link.search === location.search) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  event.preventDefault();
  if (document.documentElement.classList.contains("leaving")) return;
  document.documentElement.classList.add("leaving");
  setTimeout(() => location.assign(link.href), 160);
});
window.addEventListener("pageshow", () => document.documentElement.classList.remove("leaving"));
