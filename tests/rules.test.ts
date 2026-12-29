import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseAnswers, problemsWith, quoteIsReal, type AiItem } from "../lib/ai.ts";
import { ageAtMoveOut, compare, verdict } from "../lib/compare.ts";
import { readInspection } from "../lib/excel.ts";
import { stripMetadata } from "../lib/jpeg.ts";
import { CASES, grade } from "../lib/scorecard.ts";
import type { Suggestion } from "../lib/types.ts";

const sample = await readInspection(readFileSync("sample/Project 2 sample data.xlsx"));
for (const i of sample.items) {
  const r = sample.sheetMoveOut.find((x) => x.id === i.id)!;
  i.out = { rating: r.rating, notChecked: r.rating === null, note: r.note, photo: null };
}
const ids = (s: string) => sample.items.filter((i) => compare(i) === s).map((i) => i.id);

test("the sample file loads with its dates", () => {
  assert.equal(sample.items.length, 26);
  assert.deepEqual([sample.unit, sample.building, sample.moveInDate, sample.moveOutDate], ["210", "Maple Court", "2024-09-01", "2026-12-15"]);
});

test("every change in the sample is found", () => {
  assert.deepEqual(ids("worse"), [2, 3, 4, 5, 6, 7, 9, 11, 13, 14, 15, 17, 18, 19, 20, 23, 24, 25]);
  assert.deepEqual(ids("better"), [12]);
  assert.deepEqual(ids("cant_compare"), [22, 26]);
  assert.deepEqual(ids("check_note"), [8, 16]); // 16 is the chipped sink
  assert.deepEqual(ids("same"), [1, 10, 21]);
});

test("age is worked out at move-out", () => {
  assert.equal(ageAtMoveOut("9 years", "2024-09-01", "2026-12-15"), "about 11 years");
});

test("the AI's answer is checked", () => {
  const sink = sample.items.find((i) => i.id === 16) as AiItem;
  const ok = { id: 16, label: "damage", quote: "New chip on the edge", reason: "The sink has a new chip.", sure: true, next_step: "" };
  assert.deepEqual(problemsWith(ok, sink), []);
  assert.equal(problemsWith({ ...ok, quote: "large crack" }, sink).length, 1);
  assert.equal(problemsWith({ ...ok, reason: "Deduct it from the deposit." }, sink).length, 1);
  const floor = sample.items.find((i) => i.id === 4) as AiItem;
  assert.ok(problemsWith({ ...ok, quote: "Deep burn mark", label: "none" }, floor).length);
  assert.ok(quoteIsReal('"new  CHIP"', sink.out.note));
  assert.ok(!quoteIsReal("", sink.out.note));
});

test("messy AI output is read safely", () => {
  assert.equal(parseAnswers('```json\n{"items":[{"id":1,"label":"wear"}]}\n```').length, 1);
  assert.deepEqual(parseAnswers("Sorry, I can't."), []);
});

test("photo metadata is removed", () => {
  const seg = (m: number, body: string) => Buffer.concat([Buffer.from([0xff, m, 0, body.length + 2]), Buffer.from(body)]);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, "JFIF"), seg(0xe1, "Exif GPS"), Buffer.from([0xff, 0xda, 1, 2, 0xff, 0xd9])]);
  const clean = stripMetadata(jpg)!;
  assert.ok(!clean.includes("GPS") && clean.includes("JFIF"));
  assert.equal(stripMetadata(Buffer.from("not a photo")), null);
});

const say = (label: Suggestion["label"], more: Partial<Suggestion> = {}): Suggestion => ({
  label, reason: "r", quote: "q", sure: true, nextStep: "", problems: [], retried: false, model: "m", ...more,
});

test("two opinions only pass on a clean match", () => {
  assert.equal(verdict([say("wear"), say("wear")]), "agree");
  assert.equal(verdict([say("wear"), say("damage")]), "disagree");
  assert.equal(verdict([say("wear"), say("wear", { sure: false })]), "unsure");
  assert.equal(verdict([say("wear"), say("wear", { problems: ["x"] })]), "failed");
  assert.equal(verdict([say("wear")]), "one");
});

test("the AI check is graded fairly", () => {
  const clear = CASES.find((c) => c.expected === "damage")!;
  const unclear = CASES.find((c) => c.expected === "unsure")!;
  assert.equal(grade(clear, [say("damage"), say("damage")]).outcome, "right");
  assert.equal(grade(clear, [say("damage"), say("wear")]).outcome, "asked");
  assert.equal(grade(clear, [say("wear"), say("wear")]).outcome, "missed");
  assert.equal(grade(unclear, [say("maintenance"), say("wear")]).outcome, "right");
  assert.equal(grade(unclear, [say("wear"), say("wear")]).outcome, "missed");
});
