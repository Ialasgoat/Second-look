import { ageAtMoveOut, byRoom, compare, isUnsafe, needsAi, needsDecision, opinions, whyNotCompared } from "./compare.ts";
import { LABEL_TEXT, RATING_TEXT, type Inspection, type Item } from "./types.ts";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const day = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  return Number.isNaN(d.getTime())
    ? "date not set"
    : d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
};

const rate = (n: number | null) => (n === null ? "Not rated" : `${n} ${RATING_TEXT[n]}`);

/** Items still waiting on a person. The report stays a draft until this is empty. */
export function openItems(s: Inspection) {
  return {
    notEntered: s.items.filter((i) => compare(i) === "not_entered"),
    undecided: s.items.filter(needsDecision),
  };
}

/** One self-contained page: what you see on screen is exactly the file that gets saved. */
export function reportHtml(s: Inspection, photo: (name: string) => string | null): string {
  const open = openItems(s);
  const waiting = open.notEntered.length + open.undecided.length;
  const labelled = (l: string) => s.items.filter((i) => needsAi(compare(i)) && i.decision?.label === l);
  const by = (st: string) => s.items.filter((i) => compare(i) === st);

  // Show the AI's wording only when the manager kept its label.
  const kept = (i: Item) => opinions(i).find((o) => !o.problems.length && o.label === i.decision?.label);
  /** The manager's own note replaces the AI's next step in the to-do lists. */
  const step = (i: Item) => i.decision?.note || (kept(i)?.nextStep ?? "");

  const unsafe = s.items.filter(isUnsafe);
  const upkeep = labelled("maintenance")
    .filter((i) => !isUnsafe(i))
    .sort((a, b) => a.out.rating! - b.out.rating! || a.id - b.id);

  const todo = (i: Item) => `<li><strong>${esc(i.check)}, ${esc(i.room.toLowerCase())}</strong>
    <span>${esc(i.out.note || "No note")}</span>${step(i) ? `<em>${esc(step(i))}</em>` : ""}</li>`;

  const pic = (name: string | null, when: string) => {
    const src = name && photo(name);
    return `<figure>${src ? `<img src="${src}" alt="${when} photo">` : `<div class="nophoto">No ${when.toLowerCase()} photo</div>`}<figcaption>${when}</figcaption></figure>`;
  };
  const pics = (i: Item) =>
    i.in.photo || i.out.photo ? `<div class="pics">${pic(i.in.photo, "Move-in")}${pic(i.out.photo, "Move-out")}</div>` : "";

  const entry = (i: Item) => {
    const st = compare(i);
    let tag = "";
    let why = "";
    if (needsAi(st)) {
      const l = i.decision?.label;
      tag = l ? `<b class="tag ${l}">${LABEL_TEXT[l]}</b>` : `<b class="tag open">Not decided</b>`;
      why = kept(i)?.reason ?? "";
    } else if (st === "better") tag = `<b class="tag better">Better</b>`;
    else if (st === "cant_compare") {
      tag = `<b class="tag open">Can't compare</b>`;
      why = `${whyNotCompared(i)}, so no label is given.`;
    } else if (st === "not_entered") tag = `<b class="tag open">Not entered</b>`;
    const note = (n: string) => (n ? `<br>${esc(n)}` : "");
    return `<article><header><h4>${esc(i.check)}</h4>${tag}</header>
      ${st === "better" ? "" : `<p class="age">Age at move-out: ${esc(ageAtMoveOut(i.age, s.moveInDate, s.moveOutDate))}</p>`}
      <div class="two"><p><b>Move-in: ${rate(i.in.rating)}</b>${note(i.in.note)}</p>
      <p><b>Move-out: ${i.out.notChecked ? "Not checked" : rate(i.out.rating)}</b>${note(i.out.note)}</p></div>
      ${why ? `<p>${esc(why)}</p>` : ""}${i.decision?.note ? `<p><b>Manager's note:</b> ${esc(i.decision.note)}</p>` : ""}${pics(i)}</article>`;
  };

  const unchanged = (i: Item) => compare(i) === "same" || (compare(i) === "check_note" && i.decision?.label === "none");
  const changed = s.items.filter((i) => !unchanged(i));
  const quiet = s.items.filter(unchanged);
  const count = (n: number, t: string) => `<li><b>${n}</b> ${t}</li>`;
  const title = `Move-out inspection report${s.unit ? `, apartment ${esc(s.unit)}` : ""}`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#15262c;font:16px/1.5 "Atkinson Hyperlegible Next Variable",system-ui,sans-serif}
main{max-width:820px;margin:auto;padding:32px 20px}h1{font-size:30px;line-height:1.15;margin:0 0 6px}h2{font-size:21px;margin:36px 0 10px}h3{font-size:17px;margin:26px 0 4px;padding-bottom:6px;border-bottom:2px solid #15262c}h4{font-size:16px;margin:0}p{margin:6px 0}
.meta,.age,figcaption{color:#51646b;font-size:14px}.counts{list-style:none;padding:0;margin:20px 0;display:flex;flex-wrap:wrap;gap:4px 22px}.counts b{font-size:20px}
.urgent{background:#fdeceb;border:2px solid #a82a20;border-radius:8px;padding:14px 18px;margin-top:22px}.urgent h2{margin:0 0 6px;color:#8c2118}
.todo{margin:0;padding-left:22px}.todo li{margin:8px 0}.todo span,.todo em{display:block}.todo em{font-style:normal;font-weight:600}
.draft{background:#fff3d6;border:1px solid #c98a13;border-radius:8px;padding:10px 14px;margin:0 0 20px}
article{padding:14px 0;border-bottom:1px solid #d5dfe1;break-inside:avoid}article header{display:flex;justify-content:space-between;gap:12px;align-items:start}
.tag{flex:none;font-size:14px;padding:2px 10px;border-radius:5px;background:#e8edee}.tag.wear{background:#e1ebf7;color:#1d4673}.tag.damage{background:#fbe0dd;color:#8c2118}.tag.maintenance{background:#fdecc8;color:#6d4300}.tag.better{background:#dcf1e3;color:#17592f}
.two,.pics{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:8px 0 0}img,.nophoto{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px;display:block}.nophoto{display:grid;place-items:center;background:#eef2f3;color:#51646b;font-size:14px;text-align:center}
footer{margin-top:32px;font-size:14px;color:#51646b}
@media print{main{padding:0;max-width:none}body{font-size:12pt}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}h2,h3{break-after:avoid}.pics{max-width:440px}}
</style></head><body><main>
${waiting ? `<p class="draft"><b>Draft.</b> ${waiting} item${waiting === 1 ? " is" : "s are"} not finished yet.</p>` : ""}
<h1>${title}</h1><p class="meta">${s.building ? esc(s.building) + ". " : ""}Tenancy ${day(s.moveInDate)} to ${day(s.moveOutDate)}. ${s.items.length} items.</p>
<ul class="counts">${count(labelled("damage").length, "damage")}${count(labelled("maintenance").length, "maintenance")}${count(labelled("wear").length, "normal wear")}${count(by("better").length, "better")}${count(by("cant_compare").length, "can't compare")}${count(quiet.length, "no change")}</ul>
${unsafe.length ? `<section class="urgent"><h2>Unsafe: fix first</h2><ul class="todo">${unsafe.map(todo).join("")}</ul></section>` : ""}
${upkeep.length ? `<h2>Maintenance to do, worst rated first</h2><ol class="todo">${upkeep.map(todo).join("")}</ol>` : ""}
${changed.length ? `<h2>What changed</h2>${byRoom(changed).map(([r, l]) => `<h3>${esc(r)}</h3>${l.map(entry).join("")}`).join("")}` : ""}
${quiet.length ? `<h2>No change</h2><ul>${quiet.map((i) => `<li>${esc(i.room)}: ${esc(i.check)}, ${rate(i.out.rating)}${i.out.note ? `. ${esc(i.out.note)}` : ""}</li>`).join("")}</ul>` : ""}
<footer>Labels were chosen by the property manager. AI suggested labels, reasons and next steps for review. This report records condition only. It doesn't decide who pays and isn't legal advice.</footer>
</main></body></html>`;
}
