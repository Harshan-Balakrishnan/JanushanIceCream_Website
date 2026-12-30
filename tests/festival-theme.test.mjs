import { readMenu } from "../lib/menu.ts";
import { readFileSync } from "node:fs";
import { renderHarshPaper } from "../lib/harsh.ts";
import { FESTIVAL_THEMES } from "../lib/festival-theme.ts";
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

test("each new artwork is bundled and white details inside a dark edge survive", () => {
  const themes = Object.keys(FESTIVAL_THEMES).filter(key => key !== "christmas");
  assert.equal(themes.length,9);
  for (const key of themes) {
    const png = readFileSync("public/brand/harsh/"+key+".png");
    assert.equal(png.toString("hex",0,8),"89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16),1254);
    assert.equal(png.readUInt32BE(20),1254);
  }
  const rgba = new Uint8ClampedArray(5*5*4).fill(255);
  for (const i of [6,7,8,11,13,16,17,18]) rgba[i*4]=0;
  renderHarshPaper(rgba,5,"deepavali");
  assert.equal(rgba[3],0);
  assert.equal(rgba[4*12+3],255);
  assert.equal(rgba[4*13+3],255);
});

test("ERP website channel accepts new products and pins their photos to ERP", () => {
  const item = {id:7, name:"Mango", category:"Cup", priceMinor:12550, available:true, photo:"a".repeat(64)};
  const feed = {schema:2,channel:"website",items:[item]};
  const parse = data => readMenu(data, "http://127.0.0.1:8790");
  assert.equal(parse(feed)[0].price,125.5);
  assert.equal(parse(feed)[0].image,"http://127.0.0.1:8790/api/public/menu.php?channel=website&photo=7&v="+item.photo);
  assert.throws(()=>parse({...feed,channel:"android"}));
  assert.throws(()=>parse({...feed,items:[{...item,photo:"https://other.invalid"}]}));
  assert.throws(()=>parse({...feed,items:[item,item]}));
});
test("annual designs switch at Sri Lanka midnight",()=>{
  const config={festivalAutoFixed:"on"};
  assert.equal(activeFestival(config,Date.parse("2027-01-31T18:30:00Z")),"independence");
  assert.equal(activeFestival(config,Date.parse("2027-02-07T18:30:00Z")),"valentine");
});
