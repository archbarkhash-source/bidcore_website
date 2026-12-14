import assert from "node:assert/strict";
import test from "node:test";
import { parseMatchRequest, searchWords } from "../src/lib/contractor-match-request";

test("the form fields become a request; empty or 'Not needed' fields are left out", () => {
  const r = parseMatchRequest({ work: "Electrical, HVAC", work_mode: "all", state: "Tamil Nadu", city: "Chennai", value: "5", exp: "industrial", cert: "", verified_level: "preferred", available_level: "off" });
  assert.deepEqual(r.trade, { terms: ["Electrical", "HVAC"], mode: "all", level: "mandatory" });
  assert.deepEqual(r.geography, { places: [{ state: "Tamil Nadu", city: "Chennai" }], level: "preferred" });
  assert.deepEqual(r.capacity, { min_project_value_cr: 5, level: "mandatory" });
  assert.deepEqual(r.experience, { terms: ["industrial"], mode: "any", level: "preferred" });
  assert.equal(r.certifications, undefined);
  assert.deepEqual(r.verification, { level: "preferred" });
  assert.equal(r.availability, undefined);
  assert.deepEqual(parseMatchRequest({ work: "x", work_level: "off", value: "-3" }), {});
});

test("the database prefilter carries the synonyms, so 'PEB' also finds 'Pre-Engineered Buildings'", () => {
  const w = searchWords(["PEB"]);
  assert.ok(w.includes("pre engineered buildings") && w.includes("peb"));
  assert.ok(searchWords(["Zorbing arenas"]).includes("zorbing arenas"));
});
