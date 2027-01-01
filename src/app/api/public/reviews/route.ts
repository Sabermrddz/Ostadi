import { handle, ok, parseBody } from "@/lib/api";
import { reviewSchema } from "@/lib/validation";
import { submitReview } from "@/lib/services/community";

export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, reviewSchema);
    await submitReview(input);
    return ok({ submitted: true }, 201);
  });
}
