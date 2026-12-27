// Native Android requests only. Never proxy staff routes or browser cookies.
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
function fail(status:number) {
  return Response.json({status:"unconfirmed"}, {status,headers});
}
export async function POST(request:Request) {
  if(process.env.JIC_PICKUP_ENABLED!=="true" || process.env.JIC_PICKUP_EDGE_LIMITED!=="true") return fail(503);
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
    if(!response.ok)return fail([401,403,409,422,429].includes(response.status)?response.status:502);
    const data=await response.json();
    const order=data?.order;
    if(data?.status!=="success"||!/^JIC-ON-[0-9]{12}-[0-9]{4}$/.test(order?.orderNumber)
       ||order.currency!=="LKR"||!Number.isSafeInteger(order.totalMinor)||order.totalMinor<=0
       ||typeof order.status!=="string"||!/^[a-z_]{1,40}$/.test(order.status))return fail(502);
    const {orderNumber,status,currency,totalMinor,expiresAt}=order;
    return Response.json({status:"success",order:{orderNumber,status,currency,totalMinor,expiresAt}},
      {status:response.status,headers});
  } catch {return fail(502);}
}
