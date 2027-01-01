import { asService, asUser, dbErrorCode } from "@/lib/db";
import type { z } from "zod";
import type { profileSchema } from "@/lib/validation";
import { ServiceError } from "./students";

export interface TeacherProfile {
  id: string;
  user_id: string;
  full_name: string;
  bio: string | null;
  subjects: string[];
  levels: string[];
  wilaya: string | null;
  price_per_session: number | null;
  lesson_mode: "in_person" | "online" | "both";
  verification_status: "pending" | "verified" | "rejected";
  verification_document_url: string | null;
  verification_note: string | null;
  profile_video_url: string | null;
  avatar_url: string | null;
  phone: string | null;
  is_public: boolean;
  created_at: string;
}

export async function getOwnProfile(userId: string, teacherId: string) {
  return asUser(userId, (db) =>
    db.one<TeacherProfile>("select * from public.teachers where id = $1", [teacherId]),
  );
}

export async function updateProfile(
  userId: string,
  teacherId: string,
  input: z.infer<typeof profileSchema>,
) {
  try {
    return await asUser(userId, (db) =>
      db.one<TeacherProfile>(
        `update public.teachers set
           full_name = $2, bio = $3, subjects = $4, levels = $5, wilaya = $6,
           price_per_session = $7, lesson_mode = $8, profile_video_url = $9,
           phone = $10, is_public = $11
         where id = $1
         returning *`,
        [
          teacherId,
          input.full_name,
          input.bio,
          input.subjects,
          input.levels,
          input.wilaya,
          input.price_per_session ?? null,
          input.lesson_mode,
          input.profile_video_url,
          input.phone,
          input.is_public,
        ],
      ),
    );
  } catch (err) {
    if (dbErrorCode(err) === "PLAN_LIMIT_PUBLIC_PROFILE") {
      throw new ServiceError("PLAN_LIMIT_PUBLIC_PROFILE");
    }
    throw err;
  }
}

/**
 * Storing the document path resets verification to `pending`: any new document
 * must be reviewed by a human again before the profile can be listed.
 */
export async function setVerificationDocument(userId: string, teacherId: string, path: string) {
  return asUser(userId, (db) =>
    db.one<TeacherProfile>(
      `update public.teachers
          set verification_document_url = $2,
              verification_status = 'pending',
              verification_note = null,
              is_public = false
        where id = $1
        returning *`,
      [teacherId, path],
    ),
  );
}

/** Called once at signup, before the user has a teacher row. */
export async function createTeacherForUser(
  authUserId: string,
  input: {
    full_name: string;
    phone: string | null;
    wilaya: string | null;
    subjects: string[];
    levels: string[];
    price_per_session: number | null;
    lesson_mode: "in_person" | "online" | "both";
  },
) {
  // service_role: the teachers row and its free subscription (created by the
  // trg_teacher_bootstrap_subscription trigger) must exist before the user has
  // any RLS-visible identity.
  return asService((db) =>
    db.one<TeacherProfile>(
      `insert into public.teachers
         (user_id, full_name, phone, wilaya, subjects, levels, price_per_session, lesson_mode)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       returning *`,
      [
        authUserId,
        input.full_name,
        input.phone,
        input.wilaya,
        input.subjects,
        input.levels,
        input.price_per_session,
        input.lesson_mode,
      ],
    ),
  );
}
