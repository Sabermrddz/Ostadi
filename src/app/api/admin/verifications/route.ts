import { requireAdmin } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { verificationDecisionSchema } from "@/lib/validation";
import { decideVerification, listPendingVerifications } from "@/lib/services/community";

export async function GET() {
  return handle(async () => {
    const admin = await requireAdmin();
    return ok(await listPendingVerifications(admin.userId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const admin = await requireAdmin();
    const input = await parseBody(request, verificationDecisionSchema);
    return ok(await decideVerification(admin.userId, input.teacher_id, input.decision, input.note));
  });
}
