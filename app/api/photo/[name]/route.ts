import { promises as fs } from "node:fs";
import path from "node:path";
import { fail } from "@/lib/http";
import { PHOTOS } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^\d+-(in|out)-[0-9a-f]{8}\.jpg$/.test(name)) return fail("Not found", 404);
  try {
    const file = await fs.readFile(path.join(PHOTOS, name));
    return new Response(new Uint8Array(file), { headers: { "content-type": "image/jpeg", "cache-control": "max-age=31536000, immutable" } });
  } catch {
    return fail("Not found", 404);
  }
}
