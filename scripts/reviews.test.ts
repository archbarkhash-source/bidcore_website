// Company reviews: what a review may contain, how the reviewer is named and how the stars add up. Run with the other tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_COMMENT, cleanComment, parseReview, shortName, summarise } from "../src/lib/reviews-core";

test("a review needs a whole number of stars from 1 to 5", () => {
  for (const bad of [0, 6, 2.5, -1, "x", null, undefined, NaN, ""]) assert.equal(parseReview({ stars: bad }).ok, false, String(bad));
  for (const good of [1, 2, 3, 4, 5, "4"]) assert.equal(parseReview({ stars: good }).ok, true, String(good));
});

test("the comment is optional, cleaned, and kept within its limits", () => {
  assert.deepEqual(parseReview({ stars: 5 }), { ok: true, value: { stars: 5, comment: null } });
  assert.deepEqual(parseReview({ stars: 5, comment: "   " }), { ok: true, value: { stars: 5, comment: null } });
  assert.equal(parseReview({ stars: 5, comment: "ok" }).ok, false); // too short to say anything
  assert.equal(parseReview({ stars: 5, comment: "x".repeat(MAX_COMMENT + 1) }).ok, false);
  assert.equal(parseReview({ stars: 5, comment: "x".repeat(MAX_COMMENT) }).ok, true);
  assert.equal(cleanComment("Good work\u0000 done\r\n\r\n\r\n\r\nOn time  \n"), "Good work done\n\nOn time");
  assert.equal(cleanComment(42), null);
});

test("the public sees a first name and a last initial only", () => {
  assert.equal(shortName("Rahul Sharma"), "Rahul S.");
  assert.equal(shortName("  anita  kumari  devi "), "anita D.");
  assert.equal(shortName("Prakash"), "Prakash");
  assert.equal(shortName(""), "A Bidcore member");
});

test("the summary counts each star and rounds the average to one decimal", () => {
  assert.deepEqual(summarise([]), { count: 0, average: 0, counts: [0, 0, 0, 0, 0] });
  assert.deepEqual(summarise([5, 4, 4]), { count: 3, average: 4.3, counts: [0, 0, 0, 2, 1] });
  assert.equal(summarise([1, 2]).average, 1.5);
  assert.equal(summarise([5, 9, 0, 2.5, 3]).count, 2); // values that are not 1 to 5 are ignored
});
