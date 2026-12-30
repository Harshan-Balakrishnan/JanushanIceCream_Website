export const MAX_CATALOGUE_BYTES = 500_000;

export async function readBoundedJson(response, limit = MAX_CATALOGUE_BYTES) {
  if (!Number.isSafeInteger(limit) || limit <= 0 || limit > MAX_CATALOGUE_BYTES) throw new Error("Invalid size limit.");
  const declared = response.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit) {
    throw new Error("ERP catalogue response is too large.");
  }
  if (!response.body) throw new Error("ERP catalogue response has no body.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new Error("ERP catalogue response is too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } finally {
    reader.releaseLock();
  }
}

