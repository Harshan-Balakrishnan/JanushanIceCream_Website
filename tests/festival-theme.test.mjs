import test from "node:test";
import assert from "node:assert/strict";
import { activeFestival, validateFestivalSettings } from "../lib/festival-theme.ts";

const schedule = { festivalMode: "scheduled", festivalTheme: "pongal", festivalStartDate: "2027-01-14", festivalEndDate: "2027-01-15" };
test("festival activates at Sri Lankan midnight and stops after the last day", () => {
  assert.equal(activeFestival(schedule, Date.parse("2027-01-13T18:29:59Z")), null);
  assert.equal(activeFestival(schedule, Date.parse("2027-01-13T18:30:00Z")), "pongal");
  assert.equal(activeFestival(schedule, Date.parse("2027-01-15T18:29:59Z")), "pongal");
  assert.equal(activeFestival(schedule, Date.parse("2027-01-15T18:30:00Z")), null);
});
test("off, unknown and missing settings never activate", () => {
  const now = Date.parse("2027-01-14T00:00:00Z");
  for (const value of [{}, { ...schedule, festivalMode: "off" }, { ...schedule, festivalMode: "always" }, { ...schedule, festivalTheme: "unknown" }]) {
    assert.equal(activeFestival(value, now), null);
  }
});
test("invalid, reversed and overlong dates fail closed", () => {
  for (const dates of [
    { festivalStartDate: "2027-02-29", festivalEndDate: "2027-03-01" },
    { festivalStartDate: "2027-01-20", festivalEndDate: "2027-01-19" },
    { festivalStartDate: "2027-01-01", festivalEndDate: "2027-02-01" },
    { festivalStartDate: "", festivalEndDate: "2027-01-20" },
  ]) {
    const bad = { ...schedule, ...dates };
    assert.ok(validateFestivalSettings(bad));
    assert.equal(activeFestival(bad, Date.parse("2027-01-14T00:00:00Z")), null);
  }
});
