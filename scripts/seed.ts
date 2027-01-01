import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import bcrypt from "bcryptjs";
import { Client } from "pg";
import { pgConfig } from "./db-config";

/**
 * Seeds a realistic Algerian dataset:
 *   - 1 admin, 1 fully-populated demo teacher, 220 marketplace teachers
 *   - students, sessions, attendance, payments, offers, reviews, reports
 * Connects with the migration role and bypasses RLS on purpose.
 */

const SUBJECTS = ["math","physics","science","arabic","french","english","history-geo","islamic","philosophy","accounting","informatics","german","spanish","tech"];
const LEVELS = ["primary-3","primary-4","primary-5","middle-1","middle-2","middle-3","middle-4","secondary-1","secondary-2","secondary-3","university"];
const WILAYAS = ["سطيف","الجزائر","وهران","قسنطينة","عنابة","بجاية","باتنة","تيزي وزو","برج بوعريريج","المسيلة","بسكرة","تلمسان","البليدة","جيجل","سكيكدة","ورقلة","غرداية","الشلف","مستغانم","سيدي بلعباس"];
const FIRST = ["أحمد","محمد","يوسف","سمير","كريم","ياسين","عبد الله","رياض","نبيل","فؤاد","أمين","بلال","سفيان","حمزة","إلياس","نصر الدين","توفيق","جمال"];
const FIRST_F = ["أمينة","نبيلة","سارة","ليلى","فاطمة","خديجة","سمية","وردة","حنان","كريمة","نسرين","ياسمين","رشيدة","صبرينة"];
const LAST = ["بن علي","بوعزيز","حميدي","مرابط","زروقي","بلقاسم","شريف","لعمامرة","بوضياف","خليفي","ساحلي","عمراني","بن ساسي","دحماني","قويدر","بوزيد"];

const rand = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const sample = <T,>(arr: T[], n: number) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);

const BIOS = [
  "أستاذ معتمد بخبرة تفوق عشر سنوات في التحضير لامتحان البكالوريا، أعتمد على التمارين التطبيقية والمتابعة الفردية.",
  "أستاذة في التعليم المتوسط، أركز على بناء الأساسيات وتصحيح الأخطاء الشائعة قبل الانتقال لأي درس جديد.",
  "خريج المدرسة العليا للأساتذة. حصص منظمة، سلسلة تمارين أسبوعية، وتقرير شهري لولي الأمر.",
  "متخصص في مرافقة تلاميذ شهادة التعليم المتوسط، مع تمارين مركزة على المواضيع المتكررة في الامتحان.",
  "أدرّس بطريقة تفاعلية تعتمد على الفهم لا الحفظ، مع دعم مستمر عبر المنصة بين الحصص.",
];

