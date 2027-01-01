import { handle, ok, parseBody } from "@/lib/api";
import { bookingSchema } from "@/lib/validation";
import { createTrialBooking } from "@/lib/services/sessions";

/** Trial booking from the marketplace. Inserted as `anon`; RLS decides. */
export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, bookingSchema);
    await createTrialBooking(input);
    return ok({ booked: true }, 201);
  });
}
