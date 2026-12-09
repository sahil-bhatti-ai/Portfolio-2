import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import committedCovers from '@/data/book-covers.json';
import committedBooks from '@/data/books.json';
import {
  authorsOf,
  bookSlug,
  bookshelfJsonLd,
  contrast,
  coverKey,
  coverPalette,
  FALLBACK_SPINES,
  formatDateRead,
  parseBooks,
  parseCovers,
  shelfStats,
  shelve,
  spineAuthor,
  spineColours,
  spineHeight,
  spineThickness,
  spineTitleLines,
  toParagraphs,
  type Book,
  type CoversFile,
} from '@/lib/bookshelf';

const PUBLIC = join(import.meta.dirname, '../../public');

const book = (over: Partial<Book> = {}): Book => ({
  title: 'A Book',
  author: 'Some Author',
  dateRead: '2025-03',
  rating: 4,
  notes: 'Good.',
  tags: [],
  ...over,
});

describe('bookshelf data files', () => {
  it('books.json and book-covers.json match their schemas', () => {
    expect(() => parseBooks(committedBooks)).not.toThrow();
    expect(() => parseCovers(committedCovers)).not.toThrow();
  });

  it('every cover in the manifest exists, and every cover file is in the manifest', () => {
    const covers = parseCovers(committedCovers);
    for (const cover of Object.values(covers)) {
      expect(existsSync(join(PUBLIC, cover.src)), cover.src).toBe(true);
    }
    const dir = join(PUBLIC, 'bookshelf/covers');
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')) : [];
    const listed = new Set(Object.values(covers).map((c) => c.src.split('/').at(-1)));
    expect(files.filter((f) => !listed.has(f))).toEqual([]);
  });

  it('every manifest entry belongs to a book on the shelf', () => {
    const slugs = new Set(parseBooks(committedBooks).books.map(bookSlug));
    expect(Object.keys(parseCovers(committedCovers)).filter((s) => !slugs.has(s))).toEqual([]);
  });
});

describe('books.json schema', () => {
  it('accepts years, months and days, and half stars', () => {
    expect(() =>
      parseBooks({
        books: [
          book({ title: 'One', dateRead: '2025' }),
          book({ title: 'Two', dateRead: '2025-03-14', rating: 4.5 }),
        ],
      }),
    ).not.toThrow();
  });

  it.each([
    ['rating 0', { rating: 0 }],
    ['rating 6', { rating: 6 }],
    ['rating 4.3', { rating: 4.3 }],
    ['month 13', { dateRead: '2025-13' }],
    ['a free-text date', { dateRead: 'March 2025' }],
    ['an ISBN with dashes', { isbn: '978-0-13-468599-1' }],
    ['an http cover', { cover: 'http://example.com/c.jpg' }],
    ['an empty title', { title: ' ' }],
  ])('rejects %s', (_label, over) => {
    expect(() => parseBooks({ books: [book(over as Partial<Book>)] })).toThrow(/books\.json/);
  });

  it('rejects unknown fields, so a typo is not silently ignored', () => {
    expect(() => parseBooks({ books: [{ ...book(), ratng: 3 }] })).toThrow(/ratng/);
  });

  it('names both entries when two books would share a URL', () => {
    expect(() =>
      parseBooks({ books: [book({ title: 'Dune' }), book({ title: 'Dune!' })] }),
    ).toThrow(/same slug as entry 0 \("dune"\)/);
    expect(() =>
      parseBooks({ books: [book({ title: 'Dune' }), book({ title: 'Dune', slug: 'dune-2' })] }),
    ).not.toThrow();
  });

  it('keeps slugs clear of the page’s own ids', () => {
    expect(() => parseBooks({ books: [book({ title: 'Content' })] })).toThrow(/reserved/);
    expect(() => parseBooks({ books: [book({ slug: 'bookshelf-index' })] })).toThrow(/reserved/);
  });
});

describe('shelve', () => {
  const file = parseBooks({
    books: [
      book({ title: 'Old', dateRead: '2023-01' }),
      book({ title: 'New', dateRead: '2026-05' }),
      book({ title: 'Draft', dateRead: '2026-09', notes: 'TODO: write this' }),
    ],
  });

  it('puts the newest first and leaves placeholders off unless asked', () => {
    expect(shelve(file, {}, { includePlaceholders: false }).map((b) => b.title)).toEqual([
      'New',
      'Old',
    ]);
    const all = shelve(file, {}, { includePlaceholders: true });
    expect(all.map((b) => b.title)).toEqual(['Draft', 'New', 'Old']);
    expect(all[0]!.placeholder).toBe(true);
  });

  it('uses a cover only if it was fetched for the entry as it stands now', () => {
    const covers: CoversFile = {
      new: {
        src: '/bookshelf/covers/new.webp',
        width: 300,
        height: 450,
        color: '#123456',
        accent: null,
        pages: 400,
        source: 'test',
        key: coverKey(book({ title: 'New' })),
      },
      old: {
        src: '/bookshelf/covers/old.webp',
        width: 300,
        height: 450,
        color: '#123456',
        accent: null,
        pages: 400,
        source: 'test',
        key: 'isbn:0000000000',
      },
    };
    const [fresh, stale] = shelve(file, covers, { includePlaceholders: false });
    expect(fresh!.cover?.src).toBe('/bookshelf/covers/new.webp');
    expect(fresh!.thickness).toBe(spineThickness(400, 0));
    expect(stale!.cover).toBeNull();
  });

  it('is deterministic, so the server and the browser draw the same spines', () => {
    expect(shelve(file, {}, { includePlaceholders: true })).toEqual(
      shelve(file, {}, { includePlaceholders: true }),
    );
  });
});

