/**
 * A link to a photo through the site's image service on Vercel's CDN, for
 * places that can't use next/image: link previews (Open Graph) and the data
 * search engines read (JSON-LD).
 *
 * Photos in Supabase Storage are the originals, and some are over 10 MB.
 * Every download of one counts against the Supabase bandwidth limit, and
 * link previews and search engines download them often. This link gets a
 * resized copy that Vercel keeps for a month (see next.config.ts).
 *
 * Paths on this site (/images/...) are already on the CDN, so they come back
 * as they are. The width must be one of `deviceSizes` or `imageSizes` in
 * next.config.ts, or Vercel refuses the request.
 */
export function cdnImageUrl(src: string, width = 1200): string {
  if (!/^https?:\/\//.test(src)) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}
