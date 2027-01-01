import { requireTeacher } from "@/lib/auth";
import { formatDate, getDictionary, type Locale } from "@/lib/i18n";
import { listNotifications } from "@/lib/services/stats";
import Topbar from "@/components/dashboard/Topbar";
import EmptyState from "@/components/ui/EmptyState";
import { IconBell } from "@/components/icons";

const TYPE_KEYS: Record<string, "typeAbsent" | "typeBooking" | "typePayment"> = {
  "student.absent": "typeAbsent",
  "booking.created": "typeBooking",
  "payment.due": "typePayment",
};

export default async function NotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();
  const rows = (await listNotifications(user.userId, user.teacherId)) as any[];

  return (
    <>
      <Topbar
        title={d.notifications.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content stack gap-20">
        <div className="stack gap-4">
          <span className="page-title">{d.notifications.title}</span>
          <span className="meta">{d.notifications.subtitle}</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={<IconBell />} title={d.notifications.empty} />
        ) : (
          <div className="table-wrap table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{d.common.status}</th>
                  <th>{d.common.date}</th>
                  <th>{d.common.name}</th>
                  <th>{d.common.phone}</th>
                  <th>{d.common.status}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const key = TYPE_KEYS[row.event_type];
                  const statusCls =
                    row.status === "sent" ? "badge-success" : row.status === "failed" ? "badge-danger" : "badge-warning";
                  const statusText =
                    row.status === "sent" ? d.notifications.statusSent
                      : row.status === "failed" ? d.notifications.statusFailed
                      : d.notifications.statusQueued;
                  return (
                    <tr key={row.id}>
                      <td><span className="badge badge-primary">{key ? d.notifications[key] : row.event_type}</span></td>
                      <td className="meta">{formatDate(row.created_at, locale, true)}</td>
                      <td className="strong">
                        {row.payload?.student_name ?? row.payload?.guest_name ?? row.payload?.plan ?? "—"}
                      </td>
                      <td className="meta" style={{ direction: "ltr", textAlign: "start" }}>{row.recipient ?? "—"}</td>
                      <td><span className={`badge ${statusCls}`}>{statusText}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
