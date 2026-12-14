import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { ALGORITHM_VERSION, conceptsOf, difference, intersect, jaccard, matchContractors, norm, requirementCoverage, symmetricDifference, union, type MatchProfile, type MatchRequest } from "../src/lib/contractor-match-core";

const fx = JSON.parse(fs.readFileSync("scripts/contractor-match.fixtures.json", "utf8")) as { profiles: MatchProfile[]; requests: (MatchRequest & { name: string })[] };
const expectedPath = "scripts/contractor-match.expected.json";
const run = () => Object.fromEntries(fx.requests.map((r) => [r.name, matchContractors(r, fx.profiles)]));
const by = (name: string) => matchContractors(fx.requests.find((r) => r.name === name)!, fx.profiles);

test("the results are frozen in a file the desktop twin is checked against", () => {
  if (process.env.WRITE_EXPECTED) fs.writeFileSync(expectedPath, JSON.stringify(run(), null, 1) + "\n");
  assert.deepEqual(JSON.parse(JSON.stringify(run())), JSON.parse(fs.readFileSync(expectedPath, "utf8")));
  assert.equal(ALGORITHM_VERSION, "cmi-1");
});

test("set operations and similarity measures", () => {
  const a = new Set(["x", "y", "z"]);
  const b = new Set(["y", "z", "w"]);
  assert.deepEqual([...intersect(a, b)].sort(), ["y", "z"]);
  assert.deepEqual([...union(a, b)].sort(), ["w", "x", "y", "z"]);
  assert.deepEqual([...difference(a, b)], ["x"]);
  assert.deepEqual([...symmetricDifference(a, b)].sort(), ["w", "x"]);
  assert.equal(jaccard(a, b), 0.5);
  assert.equal(requirementCoverage(new Set(["y", "z"]), new Set(["y", "z", "q", "r", "s"])), 1); // doing MORE than asked is never a penalty
  assert.equal(jaccard(new Set(), new Set()), 0);
});

test("equivalent construction words map to one concept", () => {
  assert.deepEqual(conceptsOf("PEB"), conceptsOf("Pre-Engineered Buildings"));
  assert.deepEqual(conceptsOf("HT/LT Electrical Works"), ["electrical"]);
  assert.deepEqual(conceptsOf("Reinforced Cement Concrete"), ["rcc"]);
  assert.deepEqual(conceptsOf("PMC"), conceptsOf("Project Management Consultancy"));
  assert.deepEqual(conceptsOf("Excavation"), ["earthwork"]);
  assert.deepEqual(conceptsOf("Mechanical Ventilation"), ["hvac"]);
  assert.deepEqual(conceptsOf("Zorbing arenas"), ["zorbing arena"]); // not in the taxonomy: matched literally, never guessed
  assert.equal(norm("Fire & Safety"), "fire and safety");
});

test("best, second best and third best are labelled only inside the fully eligible group", () => {
  const r = by("electrical industrial chennai");
  assert.deepEqual(r.results.filter((x) => x.group === "eligible").map((x) => [x.rank, x.label, x.name]), [[1, "Best match", "Alpha Power Engineers"], [2, "Second best match", "Beta Electricals"]]);
  assert.ok(r.results.filter((x) => x.group === "potential").every((x) => x.rank === null)); // fewer than three eligible: nobody is promoted
  assert.equal(r.counts.eligible, 2);
});

test("a high score never overrides a failed mandatory requirement", () => {
  const r = by("electrical industrial chennai");
  const eta = r.not_eligible.find((x) => x.name === "Eta Solar Power")!;
  assert.ok(eta.score > 70 && eta.group === "not_eligible");
  assert.match(eta.failed.join(" "), /Class A Electrical Licence|does not hold/i);
  const eps = r.not_eligible.find((x) => x.name === "Epsilon Switchgear")!; // suspended verification: a documented disqualification even though it was only "preferred"
  assert.match(eps.reason, /suspended/i);
});

