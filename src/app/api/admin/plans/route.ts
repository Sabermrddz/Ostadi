import { requireAdmin } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { planChangeSchema } from "@/lib/validation";
import { adminChangePlan, listTeachersForAdmin } from "@/lib/services/community";

export async function GET(request: Request) {
  return handle(async () => {
    const admin = await requireAdmin();
    const q = new URL(request.url).searchParams.get("q");
    return ok(await listTeachersForAdmin(admin.userId, q));
  });
}

/**
 * Manual plan change. Calls applyPlanChange() — the same function the future
 * payment webhook will call with provider = 'chargily'.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = await parseBody(request, planChangeSchema);
    return ok(await adminChangePlan(admin.userId, input));
  });
}
