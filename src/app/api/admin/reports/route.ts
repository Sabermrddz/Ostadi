import { requireAdmin } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { reportDecisionSchema } from "@/lib/validation";
import { decideReport, listReports } from "@/lib/services/community";

export async function GET() {
  return handle(async () => {
    const admin = await requireAdmin();
    return ok(await listReports(admin.userId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = await parseBody(request, reportDecisionSchema);
    return ok(await decideReport(admin.userId, input.report_id, input.status, input.note));
  });
}
