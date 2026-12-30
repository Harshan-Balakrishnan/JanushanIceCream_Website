import {readBoundedJson} from "./bounded-json.mjs";

const ref=/^JIC-ON-[0-9]{12}-[0-9]{4}$/;
const upstream="https://erp.janushanicecream.lk/api/public/orders/";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
function fail(status:number){return Response.json({status:"unconfirmed"},{status,headers});}
function record(value:unknown):Record<string,unknown>|null{
  return value!==null&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;
}
const stages:Record<string,string[]> = {
  pending_payment:["submitted","expired"], preparing:["accepted","preparing"], ready:["ready"],
  fulfilled:["collected"], paid:["payment_verified"], cancelled:["cancelled"], expired:["expired"],
  payment_review:["payment_review"], reconciliation_required:["reconciliation_required"]
};
function validRating(value:unknown):value is number{return typeof value==="number"&&Number.isInteger(value)&&value>=1&&value<=5;}
export function nativePickupStatus(value:unknown, expected:string){
  const doc=record(value),o=record(doc?.order);
  if(doc?.status!=="success"||!o||o.orderNumber!==expected||!ref.test(expected)||o.currency!=="LKR"||
    typeof o.totalMinor!=="number"||!Number.isSafeInteger(o.totalMinor)||o.totalMinor<1||
    typeof o.status!=="string"||typeof o.pickupStage!=="string"||!Object.hasOwn(stages,o.status)||!stages[o.status].includes(o.pickupStage)||
    typeof o.paymentStatus!=="string"||!["paid","unpaid","review","unknown"].includes(o.paymentStatus)) return null;
  if(o.paymentStatus==="paid"&&!["ready","fulfilled","paid"].includes(o.status))return null;
  const invoice=o.invoiceNo??null;
  if(invoice!==null&&(o.paymentStatus!=="paid"||typeof invoice!=="string"||!/^[A-Za-z0-9-]{1,80}$/.test(invoice)))return null;
  const f=record(o.feedback);
  const feedback=o.pickupStage==="collected"&&o.paymentStatus==="paid"&&invoice!==null&&f&&(f.rating===null||validRating(f.rating))
    ?{rating:f.rating}:undefined;
  return {status:"success",order:{orderNumber:expected,currency:"LKR",totalMinor:o.totalMinor,status:o.status,
    pickupStage:o.pickupStage,paymentStatus:o.paymentStatus,invoiceNo:invoice,...(feedback?{feedback}:{})}};
}
export function nativeFeedbackBody(value:unknown){
  const body=record(value);
  if(!body||Object.keys(body).length!==2||typeof body.orderNumber!=="string"||!ref.test(body.orderNumber)||!validRating(body.rating))return null;
  return {orderNumber:body.orderNumber,rating:body.rating};
}

export function nativePickupHistory(value:unknown){
  const doc=record(value);
  if(doc?.status!=="success"||!Array.isArray(doc.orders)||doc.orders.length>20)return null;
  const orders=[];
  const seen=new Set<string>();
  for(const item of doc.orders){
    const raw=record(item);
    if(typeof raw?.orderNumber!=="string")return null;
    const parsed=nativePickupStatus({status:"success",order:raw},raw.orderNumber);
    if(!parsed||seen.has(raw.orderNumber))return null;
    seen.add(raw.orderNumber);orders.push(parsed.order);
  }
  const next=doc.nextBefore;
  if(next!==null&&(typeof next!=="string"||orders.length!==20||next!==orders[orders.length-1].orderNumber))return null;
  return {status:"success",orders,nextBefore:next};
}
/** Only an explicitly approved production gateway can reach fixed ERP operations. */
export async function nativePickupTransport(request:Request,action:"status"|"feedback"|"history"|"recover"|"abandon"){
  if(process.env.VERCEL_ENV!=="production"||process.env.JIC_PICKUP_ENABLED!=="true"||
     process.env.JIC_PICKUP_EDGE_LIMITED!=="true"||process.env.JIC_PICKUP_TRACKING_ENABLED!=="true")return fail(503);
  if(request.headers.has("origin")||request.headers.has("cookie"))return fail(403);
  const auth=request.headers.get("authorization")??"";
  if(auth.length>8192||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return fail(401);
  const url=new URL(request.url);
  let reference="";
  let historyQuery="";
  let recoveryId="";
  let body:ReturnType<typeof nativeFeedbackBody>=null;
  try{
    if(action==="history"){
      const values=url.searchParams.getAll("before");
      if(request.method!=="GET"||values.length>1||Array.from(url.searchParams.keys()).length!==values.length||(values.length===1&&!ref.test(values[0])))return fail(422);
      if(values.length)historyQuery="?before="+encodeURIComponent(values[0]);
    }else if(action==="recover"){
      const values=url.searchParams.getAll("requestId");
      if(request.method!=="GET"||values.length!==1||Array.from(url.searchParams.keys()).length!==1||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(values[0]))return fail(422);
      recoveryId=values[0];
    }else if(action==="abandon"){
      if(request.method!=="POST"||url.search||request.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return fail(415);
      const input=record(await readBoundedJson(new Response(request.body,{headers:request.headers}),1024));
      if(!input||Object.keys(input).length!==1||typeof input.requestId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(input.requestId))return fail(422);
      recoveryId=input.requestId;
    }else if(action==="status"){
      const values=url.searchParams.getAll("orderNo");
      if(request.method!=="GET"||values.length!==1||Array.from(url.searchParams.keys()).length!==1||!ref.test(values[0]))return fail(422);
      reference=values[0];
    }else{
      if(request.method!=="POST"||url.search||request.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return fail(415);
      body=nativeFeedbackBody(await readBoundedJson(new Response(request.body,{headers:request.headers}),1024));
      if(!body)return fail(422);
      reference=body.orderNumber;
    }
    const response=await fetch(upstream+(action==="history"?"history.php"+historyQuery:action==="recover"?"recover.php?requestId="+encodeURIComponent(recoveryId):action==="abandon"?"abandon.php":action==="status"?"status.php?orderNo="+encodeURIComponent(reference):"feedback.php"),{
      method:action==="feedback"||action==="abandon"?"POST":"GET",body:action==="abandon"?JSON.stringify({requestId:recoveryId}):body?JSON.stringify(body):undefined,
      headers:{Authorization:auth,"X-JIC-Channel":"android","Content-Type":"application/json"},
      redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(12000)
    });
    if(!response.ok)return fail([401,403,404,409,422,429,503].includes(response.status)?response.status:502);
    if(response.status!==200)return fail(502);
    const value=await readBoundedJson(response,16384);
    if(action==="history"){
      const clean=nativePickupHistory(value);
      return clean?Response.json(clean,{headers}):fail(502);
    }
    if(action==="abandon"&&record(value)?.status==="abandoned"){
      return record(value)?.requestId===recoveryId?Response.json({status:"abandoned",requestId:recoveryId},{headers}):fail(502);
    }
    if(action==="status"||action==="recover"||action==="abandon"){
      const recovered=record(record(value)?.order)?.orderNumber;
      const expected=(action==="recover"||action==="abandon")&&typeof recovered==="string"?recovered:reference;
      const clean=nativePickupStatus(value,expected);
      return clean?Response.json(clean,{headers}):fail(502);
    }
    const result=record(value);
    if(result?.status!=="success"||result.orderNumber!==reference||!validRating(result.rating))return fail(502);
    return Response.json({status:"success",orderNumber:reference,rating:result.rating},{headers});
  }catch{return fail(502);}
}
