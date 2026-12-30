// Public website is contact-only. Synthetic checkout is not exposed on deployed website previews.
export const dynamic="force-dynamic";
export async function POST(){return Response.json({status:"unavailable"},{status:404,headers:{"Cache-Control":"no-store"}});}
