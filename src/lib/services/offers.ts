import { asUser } from "@/lib/db";
import type { z } from "zod";
import type { offerSchema } from "@/lib/validation";
import { ServiceError } from "./students";

export interface Offer {
  id: string;
  teacher_id: string;
  title: string;
  description: string | null;
  discounted_price: number;
  is_active: boolean;
  created_at: string;
}

export async function listOffers(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.query<Offer>(
      "select * from public.offers where teacher_id = $1 order by created_at desc",
      [teacherId],
    ),
  );
}

export async function createOffer(
  userId: string,
  teacherId: string,
  input: z.infer<typeof offerSchema>,
) {
  return asUser(userId, async (db) => {
    const limitRow = await db.one<{ max_offers: number }>(
      "select (public.plan_limits(public.teacher_plan($1)) ->> 'max_offers')::int as max_offers",
      [teacherId],
    );
    const countRow = await db.one<{ count: string }>(
      "select count(*)::text as count from public.offers where teacher_id = $1",
      [teacherId],
    );
    if (Number(countRow?.count ?? 0) >= (limitRow?.max_offers ?? 1)) {
      throw new ServiceError("PLAN_LIMIT_OFFERS");
    }
    return db.one<Offer>(
      `insert into public.offers (teacher_id, title, description, discounted_price, is_active)
       values ($1,$2,$3,$4,$5) returning *`,
      [teacherId, input.title, input.description, input.discounted_price, input.is_active],
    );
  });
}

export async function updateOffer(userId: string, id: string, input: z.infer<typeof offerSchema>) {
  return asUser(userId, (db) =>
    db.one<Offer>(
      `update public.offers
          set title = $2, description = $3, discounted_price = $4, is_active = $5
        where id = $1 returning *`,
      [id, input.title, input.description, input.discounted_price, input.is_active],
    ),
  );
}

export async function deleteOffer(userId: string, id: string) {
  return asUser(userId, async (db) => {
    const rows = await db.query("delete from public.offers where id = $1 returning id", [id]);
    return rows.length > 0;
  });
}
