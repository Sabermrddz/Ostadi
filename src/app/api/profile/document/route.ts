import { requireTeacher } from "@/lib/auth";
import { fail, handle, ok } from "@/lib/api";
import { BUCKET_VERIFICATION, UploadError, getStorage } from "@/lib/storage";
import { setVerificationDocument } from "@/lib/services/teachers";

/**
 * Identity documents. Stored in a PRIVATE bucket; the path is written to
 * teachers.verification_document_url, a column anon has no grant on. Only the
 * admin route can stream the file back.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const form = await request.formData();
    const file = form.get("document");
    if (!(file instanceof File)) return fail("FILE_REQUIRED", 422);

    try {
      const stored = await getStorage().upload(BUCKET_VERIFICATION, file, { prefix: user.teacherId });
      const teacher = await setVerificationDocument(user.userId, user.teacherId, stored.path);
      return ok({ path: stored.path, verification_status: teacher!.verification_status });
    } catch (err) {
      if (err instanceof UploadError) return fail(err.code, 422);
      throw err;
    }
  });
}
