import { promises as fs } from "node:fs";
import { readInspection } from "@/lib/excel";
import { UserError, guard } from "@/lib/http";
import { SAMPLE, update } from "@/lib/store";

/** Loads the move-in record. Starts the move-out fresh but keeps move-in photos for matching items. */
export const POST = (req: Request) =>
  guard(async () => {
    const file = (await req.formData()).get("file");
    let bytes: Buffer;
    if (file instanceof File) {
      if (file.size > 5_000_000) throw new UserError("That file is too large.");
      bytes = Buffer.from(await file.arrayBuffer());
    } else bytes = await fs.readFile(SAMPLE);
    const next = await readInspection(bytes);
    const inspection = await update((old) => {
      for (const i of next.items) {
        const was = old?.items.find((o) => o.id === i.id && o.room === i.room && o.check === i.check);
        if (was) i.in.photo = was.in.photo;
      }
      return next;
    });
    return Response.json({ inspection });
  });
