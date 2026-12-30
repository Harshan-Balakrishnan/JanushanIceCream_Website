import {nativePickupTransport} from "@/lib/native-pickup";
export const dynamic="force-dynamic";
export async function GET(request:Request){return nativePickupTransport(request,"recover");}
