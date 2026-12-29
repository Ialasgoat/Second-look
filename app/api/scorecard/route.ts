import { promises as fs } from "node:fs";
import path from "node:path";
import { suggestLabels } from "@/lib/ai";
import { UserError, guard } from "@/lib/http";
import { CASES, grade, type Scorecard } from "@/lib/scorecard";
import { REPORTS } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 200;
const FILE = path.join(REPORTS, "scorecard.json");

export const GET = () =>
  guard(async () => {
    const saved = await fs.readFile(FILE, "utf8").then((t) => JSON.parse(t) as Scorecard, () => null);
    return Response.json({ scorecard: saved });
  });

export const POST = () =>
  guard(async () => {
    const { results, error } = await suggestLabels(CASES, { moveIn: "2024-01-01", moveOut: "2026-01-01" });
    // A partial run would give a misleading score, so only save complete ones.
    if (error && results.size < CASES.length) throw new UserError(error);
    const scorecard: Scorecard = {
      ranAt: new Date().toISOString(),
      model: [...new Set([...results.values()].map((x) => x.model))].join(" and "),
      results: CASES.map((c) => grade(c, results.get(c.id))),
    };
    await fs.mkdir(REPORTS, { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(scorecard, null, 2));
    return Response.json({ scorecard });
  });
