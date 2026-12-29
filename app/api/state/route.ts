import { provider } from "@/lib/ai";
import { guard } from "@/lib/http";
import { load } from "@/lib/store";

export const dynamic = "force-dynamic";

export const GET = () => guard(async () => Response.json({ inspection: await load(), ai: provider() }));
