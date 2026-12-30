import { test } from "node:test";
import assert from "node:assert/strict";
import { promotionBoundary, isPromotionLive } from "../lib/promotion-window.ts";
test("Colombo date opens and closes at local midnight", () => {
  const p={startDate:"2026-12-03",endDate:"2026-12-03"};
  assert.equal(promotionBoundary(p.startDate),Date.parse("2026-12-02T18:30:00Z"));
  assert.equal(promotionBoundary(p.endDate,true),Date.parse("2026-12-03T18:30:00Z"));
  assert.equal(isPromotionLive(p,Date.parse("2026-12-03T18:29:59Z")),true);
  assert.equal(isPromotionLive(p,Date.parse("2026-12-03T18:30:00Z")),false);
});
test("invalid or ambiguous dates fail closed",()=>{
  for(const d of ["2026-02-30","bad","2026-12-03T08:30:00"]) assert.equal(isPromotionLive({startDate:d},Date.now()),false);
});
test("explicit timezone remains absolute",()=>assert.equal(promotionBoundary("2026-12-03T00:00:00+05:30"),Date.parse("2026-12-02T18:30:00Z")));
