import { promises as fs } from "node:fs";
import path from "node:path";
import type { Inspection } from "./types.ts";

export const ROOT = process.cwd();
const DATA = path.join(ROOT, "data");
export const PHOTOS = path.join(DATA, "photos");
export const REPORTS = path.join(ROOT, "reports");
export const SAMPLE = path.join(ROOT, "sample", "Project 2 sample data.xlsx");
const FILE = path.join(DATA, "inspection.json");

export async function load(): Promise<Inspection | null> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

async function save(state: Inspection) {
  await fs.mkdir(DATA, { recursive: true });
  await fs.writeFile(FILE + ".tmp", JSON.stringify(state, null, 2));
  await fs.rename(FILE + ".tmp", FILE);
}

// One write at a time, so a phone and a laptop can both be open.
const shared = globalThis as unknown as { __queue?: Promise<unknown> };

export function update(change: (s: Inspection | null) => Inspection | Promise<Inspection>): Promise<Inspection> {
  const run = (shared.__queue ?? Promise.resolve()).then(async () => {
    const next = await change(await load());
    await save(next);
    return next;
  });
  shared.__queue = run.catch(() => {});
  return run;
}
