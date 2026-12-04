export const MAX_CATALOGUE_BYTES = 500_000;

export async function readBoundedJson(response) {
  const declared = response.headers.get("content-length");
  if (declared && /^\\d+$/.test(declared) && Number(declared) > MAX_CATALOGUE_BYTES) {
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
      if (length > MAX_CATALOGUE_BYTES) {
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

