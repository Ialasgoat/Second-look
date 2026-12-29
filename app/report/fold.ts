const STYLE = `
details{margin:16px 0 0;border:1px solid #d5dfe1;border-radius:12px;padding:0 18px}
details.urgent{border:2px solid #a82a20;padding:0 18px}
summary{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px;cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent}
summary::-webkit-details-marker{display:none}
summary h2,.urgent summary h2{margin:0}
summary::after{content:"";flex:none;width:10px;height:10px;margin-right:4px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg);transition:transform .32s cubic-bezier(.22,1,.36,1)}
details[open]>summary::after{transform:translateY(2px) rotate(225deg)}
summary:focus-visible{outline:3px solid #1f3bff;outline-offset:3px;border-radius:8px}
.fold{padding-bottom:16px}.fold>h3:first-child{margin-top:8px}.fold>article:last-child{border-bottom:0}
@supports (interpolate-size:allow-keywords){
  :root{interpolate-size:allow-keywords}
  details::details-content{height:0;overflow:clip;transition:height .36s cubic-bezier(.22,1,.36,1),content-visibility .36s allow-discrete}
  details[open]::details-content{height:auto}
}
@media (prefers-reduced-motion:reduce){*,::details-content{transition:none!important}}
@media print{details,details.urgent{padding:0;border:0}summary{min-height:0}summary::after{display:none}details::details-content{height:auto;content-visibility:visible;transition:none}}
`;

/** Sections that need action start open. The long record starts closed. */
const startsOpen = (title: string) => !/^(what changed|no change)$/i.test(title);

/**
 * Makes each main heading of the on-screen report fold open and closed.
 * Only this view changes: the saved file still comes straight from lib/report.ts.
 */
export function foldable(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const h2 of doc.querySelectorAll("h2")) {
    const box = doc.createElement("details");
    const top = doc.createElement("summary");
    const body = doc.createElement("div");
    body.className = "fold";
    box.open = startsOpen(h2.textContent?.trim() ?? "");
    const section = h2.closest("section");
    if (section) box.className = section.className;
    (section ?? h2).before(box);
    let next = h2.nextElementSibling;
    while (next && !next.matches("h2, section, footer")) {
      const after = next.nextElementSibling;
      body.append(next);
      next = after;
    }
    top.append(h2);
    box.append(top, body);
    section?.remove();
  }
  const style = doc.createElement("style");
  style.textContent = STYLE;
  doc.head.append(style);
  return "<!doctype html>" + doc.documentElement.outerHTML;
}
