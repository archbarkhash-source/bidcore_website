import assert from "node:assert/strict";
import test from "node:test";
import { DESKTOP_PAUSED, TENDER_CONNECT_INFO, downloadDecision, downloadPath, downloadUrl, productOf } from "../src/lib/software";

test("while the desktop programs are paused, every download link leads to the Tender Connect information page", () => {
  assert.equal(DESKTOP_PAUSED, true);
  for (const who of [true, false]) for (const key of ["tender-connect", "takeoff-us", "nope"]) {
    const d = downloadDecision(key, who);
    assert.ok(d.kind === "info" && d.to === TENDER_CONNECT_INFO && d.to === "/products/tender-connect");
  }
});

test("nobody gets the installer without a website account", { skip: DESKTOP_PAUSED && "desktop programs paused" }, () => {
  const d = downloadDecision("tender-connect", false);
  assert.equal(d.kind, "sign-in");
  assert.ok(d.kind === "sign-in" && d.to === "/sign-in?product=tender-connect&platform=desktop&next=%2Fproducts%2Ftender-connect%23get-it"); // and lands on the download section of the product page afterwards
});

test("a signed-in account is sent to the installer; unknown or unpublished programs are not offered", { skip: DESKTOP_PAUSED && "desktop programs paused" }, () => {
  const ok = downloadDecision("tender-connect", true);
  assert.ok(ok.kind === "installer" && ok.to === downloadUrl(productOf("tender-connect")!));
  assert.equal(downloadDecision("takeoff-us", true).kind, "not-found"); // not published yet
  assert.equal(downloadDecision("nope", true).kind, "not-found");
  assert.equal(downloadPath(productOf("tender-connect")!), "/download/tender-connect");
});
