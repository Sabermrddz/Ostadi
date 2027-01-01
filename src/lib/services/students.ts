import { asUser, dbErrorCode } from "@/lib/db";
import type { z } from "zod";
import type { studentSchema } from "@/lib/validation";

export interface Student {
  id: string;
  teacher_id: string;
  full_name: string;
  level: string | null;
  subject: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  agreed_price: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export class ServiceError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export async function listStudents(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.query<Student & { sessions_count: number; paid_this_month: number }>(
      `select s.*,
              (select count(*) from public.sessions se where se.student_id = s.id)::int as sessions_count,
              coalesce((select sum(p.amount) from public.payments p
                         where p.student_id = s.id
                           and p.status = 'paid'
                           and p.month = date_trunc('month', current_date)::date), 0)::int as paid_this_month
         from public.students s
        where s.teacher_id = $1
        order by s.is_active desc, s.created_at desc`,
      [teacherId],
    ),
  );
}

export async function getStudent(userId: string, id: string) {
  return asUser(userId, (db) =>
    db.one<Student>("select * from public.students where id = $1", [id]),
  );
}

export async function createStudent(
  userId: string,
  teacherId: string,
  input: z.infer<typeof studentSchema>,
) {
  try {
    return await asUser(userId, (db) =>
      db.one<Student>(
        `insert into public.students
           (teacher_id, full_name, level, subject, guardian_name, guardian_phone, agreed_price, notes, is_active)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         returning *`,
        [
          teacherId,
          input.full_name,
          input.level,
          input.subject,
          input.guardian_name,
          input.guardian_phone,
          input.agreed_price,
          input.notes,
          input.is_active,
        ],
      ),
    );
  } catch (err) {
    // The 5-student cap is a database trigger: it holds even for direct SQL.
    const code = dbErrorCode(err);
    if (code === "PLAN_LIMIT_STUDENTS") throw new ServiceError("PLAN_LIMIT_STUDENTS");
    throw err;
  }
}

export async function updateStudent(
  userId: string,
  id: string,
  input: z.infer<typeof studentSchema>,
) {
  return asUser(userId, (db) =>
    db.one<Student>(
      `update public.students set
         full_name = $2, level = $3, subject = $4, guardian_name = $5,
         guardian_phone = $6, agreed_price = $7, notes = $8, is_active = $9
       where id = $1
       returning *`,
      [
        id,
        input.full_name,
        input.level,
        input.subject,
        input.guardian_name,
        input.guardian_phone,
        input.agreed_price,
        input.notes,
        input.is_active,
      ],
    ),
  );
}

export async function deleteStudent(userId: string, id: string) {
  return asUser(userId, async (db) => {
    const rows = await db.query("delete from public.students where id = $1 returning id", [id]);
    return rows.length > 0;
  });
}

export async function countStudents(userId: string, teacherId: string) {
  return asUser(userId, async (db) => {
    const row = await db.one<{ count: string }>(
      "select count(*)::text as count from public.students where teacher_id = $1",
      [teacherId],
    );
    return Number(row?.count ?? 0);
  });
}
