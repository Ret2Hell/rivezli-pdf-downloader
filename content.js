// Finds Google Drive PDF previews on rivezli.tn and adds a Download button
// on top of each one. Works across chapter changes (the site is a SPA).

const DRIVE_RE = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/;
const MARK = "data-rvz-dl";

function cleanName(raw) {
  const base = (raw || "document")
    .replace(/\s*-\s*Rivezli\.tn\s*$/i, "")
    .replace(/[^\p{L}\p{N} ._-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return (base || "document") + ".pdf";
}

const ICONS = {
  download: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  external: '<path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4"/>',
};

const STYLE = `
  :host { all: initial; position: absolute; right: 16px; bottom: 16px; z-index: 2147483647; }
  button {
    display: inline-flex; align-items: center; gap: 8px;
    height: 40px; padding: 0 16px 0 12px;
    font: 600 13.5px/1 "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
    letter-spacing: .01em; color: #fff;
    background: linear-gradient(135deg, #14c6d6 0%, #0aa2b5 100%);
    border: 1px solid rgba(255,255,255,.18); border-radius: 999px;
    box-shadow: 0 6px 18px -4px rgba(10,162,181,.55), 0 2px 4px rgba(0,0,0,.18);
    cursor: pointer; opacity: .92;
    transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease, background .25s ease;
  }
  button:hover { opacity: 1; transform: translateY(-2px);
    box-shadow: 0 10px 24px -6px rgba(10,162,181,.7), 0 3px 6px rgba(0,0,0,.2); }
  button:active { transform: translateY(0) scale(.97); }
  button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  button[disabled] { cursor: default; }
  button.done { background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
    box-shadow: 0 6px 18px -4px rgba(22,163,74,.55), 0 2px 4px rgba(0,0,0,.18); }
  .ic { width: 26px; height: 26px; display: grid; place-items: center;
    background: rgba(255,255,255,.2); border-radius: 50%; }
  svg { width: 16px; height: 16px; fill: none; stroke: currentColor;
    stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .spin { width: 14px; height: 14px; border: 2px solid rgba(255,255,255,.35);
    border-top-color: #fff; border-radius: 50%; animation: s .7s linear infinite; }
  @keyframes s { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } .spin { animation-duration: 2s; } }
`;

function makeButton(fileId) {
  // Shadow DOM keeps the site's CSS from touching the button.
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${STYLE}</style>
    <button type="button" title="Download PDF · Shift+click to choose where to save">
      <span class="ic"></span><span class="lbl"></span>
    </button>`;
  const btn = root.querySelector("button");
  const ic = root.querySelector(".ic");
  const lbl = root.querySelector(".lbl");

  const set = (icon, text, cls = "") => {
    ic.innerHTML = icon === "spin" ? '<span class="spin"></span>'
      : `<svg viewBox="0 0 24 24">${ICONS[icon]}</svg>`;
    lbl.textContent = text;
    btn.className = cls;
  };
  set("download", "Download PDF");

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.disabled = true;
    set("spin", "Preparing…");
    chrome.runtime.sendMessage(
      { type: "download-pdf", fileId, filename: cleanName(document.title), saveAs: e.shiftKey },
      (res) => {
        if (res?.ok) set("check", "Downloaded", "done");
        else set("external", "Opened in new tab");
        setTimeout(() => { set("download", "Download PDF"); btn.disabled = false; }, 2200);
      }
    );
  });
  return host;
}

function scan() {
  document.querySelectorAll("iframe").forEach((frame) => {
    const m = (frame.src || "").match(DRIVE_RE);
    const holder = frame.parentElement;
    if (!m || !holder) return;

    const existing = holder.querySelector(`[${MARK}]`);
    if (existing && existing.getAttribute(MARK) === m[1]) return; // already done
    existing?.remove(); // chapter changed: replace old button

    if (getComputedStyle(holder).position === "static") holder.style.position = "relative";
    const btn = makeButton(m[1]);
    btn.setAttribute(MARK, m[1]);
    holder.appendChild(btn);
  });
}

scan();
new MutationObserver(scan).observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["src"],
});
