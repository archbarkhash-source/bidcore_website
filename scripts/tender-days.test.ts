import { test } from "node:test";
import assert from "node:assert/strict";
import { daysLeft, todayInIndia } from "../src/lib/bidcore-api";

// 6 December 2026, 10:00 in India (04:30 UTC).
const NOON_IST = new Date("2026-12-06T04:30:00Z");

test("days left = whole calendar days from today (India) to the closing date; the closing day is not counted twice", () => {
  assert.equal(daysLeft("2026-12-23", NOON_IST), 17); // 6 Dec -> 23 Dec (the card used to say 18)
  assert.equal(daysLeft("2026-12-07", NOON_IST), 1);
  assert.equal(daysLeft("2026-12-06", NOON_IST), 0); // closes today
  assert.equal(daysLeft("2026-12-05", NOON_IST), -1); // already past
  assert.equal(daysLeft("2027-01-05", NOON_IST), 30); // across a year end
  assert.equal(daysLeft("2026-12-23T00:00:00.000Z", NOON_IST), 17); // a full timestamp reads as its date
});

test("the answer does not change through the day or with the server's time zone", () => {
  for (const t of ["2026-12-05T18:31:00Z" /* 00:01 IST on the 6th */, "2026-12-06T04:30:00Z", "2026-12-06T18:29:00Z" /* 23:59 IST on the 6th */]) {
    assert.equal(todayInIndia(new Date(t)), "2026-12-06", t);
    assert.equal(daysLeft("2026-12-23", new Date(t)), 17, t);
  }
  assert.equal(todayInIndia(new Date("2026-12-06T18:31:00Z")), "2026-12-07"); // after midnight in India it is the next day
  assert.equal(daysLeft("2026-12-23", new Date("2026-12-06T18:31:00Z")), 16);
});

test("no or unreadable closing date gives no count", () => {
  assert.equal(daysLeft(null, NOON_IST), null);
  assert.equal(daysLeft("", NOON_IST), null);
  assert.equal(daysLeft("soon", NOON_IST), null);
});

test("a closing time is shown the way people read it", async () => {
  const { timeLabel } = await import("../src/lib/bidcore-api");
  assert.equal(timeLabel("15:00"), "3:00 PM");
  assert.equal(timeLabel("00:30"), "12:30 AM");
  assert.equal(timeLabel("12:00"), "12:00 PM");
  assert.equal(timeLabel("9:5"), "9:5");
});
