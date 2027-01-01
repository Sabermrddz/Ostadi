import { z } from "zod";

/**
 * Every write endpoint parses its body through one of these schemas BEFORE
 * touching the database. The database then re-checks the same rules via CHECK
 * constraints and triggers, so a malformed request fails twice over.
 */

export const DZ_PHONE = /^0(5|6|7)[0-9]{8}$/;

export const phoneSchema = z
  .string()
  .trim()
  .regex(DZ_PHONE, "invalidPhone");

export const optionalPhone = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.string().trim().regex(DZ_PHONE, "invalidPhone").nullable(),
);

export const emailSchema = z.string().trim().toLowerCase().email("invalidEmail").max(180);
export const passwordSchema = z.string().min(8, "tooShort").max(128, "tooLong");
export const uuidSchema = z.string().uuid();

const nullableText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().trim().max(max, "tooLong").nullable(),
  );

export const lessonModeSchema = z.enum(["in_person", "online", "both"]);
export const sessionModeSchema = z.enum(["in_person", "online"]);
export const sessionStatusSchema = z.enum(["scheduled", "completed", "cancelled", "no_show"]);
export const attendanceStatusSchema = z.enum(["present", "absent"]);
export const paymentStatusSchema = z.enum(["paid", "pending", "overdue"]);
export const planSchema = z.enum(["free", "basic", "pro"]);

// ------------------------------------------------------------------ auth ---
export const signupSchema = z
  .object({
    full_name: z.string().trim().min(3, "tooShort").max(120, "tooLong"),
    email: emailSchema,
    phone: optionalPhone,
    password: passwordSchema,
    confirm_password: z.string(),
    wilaya: nullableText(60),
    subjects: z.array(z.string().trim().min(1)).max(14).default([]),
    levels: z.array(z.string().trim().min(1)).max(13).default([]),
    price_per_session: z.coerce.number().int().min(0).max(100000).nullable().optional(),
    lesson_mode: lessonModeSchema.default("in_person"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "errorPasswordMismatch",
    path: ["confirm_password"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "required"),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({
    token: z.string().min(10),
    password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "errorPasswordMismatch",
    path: ["confirm_password"],
  });

// -------------------------------------------------------------- students ---
export const studentSchema = z.object({
  full_name: z.string().trim().min(2, "tooShort").max(120, "tooLong"),
  level: nullableText(60),
  subject: nullableText(60),
  guardian_name: nullableText(120),
  guardian_phone: optionalPhone,
  agreed_price: z.coerce.number().int().min(0).max(100000).default(0),
  notes: nullableText(2000),
  is_active: z.coerce.boolean().default(true),
});

// -------------------------------------------------------------- sessions ---
export const sessionSchema = z.object({
  student_id: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    uuidSchema.nullable(),
  ),
  scheduled_at: z.string().datetime({ offset: true }).or(z.string().min(10)),
  duration_min: z.coerce.number().int().min(15).max(480).default(60),
  mode: sessionModeSchema.default("in_person"),
  status: sessionStatusSchema.default("scheduled"),
});

export const sessionUpdateSchema = sessionSchema.partial();

export const attendanceSchema = z.object({
  session_id: uuidSchema,
  status: attendanceStatusSchema,
});

// -------------------------------------------------------------- payments ---
export const paymentSchema = z.object({
  student_id: uuidSchema,
  month: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, "invalidNumber"),
  amount: z.coerce.number().int().min(0).max(10_000_000),
  status: z.enum(["paid", "pending"]).default("pending"),
  due_date: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  ),
});

export const paymentUpdateSchema = z.object({
  status: z.enum(["paid", "pending"]).optional(),
  amount: z.coerce.number().int().min(0).max(10_000_000).optional(),
  due_date: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  ),
});

// ---------------------------------------------------------------- offers ---
export const offerSchema = z.object({
  title: z.string().trim().min(3, "tooShort").max(120, "tooLong"),
  description: nullableText(600),
  discounted_price: z.coerce.number().int().min(0).max(10_000_000),
  is_active: z.coerce.boolean().default(true),
});

// --------------------------------------------------------------- profile ---
export const profileSchema = z.object({
  full_name: z.string().trim().min(3, "tooShort").max(120, "tooLong"),
  bio: nullableText(2000),
  subjects: z.array(z.string().trim().min(1)).max(14).default([]),
  levels: z.array(z.string().trim().min(1)).max(13).default([]),
  wilaya: nullableText(60),
  price_per_session: z.coerce.number().int().min(0).max(100000).nullable().optional(),
  lesson_mode: lessonModeSchema,
  profile_video_url: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().trim().url("invalidNumber").max(400).nullable(),
  ),
  phone: optionalPhone,
  is_public: z.coerce.boolean().default(false),
});

// ---------------------------------------------------------------- public ---
export const searchSchema = z.object({
  q: z.string().trim().max(80).optional(),
  subject: z.string().trim().max(60).optional(),
  level: z.string().trim().max(60).optional(),
  wilaya: z.string().trim().max(60).optional(),
  mode: z.enum(["in_person", "online"]).optional(),
  price_min: z.coerce.number().int().min(0).max(100000).optional(),
  price_max: z.coerce.number().int().min(0).max(100000).optional(),
  sort: z.enum(["rating", "price_asc", "price_desc", "newest"]).default("rating"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  per_page: z.coerce.number().int().min(1).max(48).default(12),
});

export const bookingSchema = z.object({
  teacher_id: uuidSchema,
  guest_name: z.string().trim().min(3, "tooShort").max(120, "tooLong"),
  guest_phone: phoneSchema,
  scheduled_at: z.string().min(10),
  mode: sessionModeSchema.default("in_person"),
  guest_note: nullableText(600),
});

export const reviewSchema = z.object({
  session_id: uuidSchema,
  review_token: uuidSchema,
  rating: z.coerce.number().int().min(1).max(5),
  comment: nullableText(1000),
  author_name: nullableText(80),
});

export const reportSchema = z.object({
  target_teacher_id: uuidSchema,
  reason: z.string().trim().min(10, "tooShort").max(1000, "tooLong"),
  reporter_contact: nullableText(160),
  reporter_type: z.enum(["visitor", "student", "guardian", "teacher"]).default("visitor"),
});

// ----------------------------------------------------------------- admin ---
export const verificationDecisionSchema = z.object({
  teacher_id: uuidSchema,
  decision: z.enum(["verified", "rejected", "pending"]),
  note: nullableText(500),
});

export const reportDecisionSchema = z.object({
  report_id: uuidSchema,
  status: z.enum(["open", "reviewed", "closed"]),
  note: nullableText(500),
});

export const planChangeSchema = z.object({
  teacher_id: uuidSchema,
  plan: planSchema,
  reason: nullableText(300),
  months: z.coerce.number().int().min(1).max(36).default(12),
});

/** Flattens a ZodError into { field: messageKey } for the UI. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
