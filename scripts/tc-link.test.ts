// The rules of linking a website member to a company account. Run with the other tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canManageUsers, hashLinkCode, newLinkCode, normaliseLinkCode } from "../src/lib/tc-link-core";

test("a link code is eight easy-to-read characters shown as XXXX-XXXX and is read back whatever way it was typed", () => {
  for (let i = 0; i < 200; i++) {
    const c = newLinkCode();
    assert.match(c, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    assert.equal(normaliseLinkCode(c.toLowerCase().replace("-", " ")), c);
  }
  assert.equal(normaliseLinkCode("ABCD2345"), "ABCD-2345");
  assert.equal(normaliseLinkCode("ABCD-234"), null); // too short
  assert.equal(normaliseLinkCode("ABCD-23O5"), null); // O is not used
  assert.equal(normaliseLinkCode(12345678), null);
});

test("only a keyed hash of the code is kept: the same code gives the same hash, another secret another hash", () => {
  assert.equal(hashLinkCode("ABCD-2345", "s1"), hashLinkCode("ABCD-2345", "s1"));
  assert.notEqual(hashLinkCode("ABCD-2345", "s1"), hashLinkCode("ABCD-2345", "s2"));
  assert.notEqual(hashLinkCode("ABCD-2345", "s1"), hashLinkCode("ABCD-2346", "s1"));
  assert.equal(hashLinkCode("ABCD-2345", "s1").length, 64);
});

test("only the owner of an account manages its users", () => {
  assert.equal(canManageUsers("owner"), true);
  assert.equal(canManageUsers("member"), false);
});
