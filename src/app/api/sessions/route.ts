import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { sessionSchema } from "@/lib/validation";
import { createSession, listSessions } from "@/lib/services/sessions";

export async function GET(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const filter = new URL(request.url).searchParams.get("filter") ?? "all";
    const allowed = ["all", "today", "upcoming", "past"] as const;
    const safe = (allowed as readonly string[]).includes(filter)
      ? (filter as (typeof allowed)[number])
      : "all";
    return ok(await listSessions(user.userId, user.teacherId, safe));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, sessionSchema);
    return ok(await createSession(user.userId, user.teacherId, input), 201);
  });
}
