import { slotOf, twoOpinions } from "@/lib/ai";
import { compare, needsAi } from "@/lib/compare";
import { UserError, guard } from "@/lib/http";
import { load, update } from "@/lib/store";

export const maxDuration = 200;

/** Gets whichever opinions are missing. Choices the manager already made are kept. */
export const POST = () =>
  guard(async () => {
    if (!(await load())) throw new UserError("Load a move-in record first.");
    // An opinion saved before there were two AIs may be in the wrong place.
    const now = await update((s) => {
      for (const i of s!.items) if (i.ai && !i.ai2 && slotOf(i.ai.model) === 2) [i.ai, i.ai2] = [null, i.ai];
      return s!;
    });
    const all = now.items.filter((i) => needsAi(compare(i)));
    const first = all.filter((i) => !i.ai);
    const second = all.filter((i) => !i.ai2);
    if (!first.length && !second.length) return Response.json({ inspection: now, error: null });

    const got = await twoOpinions(first, second, { moveIn: now.moveInDate, moveOut: now.moveOutDate });
    const facts = (i: (typeof all)[number]) => JSON.stringify([i.room, i.check, i.in.rating, i.in.note, i.out.rating, i.out.note]);
    const inspection = await update((s) => {
      if (!s) throw new UserError("The move-in record is gone.");
      for (const asked of all) {
        const item = s.items.find((i) => i.id === asked.id);
        // Skip the answer if someone edited the item while the AI was working.
        if (!item || facts(item) !== facts(asked)) continue;
        item.ai = got.first.results.get(item.id) ?? item.ai;
        item.ai2 = got.second.results.get(item.id) ?? item.ai2 ?? null;
      }
      return s;
    });
    const errors = [got.first.error && `First AI: ${got.first.error}`, got.second.error && `Second AI: ${got.second.error}`];
    return Response.json({ inspection, error: errors.filter(Boolean).join(" ") || null });
  });
