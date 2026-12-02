import { test } from "node:test";
import assert from "node:assert/strict";
import { makeCompletionRequest } from "../src/lib/completion-request.ts";

const start = new Date("2026-01-01T10:00:00.123Z");
const end = new Date("2026-01-01T10:05:00.999Z");
const row = {workout_exercise_id:"occ",exercise_id:"ex",set_number:1,set_type:"Normal",weight_kg:null,reps:8,rest_seconds:90};
const make = (sets=[row]) => makeCompletionRequest("request","workout",start,end,sets);

test("captures timestamps and floored duration", () => {
  const x = make(); assert.equal(x.request_id,"request"); assert.equal(x.duration_seconds,300);
  assert.equal(x.started_at,start.toISOString()); assert.equal(x.ended_at,end.toISOString());
});
test("copies series, preserving unknown and zero", () => {
  const source = [{...row,weight_kg:0,reps:null}]; const x=make(source);
  source[0].weight_kg=99; assert.equal(x.sets[0].weight_kg,0); assert.equal(x.sets[0].reps,null);
  assert.equal(make().sets[0].weight_kg,null);
});
test("same snapshot serializes identically on repeat", () => {
  const x=make(); assert.equal(JSON.stringify(x),JSON.stringify(make()));
});
test("rejects empty series", () => assert.throws(() => make([])));
test("rejects reversed dates", () => assert.throws(() => makeCompletionRequest("request","workout",end,start,[row])));
