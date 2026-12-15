import assert from "node:assert/strict";
import test from "node:test";
import { downloadDecision, downloadPath, downloadUrl, productOf } from "../src/lib/software";

test("nobody gets the installer without a website account", () => {
  const d = downloadDecision("tender-connect", false);
  assert.equal(d.kind, "sign-in");
  assert.ok(d.kind === "sign-in" && d.to === "/sign-in?product=tender-connect&platform=desktop&next=%2Fproducts%2Ftender-connect%23get-it"); // and lands on the download section of the product page afterwards
});

test("a signed-in account is sent to the installer; unknown or unpublished programs are not offered", () => {
  const ok = downloadDecision("tender-connect", true);
  assert.ok(ok.kind === "installer" && ok.to === downloadUrl(productOf("tender-connect")!));
  assert.equal(downloadDecision("takeoff-us", true).kind, "not-found"); // not published yet
  assert.equal(downloadDecision("nope", true).kind, "not-found");
  assert.equal(downloadPath(productOf("tender-connect")!), "/download/tender-connect");
});
