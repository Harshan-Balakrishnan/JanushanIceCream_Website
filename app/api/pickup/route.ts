// Native Android requests only. Never proxy staff routes or browser cookies.
import { readBoundedJson } from "../../../lib/bounded-json.mjs";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
function fail(status:number) {
  return Response.json({status:"unconfirmed"}, {status,headers});
}
export async function POST(request:Request) {
  if(process.env.VERCEL_ENV!=="production" || process.env.JIC_PICKUP_ENABLED!=="true" || process.env.JIC_PICKUP_EDGE_LIMITED!=="true" || process.env.JIC_PICKUP_TRACKING_ENABLED!=="true") return fail(503);
  if(request.headers.has("origin") || request.headers.has("cookie"))return fail(403);
  const authorization=request.headers.get("authorization")??"";
  if(authorization.length>8192 || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(authorization))return fail(401);
  if(request.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return fail(415);
  const size=Number(request.headers.get("content-length"));
  if(!Number.isInteger(size)||size<2||size>65536)return fail(413);
  try {
    const body=await request.arrayBuffer();
    if(body.byteLength!==size)return fail(400);
    const response=await fetch("https://erp.janushanicecream.lk/api/public/orders/create.php",{
      method:"POST",body,headers:{Authorization:authorization,"X-JIC-Channel":"android","Content-Type":"application/json"},
      redirect:"error",cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      // A generic 409 might indicate an existing order. Pass through only
      // definitive, structured refusals. Never expose ERP diagnostics.
      if (response.status===409 || response.status===422) {
        const reply=await readBoundedJson(response,4096).catch(()=>null);
        const code=response.status===409 ? "stock_changed" : "price_changed";
        if (reply && typeof reply==="object" && "status" in reply && reply.status==="error" &&
            "code" in reply && reply.code===code) {
          return Response.json({status:"error",code},{status:response.status,headers});
        }
      }
      return fail([401,403,409,422,429].includes(response.status)?response.status:502);
    }
    if (![200,201].includes(response.status)) return fail(502);
    const data=await readBoundedJson(response,16384);
    if (!data || typeof data!=="object" || !("status" in data) || data.status!=="success" ||
        !("order" in data) || !data.order || typeof data.order!=="object") return fail(502);
    const {orderNumber,status,currency,totalMinor,expiresAt}=data.order as Record<string,unknown>;
    if(typeof orderNumber!=="string" || !/^JIC-ON-[0-9]{12}-[0-9]{4}$/.test(orderNumber)
       ||currency!=="LKR"||typeof totalMinor!=="number"||!Number.isSafeInteger(totalMinor)||totalMinor<=0
       ||typeof status!=="string"||!["pending_payment","payment_review","paid","preparing","ready","fulfilled","cancelled","expired","reconciliation_required"].includes(status)
       ||typeof expiresAt!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(expiresAt)
       ||!Number.isFinite(Date.parse(expiresAt)))return fail(502);
    return Response.json({status:"success",order:{orderNumber,status,currency,totalMinor,expiresAt}},
      {status:response.status,headers});
  } catch {return fail(502);}
}
