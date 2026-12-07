/**
 * How long the site keeps what it read from Supabase, in seconds (one day).
 *
 * Admin saves, orders and the "Clear All Cache" button clear the saved data
 * by tag (revalidateTag), so visitors see a change at once. This timer only
 * catches a change made straight in the Supabase dashboard. A long timer means
 * Vercel serves pages from its CDN and reads Supabase rarely.
 *
 * Pages set their own rebuild time with `export const revalidate`, which must
 * be a plain number in each page file. Pages that don't set one rebuild on
 * this timer.
 */
export const DATA_CACHE_SECONDS = 24 * 60 * 60;

/** The error's message, or a plain fallback. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
