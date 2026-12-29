import { promises as fs } from "node:fs";
import path from "node:path";
import { twoOpinions } from "@/lib/ai";
import { UserError, guard } from "@/lib/http";
import { CASES, scoreAll, type Scorecard } from "@/lib/scorecard";
import { REPORTS } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 200;
const FILE = path.join(REPORTS, "scorecard.json");

export const GET = () =>
  guard(async () => {
    const saved = await fs.readFile(FILE, "utf8").then((t) => JSON.parse(t) as Scorecard, () => null);
    return Response.json({ scorecard: saved?.version === 2 ? saved : null });
  });

export const POST = () =>
  guard(async () => {
    const { first, second } = await twoOpinions(CASES, CASES, { moveIn: "2024-01-01", moveOut: "2026-01-01" });
    // A partial run would give a misleading score, so only save complete ones.
    if (first.results.size < CASES.length) throw new UserError(`First AI: ${first.error}`);
    if (second.results.size < CASES.length) throw new UserError(`Second AI: ${second.error}`);
    const scorecard: Scorecard = { version: 2, ranAt: new Date().toISOString(), ...scoreAll(first.results, second.results) };
    await fs.mkdir(REPORTS, { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(scorecard, null, 2));
    return Response.json({ scorecard });
  });
