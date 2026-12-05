// Network Intelligence step 2: unit tests of the pure identity rules. Run: npm run test:ni
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanFacts, domainOf, parseMemberIdentifiers, isJointVentureName, nameSimilarity, normalizeName, panOfGstin, pickCard, resolve, type KnownIdentity } from "../src/lib/ni-identity-core";

// two real-format identifiers of the same legal entity (one PAN, GST registrations in two states) and a second company
const CIN_A = "U45200TN2005PTC056789";
const CIN_B = "U45200TN2011PTC081234";
const GST_TN = "33AABCS1234F1Z5"; // PAN AABCS1234F
const GST_KA = "29AABCS1234F1Z3"; // same PAN, another state
const GST_OTHER = "33AAACX9999K1Z2";

const identity = (over: Partial<KnownIdentity> & { id: string }): KnownIdentity => ({ names: [], state: null, cins: [], gstins: [], pans: [], domains: [], ...over });

test("identifiers are validated, never guessed, and the PAN is read out of a GSTIN", () => {
  assert.equal(panOfGstin(GST_TN), "AABCS1234F");
  assert.equal(panOfGstin(GST_KA), "AABCS1234F");
  const f = cleanFacts({ legalName: " Shree Infra ", cin: "not a cin", gstins: [GST_TN, "garbage", GST_KA.toLowerCase()], domain: "https://www.Shree-Infra.in/about" });
  assert.equal(f.cin, null);
  assert.deepEqual(f.gstins, [GST_TN, GST_KA]);
  assert.deepEqual(f.pans, ["AABCS1234F"]);
  assert.equal(f.domain, "shree-infra.in");
  assert.equal(domainOf("localhost"), null);
});

test("legal suffixes and punctuation do not make two names different", () => {
  assert.equal(normalizeName("ABC Constructions Pvt. Ltd."), normalizeName("A.B.C. Constructions Private Limited"));
  assert.ok(nameSimilarity("Shree Constructions Pvt Ltd", "Shree Construction Private Limited") < 1);
  assert.equal(nameSimilarity("", "x"), 0);
  assert.equal(isJointVentureName("Alpha - Beta JV"), true);
  assert.equal(isJointVentureName("Alpha Infra"), false);
});

test("the same CIN is an exact match whatever the names say", () => {
  const known = [identity({ id: "A", names: [{ name: "Old Name Pvt Ltd", kind: "former" }, { name: "Brand New Infra Ltd", kind: "legal" }], cins: [CIN_A] })];
  const r = resolve({ legalName: "Old Name Private Limited", cin: CIN_A }, known);
  assert.deepEqual(r.exact, [{ identityId: "A", via: ["cin"] }]);
  assert.equal(r.candidates.length, 0);
});

test("a company with several GST registrations is one entity: a new GSTIN with a known PAN is exact", () => {
  const known = [identity({ id: "A", gstins: [GST_TN], pans: ["AABCS1234F"] })];
  assert.deepEqual(resolve({ legalName: "x", gstins: [GST_TN] }, known).exact, [{ identityId: "A", via: ["gstin", "pan"] }]);
  assert.deepEqual(resolve({ legalName: "x", gstins: [GST_KA] }, known).exact, [{ identityId: "A", via: ["pan"] }]);
  assert.equal(resolve({ legalName: "x", gstins: [GST_OTHER] }, known).exact.length, 0);
});

test("similar names with different CINs are different legal entities and are not even candidates", () => {
  const known = [identity({ id: "A", names: [{ name: "Shree Constructions Pvt Ltd", kind: "legal" }], state: "Tamil Nadu", cins: [CIN_A] })];
  const r = resolve({ legalName: "Shree Construction Private Limited", state: "Tamil Nadu", cin: CIN_B }, known);
  assert.equal(r.exact.length, 0);
  assert.equal(r.candidates.length, 0);
});

test("similar names with no identifier on one side are candidates for a person to decide, never exact", () => {
  const known = [identity({ id: "A", names: [{ name: "Shree Constructions Pvt Ltd", kind: "legal" }], state: "Tamil Nadu", cins: [CIN_A] })];
  const r = resolve({ legalName: "Shree Constructions Private Limited", state: "Tamil Nadu" }, known);
  assert.equal(r.exact.length, 0);
  assert.equal(r.candidates.length, 1);
  assert.deepEqual(r.candidates[0].reasons, ["name"]);
});

