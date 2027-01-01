import { asUser, dbErrorCode } from "@/lib/db";
import type { z } from "zod";
import type { paymentSchema, paymentUpdateSchema } from "@/lib/validation";
import { ServiceError } from "./students";

export interface Payment {
  id: string;
  teacher_id: string;
  student_id: string;
  month: string;
  amount: number;
  status: "paid" | "pending" | "overdue";
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
  student_name?: string;
}

export async function listPayments(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.query<Payment>(
      `select p.*, s.full_name as student_name
         from public.payments p
         join public.students s on s.id = p.student_id
        where p.teacher_id = $1
        order by p.month desc, s.full_name
        limit 500`,
      [teacherId],
    ),
  );
}

export async function paymentTotals(userId: string, teacherId: string) {
  return asUser(userId, async (db) => {
    const row = await db.one<{ paid: number; pending: number; overdue: number }>(
      `select coalesce(sum(amount) filter (where status = 'paid'), 0)::int    as paid,
              coalesce(sum(amount) filter (where status = 'pending'), 0)::int as pending,
              coalesce(sum(amount) filter (where status = 'overdue'), 0)::int as overdue
         from public.payments
        where teacher_id = $1 and month = date_trunc('month', current_date)::date`,
      [teacherId],
    );
    return row ?? { paid: 0, pending: 0, overdue: 0 };
  });
}

export async function createPayment(
  userId: string,
  teacherId: string,
  input: z.infer<typeof paymentSchema>,
) {
  const month = input.month.length === 7 ? `${input.month}-01` : input.month;
  try {
    return await asUser(userId, (db) =>
      db.one<Payment>(
        `insert into public.payments (teacher_id, student_id, month, amount, status, due_date)
         values ($1,$2,$3,$4,$5,$6)
         returning *`,
        [teacherId, input.student_id, month, input.amount, input.status, input.due_date],
      ),
    );
  } catch (err) {
    if (dbErrorCode(err) === "DUPLICATE") throw new ServiceError("PAYMENT_DUPLICATE");
    throw err;
  }
}

export async function updatePayment(
  userId: string,
  id: string,
  input: z.infer<typeof paymentUpdateSchema>,
) {
  const sets: string[] = [];
  const args: unknown[] = [id];
  const set = (col: string, value: unknown) => {
    args.push(value);
    sets.push(`${col} = $${args.length}`);
  };
  if (input.status !== undefined) set("status", input.status);
  if (input.amount !== undefined) set("amount", input.amount);
  if (input.due_date !== undefined) set("due_date", input.due_date);
  if (!sets.length) return null;

  return asUser(userId, (db) =>
    db.one<Payment>(`update public.payments set ${sets.join(", ")} where id = $1 returning *`, args),
  );
}

export async function deletePayment(userId: string, id: string) {
  return asUser(userId, async (db) => {
    const rows = await db.query("delete from public.payments where id = $1 returning id", [id]);
    return rows.length > 0;
  });
}

/** Creates this month's line for every active student that does not have one. */
export async function generateMonthlyPayments(userId: string, teacherId: string) {
  return asUser(userId, async (db) => {
    const rows = await db.query<{ id: string }>(
      `insert into public.payments (teacher_id, student_id, month, amount, status)
       select s.teacher_id, s.id, date_trunc('month', current_date)::date, s.agreed_price, 'pending'
         from public.students s
        where s.teacher_id = $1
          and s.is_active
          and s.agreed_price > 0
          and not exists (
            select 1 from public.payments p
             where p.student_id = s.id and p.month = date_trunc('month', current_date)::date
          )
       returning id`,
      [teacherId],
    );
    return rows.length;
  });
}

export async function getReceipt(userId: string, id: string) {
  return asUser(userId, (db) =>
    db.one<Payment & { student_name: string; teacher_name: string }>(
      `select p.*, s.full_name as student_name, t.full_name as teacher_name
         from public.payments p
         join public.students s on s.id = p.student_id
         join public.teachers t on t.id = p.teacher_id
        where p.id = $1`,
      [id],
    ),
  );
}
