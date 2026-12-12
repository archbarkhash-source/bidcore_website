import test from "node:test";
import assert from "node:assert/strict";
import { opportunityKind, privateFirst } from "../src/lib/opportunity-kind";

test("government: a government portal link or a public body's name", () => {
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Acme", etenderUrl: "https://mahatenders.gov.in" }), "government");
  assert.equal(opportunityKind({ sourceKey: "pkg:1", organization: "Acme", officialUrl: "https://etender.up.nic.in/x" }), "government");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Maharashtra State Road Development Corporation (MSRDC)" }), "government");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Public Works Department" }), "government");
});

test("private only for a company's own publication; otherwise no badge", () => {
  assert.equal(opportunityKind({ sourceKey: "pkg:7", organization: "Sharma Infra Pvt Ltd" }), "private");
  assert.equal(opportunityKind({ sourceKey: "pkg:7", organization: "Municipal Works Pvt Ltd" }), "private");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Sharma Infra Pvt Ltd" }), null);
  assert.equal(opportunityKind({ sourceKey: "pkg:7", organization: "Acme", officialUrl: "https://gov.in.example.com" }), "private");
});

test("private requirements come first, order otherwise kept", () => {
  const list = [{ id: 1, kind: "government" as const }, { id: 2, kind: null }, { id: 3, kind: "private" as const }, { id: 4, kind: "private" as const }];
  assert.deepEqual(privateFirst(list).map((x) => x.id), [3, 4, 2, 1]);
});

test("the type chosen in the tender admin wins over the evidence", () => {
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Public Works Department", declared: "private" }), "private");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Acme", declared: "government" }), "government");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Acme", declared: "other" }), null);
});

test("a government-owned company is a PSU, whatever its link says; a private firm with the same word is not", () => {
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "NTPC Limited" }), "psu");
  assert.equal(opportunityKind({ sourceKey: "pkg:1", organization: "Rail Vikas Nigam Limited (RVNL)" }), "psu");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Acme", declared: "psu" }), "psu");
  assert.equal(opportunityKind({ sourceKey: "pkg:1", organization: "Gail Infra Pvt Ltd" }), "private");
  assert.equal(opportunityKind({ sourceKey: "admin:1", organization: "Public Works Department" }), "government");
  const list = [{ id: 1, kind: "psu" as const }, { id: 2, kind: "private" as const }];
  assert.deepEqual(privateFirst(list).map((x) => x.id), [2, 1]);
});
