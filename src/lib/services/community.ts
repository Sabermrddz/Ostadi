import { asAnon, asService, asUser, dbErrorCode } from "@/lib/db";
import type { z } from "zod";
import type { planChangeSchema, reportSchema, reviewSchema } from "@/lib/validation";
import { ServiceError } from "./students";
import { getSessionForReview } from "./sessions";
import { PLAN_PRICES_DZD, getPaymentGateway } from "@/lib/payments/gateway";

// ---------------------------------------------------------------- reviews ---
/**
 * A review requires the one-time `review_token` handed to the guardian AND a
 * completed session. The token is checked here; "completed" and "only once"
 * are enforced by trg_review_guard + a unique index, so they hold even against
 * a direct database call.
 */
export async function submitReview(input: z.infer<typeof reviewSchema>) {
  const session = await getSessionForReview(input.session_id, input.review_token);
  if (!session) throw new ServiceError("REVIEW_INVALID_TOKEN");
  if (session.already) throw new ServiceError("REVIEW_ALREADY_EXISTS");
  if (session.status !== "completed") throw new ServiceError("REVIEW_SESSION_NOT_COMPLETED");

  try {
    return await asAnon((db) =>
      db.query(
        `insert into public.reviews (session_id, rating, comment, author_name)
         values ($1,$2,$3,$4)`,
        [input.session_id, input.rating, input.comment, input.author_name],
      ),
    );
  } catch (err) {
    const code = dbErrorCode(err);
    if (code === "DUPLICATE") throw new ServiceError("REVIEW_ALREADY_EXISTS");
    if (code === "REVIEW_SESSION_NOT_COMPLETED") throw new ServiceError("REVIEW_SESSION_NOT_COMPLETED");
    throw new ServiceError("REVIEW_FAILED");
  }
}

// ---------------------------------------------------------------- reports ---
export async function submitReport(input: z.infer<typeof reportSchema>, reporterId: string | null) {
  return asAnon((db) =>
    db.query(
      `insert into public.reports
         (reporter_type, reporter_id, reporter_contact, target_teacher_id, reason)
       values ($1,$2,$3,$4,$5)`,
      [input.reporter_type, reporterId, input.reporter_contact, input.target_teacher_id, input.reason],
    ),
  );
}

// ---------------------------------------------------------- subscriptions ---
export interface Subscription {
  id: string;
  teacher_id: string;
  plan: "free" | "basic" | "pro";
  status: "active" | "expired" | "cancelled";
  starts_at: string;
  ends_at: string | null;
}

export async function getSubscription(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.one<Subscription>("select * from public.subscriptions where teacher_id = $1", [teacherId]),
  );
}

export async function getSubscriptionHistory(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.query(
      `select e.* from public.subscription_events e
         join public.subscriptions s on s.id = e.subscription_id
        where s.teacher_id = $1
        order by e.created_at desc limit 50`,
      [teacherId],
    ),
  );
}

/**
 * THE single entry point for changing a plan.
 *
 * Today it is called by the admin panel (provider = 'manual'). When the
 * Algerian payment gateway goes live, the webhook route calls this exact
 * function with provider = 'chargily' and the provider reference — no other
 * code needs to change. See src/lib/payments/gateway.ts.
 */
