/**
 * Fetches a cover for every book in src/data/books.json that does not have one yet, and writes
 *
 *   public/bookshelf/covers/<slug>.webp   480 px wide WebP (about 20-40 kB each)
 *   src/data/book-covers.json             size, spine colour and page count per book
 *
 * The cover comes from the entry's own "cover" URL if it has one, otherwise from Open Library
 * (by ISBN if given, else by title and author). Books it cannot find keep the typographic cover
 * the page draws, so a failed fetch never breaks the shelf.
 *
 *   pnpm covers                     fetch what's missing (run after adding a book)
 *   pnpm covers --force             fetch every cover again
 *   pnpm covers atomic-habits ...   fetch only these slugs (again)
 *
 * .github/workflows/book-covers.yml runs this when books.json changes on main.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import sharp from 'sharp';

import {
  authorsOf,
  bookSlug,
  coverKey,
  coverPalette,
  parseBooks,
  parseCovers,
  type Book,
  type Cover,
  type CoversFile,
} from '../src/lib/bookshelf';

const WEB = join(import.meta.dirname, '..');
const BOOKS = join(WEB, 'src/data/books.json');
const COVERS = join(WEB, 'src/data/book-covers.json');
const IMAGES = join(WEB, 'public/bookshelf/covers');
const PRETTIER = join(WEB, '../../node_modules/.bin/prettier');

const WIDTH = 480;
const HEADERS = { 'User-Agent': 'bookshelf-cover-fetch/1.0', Accept: '*/*' };

type Found = { image: Buffer; pages: number | null; source: string };

type OlDoc = {
  title?: string;
  cover_i?: number;
  number_of_pages_median?: number;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET with retries: Open Library is slow at times, and answers 429 or 5xx under load. */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: HEADERS,
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok || res.status === 404 || attempt === 4) return res;
    } catch (error) {
      if (attempt === 4) throw new Error(`${(error as Error).message} (${url})`);
    }
    await sleep(2000 * attempt);
  }
}

