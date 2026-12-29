import { readFileSync, promises as fs } from "node:fs";
import path from "node:path";
import { UserError, guard } from "@/lib/http";
import { openItems, reportHtml } from "@/lib/report";
import { PHOTOS, REPORTS, load } from "@/lib/store";

export const dynamic = "force-dynamic";

const embed = (name: string) => {
  try {
    return `data:image/jpeg;base64,${readFileSync(path.join(PHOTOS, name)).toString("base64")}`;
  } catch {
    return null;
  }
};

async function build() {
  const s = await load();
  if (!s) throw new UserError("Load a move-in record first.");
  const open = openItems(s);
  return { html: reportHtml(s, embed), waiting: open.notEntered.length + open.undecided.length };
}

export const GET = () => guard(async () => Response.json(await build()));

export const POST = () =>
  guard(async () => {
    const { html, waiting } = await build();
    if (waiting) throw new UserError("Finish every item before saving the final report.");
    await fs.mkdir(REPORTS, { recursive: true });
    await fs.writeFile(path.join(REPORTS, "move-out-report.html"), html);
    return Response.json({ saved: "reports/move-out-report.html" });
  });