export async function applyPlanChange(input: {
  teacherId: string;
  plan: "free" | "basic" | "pro";
  months?: number;
  reason?: string | null;
  provider?: string;
  providerRef?: string | null;
  actorUserId?: string | null;
}) {
  const months = input.months ?? 12;
  return asService(async (db) => {
    const current = await db.one<Subscription>(
      "select * from public.subscriptions where teacher_id = $1",
      [input.teacherId],
    );
    if (!current) throw new ServiceError("SUBSCRIPTION_NOT_FOUND");

    const updated = await db.one<Subscription>(
      `update public.subscriptions
          set plan = $2::plan_tier,
              status = 'active',
              starts_at = now(),
              ends_at = case when $2::plan_tier = 'free'
                             then null
                             else now() + ($3::int || ' months')::interval end
        where teacher_id = $1
        returning *`,
      [input.teacherId, input.plan, months],
    );

    await db.query(
      `insert into public.subscription_events
         (subscription_id, from_plan, to_plan, reason, provider, provider_ref, actor_user_id)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [
        current.id,
        current.plan,
        input.plan,
        input.reason ?? null,
        input.provider ?? "manual",
        input.providerRef ?? null,
        input.actorUserId ?? null,
      ],
    );
    return updated;
  });
}

/** Teacher-initiated upgrade request. With PAYMENT_PROVIDER=manual it only queues a task. */
export async function requestUpgrade(
  userId: string,
  teacherId: string,
  plan: "basic" | "pro",
  origin: string,
) {
  const sub = await getSubscription(userId, teacherId);
  if (!sub) throw new ServiceError("SUBSCRIPTION_NOT_FOUND");

  const gateway = getPaymentGateway();
  const teacher = await asUser(userId, (db) =>
    db.one<{ full_name: string; phone: string | null }>(
      "select full_name, phone from public.teachers where id = $1",
      [teacherId],
    ),
  );

  const checkout = await gateway.createCheckout({
    teacherId,
    subscriptionId: sub.id,
    plan,
    amountDzd: PLAN_PRICES_DZD[plan],
    successUrl: `${origin}/dashboard/subscription?status=success`,
    failureUrl: `${origin}/dashboard/subscription?status=failed`,
    customer: { name: teacher?.full_name ?? "", email: "", phone: teacher?.phone ?? null },
  });

  // Manual mode: record the intent so an admin sees it in the queue.
  await asService((db) =>
    db.query(
      `insert into public.notifications (teacher_id, channel, event_type, payload)
       values ($1, 'in_app', 'subscription.upgrade_requested', $2)`,
      [teacherId, JSON.stringify({ plan, provider: gateway.id, ref: checkout.providerRef })],
    ),
  );

  return checkout;
}

// ------------------------------------------------------------------ admin ---
export async function listPendingVerifications(userId: string) {
  // NOTE: no join on auth.users here — the cloud auth schema is unreadable
  // via SQL. Emails are enriched through the auth provider instead.
  const { getAuthProvider } = await import("@/lib/auth");
  const rows = await asUser(userId, (db) =>
    db.query(
      `select t.id, t.user_id, t.full_name, t.wilaya, t.subjects, t.levels, t.price_per_session,
              t.verification_status, t.verification_document_url, t.created_at
         from public.teachers t
        order by (t.verification_status = 'pending') desc, t.created_at desc
        limit 200`,
    ),
  );
  const provider = getAuthProvider();
  return Promise.all(
    rows.map(async (t: any) => ({
      ...t,
      email: (await provider.getUserById(t.user_id).catch(() => null))?.email ?? null,
    })),
  );
}

export async function decideVerification(
  userId: string,
  teacherId: string,
  decision: "verified" | "rejected" | "pending",
  note: string | null,
) {
  return asUser(userId, (db) =>
    db.one(
      `update public.teachers
          set verification_status = $2::verification_st,
              verification_note = $3,
              is_public = case when $2::verification_st = 'verified'
                               then is_public else false end
        where id = $1
        returning id, verification_status`,
      [teacherId, decision, note],
    ),
  );
}

export async function listReports(userId: string) {
  return asUser(userId, (db) =>
    db.query(
      `select r.*, t.full_name as teacher_name
         from public.reports r
         join public.teachers t on t.id = r.target_teacher_id
        order by (r.status = 'open') desc, r.created_at desc
        limit 200`,
    ),
  );
}

export async function decideReport(
  userId: string,
  reportId: string,
  status: "open" | "reviewed" | "closed",
  note: string | null,
) {
  return asUser(userId, (db) =>
    db.one(
      "update public.reports set status = $2::report_status, handled_note = $3 where id = $1 returning id, status",
      [reportId, status, note],
    ),
  );
}

export async function listTeachersForAdmin(userId: string, q: string | null) {
  return asUser(userId, (db) =>
    db.query(
      `select t.id, t.full_name, t.wilaya, t.verification_status, t.is_public,
              s.plan, s.status as sub_status, s.ends_at,
              (select count(*) from public.students st where st.teacher_id = t.id)::int as students
         from public.teachers t
         left join public.subscriptions s on s.teacher_id = t.id
        where ($1::text is null or t.full_name ilike '%' || $1 || '%')
        order by t.created_at desc
        limit 100`,
      [q],
    ),
  );
}

export async function adminChangePlan(
  actorUserId: string,
  input: z.infer<typeof planChangeSchema>,
) {
  return applyPlanChange({
    teacherId: input.teacher_id,
    plan: input.plan,
    months: input.months,
    reason: input.reason,
    provider: "manual",
    actorUserId,
  });
}
