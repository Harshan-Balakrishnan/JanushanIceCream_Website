import { test } from "node:test";
import assert from "node:assert/strict";
import { matchScoop } from "../lib/scoop-match.ts";
const p=(id, name, overrides={})=>({id,name,eyebrow:"",blurb:"",price:125,active:true,sortOrder:1,...overrides});
test("matches only live published descriptions",()=> {
 const products=[p("a","Mango cup"),p("b","Chocolate cone")];
 assert.equal(matchScoop(products,"fruit",true)?.id,"a");
 assert.equal(matchScoop(products,"chocolate",true)?.id,"b");
 assert.equal(matchScoop(products,"fruit",false),null);
});
test("never recommends sold-out, inactive or invalid-price items",()=> {
 const items=[p("a","Mango",{availability:"sold-out"}),p("b","Mango",{active:false}),p("c","Mango",{price:NaN})];
 assert.equal(matchScoop(items,"fruit",true),null);
});
test("no fabricated match for an unmatched preference",()=>assert.equal(matchScoop([p("a","Plain cup")],"chocolate",true),null));
test("surprise is stable and favors featured menu items",()=> {
 const a=p("a","Cup",{sortOrder:0}), b=p("b","Cone",{featured:true,sortOrder:9});
 assert.equal(matchScoop([a,b],"surprise",true)?.id,"b");
});
