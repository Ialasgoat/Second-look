import { suggestLabels } from "@/lib/ai";
import { compare, needsAi } from "@/lib/compare";
import { UserError, guard } from "@/lib/http";
import { load, update } from "@/lib/store";

export const maxDuration = 200;

/** Asks the AI about every item that needs a label and doesn't have a suggestion yet. */
export const POST = () =>
  guard(async () => {
    const now = await load();
    if (!now) throw new UserError("Load a move-in record first.");
    const todo = now.items.filter((i) => needsAi(compare(i)) && !i.ai);
    if (!todo.length) return Response.json({ inspection: now, error: null });
    const { results, error } = await suggestLabels(todo, { moveIn: now.moveInDate, moveOut: now.moveOutDate });
    const facts = (i: (typeof todo)[number]) => JSON.stringify([i.room, i.check, i.in.rating, i.in.note, i.out.rating, i.out.note]);
    const inspection = await update((s) => {
      if (!s) throw new UserError("The move-in record is gone.");
      for (const asked of todo) {
        const item = s.items.find((i) => i.id === asked.id);
        const answer = results.get(asked.id);
        // Skip the answer if someone edited the item while the AI was working.
        if (item && answer && facts(item) === facts(asked)) item.ai = answer;
      }
      return s;
    });
    return Response.json({ inspection, error });
  });
