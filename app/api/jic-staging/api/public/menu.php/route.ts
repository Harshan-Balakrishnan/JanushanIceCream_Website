// Public website previews never expose the synthetic shop catalogue.
export const dynamic="force-dynamic";
export async function GET(){return Response.json({status:"unavailable"},{status:404,headers:{"Cache-Control":"no-store"}});}
