import { requireTeacher } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { getDashboardStats, getRevenueSeries } from "@/lib/services/stats";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    const [stats, series] = await Promise.all([
      getDashboardStats(user.userId, user.teacherId),
      getRevenueSeries(user.userId, user.teacherId, 6),
    ]);
    return ok({ stats, series });
  });
}
