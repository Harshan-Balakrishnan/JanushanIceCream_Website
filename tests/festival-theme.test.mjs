import test from "node:test";
import assert from "node:assert/strict";
import { activeFestival, validateFestivalSettings } from "../lib/festival-theme.ts";

const schedule = { festivalMode: "scheduled", festivalTheme: "pongal", festivalStartDate: "2027-01-14", festivalEndDate: "2027-01-15" };
test("festival activates at Sri Lankan midnight and stops after the last day", () => {
  assert.equal(activeFestival(schedule, Date.parse("2027-01-06T18:29:59Z")), null);
  assert.equal(activeFestival(schedule, Date.parse("2027-01-06T18:30:00Z")), "pongal");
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
test("fixed-date themes repeat only when enabled, and custom schedules take priority", () => {
  const halloween = Date.parse("2027-10-30T18:30:00Z");
  const christmas = Date.parse("2027-12-24T18:30:00Z");
  assert.equal(activeFestival({}, halloween), null);
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, Date.parse("2027-10-23T18:29:59Z")), null);
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, Date.parse("2027-10-23T18:30:00Z")), "halloween");
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, Date.parse("2027-12-17T18:30:00Z")), "christmas");
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, halloween), "halloween");
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, christmas), "christmas");
  assert.equal(activeFestival({ festivalAutoFixed: "on" }, Date.parse("2027-12-25T18:30:00Z")), null);
  const custom = { festivalAutoFixed: "on", festivalMode: "scheduled", festivalTheme: "deepavali", festivalStartDate: "2027-10-31", festivalEndDate: "2027-10-31" };
  assert.equal(activeFestival(custom, Date.parse("2027-10-23T18:30:00Z")), "deepavali");
  assert.equal(activeFestival(custom, halloween), "deepavali");
});

test("owner-selected dates apply to the expanded occasion list", () => {
  for (const festivalTheme of ["independence", "ramadan", "eid", "valentine"]) {
    assert.equal(activeFestival({...schedule,festivalTheme}, Date.parse("2027-01-14T00:00:00Z")),festivalTheme);
  }
});