async function download(url: string): Promise<Buffer | null> {
  const res = await get(url);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

/** Below this width a cover looks soft on the card (shown about 220 px wide). */
const SHARP_ENOUGH = 260;

/** Downloads candidates in order and keeps the first sharp enough, else the widest. */
async function firstGood(
  candidates: { url: string; source: string }[],
): Promise<{ image: Buffer; source: string } | null> {
  let best: { image: Buffer; source: string; width: number } | null = null;
  for (const { url, source } of candidates) {
    const image = await download(url);
    if (!image) continue;
    const { width = 0 } = await sharp(image)
      .metadata()
      .catch(() => ({ width: 0 }));
    if (width >= SHARP_ENOUGH) return { image, source };
    if (width > (best?.width ?? 0)) best = { image, source, width };
    await sleep(300);
  }
  return best;
}

const normal = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

async function searchOpenLibrary(book: Book): Promise<OlDoc[]> {
  const params = new URLSearchParams({
    fields: 'title,cover_i,number_of_pages_median',
    limit: '10',
  });
  if (book.isbn) params.set('isbn', book.isbn);
  else {
    params.set('title', book.title);
    params.set('author', authorsOf(book.author)[0] ?? book.author);
  }
  const res = await get(`https://openlibrary.org/search.json?${params}`);
  if (!res.ok) throw new Error(`Open Library search answered ${res.status}`);
  return ((await res.json()) as { docs: OlDoc[] }).docs;
}

async function find(book: Book): Promise<Found | null> {
  if (book.cover) {
    const image = await download(book.cover);
    return image ? { image, pages: null, source: book.cover } : null;
  }
  const docs = await searchOpenLibrary(book);
  const pages = docs.find((d) => d.number_of_pages_median)?.number_of_pages_median ?? null;
  // Results whose title starts like ours first: search also returns study guides and summaries.
  const want = normal(book.title).split(' ').slice(0, 3).join(' ');
  const withCover = docs.filter((d) => d.cover_i);
  const ranked = [
    ...withCover.filter((d) => normal(d.title ?? '').startsWith(want)),
    ...withCover.filter((d) => !normal(d.title ?? '').startsWith(want)),
  ];
  const candidates = [
    // The exact edition's cover first, when the entry names one.
    ...(book.isbn
      ? [
          {
            url: `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg?default=false`,
            source: `openlibrary:isbn/${book.isbn}`,
          },
        ]
      : []),
    ...[...new Set(ranked.map((d) => d.cover_i!))].slice(0, 4).map((id) => ({
      url: `https://covers.openlibrary.org/b/id/${id}-L.jpg`,
      source: `openlibrary:${id}`,
    })),
  ];
  const found = await firstGood(candidates);
  return found ? { ...found, pages } : null;
}

async function encode(book: Book, slug: string, found: Found): Promise<Cover> {
  const meta = await sharp(found.image).metadata();
  if (!meta.width || !meta.height || meta.width < 120) {
    throw new Error(`image too small (${meta.width ?? '?'} px wide)`);
  }
  // The palette is read from a small thumbnail: enough pixels for shares, quick to bin.
  const thumb = await sharp(found.image)
    .resize(80, 120, { fit: 'fill' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer();
  const { color, accent } = coverPalette(thumb);
  const { data, info } = await sharp(found.image)
    .rotate() // honour EXIF orientation (own photos of a copy)
    .resize({ width: WIDTH, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toBuffer({ resolveWithObject: true });
  await writeFile(join(IMAGES, `${slug}.webp`), data);
  return {
    src: `/bookshelf/covers/${slug}.webp`,
    width: info.width,
    height: info.height,
    color,
    accent,
    pages: found.pages,
    source: found.source,
    key: coverKey(book),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const only = new Set(args.filter((a) => !a.startsWith('--')));

  const { books } = parseBooks(JSON.parse(await readFile(BOOKS, 'utf8')));
  const previous: CoversFile = existsSync(COVERS)
    ? parseCovers(JSON.parse(await readFile(COVERS, 'utf8')))
    : {};
  await mkdir(IMAGES, { recursive: true });

  const next: CoversFile = {};
  const missing: string[] = [];
  let fetched = 0;

  for (const book of books) {
    const slug = bookSlug(book);
    const have = previous[slug];
    const wanted = only.size === 0 ? force : only.has(slug);
    if (
      have &&
      have.key === coverKey(book) &&
      !wanted &&
      existsSync(join(WEB, 'public', have.src))
    ) {
      next[slug] = have;
      continue;
    }
    try {
      const found = await find(book);
      if (!found) {
        missing.push(`${slug} (not found)`);
        continue;
      }
      next[slug] = await encode(book, slug, found);
      fetched++;
      console.log(`✓ ${slug}  ${next[slug].width}×${next[slug].height}  ${next[slug].source}`);
    } catch (error) {
      missing.push(`${slug} (${(error as Error).message})`);
    }
    await sleep(400); // be polite to Open Library
  }

  // Covers of books that left the shelf (or lost their cover) go too.
  for (const [slug, cover] of Object.entries(previous)) {
    if (!next[slug]) {
      await unlink(join(WEB, 'public', cover.src)).catch(() => {});
      console.log(`− ${slug}  removed`);
    }
  }

  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(COVERS, `${JSON.stringify(sorted, null, 2)}\n`);

  // CI checks formatting; tidy the hand-edited file and the generated one alike.
  if (existsSync(PRETTIER)) {
    execFileSync(PRETTIER, ['--log-level', 'warn', '--write', BOOKS, COVERS], { stdio: 'inherit' });
  }

  console.log(`\n${fetched} fetched, ${Object.keys(next).length} of ${books.length} have a cover.`);
  if (missing.length) {
    console.log(`Typographic cover (add "isbn" or "cover" to the entry to fix):`);
    for (const line of missing) console.log(`  · ${line}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
