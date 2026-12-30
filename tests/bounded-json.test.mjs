import test from "node:test";
import assert from "node:assert/strict";
import { MAX_CATALOGUE_BYTES, readBoundedJson } from "../lib/bounded-json.mjs";

test("reads valid JSON split across UTF-8 chunks", async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ name: "குளிர்" }));
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 12));
      controller.enqueue(bytes.slice(12));
      controller.close();
    }
  });
  assert.deepEqual(await readBoundedJson(new Response(stream)), { name: "குளிர்" });
});

test("rejects oversized declared and streamed responses", async () => {
  await assert.rejects(readBoundedJson(new Response("{}", { headers: { "content-length": String(MAX_CATALOGUE_BYTES + 1) } })), /too large/);
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(MAX_CATALOGUE_BYTES + 1)); },
    cancel() { cancelled = true; }
  });
  await assert.rejects(readBoundedJson(new Response(stream)), /too large/);
  assert.equal(cancelled, true);
});

test("rejects invalid UTF-8 and invalid JSON", async () => {
  await assert.rejects(readBoundedJson(new Response(new Uint8Array([0xff]))));
  await assert.rejects(readBoundedJson(new Response("{")));
});
