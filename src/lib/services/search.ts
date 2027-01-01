import { asAnon } from "@/lib/db";
import type { z } from "zod";
import type { searchSchema } from "@/lib/validation";

export interface TeacherCard {
  id: string;
  full_name: string;
  bio: string | null;
  subjects: string[];
  levels: string[];
  wilaya: string | null;
  price_per_session: number | null;
  lesson_mode: "in_person" | "online" | "both";
  profile_video_url: string | null;
  avatar_url: string | null;
  created_at: string;
  avg_rating: string | number;
  reviews_count: number;
  active_offers: number;
}

/**
 * Marketplace search. Runs as `anon`, and reads ONLY public_teacher_cards —
 * a security_invoker view restricted to is_public = true AND
 * verification_status = 'verified'. Private columns are not part of the view
 * and anon has no column grant on them either.
 */
export async function searchTeachers(params: z.infer<typeof searchSchema>) {
  const where: string[] = [];
  const args: unknown[] = [];
  const push = (sql: string, value: unknown) => {
    args.push(value);
    where.push(sql.replace("$?", `$${args.length}`));
  };

  if (params.q) push("full_name ilike '%' || $? || '%'", params.q);
  if (params.subject) push("$? = any(subjects)", params.subject);
  if (params.level) push("$? = any(levels)", params.level);
  if (params.wilaya) push("wilaya = $?", params.wilaya);
  if (params.mode) push("(lesson_mode = $? or lesson_mode = 'both')", params.mode);
  if (params.price_min !== undefined) push("price_per_session >= $?", params.price_min);
  if (params.price_max !== undefined) push("price_per_session <= $?", params.price_max);

  const orderBy =
    params.sort === "price_asc"
      ? "price_per_session asc nulls last, avg_rating desc"
      : params.sort === "price_desc"
        ? "price_per_session desc nulls last, avg_rating desc"
        : params.sort === "newest"
          ? "created_at desc"
          : "avg_rating desc, reviews_count desc, created_at desc";

  const clause = where.length ? `where ${where.join(" and ")}` : "";
  const offset = (params.page - 1) * params.per_page;

  return asAnon(async (db) => {
    const rows = await db.query<TeacherCard>(
      `select * from public.public_teacher_cards
       ${clause}
       order by ${orderBy}
       limit ${params.per_page} offset ${offset}`,
      args,
    );
    const countRow = await db.one<{ count: string }>(
      `select count(*)::text as count from public.public_teacher_cards ${clause}`,
      args,
    );
    return { items: rows, total: Number(countRow?.count ?? 0), page: params.page, perPage: params.per_page };
  });
}

export interface PublicTeacherProfile extends TeacherCard {
  offers: { id: string; title: string; description: string | null; discounted_price: number }[];
  reviews: { id: string; rating: number; comment: string | null; author_name: string | null; created_at: string }[];
  accepts_online_booking: boolean;
}

export async function getPublicTeacher(id: string): Promise<PublicTeacherProfile | null> {
  return asAnon(async (db) => {
    const teacher = await db.one<TeacherCard>(
      "select * from public.public_teacher_cards where id = $1",
      [id],
    );
    if (!teacher) return null;

    const offers = await db.query(
      `select id, title, description, discounted_price
         from public.offers
        where teacher_id = $1 and is_active
        order by created_at desc`,
      [id],
    );
    const reviews = await db.query(
      `select id, rating, comment, author_name, created_at
         from public.reviews
        where teacher_id = $1 and is_published
        order by created_at desc
        limit 30`,
      [id],
    );
    const booking = await db.one<{ ok: boolean }>(
      "select public.teacher_accepts_online_booking($1) as ok",
      [id],
    );

    return {
      ...teacher,
      offers: offers as PublicTeacherProfile["offers"],
      reviews: reviews as PublicTeacherProfile["reviews"],
      accepts_online_booking: Boolean(booking?.ok),
    };
  });
}

/** Homepage counters. Cheap aggregate over the public view only. */
export async function getMarketplaceStats() {
  try {
    return await asAnon(async (db) => {
      const row = await db.one<{ teachers: string; wilayas: string }>(
        `select count(*)::text as teachers,
                count(distinct wilaya)::text as wilayas
           from public.public_teacher_cards`,
      );
      return { teachers: Number(row?.teachers ?? 0), wilayas: Number(row?.wilayas ?? 0) };
    });
  } catch (err) {
    // Homepage must never 500 because the DB is unreachable (offline dev,
    // paused Supabase project, DNS hiccup). Show zeros and log once.
    console.error("[search] getMarketplaceStats failed, using fallback:", (err as Error)?.message ?? err);
    return { teachers: 0, wilayas: 0 };
  }
}
