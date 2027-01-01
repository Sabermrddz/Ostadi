import { getUserId } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { reportSchema } from "@/lib/validation";
import { submitReport } from "@/lib/services/community";

export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, reportSchema);
    const reporterId = await getUserId();
    await submitReport(input, reporterId);
    return ok({ reported: true }, 201);
  });
}
