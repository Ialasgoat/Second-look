import { allowedLabels, compare, needsAi } from "@/lib/compare";
import { UserError, guard } from "@/lib/http";
import { update } from "@/lib/store";
import type { Label } from "@/lib/types";

type Change = {
  out?: { rating?: number | null; notChecked?: boolean; note?: string };
  decision?: { label: Label | null; note?: string } | null;
};

export const PATCH = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  guard(async () => {
    const id = Number((await params).id);
    const body = (await req.json()) as Change;
    const inspection = await update((s) => {
      const item = s?.items.find((i) => i.id === id);
      if (!s || !item) throw new UserError("That item is not in this inspection.");

      if (body.out) {
        const { rating, notChecked, note } = body.out;
        const before = JSON.stringify(item.out);
        if (rating !== undefined) {
          if (rating !== null && ![1, 2, 3, 4, 5].includes(rating)) throw new UserError("Ratings go from 1 to 5.");
          item.out.rating = rating;
          if (rating !== null) item.out.notChecked = false;
        }
        if (notChecked !== undefined) {
          item.out.notChecked = notChecked === true;
          if (item.out.notChecked) item.out.rating = null;
        }
        if (note !== undefined) item.out.note = String(note).trim().slice(0, 500);
        // The old suggestion and decision were about the old facts.
        if (JSON.stringify(item.out) !== before) {
          item.ai = item.ai2 = null;
          item.decision = null;
        }
      }

      if (body.decision !== undefined) {
        if (body.decision === null) item.decision = null;
        else {
          const { label, note } = body.decision;
          const status = compare(item);
          if (label !== null && (!needsAi(status) || !allowedLabels(status).includes(label)))
            throw new UserError("That label can't be used for this item.");
          item.decision = { label, note: String(note ?? item.decision?.note ?? "").trim().slice(0, 500) };
        }
      }
      return s;
    });
    return Response.json({ inspection });
  });
