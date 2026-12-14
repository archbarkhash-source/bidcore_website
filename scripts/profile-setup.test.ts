import test from "node:test";
import assert from "node:assert/strict";
import { GUIDED_STEPS, PROFILE_STEPS, safeContinue, setupHref } from "../src/lib/profile-steps";

test("the guided set-up runs About Us to Credentials and every step exists", () => {
  assert.deepEqual(GUIDED_STEPS[0], "about");
  assert.equal(GUIDED_STEPS[GUIDED_STEPS.length - 1], "credentials");
  for (const k of GUIDED_STEPS) assert.ok(PROFILE_STEPS.some((s) => s.key === k));
  assert.ok(!GUIDED_STEPS.includes("basic") && !GUIDED_STEPS.includes("reviews"), "basic is done before it starts; reviews cannot be edited");
});

test("the address of a step keeps where the member came from, as a page of this site only", () => {
  assert.equal(setupHref("about"), "/my-company?step=about&setup=1");
  assert.equal(setupHref("about", "/free-trial?x=1"), "/my-company?step=about&setup=1&continue=%2Ffree-trial%3Fx%3D1");
  assert.equal(safeContinue("/software"), "/software");
  assert.equal(safeContinue("//evil.example"), undefined);
  assert.equal(safeContinue("https://evil.example"), undefined);
  assert.equal(safeContinue(undefined), undefined);
});
