import { asAnon } from "@/lib/db";

export interface RefItem {
  slug: string;
  name_ar: string;
  name_fr: string;
}
export interface Wilaya {
  code: number;
  name_ar: string;
  name_fr: string;
}

let cache: { wilayas: Wilaya[]; subjects: RefItem[]; levels: (RefItem & { stage: string })[] } | null =
  null;

/** Reference data changes ~never; load once per server process. */
export async function getReferenceData() {
  if (cache) return cache;
  cache = await asAnon(async (db) => ({
    wilayas: await db.query<Wilaya>("select code, name_ar, name_fr from public.wilayas order by code"),
    subjects: await db.query<RefItem>(
      "select slug, name_ar, name_fr from public.subjects_ref order by name_ar",
    ),
    levels: await db.query<RefItem & { stage: string }>(
      "select slug, name_ar, name_fr, stage from public.levels_ref",
    ),
  }));
  return cache;
}

export function refLabel(item: { name_ar: string; name_fr: string } | undefined, locale: string) {
  if (!item) return "";
  return locale === "fr" ? item.name_fr : item.name_ar;
}
