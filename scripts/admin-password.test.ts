// Unit tests for the admin password step (pure rules). Run: npm run test:admin
import assert from "node:assert/strict";
import { test } from "node:test";
import { adminCredentialsOk, checkAdminSession, hashPassword, isAdminUserId, makeAdminSession, passwordProblem, verifyPassword } from "../src/lib/admin-password-core";

test("a password is stored only as a salted hash, and only the right one verifies", () => {
  const h = hashPassword("correct horse battery 42");
  assert.match(h, /^scrypt\$\d+\$\d+\$\d+\$/);
  assert.ok(!h.includes("correct horse"));
  assert.equal(verifyPassword("correct horse battery 42", h), true);
  assert.equal(verifyPassword("correct horse battery 43", h), false);
  assert.equal(verifyPassword("", h), false);
  assert.notEqual(hashPassword("correct horse battery 42"), h); // a fresh salt each time
});

test("a missing, damaged or hostile stored value never verifies", () => {
  for (const bad of [undefined, "", "plain", "scrypt$1$2$3", "scrypt$99999999999$8$1$AAAA$AAAA", "bcrypt$a$b$c$d$e", "scrypt$16384$8$1$!!$!!"]) assert.equal(verifyPassword("anything at all", bad as string), false);
  assert.equal(verifyPassword("x".repeat(500), hashPassword("whatever long password")), false);
});

test("a weak password is refused when it is set", () => {
  assert.ok(passwordProblem("short"));
  assert.ok(passwordProblem("abc1234")); // 7 characters
  assert.equal(passwordProblem("abc12345"), null); // 8 characters
  assert.ok(passwordProblem("aaaaaaaaaaaaaaaa"));
  assert.equal(passwordProblem("three words 2026!"), null);
});

test("the admin signs in with the user ID Admin (any letter case) and the password, nothing else", () => {
  const env = { ADMIN_PASSWORD_HASH: hashPassword("three words 2026!") };
  assert.equal(adminCredentialsOk("Admin", "three words 2026!", env), true);
  assert.equal(adminCredentialsOk("admin", "three words 2026!", env), true);
  assert.equal(adminCredentialsOk(" ADMIN ", "three words 2026!", env), true);
  assert.equal(adminCredentialsOk("Admin", "three words 2026?", env), false);
  assert.equal(adminCredentialsOk("Administrator", "three words 2026!", env), false);
  assert.equal(adminCredentialsOk("root", "three words 2026!", env), false);
  assert.equal(adminCredentialsOk("Admin", "", env), false);
  assert.equal(adminCredentialsOk(undefined, undefined, env), false);
  assert.equal(adminCredentialsOk("Admin", "three words 2026!", {}), false); // no password set: there is no admin
  assert.equal(adminCredentialsOk("Boss", "three words 2026!", { ...env, ADMIN_USER_ID: "Boss" }), true); // the ID can be changed in the host settings
  assert.equal(isAdminUserId("Admin", undefined), true);
  assert.equal(isAdminUserId("a".repeat(500), undefined), false);
});

test("the signed-in cookie expires, cannot be forged and is not a member session", () => {
  const t0 = Date.parse("2026-12-06T10:00:00Z");
  const v = makeAdminSession("site-secret", t0);
  assert.equal(checkAdminSession(v, "site-secret", t0 + 1000), true);
  assert.equal(checkAdminSession(v, "another-secret", t0 + 1000), false);
  assert.equal(checkAdminSession(v, "site-secret", t0 + 9 * 3600 * 1000), false); // after 8 hours
  assert.equal(checkAdminSession(v.slice(0, -1) + (v.endsWith("0") ? "1" : "0"), "site-secret", t0 + 1000), false);
  assert.equal(checkAdminSession(undefined, "site-secret"), false);
  assert.equal(checkAdminSession(v, undefined), false);
  assert.equal(checkAdminSession("a.b", "site-secret"), false);
  // a member's normal session value (userId.expires.signature) is not an admin session
  assert.equal(checkAdminSession(`u-member.${Math.floor(t0 / 1000) + 3600}.deadbeef`, "site-secret", t0), false);
});