test("missing evidence is pending, not a failure; unknown is never a match", () => {
  const r = by("electrical industrial chennai");
  const gamma = r.results.find((x) => x.name === "Gamma Services")!;
  assert.equal(gamma.group, "potential");
  assert.ok(gamma.evidence < 60 && gamma.missing.length >= 2 && gamma.gaps.length >= 1);
  const beta = r.results.find((x) => x.name === "Beta Electricals")!;
  assert.equal(beta.criteria.find((c) => c.key === "availability")!.status, "unknown");
  assert.ok(beta.evidence < 100);
});

test("alternative routes: any of the listed trades or experiences qualifies; all means all", () => {
  const any = by("trade only");
  assert.ok(any.results.some((x) => x.name === "Zeta Mechanical" && x.group === "eligible")); // HVAC satisfies "Electrical OR HVAC"
  const all = by("all trades");
  assert.deepEqual(all.results.filter((x) => x.group === "eligible").map((x) => x.name), ["Gamma Services"]);
});

test("a company is not ranked lower for doing more than was asked", () => {
  const plain: MatchProfile = { id: "p", name: "Plain", trades: ["Electrical"], state: "Tamil Nadu" };
  const wide: MatchProfile = { id: "w", name: "Wide", trades: ["Electrical", "Plumbing", "HVAC", "Civil", "Roofing"], state: "Tamil Nadu" };
  const r = matchContractors({ trade: { terms: ["Electrical"] }, geography: { places: [{ state: "Tamil Nadu" }] } }, [plain, wide]);
  assert.equal(r.results[0].score, r.results[1].score);
  assert.equal(r.results[0].coverage, 100);
  assert.equal(r.results[1].coverage, 100);
});

test("an unknown trade term fails confirmed profiles instead of matching by accident", () => {
  const r = by("unknown term");
  assert.equal(r.counts.eligible, 0);
});

test("the weights are configurable and are normalised over the criteria that apply", () => {
  const r = by("custom weights");
  const alpha = r.results.find((x) => x.name === "Alpha Power Engineers")!;
  assert.deepEqual(alpha.criteria.map((c) => [c.key, c.weight]), [["trade", 20], ["geography", 80]]);
  const same = matchContractors({ trade: { terms: ["Electrical"] } }, [fx.profiles[0]]);
  assert.equal(same.results[0].criteria[0].weight, 100); // criteria that are not asked for drop out and the rest are scaled to 100
});

test("the same input always gives the same ranking, 100,000 profiles in a few seconds", () => {
  const trades = ["Electrical", "Civil", "HVAC", "Plumbing", "Roofing", "Painting", "Road", "Solar", "Flooring", "Fire Fighting"];
  const states = ["Tamil Nadu", "Maharashtra", "Delhi", "Karnataka", "Gujarat"];
  const big: MatchProfile[] = Array.from({ length: 100_000 }, (_, i) => ({
    id: `c${i}`, name: `Company ${i}`, trades: [trades[i % 10], trades[(i * 7 + 3) % 10]], keywords: i % 3 ? [] : ["industrial"], state: states[i % 5], city: i % 2 ? "Chennai" : "Pune",
    projects: i % 4 ? null : [{ title: "Industrial plant", description: null }], verified: i % 5 === 0, max_project_value_cr: i % 9, available: i % 6 === 0 ? true : null, updated_at: "2026-12-01",
  }));
  const req: MatchRequest = { trade: { terms: ["Electrical works"] }, geography: { places: [{ state: "Tamil Nadu", city: "Chennai" }], level: "preferred" }, experience: { terms: ["industrial"], level: "preferred" }, capacity: { min_project_value_cr: 5 }, verification: { level: "preferred" } };
  const t0 = Date.now();
  const one = matchContractors(req, big, 50);
  const ms = Date.now() - t0;
  const two = matchContractors(req, big, 50);
  assert.deepEqual(one.results.map((x) => x.id), two.results.map((x) => x.id));
  assert.equal(one.considered, 100_000);
  assert.ok(ms < 20_000, `took ${ms} ms`);
  console.log(`100,000 profiles matched in ${ms} ms`);
});
