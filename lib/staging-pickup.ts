import {readBoundedJson} from "./bounded-json.mjs";

// A test customer may order the one ERP-designated item. No browser-supplied name, address or phone.
const reference = /^JIC-ON-\d{12}-\d{4}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function parseTestPickup(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string,unknown>;
  if (Object.keys(body).length!==4 ||
      typeof body.requestId!=="string" || !uuid.test(body.requestId) ||
      typeof body.productId!=="string" || !/^erp-[1-9]\d{0,9}$/.test(body.productId) ||
      typeof body.quantity!=="number" || !Number.isSafeInteger(body.quantity) || body.quantity<1 || body.quantity>10 ||
      typeof body.totalMinor!=="number" || !Number.isSafeInteger(body.totalMinor) || body.totalMinor<1 || body.totalMinor>99999999999) return null;
  return {
    requestId:body.requestId, expectedTotalMinor:body.totalMinor, locationId:"nelukkulam-staging",
    customerName:"STAGING TEST - do not fulfil", customerPhone:"0000000000", customerNote:"Website test",
    items:[{productId:body.productId,quantity:body.quantity}]
  };
}

export function statusReference(value:unknown) {
  if (!value || typeof value!=="object" || Object.keys(value).length!==1) return null;
  const id = (value as Record<string,unknown>).orderNumber;
  return typeof id==="string" && reference.test(id) ? id : null;
}

export function parseFeedback(value:unknown) {
  if (!value || typeof value!=="object" || Array.isArray(value) || Object.keys(value).length!==2) return null;
  const body=value as Record<string,unknown>;
  if (typeof body.orderNumber!=="string" || !reference.test(body.orderNumber) || typeof body.rating!=="number" ||
      !Number.isInteger(body.rating) || body.rating<1 || body.rating>5) return null;
  return {orderNumber:body.orderNumber,rating:body.rating};
}

export function testReceipt(value:unknown, amount?:number, expected?:string) {
  if (!value || typeof value!=="object") return null;
  const reply = value as Record<string,unknown>;
  if (reply.status!=="success" || !reply.order || typeof reply.order!=="object") return null;
  const o = reply.order as Record<string,unknown>;
  if (typeof o.orderNumber!=="string" || !reference.test(o.orderNumber) ||
      (expected!==undefined && expected!==o.orderNumber) ||
      o.currency!=="LKR" || typeof o.totalMinor!=="number" || !Number.isSafeInteger(o.totalMinor) ||
      o.totalMinor<1 || o.totalMinor>99999999999 || (amount!==undefined && amount!==o.totalMinor)) return null;
  const stages = new Map([
    ["pending_payment",["submitted","expired"]],["preparing",["preparing","accepted"]],
    ["ready",["ready"]],["fulfilled",["collected"]],["paid",["payment_verified"]],
    ["cancelled",["cancelled"]],["expired",["expired"]],["payment_review",["payment_review"]],
    ["reconciliation_required",["reconciliation_required"]]
  ]);
  const allowed = typeof o.status==="string" ? stages.get(o.status) : null;
  const stage = o.pickupStage ?? allowed?.[0];
  const payment = o.paymentStatus ?? "unknown";
  if (!allowed || typeof stage!=="string" || !allowed.includes(stage) ||
      typeof payment!=="string" || !["unknown","paid","unpaid","review"].includes(payment) ||
      (payment==="paid" && !["ready","collected","payment_verified"].includes(stage))) return null;
  const invoice = o.invoiceNo ?? null;
  if (invoice!==null && (payment!=="paid" || typeof invoice!=="string" || !/^[A-Za-z0-9-]{1,80}$/.test(invoice))) return null;
  const feedback=o.feedback && typeof o.feedback==="object" ? o.feedback as Record<string,unknown> : null;
  const rating=feedback?.rating;
  const available=stage==="collected" && payment==="paid" && invoice!==null && feedback!==null &&
    (rating===null || typeof rating==="number" && Number.isInteger(rating) && rating>=1 && rating<=5);
  return {orderNumber:o.orderNumber,totalMinor:o.totalMinor,stage,payment,invoice,...(available?{feedback:{rating:rating as number|null}}:{})};
}

const root="https://jic-erp-pro.ethiodeploy.app/api/public/orders/";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
function fail(status:number, code="unconfirmed") {
  return Response.json({code},{headers,status});
}

// A separate preview route keeps the native Android proxy and public website closed.
export async function handleTestPickup(request:Request) {
  if(process.env.VERCEL_ENV!=="preview" || !["codex/pickup-and-control-room","codex/erp-campaign-and-builder"].includes(process.env.VERCEL_GIT_COMMIT_REF??"") ||
      process.env.JIC_WEB_PICKUP_TEST!=="true" || !process.env.NEXT_PUBLIC_JIC_TEST_FIREBASE_API_KEY) return fail(404);
  const url=new URL(request.url);
  if(url.protocol!=="https:" || request.headers.get("origin")!==url.origin || url.search ||
      request.headers.get("sec-fetch-site")!=="same-origin") return fail(403);
  const auth=request.headers.get("authorization")??"";
  if(auth.length>8192 || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return fail(401);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return fail(415);
  try {
    const body=await readBoundedJson(new Response(request.body,{headers:request.headers}),1024);
    const order=parseTestPickup(body), lookup=statusReference(body), feedback=parseFeedback(body);
    if(!order && !lookup && !feedback)return fail(422);
    const response=await fetch(root+(lookup?"status.php?orderNo="+encodeURIComponent(lookup):feedback?"feedback.php":"create.php"),{
      method:lookup?"GET":"POST",body:lookup?undefined:JSON.stringify(feedback??order),
      headers:{"X-JIC-Channel":"website",Authorization:auth,"Content-Type":"application/json"},
      redirect:"error",cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(12000)
    });
    if([401,403,429].includes(response.status))return fail(response.status);
    const doc=await readBoundedJson(response,16384);
    if(!response.ok) {
      const code=(doc as {code?:unknown})?.code;
      if(!lookup && typeof code==="string" && ((response.status===409 && code==="stock_changed") ||
          (response.status===422 && code==="price_changed")))return fail(response.status,code);
      return fail(503);
    }
    if(feedback){
      const result=doc as Record<string,unknown>;
      if(result?.status!=="success" || result.orderNumber!==feedback.orderNumber ||
          typeof result.rating!=="number" || !Number.isInteger(result.rating) || result.rating<1 || result.rating>5)return fail(503);
      return Response.json({orderNumber:feedback.orderNumber,rating:result.rating},{headers});
    }
    const clean=testReceipt(doc,order?.expectedTotalMinor,lookup??undefined);
    if(!clean)return fail(503);
    return Response.json(clean,{headers});
  }catch{return fail(503);}
}
