import type { SupabaseClient } from "@supabase/supabase-js";
import { shrinkImage } from "@/lib/shrink-image";

/** Photos keep their file name for good, so the CDN may keep them a year. */
const ONE_YEAR_SECONDS = "31536000";

export interface UploadedImage {
  /** Where the file sits in the bucket, for deleting it again. */
  path: string;
  publicUrl: string;
}

/**
 * Shrink a photo in the browser, then upload it to Supabase Storage under a
 * new, unique name.
 *
 * Shrinking turns a 15 MB phone photo into about 0.5 MB, and every time
 * Vercel resizes a photo for a visitor it downloads the original from
 * Supabase, which counts against the Supabase bandwidth limit. The unique
 * name means a photo at a given address never changes, so browsers and CDNs
 * can keep it for a year.
 *
 * Throws an Error with a plain-English message the admin page can show.
 */
export async function uploadShrunkImage(
  supabase: SupabaseClient,
  file: File,
  folder: string,
  bucket = "images"
): Promise<UploadedImage> {
  const small = await shrinkImage(file);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${small.extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, small.blob, {
    contentType: small.blob.type,
    cacheControl: ONE_YEAR_SECONDS,
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl };
}