test("two subsidiaries sharing a website domain: different CINs are never candidates; an unknown CIN is a candidate with a group warning", () => {
  const parent = identity({ id: "P", names: [{ name: "Alpha Infra Ltd", kind: "legal" }], cins: [CIN_A], domains: ["alpha.example"] });
  const sub = resolve({ legalName: "Alpha Power Projects Pvt Ltd", cin: CIN_B, domain: "alpha.example" }, [parent]);
  assert.equal(sub.exact.length, 0);
  assert.equal(sub.candidates.length, 0);
  const unknown = resolve({ legalName: "Alpha Power Projects Pvt Ltd", domain: "alpha.example" }, [parent]);
  assert.equal(unknown.exact.length, 0);
  assert.deepEqual(unknown.candidates[0].reasons, ["domain"]);
  assert.ok(unknown.candidates[0].warnings.includes("shared_domain_may_be_a_group_company"));
  assert.ok(unknown.candidates[0].score < 0.5);
});

test("a joint venture is only ever a low-ranked candidate", () => {
  const known = [identity({ id: "A", names: [{ name: "Alpha Infra Ltd", kind: "legal" }] })];
  const r = resolve({ legalName: "Alpha Infra Ltd - Beta Builders JV" }, known);
  assert.equal(r.exact.length, 0);
  if (r.candidates.length) assert.ok(r.candidates[0].warnings.includes("joint_venture"));
});

test("a former name matches with a warning (a company that changed its name)", () => {
  const known = [identity({ id: "A", names: [{ name: "Old Name Pvt Ltd", kind: "former" }, { name: "New Name Pvt Ltd", kind: "legal" }] })];
  const r = resolve({ legalName: "Old Name Private Limited" }, known);
  assert.equal(r.exact.length, 0);
  assert.ok(r.candidates[0].warnings.includes("name_is_a_former_name"));
});

test("exact identifiers pointing at two identities, or contradicting each other, are conflicts for a person", () => {
  const known = [identity({ id: "A", cins: [CIN_A] }), identity({ id: "B", gstins: [GST_TN], pans: ["AABCS1234F"] })];
  const two = resolve({ legalName: "x", cin: CIN_A, gstins: [GST_TN] }, known);
  assert.equal(two.conflicts.length, 1);
  const contradict = resolve({ legalName: "x", cin: CIN_B, gstins: [GST_TN] }, [identity({ id: "B", cins: [CIN_A], gstins: [GST_TN], pans: ["AABCS1234F"] })]);
  assert.equal(contradict.exact.length, 0);
  assert.equal(contradict.conflicts.length, 1);
});

test("one card per identity: a registered member's own card wins, the others are suppressed", () => {
  assert.deepEqual(pickCard([{ directoryId: 4, key: "crustdata:company/9" }, { directoryId: 9, key: "member:u1" }]), { show: 9, suppress: [4] });
  assert.deepEqual(pickCard([{ directoryId: 7, key: "a" }, { directoryId: 3, key: "b" }]), { show: 3, suppress: [7] });
  assert.deepEqual(pickCard([]), { show: null, suppress: [] });
});

test("the optional CIN / GSTIN on the form: empty is fine, a good one is normalised, a malformed one is refused (never guessed)", () => {
  assert.deepEqual(parseMemberIdentifiers({}), { cin: null, gstin: null });
  assert.deepEqual(parseMemberIdentifiers({ cin: "  ", gstin: "" }), { cin: null, gstin: null });
  assert.deepEqual(parseMemberIdentifiers({ cin: " u45200tn2005ptc056789 ", gstin: "33aabcs1234f1z5" }), { cin: CIN_A, gstin: GST_TN });
  const badCin = parseMemberIdentifiers({ cin: "U4520", gstin: GST_TN });
  assert.equal(badCin.error?.field, "cin");
  const badGst = parseMemberIdentifiers({ cin: CIN_A, gstin: "33AABCS1234F1" });
  assert.equal(badGst.error?.field, "gstin");
  assert.equal(parseMemberIdentifiers({ cin: 12345 as unknown as string }).error?.field, undefined); // not a string: ignored, not an error
});
