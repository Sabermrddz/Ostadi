import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { offerSchema } from "@/lib/validation";
import { createOffer, listOffers } from "@/lib/services/offers";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    return ok(await listOffers(user.userId, user.teacherId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, offerSchema);
    return ok(await createOffer(user.userId, user.teacherId, input), 201);
  });
}
