import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { UserError, guard } from "@/lib/http";
import { stripMetadata } from "@/lib/jpeg";
import { PHOTOS, update } from "@/lib/store";

export const POST = (req: Request) =>
  guard(async () => {
    const form = await req.formData();
    const id = Number(form.get("id"));
    const side = form.get("side") === "in" ? "in" : "out";
    const file = form.get("file");
    let name: string | null = null;
    if (file instanceof File) {
      if (file.size > 10_000_000) throw new UserError("That photo is too large.");
      const clean = stripMetadata(Buffer.from(await file.arrayBuffer()));
      if (!clean) throw new UserError("That photo could not be read. Try a JPEG.");
      name = `${id}-${side}-${randomUUID().slice(0, 8)}.jpg`;
      await fs.mkdir(PHOTOS, { recursive: true });
      await fs.writeFile(path.join(PHOTOS, name), clean);
    }
    let old: string | null = null;
    const inspection = await update((s) => {
      const item = s?.items.find((i) => i.id === id);
      if (!s || !item) throw new UserError("That item is not in this inspection.");
      old = item[side].photo;
      item[side].photo = name;
      return s;
    });
    if (old) await fs.rm(path.join(PHOTOS, old), { force: true });
    return Response.json({ inspection });
  });
