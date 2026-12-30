import {nativePickupTransport} from "@/lib/native-pickup";
export const dynamic="force-dynamic";
export async function POST(request:Request){return nativePickupTransport(request,"feedback");}
