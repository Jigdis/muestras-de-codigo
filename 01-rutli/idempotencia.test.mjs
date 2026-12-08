import test from "node:test";
import assert from "node:assert/strict";
import { createContributions } from "./idempotencia.mjs";

const idea = { stopId: "synthetic-stop", correction: "New label" };
test("a replay returns the original result", () => {
  const submit = createContributions();
  const first = submit("demo-user", "attempt-1", idea);
  assert.strictEqual(submit("demo-user", "attempt-1", { ...idea, correction: " New label " }), first);
});
test("a different operation cannot reuse the key", () => {
  const submit = createContributions();
  submit("demo-user", "attempt-1", idea);
  assert.throws(() => submit("demo-user", "attempt-1", { ...idea, correction: "Another label" }), /different/);
});
test("users can independently use the same opaque key", () => {
  const submit = createContributions();
  assert.notEqual(submit("demo-a", "k", idea).id, submit("demo-b", "k", idea).id);
});
