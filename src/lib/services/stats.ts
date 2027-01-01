import { asUser } from "@/lib/db";

export interface DashboardStats {
  active_students: number;
  total_students: number;
  month_revenue: number;
  month_expected: number;
  overdue_count: number;
  overdue_amount: number;
  today_sessions: number;
  pending_bookings: number;
  avg_rating: string | null;
  reviews_count: number;
}

/**
 * One call, one SQL aggregation (public.teacher_dashboard_stats). Nothing is
 * summed in JavaScript, and the function is SECURITY INVOKER so RLS still
 * scopes every sub-query to the signed-in teacher.
 */
export async function getDashboardStats(userId: string, teacherId: string): Promise<DashboardStats> {
  const row = await asUser(userId, (db) =>
    db.one<{ stats: DashboardStats }>("select public.teacher_dashboard_stats($1) as stats", [
      teacherId,
    ]),
  );
  const s = row!.stats;
  return {
    ...s,
    active_students: Number(s.active_students),
    total_students: Number(s.total_students),
    month_revenue: Number(s.month_revenue),
    month_expected: Number(s.month_expected),
    overdue_count: Number(s.overdue_count),
    overdue_amount: Number(s.overdue_amount),
    today_sessions: Number(s.today_sessions),
    pending_bookings: Number(s.pending_bookings),
    reviews_count: Number(s.reviews_count),
  };
}

export async function getRevenueSeries(userId: string, teacherId: string, months = 6) {
  return asUser(userId, (db) =>
    db.query<{ month: string; paid: number; expected: number }>(
      "select month, paid, expected from public.teacher_revenue_series($1, $2)",
      [teacherId, months],
    ),
  );
}

export async function listNotifications(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.query(
      `select * from public.notifications
        where teacher_id = $1 order by created_at desc limit 100`,
      [teacherId],
    ),
  );
}

export async function markNotificationSent(userId: string, id: string) {
  return asUser(userId, (db) =>
    db.one("update public.notifications set status = 'sent', sent_at = now() where id = $1 returning *", [id]),
  );
}
