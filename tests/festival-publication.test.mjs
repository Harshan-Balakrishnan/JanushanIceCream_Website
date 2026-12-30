import test from "node:test";
import assert from "node:assert/strict";
import { parseFestivalSnapshot, previewFestivalUrl } from "../lib/festival-publication.ts";
const now = Date.parse("2027-01-07T00:00:00Z");
const good = { schemaVersion: 1, theme: "pongal", generatedAt: "2027-01-07T00:00:00Z", expiresAt: "2027-01-07T00:05:00Z" };
test("accepts only fresh bounded known snapshots", () => {
  assert.equal(parseFestivalSnapshot(good, now)?.theme, "pongal");
  assert.equal(parseFestivalSnapshot({ ...good, theme: null }, now)?.theme, null);
  for (const bad of [
    { ...good, theme: "unknown" }, { ...good, schemaVersion: 2 }, { ...good, unexpected: true },
    { ...good, expiresAt: "2027-01-07T00:05:01Z" }, { ...good, generatedAt: "2027-02-30T00:00:00Z" },
    { ...good, generatedAt: "2027-01-07T00:01:00Z" }, { ...good, expiresAt: "2027-01-06T23:59:59Z" },
  ]) assert.equal(parseFestivalSnapshot(bad, now), null);
  assert.equal(parseFestivalSnapshot(good, now + 300_000), null);
});
test("staging URL requires HTTPS and no credentials or fragment", () => {
  assert.equal(previewFestivalUrl("https://erp.example/api/festival.php"), "https://erp.example/api/festival.php");
  for (const bad of ["http://example.com", "https://user:pass@example.com", "https://example.com/#x", "garbage"]) assert.equal(previewFestivalUrl(bad), null);
});

test("all four additional Harsh schedules can be read from an ERP preview", () => {
  for (const theme of ["independence", "ramadan", "eid", "valentine"]) {
    assert.equal(parseFestivalSnapshot({...good,theme},now)?.theme,theme);
  }
});
