import type { SupabaseClient } from "@supabase/supabase-js";

/** Every column that holds a link to a photo in the "images" bucket. */
const PHOTO_COLUMNS = [
  { table: "gallery_images", column: "url" },
  { table: "products", column: "image_url" },
  { table: "product_images", column: "url" },
  { table: "retail_locations", column: "image_url" },
  { table: "home_banner_slides", column: "url" },
] as const;

/**
 * The file's path in the "images" bucket if the link points at a photo in
 * its gallery/ folder, or null for any other link (a photo added by URL, or
 * one stored in another folder).
 */
export function galleryFilePath(url: string, supabaseUrl: string | undefined): string | null {
  if (!supabaseUrl) return null;
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/images/`;
  if (!url.startsWith(`${prefix}gallery/`)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]);
  // Never let a crafted link reach outside the gallery/ folder.
  if (path.split("/").some((part) => part === ".." || part === "")) return null;
  return path;
}

/**
 * After a gallery photo's row is deleted, delete its file in Storage too, so
 * deleted photos stop taking up space. Leaves the file alone when it isn't in
 * the gallery/ folder or when any other row (gallery, product, store or
 * banner) still links to it.
 *
 * Returns what happened, for logging. Never throws: the photo is already off
 * the gallery, and a file left behind does no harm.
 */
export async function removeGalleryFile(
  supabase: SupabaseClient,
  url: string,
  supabaseUrl: string | undefined
): Promise<"removed" | "not-gallery" | "still-used" | "failed"> {
  const path = galleryFilePath(url, supabaseUrl);
  if (!path) return "not-gallery";

  try {
    for (const { table, column } of PHOTO_COLUMNS) {
      const { count, error } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq(column, url);
      // If we can't check, keep the file.
      if (error) return "failed";
      if ((count ?? 0) > 0) return "still-used";
    }

    const { error } = await supabase.storage.from("images").remove([path]);
    return error ? "failed" : "removed";
  } catch {
    return "failed";
  }
}
