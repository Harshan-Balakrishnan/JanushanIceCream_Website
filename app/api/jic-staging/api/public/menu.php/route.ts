// Fixed read-only staging proxy. The origin cannot be supplied by a visitor.
export const dynamic = "force-dynamic";
const policy = {"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
const root = "https://jic-erp-pro.ethiodeploy.app/api/public/menu.php";
function fail(status: number) { return Response.json({status:"unavailable"}, {status,headers:policy}); }
const LIMIT = 2_100_000;
export async function GET(request: Request) {
  if (process.env.VERCEL_ENV !== "preview" || !["codex/pickup-and-control-room","codex/erp-campaign-and-builder"].includes(process.env.VERCEL_GIT_COMMIT_REF??"")) return fail(404);
  const query = new URL(request.url).searchParams;
  if (query.get("channel") !== "website" || query.getAll("channel").length !== 1) return fail(400);
  const photo = query.get("photo"), key = query.get("v");
  const image = photo !== null || key !== null;
  if (image ? !photo || !/^[1-9][0-9]{0,9}$/.test(photo) || !key || !/^[a-f0-9]{64}$/.test(key) ||
    query.getAll("photo").length !== 1 || query.getAll("v").length !== 1 ||
    [...query.keys()].length !== 3 : [...query.keys()].length !== 1) return fail(400);
  const upstream = new URL(root);
  upstream.searchParams.set("channel","website");
  if (image && photo && key) { upstream.searchParams.set("photo",photo); upstream.searchParams.set("v",key); }
  try {
    const response = await fetch(upstream,{cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(10000),
      headers:{Accept:image ? "image/jpeg" : "application/json"}});
    if (!response.ok) return fail(response.status===404?404:503);
    const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (type !== (image ? "image/jpeg" : "application/json") || Number(response.headers.get("content-length"))>LIMIT || !response.body) return fail(502);
    const reader = response.body.getReader();
    const parts: Uint8Array[]=[]; let length=0;
    try {
      while (true) {const {value,done}=await reader.read(); if(done)break;
        length+=value.byteLength; if(length>LIMIT){await reader.cancel();return fail(502);} parts.push(value);}
    } finally {reader.releaseLock();}
    const result=new Uint8Array(length); let offset=0;
    for(const part of parts){result.set(part,offset);offset+=part.length;}
    return new Response(result,{headers:{...policy,"Content-Type":type}});
  } catch {return fail(503);}
}
