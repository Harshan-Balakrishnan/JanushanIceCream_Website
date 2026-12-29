import {handleTestPickup} from "@/lib/staging-pickup";

export const dynamic="force-dynamic";

export async function POST(request:Request) {
  return handleTestPickup(request);
}
