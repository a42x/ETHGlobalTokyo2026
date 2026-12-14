import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./check-tests.mjs";

test("a check with no test next to it is reported", () => {
  assert.deepEqual(check(["error-notes.mjs", "config-keys.mjs", "config-keys.test.mjs"]), [
    "scripts/checks/error-notes.mjs has no error-notes.test.mjs: a check whose own parsing is untested is how the comment bug in #41 and #42 shipped twice",
  ]);
});

test("a check with its test is not reported", () => {
  assert.deepEqual(check(["error-notes.mjs", "error-notes.test.mjs"]), []);
});

test("a shared helper needs a test too", () => {
  assert.deepEqual(check(["source.mjs"]), [
    "scripts/checks/source.mjs has no source.test.mjs: a check whose own parsing is untested is how the comment bug in #41 and #42 shipped twice",
  ]);
});

test("a test file is never reported as a check without a test", () => {
  assert.deepEqual(check(["source.test.mjs"]), []);
});
