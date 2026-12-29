import { isConfident, needsDecision } from "@/lib/compare";
import { UserError, guard } from "@/lib/http";
import { update } from "@/lib/store";

/** Accepts only suggestions the AI was sure about and that passed every check. */
export const POST = () =>
  guard(async () => {
    const inspection = await update((s) => {
      if (!s) throw new UserError("Load a move-in record first.");
      for (const i of s.items)
        if (needsDecision(i) && isConfident(i)) i.decision = { label: i.ai!.label, note: i.decision?.note ?? "" };
      return s;
    });
    return Response.json({ inspection });
  });
