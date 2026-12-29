import readWorkbook from "read-excel-file/node";
import type { Inspection, Item } from "./types.ts";

type Row = unknown[];

import { UserError } from "./http.ts";

export class ImportError extends UserError {}

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

function table(rows: Row[], tab: string, needed: string[]) {
  const at = rows.findIndex((r) => text(r[0]).toLowerCase() === "item");
  if (at < 0) throw new ImportError(`The ${tab} tab has no header row that starts with "Item".`);
  const head = rows[at].map((h) => text(h).toLowerCase());
  const col = (name: string) => head.findIndex((h) => h.startsWith(name));
  for (const n of needed) if (col(n) < 0) throw new ImportError(`The ${tab} tab has no "${n}" column.`);
  return rows
    .slice(at + 1)
    .filter((r) => text(r[0]) !== "")
    .map((r) => (name: string) => (col(name) < 0 ? "" : text(r[col(name)])));
}

function rating(value: string, where: string): number | null {
  if (value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new ImportError(`${where}: "${value}" is not a rating from 1 to 5.`);
  return n;
}

export async function readInspection(file: Buffer): Promise<Inspection> {
  let sheets: { sheet: string; data: Row[] }[];
  try {
    sheets = (await readWorkbook(file)) as never;
  } catch {
    throw new ImportError("That file could not be read. Use an .xlsx file with a Move-in tab.");
  }
  const tab = (name: string) => sheets.find((s) => s.sheet.trim().toLowerCase() === name)?.data;
  const moveIn = tab("move-in");
  if (!moveIn) throw new ImportError("That file has no tab called Move-in.");

  const seen = new Set<number>();
  const items: Item[] = table(moveIn, "Move-in", ["room", "what to check", "rating"]).map((get) => {
    const id = Number(get("item"));
    if (!Number.isInteger(id)) throw new ImportError(`Move-in: "${get("item")}" is not an item number.`);
    if (seen.has(id)) throw new ImportError(`Move-in: item ${id} appears twice.`);
    seen.add(id);
    return {
      id,
      room: get("room"),
      check: get("what to check"),
      age: get("age"),
      in: { rating: rating(get("rating"), `Move-in item ${id}`), note: get("note"), photo: null },
      out: { rating: null, notChecked: false, note: "", photo: null },
      ai: null,
      decision: null,
    };
  });
  if (!items.length) throw new ImportError("The Move-in tab has no items.");

  const moveOut = tab("move-out");
  const sheetMoveOut = moveOut
    ? table(moveOut, "Move-out", ["rating"]).map((get) => ({
        id: Number(get("item")),
        rating: rating(get("rating"), `Move-out item ${get("item")}`),
        note: get("note"),
      }))
    : [];

  const intro = (sheets[0]?.data ?? []).flat().map(text).join(" ");
  const place = intro.match(/apartment (\w+) at ([^.]+)\./i);
  const dates = intro.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  return {
    unit: place?.[1] ?? "",
    building: place?.[2]?.trim() ?? "",
    moveInDate: dates[0] ?? "",
    moveOutDate: dates[1] ?? "",
    items,
    sheetMoveOut,
  };
}