describe('spine colours', () => {
  it('always letters the spine at 4.5:1 or better, whatever the cover', () => {
    const levels = [0, 40, 85, 128, 170, 210, 255];
    const hex = (n: number) => n.toString(16).padStart(2, '0');
    for (const r of levels)
      for (const g of levels)
        for (const b of levels) {
          const base = `#${hex(r)}${hex(g)}${hex(b)}`;
          for (const accent of [null, '#e41434', '#f5d005', '#8fd2db']) {
            const { color, ink } = spineColours(base, accent);
            expect(contrast(color, ink), `${base} / ${accent}`).toBeGreaterThanOrEqual(4.5);
          }
        }
  });

  it('letters in the cover’s accent when it can be made to read', () => {
    expect(spineColours('#fdfaf9', '#c97261').ink).not.toBe('#21201a');
    expect(spineColours('#082011', '#b5883e')).toEqual({ color: '#082011', ink: '#b5883e' });
  });

  it('fallback spines are all lettered legibly', () => {
    for (const c of FALLBACK_SPINES) {
      const { color, ink } = spineColours(c);
      expect(contrast(color, ink)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reads a cover’s main colour and accent from its pixels', () => {
    const px = (rgb: number[], n: number) => Array.from({ length: n }, () => rgb).flat();
    // Mostly black type on a big yellow field: the spine is yellow.
    const yellow = coverPalette([...px([8, 8, 8], 55), ...px([242, 207, 7], 45)]);
    expect(yellow.color).toBe('#f2cf07');
    // White with a red title: white spine, red accent.
    const white = coverPalette([...px([252, 252, 252], 90), ...px([228, 23, 53], 10)]);
    expect(white).toEqual({ color: '#fcfcfc', accent: '#e41735' });
    // A grey cover has no accent.
    expect(coverPalette(px([120, 120, 120], 50)).accent).toBeNull();
  });
});

describe('bookshelf words and shapes', () => {
  it('formats the date read', () => {
    expect(formatDateRead('2025')).toBe('2025');
    expect(formatDateRead('2025-03')).toBe('March 2025');
    expect(formatDateRead('2025-03-04')).toBe('4 March 2025');
  });

  it('prints surnames on the spine', () => {
    expect(spineAuthor('Richard P. Feynman')).toBe('Feynman');
    expect(spineAuthor('David Thomas and Andrew Hunt')).toBe('Thomas & Hunt');
    expect(authorsOf('A, B & C')).toEqual(['A', 'B', 'C']);
  });

  it('splits notes into paragraphs on blank lines', () => {
    expect(toParagraphs('One\nline.\n\n  Two.  \n')).toEqual(['One line.', 'Two.']);
  });

  it('keeps spines in a plausible range', () => {
    for (const pages of [null, 50, 300, 2000]) {
      for (const seed of [0, 7, 2 ** 31]) {
        const t = spineThickness(pages, seed);
        expect(t).toBeGreaterThanOrEqual(36);
        expect(t).toBeLessThanOrEqual(64);
        const h = spineHeight(seed);
        expect(h).toBeGreaterThanOrEqual(0.8);
        expect(h).toBeLessThanOrEqual(1);
      }
    }
  });

  it('sets long titles on thick spines in balanced lines, never dropping a word', () => {
    expect(spineTitleLines('Sapiens', 60)).toEqual(['Sapiens']);
    expect(spineTitleLines('The Alignment Problem', 46)).toEqual(['The Alignment', 'Problem']);
    expect(spineTitleLines('The Alignment Problem', 38)).toEqual(['The Alignment Problem']);
    expect(spineTitleLines('Designing Data-Intensive Applications', 50)).toEqual([
      'Designing Data-',
      'Intensive Applications',
    ]);
    const long = 'Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow';
    const lines = spineTitleLines(long, 64);
    expect(lines).toHaveLength(3);
    expect(lines.join(' ').replace(/- /g, '-')).toBe(long);
  });

  it('summarises the shelf', () => {
    expect(shelfStats([])).toEqual({ count: 0, mean: null, latest: null });
    expect(
      shelfStats([
        { rating: 4, dateRead: '2024-01' },
        { rating: 4.5, dateRead: '2026-02' },
        { rating: 5, dateRead: '2025' },
      ]),
    ).toEqual({ count: 3, mean: 4.5, latest: '2026-02' });
  });

  it('describes each book and review in structured data', () => {
    const [b] = shelve(
      parseBooks({ books: [book({ title: 'Dune', author: 'A and B', isbn: '0441013597' })] }),
      {},
      { includePlaceholders: false },
    );
    const ld = bookshelfJsonLd([b!], {
      url: 'https://example.com/bookshelf',
      reviewer: 'Me',
      description: 'd',
    });
    const item = ld.mainEntity.itemListElement[0]!.item;
    expect(item.url).toBe('https://example.com/bookshelf#dune');
    expect(item.author).toEqual([
      { '@type': 'Person', name: 'A' },
      { '@type': 'Person', name: 'B' },
    ]);
    expect(item.review.reviewRating).toMatchObject({ ratingValue: 4, bestRating: 5 });
    expect(item.isbn).toBe('0441013597');
  });
});
