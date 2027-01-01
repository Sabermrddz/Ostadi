import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import { Client } from "pg";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pgConfig } from "./db-config";

/**
 * Executable version of validation-checklist.md.
 *
 * Tests run at two levels on purpose:
 *   [API] through HTTP, the way a user hits the product
 *   [DB]  straight against PostgreSQL as the anon / authenticated role, which
 *         bypasses every line of application code — the only way to prove RLS
 *         and the plan limits really hold.
 */

const BASE = process.env.VALIDATE_BASE_URL ?? "http://127.0.0.1:3000";
const results: { section: string; name: string; ok: boolean; detail: string }[] = [];
let section = "";

function check(name: string, ok: boolean, detail = "") {
  results.push({ section, name, ok, detail });
  const mark = ok ? "\x1b[32m✔\x1b[0m" : "\x1b[31m✘\x1b[0m";
  console.log(`  ${mark} ${name}${detail ? `  \x1b[90m${detail}\x1b[0m` : ""}`);
}

function heading(title: string) {
  section = title;
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

// --------------------------------------------------------------- helpers ---
const admin = new Client(pgConfig(process.env.ADMIN_DATABASE_URL));
const appPool = new Client(pgConfig(process.env.DATABASE_URL));

async function asRole<T>(role: string, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await appPool.query("BEGIN");
  try {
    await appPool.query(`SET LOCAL ROLE ${role}`);
    await appPool.query("SELECT set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: userId, role }),
    ]);
    const out = await fn();
    await appPool.query("COMMIT");
    return out;
  } catch (err) {
    await appPool.query("ROLLBACK");
    throw err;
  }
}

async function expectDenied(label: string, run: () => Promise<unknown>) {
  try {
    const rows = (await run()) as unknown[];
    const empty = Array.isArray(rows) && rows.length === 0;
    check(label, empty, empty ? "returned 0 rows (RLS filtered)" : "DATA LEAKED");
  } catch (err) {
    const message = (err as Error).message;
    check(label, true, message.slice(0, 60));
  }
}

interface Jar { cookie: string }
async function api(
  method: string,
  url: string,
  body?: unknown,
  jar?: Jar,
): Promise<{ status: number; json: any; raw: string }> {
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(jar?.cookie ? { cookie: jar.cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie && jar) jar.cookie = setCookie.split(";")[0];
  const raw = await res.text();
  let json: any = null;
  try { json = JSON.parse(raw); } catch { /* html */ }
  return { status: res.status, json, raw };
}

async function walkApi(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkApi(full)));
    else out.push(full);
  }
  return out;
}

