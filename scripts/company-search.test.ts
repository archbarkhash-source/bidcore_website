// Unit tests for the company search and profile pieces added with the Houzz-style pages: PIN codes, specialty contractors, project size, projects (no database, no network).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanPincode, cityOfPincode, cleanRadius, citiesWithin, kmBetween, pincodeSearch, searchCentre } from "../src/lib/pincode-core";
import { normaliseCompanyType } from "../src/lib/data";
import { parseBusiness, parseKeywords, parseProject, projectRange, rupeeText } from "../src/lib/company-profile-core";

test("a PIN code is 6 digits, never starting with 0; spaces are ignored", () => {
  assert.equal(cleanPincode("400 001"), "400001");
  for (const bad of ["40001", "0400001", "4000011", "abc123", "", undefined, 400001]) assert.equal(cleanPincode(bad), null, String(bad));
});

test("a typed PIN code gives its postal area and, for a large city, the city", () => {
  assert.deepEqual(pincodeSearch("400001"), { pin: "400001", area: "400", city: "Mumbai" });
  assert.deepEqual(pincodeSearch("440010"), { pin: "440010", area: "440", city: "Nagpur" });
  assert.deepEqual(pincodeSearch("635001"), { pin: "635001", area: "635", city: null });
  assert.equal(pincodeSearch("Mumbai"), null);
  assert.equal(cityOfPincode("110001"), "Delhi");
});

test("former small contractor types become Specialty Contractor with the trade kept as a specialty", () => {
  assert.deepEqual(normaliseCompanyType("MEP Contractor"), { type: "Specialty Contractor", specialty: "MEP" });
  assert.deepEqual(normaliseCompanyType("Interior Contractor"), { type: "Specialty Contractor", specialty: "Interior design" });
  assert.deepEqual(normaliseCompanyType("EPC Contractor"), { type: "EPC Contractor", specialty: null });
  assert.deepEqual(normaliseCompanyType(null), { type: null, specialty: null });
});

test("project size is typed in lakh and shown in lakh or crore", () => {
  const ok = parseBusiness({ project_min_lakh: "20", project_max_lakh: "200", address: " Plot 12, MIDC " }, 2026);
  assert.ok(ok.ok);
  assert.equal(ok.ok && ok.value.project_min, 2_000_000);
  assert.equal(ok.ok && ok.value.project_max, 20_000_000);
  assert.equal(ok.ok && ok.value.address, "Plot 12, MIDC");
  assert.equal(projectRange(2_000_000, 20_000_000), "₹20 lakh – ₹2 crore");
  assert.equal(projectRange(2_000_000, null), "From ₹20 lakh");
  assert.equal(projectRange(null, 20_000_000), "Up to ₹2 crore");
  assert.equal(projectRange(null, null), null);
  assert.equal(rupeeText(250_000), "₹2.5 lakh");
  for (const bad of [{ project_min_lakh: "abc" }, { project_min_lakh: "-5" }, { project_min_lakh: "50", project_max_lakh: "10" }]) assert.equal(parseBusiness(bad, 2026).ok, false, JSON.stringify(bad));
});

test("a project needs a name; its year must be real", () => {
  const ok = parseProject({ title: " Tower fit-out ", year: "2024", location: "Pune" }, 2026);
  assert.deepEqual(ok.ok && ok.value, { title: "Tower fit-out", client: null, location: "Pune", year: 2024, description: null });
  for (const bad of [{ title: "" }, { title: "x", year: "1800" }, { title: "x", year: "2030" }]) assert.equal(parseProject(bad, 2026).ok, false, JSON.stringify(bad));
});

test("search keywords drop repeats whatever the capitals", () => {
  assert.deepEqual(parseKeywords("Epoxy, epoxy , Vinyl Flooring;False ceiling"), ["Epoxy", "Vinyl Flooring", "False ceiling"]);
});

test("a radius counts the known cities whose centre is that near", () => {
  const delhi50 = citiesWithin("Delhi", 50);
  for (const c of ["delhi", "noida", "gurugram", "ghaziabad", "sahibabad", "faridabad"]) assert.ok(delhi50.includes(c), c);
  assert.ok(!delhi50.includes("mumbai") && !delhi50.includes("jaipur"));
  assert.ok(citiesWithin("400001", 50).includes("navi mumbai"));
  assert.ok(!citiesWithin("Mumbai", 10).includes("pune"));
  assert.deepEqual(citiesWithin("Smallville", 50), []);
  assert.equal(searchCentre("635001"), null);
  assert.ok(Math.abs(kmBetween([19.076, 72.8777], [18.5204, 73.8567]) - 120) < 10); // Mumbai - Pune
  assert.equal(cleanRadius("50"), 50);
  assert.equal(cleanRadius("7"), null);
  assert.equal(cleanRadius(""), null);
});
