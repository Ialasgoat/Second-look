import { UserError, guard } from "@/lib/http";
import { update } from "@/lib/store";

/** Demo helper: enters the Move-out tab for items nobody has entered yet. Never overwrites. */
export const POST = () =>
  guard(async () => {
    const inspection = await update((s) => {
      if (!s) throw new UserError("Load a move-in record first.");
      if (!s.sheetMoveOut.length) throw new UserError("That Excel file had no Move-out tab.");
      for (const i of s.items) {
        const row = s.sheetMoveOut.find((r) => r.id === i.id);
        if (!row || i.out.rating !== null || i.out.notChecked || i.out.note) continue;
        i.out = { ...i.out, rating: row.rating, notChecked: row.rating === null, note: row.note };
        i.ai = i.ai2 = null;
        i.decision = null;
      }
      return s;
    });
    return Response.json({ inspection });
  });
