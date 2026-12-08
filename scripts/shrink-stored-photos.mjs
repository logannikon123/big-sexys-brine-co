/**
 * One-time job: shrink the full-size photos already in Supabase Storage.
 *
 * Why: product and gallery photos were uploaded straight from a phone, at 11
 * to 17 MB each. Every time Vercel makes a resized copy for a visitor, it
 * downloads the original from Supabase, and that counts against the Supabase
 * bandwidth limit (5.5 GB a month on the free plan). New uploads are shrunk
 * in the browser now (src/lib/upload-image.ts); this does the same for the
 * photos already stored.
 *
 * What it does, for each photo over 1 MB in the "images" bucket:
 *   1. Downloads it and saves the original in photo-backups/ (ignored by git).
 *   2. Turns it the right way up and resizes it to fit 2400 x 2400 pixels,
 *      the same as the admin uploader. It keeps the format (JPEG stays JPEG).
 *      Camera details such as GPS location are dropped.
 *   3. Uploads it to the same path, so every link in the database still works.
 *      Photos that wouldn't get at least 20% smaller are left alone.
 *
 * How to run it, from the repo folder with .env.local in place:
 *   pnpm shrink-photos            Dry run: lists the big photos. Downloads
 *                                 and changes nothing.
 *   pnpm shrink-photos --apply    Shrinks them.
 *
 * Before --apply: it changes live files, so it needs Jesse's OK. Run it only
 * when Supabase isn't restricting the project. Downloading each big photo once
 * uses some bandwidth itself (the dry run shows how much).
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The service
 * role key bypasses all database security: never print it or commit it.
 */
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const BUCKET = "images";
/** Photos smaller than this are left alone. */
const MIN_BYTES = 1024 * 1024;
/** Longest side after shrinking, the same as src/lib/shrink-image.ts. */
const MAX_EDGE = 2400;
/** Keep the result only if it's at most this share of the original size. */
const KEEP_IF_UNDER = 0.8;
/** The path never changes its picture after this, so the CDN may keep it a year. */
const ONE_YEAR_SECONDS = "31536000";
const BACKUP_DIR = "photo-backups";

const ENCODERS = {
  "image/jpeg": (image) => image.jpeg({ quality: 80, mozjpeg: true }),
  "image/png": (image) => image.png({ compressionLevel: 9, adaptiveFiltering: true }),
  "image/webp": (image) => image.webp({ quality: 80 }),
};

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * The shrunk photo, or null if its type can't be shrunk here. Exported so it
 * can be tried on a local file without touching Supabase.
 */
export async function shrinkPhoto(original, type) {
  const encode = ENCODERS[type];
  if (!encode) return null;
  const image = sharp(original)
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  return encode(image).toBuffer();
}

/** Every file in the bucket, walking into folders. */
async function listAll(supabase, prefix = "") {
  const files = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(prefix, { limit: pageSize, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`Couldn't list "${prefix || "/"}": ${error.message}`);
    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        // A folder.
        files.push(...(await listAll(supabase, fullPath)));
      } else {
        files.push({
          path: fullPath,
          size: item.metadata?.size ?? 0,
          type: item.metadata?.mimetype ?? "",
        });
      }
    }
    if (data.length < pageSize) break;
  }
  return files;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set. Run it as `pnpm shrink-photos`, which reads .env.local."
    );
    process.exit(1);
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const files = await listAll(supabase);
  const big = files.filter((f) => f.size >= MIN_BYTES);
  const total = big.reduce((sum, f) => sum + f.size, 0);
  console.log(
    `${files.length} files in "${BUCKET}". ${big.length} ${big.length === 1 ? "is" : "are"} over ${mb(MIN_BYTES)}, ${mb(total)} in all.`
  );
  for (const f of big) {
    const note = ENCODERS[f.type] ? "" : `  (skipped: can't shrink ${f.type || "unknown type"})`;
    console.log(`  ${mb(f.size).padStart(8)}  ${f.path}${note}`);
  }

  if (!apply) {
    console.log(
      `\nDry run: nothing downloaded or changed. --apply would download about ${mb(total)} once, then shrink these in place.`
    );
    return;
  }

  let before = 0;
  let after = 0;
  let failed = 0;
  for (const f of big) {
    if (!ENCODERS[f.type]) continue;
    try {
      const { data: blob, error: downloadError } = await supabase.storage.from(BUCKET).download(f.path);
      if (downloadError) throw new Error(`download failed: ${downloadError.message}`);
      const original = Buffer.from(await blob.arrayBuffer());

      // Keep the original on this computer before changing anything.
      const backupPath = path.join(BACKUP_DIR, f.path);
      await mkdir(path.dirname(backupPath), { recursive: true });
      await writeFile(backupPath, original);

      const smaller = await shrinkPhoto(original, f.type);
      if (!smaller || smaller.length > original.length * KEEP_IF_UNDER) {
        console.log(`  kept     ${f.path} (shrinking saved too little)`);
        continue;
      }

      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(f.path, smaller, {
        upsert: true,
        contentType: f.type,
        cacheControl: ONE_YEAR_SECONDS,
      });
      if (uploadError) throw new Error(`upload failed: ${uploadError.message}`);

      before += original.length;
      after += smaller.length;
      console.log(`  shrunk   ${f.path}: ${mb(original.length)} -> ${mb(smaller.length)}`);
    } catch (error) {
      failed += 1;
      console.error(`  FAILED   ${f.path}: ${error instanceof Error ? error.message : error}`);
    }
  }

  console.log(`\nDone. ${mb(before)} of photos are now ${mb(after)}. Originals are in ${BACKUP_DIR}/.`);
  if (failed > 0) {
    console.error(`${failed} photo(s) failed. They are unchanged in Supabase; run the script again to retry.`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