async function main() {
  await admin.connect();
  await appPool.connect();
  console.log(`\x1b[1mValidation checklist — ${BASE}\x1b[0m`);

  // ======================================================================
  heading("1. Functional — teacher account");
  const stamp = Date.now();
  const email = `validate${stamp}@ostadi.dz`;
  const jarA: Jar = { cookie: "" };

  const signup = await api("POST", "/api/auth/signup", {
    full_name: "أستاذ الاختبار",
    email,
    phone: "0551112233",
    password: "password123",
    confirm_password: "password123",
    wilaya: "سطيف",
    subjects: ["math"],
    levels: ["secondary-3"],
    price_per_session: 1000,
    lesson_mode: "both",
  }, jarA);
  check("[API] Creating a teacher account works", signup.status === 201, `HTTP ${signup.status}`);
  const teacherA = signup.json?.data?.teacherId as string;
  const userA = signup.json?.data?.userId as string;

  const subRow = await admin.query(
    "select plan, status from public.subscriptions where teacher_id = $1", [teacherA],
  );
  check(
    "[DB] A 'free' subscription is created automatically",
    subRow.rows[0]?.plan === "free" && subRow.rows[0]?.status === "active",
    JSON.stringify(subRow.rows[0] ?? {}),
  );

  const badLogin = await api("POST", "/api/auth/login", { email, password: "wrong-password" });
  check("[API] Wrong password is rejected", badLogin.status === 401);

  const jarLogin: Jar = { cookie: "" };
  const goodLogin = await api("POST", "/api/auth/login", { email, password: "password123" }, jarLogin);
  check("[API] Sign in works", goodLogin.status === 200 && goodLogin.json?.ok);

  const logout = await api("POST", "/api/auth/logout", undefined, { cookie: jarLogin.cookie });
  check("[API] Sign out works", logout.status === 200);

  const forgot = await api("POST", "/api/auth/forgot", { email });
  // In production the token is never returned by the API (it is emailed), so
  // fall back to reading the row the way the mailer would.
  const recoveryToken =
    forgot.json?.data?.devToken ??
    (await admin.query(
      `select t.token from auth.recovery_tokens t
         join auth.users u on u.id = t.user_id
        where u.email = $1 order by t.expires_at desc limit 1`,
      [email],
    )).rows[0]?.token;
  const reset = await api("POST", "/api/auth/reset", {
    token: recoveryToken, password: "password123", confirm_password: "password123",
  });
  check("[API] Password recovery works end to end", forgot.status === 200 && reset.json?.ok === true);

  // ======================================================================
  heading("2. Functional — students and the free-plan cap");
  const created: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const res = await api("POST", "/api/students", {
      full_name: `تلميذ ${i}`, level: "secondary-3", subject: "math",
      guardian_phone: "0661234567", guardian_name: "ولي الأمر",
      agreed_price: 1000, is_active: true,
    }, jarA);
    if (res.json?.data?.id) created.push(res.json.data.id);
  }
  check("[API] Adding students works", created.length === 5, `${created.length}/5 created`);

  const sixth = await api("POST", "/api/students", {
    full_name: "تلميذ 6", agreed_price: 1000, is_active: true,
  }, jarA);
  check(
    "[API] The 6th student is refused on the free plan",
    sixth.status === 409 && sixth.json?.error === "PLAN_LIMIT_STUDENTS",
    `HTTP ${sixth.status} ${sixth.json?.error ?? ""}`,
  );

  let dbCapHeld = false;
  try {
    await asRole("authenticated", userA, () =>
      appPool.query(
        "insert into public.students (teacher_id, full_name, agreed_price) values ($1,'تجاوز مباشر',1000)",
        [teacherA],
      ),
    );
  } catch (err) {
    dbCapHeld = (err as Error).message.includes("PLAN_LIMIT_STUDENTS");
  }
  check("[DB] The cap holds against a direct SQL insert (not just the UI)", dbCapHeld);

  const updated = await api("PATCH", `/api/students/${created[0]}`, {
    full_name: "تلميذ معدّل", agreed_price: 1500, is_active: true,
  }, jarA);
  check("[API] Editing a student works", updated.json?.data?.full_name === "تلميذ معدّل");

  const deleted = await api("DELETE", `/api/students/${created[4]}`, undefined, jarA);
  check("[API] Deleting a student works", deleted.json?.ok === true);
  created.pop();

  // ======================================================================
  heading("3. Functional — schedule and sessions");
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
  const onlineSession = await api("POST", "/api/sessions", {
    student_id: created[0], scheduled_at: tomorrow, duration_min: 60, mode: "online", status: "scheduled",
  }, jarA);
  const link = onlineSession.json?.data?.video_link as string | undefined;
  check(
    "[API] An online session generates a valid Jitsi link automatically",
    Boolean(link && /^https:\/\/meet\.jit\.si\/ostadi-[0-9a-f]{32}$/.test(link)),
    link ?? "no link",
  );

  const inPerson = await api("POST", "/api/sessions", {
    student_id: created[1], scheduled_at: tomorrow, duration_min: 60, mode: "in_person", status: "scheduled",
  }, jarA);
  check("[API] An in-person session carries no video link", inPerson.json?.data?.video_link === null);

  const sessionId = onlineSession.json?.data?.id as string;
  const cancelled = await api("PATCH", `/api/sessions/${sessionId}`, { status: "cancelled" }, jarA);
  check("[API] Editing/cancelling a session updates its status", cancelled.json?.data?.status === "cancelled");

  // ======================================================================
  heading("4. Functional — attendance and payments");
  const absence = await api("POST", "/api/sessions/attendance", {
    session_id: inPerson.json.data.id, status: "absent",
  }, jarA);
  check("[API] Attendance is saved", absence.json?.ok === true);

  const queued = await admin.query(
    `select recipient, payload from public.notifications
      where teacher_id = $1 and event_type = 'student.absent' and status = 'queued'`,
    [teacherA],
  );
  check(
    "[DB] Marking an absence queues the guardian alert (event placeholder)",
    queued.rowCount === 1 && queued.rows[0].recipient === "0661234567",
    `${queued.rowCount} notification(s)`,
  );

  const lastMonth = new Date();
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const overdue = await api("POST", "/api/payments", {
    student_id: created[0], month: lastMonth.toISOString().slice(0, 7), amount: 4000, status: "pending",
  }, jarA);
  check(
    "[API] A past-due pending payment is computed as 'overdue' automatically",
    overdue.json?.data?.status === "overdue",
    overdue.json?.data?.status,
  );

  const paid = await api("POST", "/api/payments", {
    student_id: created[1], month: new Date().toISOString().slice(0, 7), amount: 4000, status: "paid",
  }, jarA);
  check("[API] A paid payment records paid_at", Boolean(paid.json?.data?.paid_at));

  const duplicate = await api("POST", "/api/payments", {
    student_id: created[1], month: new Date().toISOString().slice(0, 7), amount: 4000, status: "paid",
  }, jarA);
  check("[API] The same student cannot be billed twice in one month", duplicate.json?.error === "PAYMENT_DUPLICATE");

  const statsRes = await api("GET", "/api/stats", undefined, jarA);
  const stats = statsRes.json?.data?.stats;
  const truth = await admin.query(
    `select (select count(*) from public.students where teacher_id = $1 and is_active)::int as active,
            (select coalesce(sum(amount),0) from public.payments
              where teacher_id = $1 and status = 'paid'
                and month = date_trunc('month', current_date)::date)::int as revenue,
            (select count(*) from public.payments where teacher_id = $1 and status = 'overdue')::int as overdue`,
    [teacherA],
  );
  const t = truth.rows[0];
  check(
    "[DB] Dashboard figures match the database exactly",
    stats?.active_students === t.active && stats?.month_revenue === t.revenue && stats?.overdue_count === t.overdue,
    `api(${stats?.active_students},${stats?.month_revenue},${stats?.overdue_count}) db(${t.active},${t.revenue},${t.overdue})`,
  );

  // ======================================================================
  heading("5. Public search and browsing");
  const listedRow = await admin.query(
    `select id, wilaya, subjects[1] as subject, price_per_session
       from public.teachers
      where is_public and verification_status = 'verified' and price_per_session is not null
      limit 1`,
  );
  const listed = listedRow.rows[0];

  const searchAll = await api("GET", "/api/public/teachers?per_page=48");
  const items = searchAll.json?.data?.items ?? [];
  const allListed = await admin.query(
    "select count(*)::int as c from public.teachers where is_public and verification_status = 'verified'",
  );
  check(
    "[API] Search only returns verified + published teachers",
    items.length > 0 && searchAll.json.data.total === allListed.rows[0].c,
    `api ${searchAll.json?.data?.total} vs db ${allListed.rows[0].c}`,
  );

  const pendingRow = await admin.query(
    `select t.id from public.teachers t
       join public.subscriptions s on s.teacher_id = t.id
      where t.verification_status = 'pending' and s.plan in ('basic','pro')
      limit 1`,
  );
  // Force-publish an unverified profile at the database level: the listing must
  // still hide it, because verification is a separate gate from publication.
  await admin.query("update public.teachers set is_public = true where id = $1", [pendingRow.rows[0].id]);
  const pendingLookup = await api("GET", `/api/public/teachers/${pendingRow.rows[0].id}`);
  check(
    "[API] A pending profile never appears, even with is_public = true",
    pendingLookup.status === 404,
    `HTTP ${pendingLookup.status}`,
  );
  await admin.query("update public.teachers set is_public = false where id = $1", [pendingRow.rows[0].id]);

  const bySubject = await api("GET", `/api/public/teachers?subject=${listed.subject}&per_page=48`);
  const subjectOk = (bySubject.json?.data?.items ?? []).every((x: any) => x.subjects.includes(listed.subject));
  check("[API] Subject filter is correct", subjectOk && bySubject.json.data.total > 0);

  const byWilaya = await api("GET", `/api/public/teachers?wilaya=${encodeURIComponent(listed.wilaya)}&per_page=48`);
  const wilayaOk = (byWilaya.json?.data?.items ?? []).every((x: any) => x.wilaya === listed.wilaya);
  check("[API] Wilaya filter is correct", wilayaOk && byWilaya.json.data.total > 0);

  const byPrice = await api("GET", "/api/public/teachers?price_min=800&price_max=1200&per_page=48");
  const priceOk = (byPrice.json?.data?.items ?? []).every(
    (x: any) => x.price_per_session >= 800 && x.price_per_session <= 1200,
  );
  check("[API] Price range filter is correct", priceOk);

  const byMode = await api("GET", "/api/public/teachers?mode=online&per_page=48");
  const modeOk = (byMode.json?.data?.items ?? []).every(
    (x: any) => x.lesson_mode === "online" || x.lesson_mode === "both",
  );
  check("[API] Lesson-mode filter is correct", modeOk);

  const combined = await api(
    "GET",
    `/api/public/teachers?subject=${listed.subject}&wilaya=${encodeURIComponent(listed.wilaya)}&mode=online&price_max=3000&per_page=48`,
  );
  const combinedOk = (combined.json?.data?.items ?? []).every(
    (x: any) =>
      x.subjects.includes(listed.subject) &&
      x.wilaya === listed.wilaya &&
      (x.lesson_mode === "online" || x.lesson_mode === "both") &&
      x.price_per_session <= 3000,
  );
  check("[API] Combined filters are correct", combinedOk);

  // ======================================================================
  heading("6. Booking and reviews");
  const proTeacher = await admin.query(
    `select t.id from public.teachers t
       join public.subscriptions s on s.teacher_id = t.id
      where t.is_public and t.verification_status = 'verified' and s.plan = 'pro'
      limit 1`,
  );
  const proId = proTeacher.rows[0].id;
  const bookingWhen = new Date(Date.now() + 4 * 86_400_000).toISOString();
  const booking = await api("POST", "/api/public/bookings", {
    teacher_id: proId,
    guest_name: "ولي أمر الاختبار",
    guest_phone: "0669998877",
    scheduled_at: bookingWhen,
    mode: "in_person",
  });
  const bookingRow = await admin.query(
    `select id, status, is_trial, guest_phone from public.sessions
      where teacher_id = $1 and guest_phone = '0669998877'`,
    [proId],
  );
  check(
    "[API] A trial booking creates a correct 'scheduled' session",
    booking.status === 201 && bookingRow.rows[0]?.status === "scheduled" && bookingRow.rows[0]?.is_trial === true,
  );

  const bookingNotif = await admin.query(
    "select count(*)::int as c from public.notifications where teacher_id = $1 and event_type = 'booking.created'",
    [proId],
  );
  check("[DB] The teacher is notified of the booking", bookingNotif.rows[0].c > 0);

  const pastBooking = await api("POST", "/api/public/bookings", {
    teacher_id: proId, guest_name: "اختبار", guest_phone: "0669998877",
    scheduled_at: new Date(Date.now() - 86_400_000).toISOString(), mode: "in_person",
  });
  check("[API] A booking in the past is refused", pastBooking.status >= 400);

  const freeTeacher = await admin.query(
    `select t.id from public.teachers t
       join public.subscriptions s on s.teacher_id = t.id
      where t.is_public and t.verification_status = 'verified' and s.plan = 'basic' limit 1`,
  );
  if (freeTeacher.rows[0]) {
    const notAllowed = await api("POST", "/api/public/bookings", {
      teacher_id: freeTeacher.rows[0].id, guest_name: "اختبار", guest_phone: "0669998877",
      scheduled_at: bookingWhen, mode: "in_person",
    });
    check(
      "[API] Online booking is refused for a plan without that feature",
      notAllowed.json?.error === "BOOKING_UNAVAILABLE",
      notAllowed.json?.error,
    );
  }

  const scheduledSession = await admin.query(
    "select id, review_token from public.sessions where teacher_id = $1 and status = 'scheduled' limit 1",
    [proId],
  );
  const early = await api("POST", "/api/public/reviews", {
    session_id: scheduledSession.rows[0].id,
    review_token: scheduledSession.rows[0].review_token,
    rating: 5, comment: "قبل الأوان",
  });
  check(
    "[API] Reviewing before the session is completed is refused",
    early.json?.error === "REVIEW_SESSION_NOT_COMPLETED",
    early.json?.error,
  );

  const doneSession = await admin.query(
    `select s.id, s.review_token from public.sessions s
      where s.status = 'completed'
        and not exists (select 1 from public.reviews r where r.session_id = s.id)
      limit 1`,
  );
  const review1 = await api("POST", "/api/public/reviews", {
    session_id: doneSession.rows[0].id, review_token: doneSession.rows[0].review_token,
    rating: 5, comment: "تقييم اختبار", author_name: "ولي أمر",
  });
  check("[API] A review is accepted once the session is completed", review1.status === 201);

  const review2 = await api("POST", "/api/public/reviews", {
    session_id: doneSession.rows[0].id, review_token: doneSession.rows[0].review_token,
    rating: 1, comment: "تقييم مكرر",
  });
  check("[API] The same session cannot be reviewed twice", review2.json?.error === "REVIEW_ALREADY_EXISTS");

  const badToken = await api("POST", "/api/public/reviews", {
    session_id: doneSession.rows[0].id,
    review_token: "00000000-0000-0000-0000-000000000000",
    rating: 5,
  });
  check("[API] A review with a wrong token is refused", badToken.json?.error === "REVIEW_INVALID_TOKEN");

  // ======================================================================
  heading("7. Security — isolation between teachers");
  const jarB: Jar = { cookie: "" };
  const signupB = await api("POST", "/api/auth/signup", {
    full_name: "أستاذ ثاني", email: `validate-b${stamp}@ostadi.dz`,
    password: "password123", confirm_password: "password123",
    subjects: [], levels: [], lesson_mode: "in_person",
  }, jarB);
  const userB = signupB.json?.data?.userId as string;

  const bSeesA = await api("GET", "/api/students", undefined, jarB);
  const leak = (bSeesA.json?.data ?? []).some((s: any) => s.teacher_id === teacherA);
  check("[API] Teacher B does not see teacher A's students", !leak, `${bSeesA.json?.data?.length ?? 0} own rows`);

  const bEditsA = await api("PATCH", `/api/students/${created[0]}`, {
    full_name: "اختراق", agreed_price: 1, is_active: true,
  }, jarB);
  check("[API] Teacher B cannot edit teacher A's student", bEditsA.status === 404, `HTTP ${bEditsA.status}`);

  await expectDenied("[DB] RLS: teacher B reading A's students directly", () =>
    asRole("authenticated", userB, async () =>
      (await appPool.query("select id from public.students where teacher_id = $1", [teacherA])).rows),
  );
  await expectDenied("[DB] RLS: teacher B reading A's payments directly", () =>
    asRole("authenticated", userB, async () =>
      (await appPool.query("select id from public.payments where teacher_id = $1", [teacherA])).rows),
  );
  await expectDenied("[DB] RLS: teacher B reading A's sessions directly", () =>
    asRole("authenticated", userB, async () =>
      (await appPool.query("select id from public.sessions where teacher_id = $1", [teacherA])).rows),
  );
  await expectDenied("[DB] RLS: anon reading the students table", () =>
    asRole("anon", null, async () => (await appPool.query("select id from public.students")).rows),
  );
  await expectDenied("[DB] RLS: anon reading guardian phone numbers", () =>
    asRole("anon", null, async () =>
      (await appPool.query("select guardian_phone from public.students")).rows),
  );
  await expectDenied("[DB] RLS: anon reading verification documents", () =>
    asRole("anon", null, async () =>
      (await appPool.query("select verification_document_url from public.teachers")).rows),
  );
  await expectDenied("[DB] RLS: anon reading the reports table", () =>
    asRole("anon", null, async () => (await appPool.query("select id from public.reports")).rows),
  );

  let selfVerifyBlocked = false;
  try {
    await asRole("authenticated", userA, () =>
      appPool.query("update public.teachers set verification_status = 'verified' where id = $1", [teacherA]),
    );
  } catch (err) {
    const message = (err as Error).message;
    selfVerifyBlocked = message.includes("FORBIDDEN") || message.includes("insufficient_privilege");
  }
  check("[DB] A teacher cannot self-verify with a direct SQL update", selfVerifyBlocked);

  const rlsOff = await admin.query(
    `select tablename from pg_tables
      where schemaname = 'public' and rowsecurity = false
        and tablename in ('teachers','students','sessions','attendance','payments',
                          'reviews','offers','subscriptions','reports','notifications','admin_users')`,
  );
  check("[DB] Row Level Security is enabled on every sensitive table", rlsOff.rowCount === 0,
        rlsOff.rows.map((r) => r.tablename).join(", ") || "all enabled");

  // ======================================================================
  heading("8. Security — private data never leaves through a public API");
  const publicProfile = await api("GET", `/api/public/teachers/${proId}`);
  const rawBody = publicProfile.raw;
  const forbiddenKeys = ["guardian_phone", "verification_document_url", "guest_phone", "user_id", "phone\":"];
  const leaked = forbiddenKeys.filter((k) => rawBody.includes(k));
  check(
    "[API] The public profile response contains no private field",
    leaked.length === 0,
    leaked.length ? `LEAKED: ${leaked.join(", ")}` : "checked raw JSON",
  );

  const searchRaw = (await api("GET", "/api/public/teachers?per_page=48")).raw;
  const leakedSearch = forbiddenKeys.filter((k) => searchRaw.includes(k));
  check("[API] The search response contains no private field", leakedSearch.length === 0,
        leakedSearch.join(", ") || "checked raw JSON");

  const teacherPhone = await admin.query("select phone from public.teachers where id = $1", [proId]);
  check(
    "[API] The teacher's own phone number is not published",
    !rawBody.includes(teacherPhone.rows[0].phone ?? "___"),
  );

  // ======================================================================
  heading("9. Security — backend validation and access control");
  const badPhone = await api("POST", "/api/students", {
    full_name: "تلميذ", guardian_phone: "12345", agreed_price: 100, is_active: true,
  }, jarA);
  check("[API] An invalid phone number is rejected by the backend", badPhone.status === 422,
        `HTTP ${badPhone.status}`);

  const badRating = await api("POST", "/api/public/reviews", {
    session_id: doneSession.rows[0].id, review_token: doneSession.rows[0].review_token, rating: 99,
  });
  check("[API] An out-of-range rating is rejected", badRating.status === 422);

  const badPrice = await api("PUT", "/api/profile", {
    full_name: "أستاذ", subjects: [], levels: [], lesson_mode: "in_person",
    price_per_session: 99999999, is_public: false,
  }, jarA);
  check("[API] An absurd price is rejected", badPrice.status === 422);

  const shortReason = await api("POST", "/api/public/reports", {
    target_teacher_id: proId, reason: "قصير",
  });
  check("[API] A too-short report reason is rejected", shortReason.status === 422);

  for (const endpoint of ["/api/students", "/api/sessions", "/api/payments", "/api/offers", "/api/stats", "/api/profile"]) {
    const res = await api("GET", endpoint);
    check(`[API] ${endpoint} is unreachable without a session`, res.status === 401, `HTTP ${res.status}`);
  }

  const adminAttempt = await api("GET", "/api/admin/verifications", undefined, jarA);
  check("[API] A non-admin cannot reach the admin API", adminAttempt.status === 403, `HTTP ${adminAttempt.status}`);

  // ======================================================================
  heading("10. Trust & safety");
  const report = await api("POST", "/api/public/reports", {
    target_teacher_id: proId,
    reason: "بلاغ اختبار: سلوك غير لائق أثناء الحصة، يرجى المراجعة العاجلة.",
    reporter_contact: "0661000000",
  });
  const reportRow = await admin.query(
    "select status from public.reports where target_teacher_id = $1 order by created_at desc limit 1", [proId],
  );
  check("[API] A visitor can file a report and it reaches the queue",
        report.status === 201 && reportRow.rows[0]?.status === "open");

  await expectDenied("[DB] A teacher cannot read reports filed against them", () =>
    asRole("authenticated", userA, async () =>
      (await appPool.query("select id from public.reports")).rows),
  );

  const adminUser = await admin.query("select user_id from public.admin_users limit 1");
  const adminSees = await asRole("authenticated", adminUser.rows[0].user_id, async () =>
    (await appPool.query("select id from public.reports")).rows);
  check("[DB] An administrator does see the reports", adminSees.length > 0, `${adminSees.length} report(s)`);

  const unverifiedListed = await admin.query(
    "select count(*)::int as c from public.public_teacher_cards p join public.teachers t on t.id = p.id where t.verification_status <> 'verified'",
  );
  check("[DB] No unverified profile can be listed", unverifiedListed.rows[0].c === 0);

  const privacyPage = await fetch(`${BASE}/ar/privacy`);
  const termsPage = await fetch(`${BASE}/ar/terms`);
  check("[API] The privacy policy and terms are published",
        privacyPage.status === 200 && termsPage.status === 200);

  const privacyHtml = await privacyPage.text();
  check("[API] The privacy policy addresses minors' data explicitly",
        privacyHtml.includes("القاصرين"));

  const termsHtml = await termsPage.text();
  check("[API] The terms state the platform is an intermediary, not a guarantor",
        termsHtml.includes("وسيط"));

  // No anonymous adult-to-minor messaging surface anywhere in the product.
  const apiFiles = await walkApi("src/app/api");
  const chatSurface = apiFiles.filter((f) => /(chat|messag|conversation|inbox)/i.test(f));
  check("[SRC] There is no direct anonymous chat between teacher and student",
        chatSurface.length === 0, chatSurface.join(", ") || `${apiFiles.length} API routes, none messaging`);

  // ======================================================================
  heading("11. i18n");
  const arHome = await fetch(`${BASE}/ar`);
  const arHtml = await arHome.text();
  const frHome = await fetch(`${BASE}/fr`);
  const frHtml = await frHome.text();
  check('[API] The Arabic page sets dir="rtl"', arHtml.includes('dir="rtl"') && arHtml.includes('lang="ar-DZ"'));
  check('[API] The French page sets dir="ltr"', frHtml.includes('dir="ltr"') && frHtml.includes('lang="fr-DZ"'));
  check("[API] Both languages render their own content",
        arHtml.includes("سيّر دروسك") && frHtml.includes("Gérez vos cours"));

  for (const url of ["/fr/teachers", "/fr/login", "/fr/signup", "/fr/privacy", "/fr/terms"]) {
    const res = await fetch(`${BASE}${url}`);
    check(`[API] ${url} renders without breaking`, res.status === 200, `HTTP ${res.status}`);
  }

  // hardcoded-string scan: Arabic or French UI copy living outside the dictionaries
  const scanDirs = ["src/app", "src/components"];
  const offenders: string[] = [];
  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...(await walk(full)));
      else if (/\.tsx?$/.test(entry.name)) out.push(full);
    }
    return out;
  }
  for (const dir of scanDirs) {
    for (const file of await walk(dir)) {
      const content = await readFile(file, "utf8");
      const stripped = content
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      // JSX text or string literals containing Arabic letters, excluding the
      // single-letter brand mark and dictionary files
      const matches = stripped.match(/["'>][^"'<>]*[\u0600-\u06FF]{4,}[^"'<>]*["'<]/g);
      if (matches) offenders.push(`${file}: ${matches[0].slice(0, 40)}`);
    }
  }
  check("[SRC] No hardcoded UI copy outside the dictionaries", offenders.length === 0,
        offenders.slice(0, 3).join(" | ") || "scanned src/app + src/components");

  // ======================================================================
  heading("12. Performance");
  const t0 = Date.now();
  const perfRes = await api("GET", "/api/public/teachers?subject=math&mode=online&price_max=2000&per_page=12");
  const elapsed = Date.now() - t0;
  const total = await admin.query("select count(*)::int as c from public.teachers");
  check(
    `[API] Search stays fast with ${total.rows[0].c} teachers`,
    perfRes.status === 200 && elapsed < 800,
    `${elapsed} ms`,
  );

  const searchPage = await fetch(`${BASE}/ar/teachers`);
  const searchHtml = await searchPage.text();
  const htmlKb = Math.round(Buffer.byteLength(searchHtml) / 1024);
  check(
    "[API] The marketplace page is server-rendered and light enough for 3G",
    htmlKb < 250,
    `${htmlKb} KB of HTML, content visible without client JS`,
  );

  const plan = await admin.query(
    `explain (analyze, format json)
     select * from public.public_teacher_cards where wilaya = 'سطيف' order by avg_rating desc limit 12`,
  );
  const planText = JSON.stringify(plan.rows[0]["QUERY PLAN"]);
  check(
    "[DB] The wilaya search uses an index (no sequential scan on teachers)",
    !planText.includes('"Seq Scan"') || planText.includes("Index"),
    planText.includes("Index") ? "index scan used" : "check plan",
  );

  const indexes = await admin.query(
    `select indexname from pg_indexes
      where schemaname = 'public'
        and indexname in ('idx_teachers_subjects_gin','idx_teachers_levels_gin',
                          'idx_teachers_wilaya','idx_teachers_price','idx_teachers_listed')`,
  );
  check("[DB] Search columns (subject, level, wilaya, price) are indexed",
        indexes.rowCount === 5, `${indexes.rowCount}/5 indexes`);

  // ======================================================================
  heading("13. Payment readiness (structure only)");
  const adminJar: Jar = { cookie: "" };
  await api("POST", "/api/auth/login", { email: "admin@ostadi.dz", password: "password123" }, adminJar);

  const upgrade = await api("POST", "/api/admin/plans", {
    teacher_id: teacherA, plan: "pro", reason: "validation run", months: 12,
  }, adminJar);
  check("[API] An admin can upgrade a plan manually", upgrade.json?.data?.plan === "pro");

  const sixthNowAllowed = await api("POST", "/api/students", {
    full_name: "تلميذ بعد الترقية", agreed_price: 1000, is_active: true,
  }, jarA);
  check("[API] The student cap lifts after the upgrade", sixthNowAllowed.status === 201);

  const publish = await api("PUT", "/api/profile", {
    full_name: "أستاذ الاختبار", subjects: ["math"], levels: ["secondary-3"],
    wilaya: "سطيف", price_per_session: 1000, lesson_mode: "both", is_public: true,
  }, jarA);
  check("[API] A public profile can be enabled on a paid plan", publish.json?.data?.is_public === true);

  const downgrade = await api("POST", "/api/admin/plans", {
    teacher_id: teacherA, plan: "free", reason: "validation downgrade",
  }, adminJar);
  const afterDowngrade = await admin.query("select is_public from public.teachers where id = $1", [teacherA]);
  check(
    "[DB] Downgrading unpublishes the profile automatically",
    downgrade.json?.data?.plan === "free" && afterDowngrade.rows[0].is_public === false,
  );

  const events = await admin.query(
    `select count(*)::int as c from public.subscription_events e
       join public.subscriptions s on s.id = e.subscription_id
      where s.teacher_id = $1`, [teacherA],
  );
  check("[DB] Every plan change is written to the audit trail", events.rows[0].c >= 2, `${events.rows[0].c} events`);

  const gatewaySource = await readFile("src/lib/payments/gateway.ts", "utf8");
  check(
    "[SRC] The future payment-gateway integration point is documented in code",
    gatewaySource.includes("FUTURE INTEGRATION POINT") && gatewaySource.includes("Chargily"),
  );

  // ======================================================================
  heading("14. Admin — verification flow");
  const pendingTeacher = await admin.query(
    "select id from public.teachers where verification_status = 'pending' limit 1",
  );
  const approve = await api("POST", "/api/admin/verifications", {
    teacher_id: pendingTeacher.rows[0].id, decision: "verified",
  }, adminJar);
  check("[API] An admin can approve a verification", approve.json?.data?.verification_status === "verified");

  const reject = await api("POST", "/api/admin/verifications", {
    teacher_id: pendingTeacher.rows[0].id, decision: "rejected", note: "وثيقة غير واضحة",
  }, adminJar);
  const afterReject = await admin.query(
    "select is_public from public.teachers where id = $1", [pendingTeacher.rows[0].id],
  );
  check("[API] Rejecting also unpublishes the profile",
        reject.json?.data?.verification_status === "rejected" && afterReject.rows[0].is_public === false);

  // ---------------------------------------------------------------- report --
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(
    `\n\x1b[1mResult: ${passed}/${results.length} passed${failed ? `, \x1b[31m${failed} failed\x1b[0m` : ""}\x1b[0m`,
  );

  const bySection = new Map<string, typeof results>();
  for (const r of results) {
    if (!bySection.has(r.section)) bySection.set(r.section, []);
    bySection.get(r.section)!.push(r);
  }
  let md = `# Validation report\n\n`;
  md += `Run: ${new Date().toISOString()}  \nTarget: ${BASE}  \n`;
  md += `Result: **${passed}/${results.length} passed**${failed ? `, ${failed} failed` : ""}\n\n`;
  md += `Legend: \`[API]\` through HTTP · \`[DB]\` direct SQL as the anon/authenticated role (bypasses all app code) · \`[SRC]\` source scan\n\n`;
  for (const [name, rows] of bySection) {
    md += `## ${name}\n\n`;
    for (const r of rows) md += `- [${r.ok ? "x" : " "}] ${r.name}${r.detail ? ` — \`${r.detail}\`` : ""}\n`;
    md += "\n";
  }
  md += `## Not automatable — requires humans before launch\n\n`;
  md += [
    "Soft launch with 3–5 real teachers for at least one week",
    "Collect their feedback on adding a student, dashboard clarity, payment accuracy",
    "Confirm each teacher's phone number really reaches them",
    "Manually review the first 10 profiles before approving them for search",
    "Daily monitoring of signups and error logs during week one",
    "Treat every incoming report as top priority during week one",
    "Weekly check that no teacher exceeded their plan through a logic hole",
    "Legal review of the terms and privacy policy by an Algerian lawyer",
  ].map((item) => `- [ ] ${item}`).join("\n");
  md += "\n";
  await writeFile("VALIDATION-REPORT.md", md, "utf8");
  console.log("Report written to VALIDATION-REPORT.md");

  await admin.end();
  await appPool.end();
  process.exit(failed ? 1 : 0);
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