async function main() {
  const client = new Client(pgConfig(process.env.ADMIN_DATABASE_URL));
  await client.connect();
  const q = (text: string, params: unknown[] = []) => client.query(text, params);

  console.log("Clearing existing data…");
  await q(`truncate table public.reports, public.notifications, public.reviews, public.attendance,
           public.sessions, public.payments, public.students, public.offers,
           public.subscription_events, public.subscriptions, public.teachers, public.admin_users restart identity cascade`);

  await q("delete from auth.users");

  const hash = bcrypt.hashSync("password123", 8); // shared hash: seeding only

  // ------------------------------------------------------------- admin ----
  const admin = await q(
    `insert into auth.users (id, email, encrypted_password, email_confirmed_at)
     values (gen_random_uuid(), 'admin@ostadi.dz', $1, now()) returning id`,
    [hash],
  );
  await q("insert into public.admin_users (user_id) values ($1)", [admin.rows[0].id]);

  // ----------------------------------------------------- demo teacher -----
  const demoUser = await q(
    `insert into auth.users (id, email, encrypted_password, phone, email_confirmed_at)
     values (gen_random_uuid(), 'prof@ostadi.dz', $1, '0551234567', now()) returning id`,
    [hash],
  );
  const demo = await q(
    `insert into public.teachers
       (user_id, full_name, bio, subjects, levels, wilaya, price_per_session, lesson_mode,
        verification_status, verification_document_url, phone, is_public)
     values ($1, 'سمير بوعزيز', $2, $3, $4, 'سطيف', 1200, 'both', 'verified', 'demo/id-card.pdf', '0551234567', false)
     returning id`,
    [
      demoUser.rows[0].id,
      "أستاذ رياضيات بخبرة 12 سنة في الطور الثانوي، متخصص في التحضير لبكالوريا شعبة علوم تجريبية ورياضيات. حصص فردية أو مجموعات صغيرة، مع سلسلة تمارين أسبوعية وتقرير شهري لولي الأمر.",
      ["math", "physics"],
      ["middle-4", "secondary-1", "secondary-2", "secondary-3"],
    ],
  );
  const demoId = demo.rows[0].id;

  // pro plan, then publish (order matters: the trigger blocks publishing on free)
  await q(
    `update public.subscriptions set plan = 'pro', status = 'active', ends_at = now() + interval '12 months'
      where teacher_id = $1`,
    [demoId],
  );
  await q("update public.teachers set is_public = true where id = $1", [demoId]);

  const studentNames = [
    ["ياسين مرابط", "secondary-3", "math", "0661122334", "الأب: كمال مرابط", 1500],
    ["ملاك حميدي", "secondary-2", "math", "0770998877", "الأم: نادية حميدي", 1200],
    ["أنيس زروقي", "middle-4", "physics", "0555443322", "الأب: رشيد زروقي", 1000],
    ["إيناس بلقاسم", "secondary-3", "physics", "0662233445", "الأم: سعاد بلقاسم", 1500],
    ["رامي شريف", "secondary-1", "math", "0778899001", "الأب: نور الدين شريف", 1200],
    ["سيرين لعمامرة", "middle-3", "math", "0556677889", "الأم: حياة لعمامرة", 1000],
    ["عبد الرحمان خليفي", "secondary-3", "math", "0664455667", "الأب: عمار خليفي", 1500],
  ] as const;

  const studentIds: string[] = [];
  for (const [name, level, subject, phone, guardian, price] of studentNames) {
    const res = await q(
      `insert into public.students
         (teacher_id, full_name, level, subject, guardian_phone, guardian_name, agreed_price, notes, is_active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,true) returning id`,
      [demoId, name, level, subject, phone, guardian, price, "متابعة أسبوعية، يحتاج تمارين إضافية في الهندسة."],
    );
    studentIds.push(res.rows[0].id);
  }

  // sessions across the last 5 weeks and the coming week
  const sessionIds: { id: string; studentId: string; status: string }[] = [];
  for (let day = -35; day <= 7; day++) {
    if (Math.random() > 0.55) continue;
    const studentId = rand(studentIds);
    const when = new Date();
    when.setDate(when.getDate() + day);
    when.setHours(randInt(14, 19), rand([0, 30]), 0, 0);
    const isPast = day < 0;
    const status = isPast ? (Math.random() > 0.12 ? "completed" : "cancelled") : "scheduled";
    const mode = Math.random() > 0.6 ? "online" : "in_person";
    const res = await q(
      `insert into public.sessions (teacher_id, student_id, scheduled_at, duration_min, mode, status)
       values ($1,$2,$3,$4,$5,$6) returning id`,
      [demoId, studentId, when.toISOString(), rand([60, 90]), mode, status],
    );
    sessionIds.push({ id: res.rows[0].id, studentId, status });

    if (isPast && status === "completed") {
      await q("insert into public.attendance (session_id, status) values ($1, $2)", [
        res.rows[0].id,
        Math.random() > 0.15 ? "present" : "absent",
      ]);
    }
  }

  // two sessions today so the dashboard always has something to show
  for (let i = 0; i < 2; i++) {
    const when = new Date();
    when.setHours(16 + i * 2, 0, 0, 0);
    await q(
      `insert into public.sessions (teacher_id, student_id, scheduled_at, duration_min, mode, status)
       values ($1,$2,$3,60,$4,'scheduled')`,
      [demoId, studentIds[i], when.toISOString(), i === 0 ? "online" : "in_person"],
    );
  }

  // an incoming marketplace booking
  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  soon.setHours(17, 0, 0, 0);
  await q(
    `insert into public.sessions
       (teacher_id, scheduled_at, duration_min, mode, status, is_trial, guest_name, guest_phone, guest_note)
     values ($1,$2,60,'in_person','scheduled',true,'وليد بن ساسي','0669988776','ابني في الثالثة ثانوي، يحتاج مراجعة في الدوال.')`,
    [demoId, soon.toISOString()],
  );

  // payments: 3 months back
  for (let m = 2; m >= 0; m--) {
    for (const [i, sid] of studentIds.entries()) {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - m);
      const monthStr = month.toISOString().slice(0, 10);
      const price = studentNames[i][5];
      const amount = price * 4;
      const paid = m > 0 ? Math.random() > 0.15 : Math.random() > 0.45;
      const due = new Date(month);
      due.setMonth(due.getMonth() + 1);
      due.setDate(0);
      await q(
        `insert into public.payments (teacher_id, student_id, month, amount, status, due_date)
         values ($1,$2,$3,$4,$5,$6)
         on conflict (student_id, month) do nothing`,
        [demoId, sid, monthStr, amount, paid ? "paid" : "pending", due.toISOString().slice(0, 10)],
      );
    }
  }

  await q(
    `insert into public.offers (teacher_id, title, description, discounted_price, is_active) values
      ($1, 'حزمة 8 حصص رياضيات — بكالوريا', 'ثمان حصص خلال شهر مع سلسلة تمارين وامتحان تجريبي في الأخير.', 9000, true),
      ($1, 'حصة تجريبية مجانية', 'حصة أولى بدون مقابل للتعرف على مستوى التلميذ.', 0, true)`,
    [demoId],
  );

  // reviews on completed demo sessions
  const completed = sessionIds.filter((s) => s.status === "completed").slice(0, 6);
  const comments = [
    "أستاذ متمكن وصبور، ابني تحسنت نقاطه في ثلاثة أشهر.",
    "منظم جدا ويرسل تقرير كل شهر. ننصح به.",
    "شرح واضح وتمارين مختارة بعناية.",
    "التزام بالمواعيد ومتابعة ممتازة.",
  ];
  for (const s of completed) {
    await q(
      `insert into public.reviews (session_id, rating, comment, author_name)
       values ($1,$2,$3,$4) on conflict (session_id) do nothing`,
      [s.id, randInt(4, 5), rand(comments), rand(["ولي أمر", "أم ياسين", "والد ملاك", null])],
    );
  }

  // ------------------------------------------------- marketplace bulk -----
  console.log("Seeding 220 marketplace teachers…");
  for (let i = 0; i < 220; i++) {
    const female = Math.random() > 0.55;
    const name = `${female ? rand(FIRST_F) : rand(FIRST)} ${rand(LAST)}`;
    const u = await q(
      `insert into auth.users (id, email, encrypted_password, phone, email_confirmed_at)
       values (gen_random_uuid(), $1, $2, $3, now()) returning id`,
      [`teacher${i}@ostadi.dz`, hash, `0${rand([5, 6, 7])}${randInt(10000000, 99999999)}`],
    );

    // 80% verified, 15% pending, 5% rejected — mirrors a real moderation queue
    const roll = Math.random();
    const verification = roll < 0.8 ? "verified" : roll < 0.95 ? "pending" : "rejected";
    const price = rand([800, 1000, 1200, 1500, 1800, 2000, 2500, 600, 700, 900]);

    const t = await q(
      `insert into public.teachers
         (user_id, full_name, bio, subjects, levels, wilaya, price_per_session, lesson_mode,
          verification_status, verification_document_url, phone, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() - ($12 || ' days')::interval)
       returning id`,
      [
        u.rows[0].id,
        name,
        rand(BIOS),
        sample(SUBJECTS, randInt(1, 3)),
        sample(LEVELS, randInt(2, 5)),
        rand(WILAYAS),
        price,
        rand(["in_person", "online", "both", "both"]),
        verification,
        verification === "pending" ? null : `bulk/${i}-id.pdf`,
        `0${rand([5, 6, 7])}${randInt(10000000, 99999999)}`,
        randInt(1, 400),
      ],
    );
    const tid = t.rows[0].id;

    // plan mix: 45% free, 30% basic, 25% pro
    const planRoll = Math.random();
    const plan = planRoll < 0.45 ? "free" : planRoll < 0.75 ? "basic" : "pro";
    if (plan !== "free") {
      await q(
        `update public.subscriptions set plan = $2, ends_at = now() + interval '12 months' where teacher_id = $1`,
        [tid, plan],
      );
      if (verification === "verified" && Math.random() > 0.12) {
        await q("update public.teachers set is_public = true where id = $1", [tid]);
      }
    }

    // a handful of reviews for listed teachers
    if (Math.random() > 0.35) {
      for (let r = 0; r < randInt(1, 6); r++) {
        const when = new Date();
        when.setDate(when.getDate() - randInt(5, 200));
        const s = await q(
          `insert into public.sessions (teacher_id, scheduled_at, mode, status, is_trial, guest_name)
           values ($1,$2,'in_person','completed',true,'ولي أمر') returning id`,
          [tid, when.toISOString()],
        );
        await q(
          `insert into public.reviews (session_id, rating, comment, author_name, created_at)
           values ($1,$2,$3,$4,$5) on conflict do nothing`,
          [
            s.rows[0].id,
            randInt(3, 5),
            rand([
              "أستاذ ممتاز، نتائج ملموسة.",
              "متابعة جيدة والتزام بالمواعيد.",
              "شرح مبسط وواضح.",
              "تحسن كبير في نقاط ابنتي.",
              null,
            ]),
            rand(["ولي أمر", "أم تلميذ", null]),
            when.toISOString(),
          ],
        );
      }
    }
  }

  // a couple of open reports for the admin queue
  const someTeachers = await q(
    "select id from public.teachers where verification_status = 'verified' order by random() limit 2",
  );
  for (const row of someTeachers.rows) {
    await q(
      `insert into public.reports (reporter_type, reporter_contact, target_teacher_id, reason)
       values ('guardian', '0661000000', $1, $2)`,
      [row.id, "الأستاذ لم يحضر الحصة المتفق عليها ولم يرد على الاتصال. أرجو التحقق من الحساب."],
    );
  }

  await q("select public.refresh_overdue_payments()");

  const counts = await q(`
    select (select count(*) from public.teachers) as teachers,
           (select count(*) from public.public_teacher_cards) as listed,
           (select count(*) from public.students) as students,
           (select count(*) from public.sessions) as sessions,
           (select count(*) from public.payments) as payments,
           (select count(*) from public.reviews) as reviews`);

  console.log("\nSeed complete:", counts.rows[0]);
  console.log("\nAccounts (password: password123)");
  console.log("  admin@ostadi.dz  → admin panel");
  console.log("  prof@ostadi.dz   → demo teacher (pro plan, verified, published)");
  console.log("  teacher0@ostadi.dz … teacher219@ostadi.dz");

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});