import type { Metadata } from 'next';

import { Bookshelf } from '@/components/bookshelf/Bookshelf';
import { JsonLd } from '@/components/content/JsonLd';
import covers from '@/data/book-covers.json';
import books from '@/data/books.json';
import {
  bookshelfJsonLd,
  formatDateRead,
  parseBooks,
  parseCovers,
  shelfStats,
  shelve,
} from '@/lib/bookshelf';
import { SITE_NAME, absoluteUrl } from '@/lib/site';

const DESCRIPTION = 'Books I’ve read, each with a rating out of five and a few lines of notes.';

export const metadata: Metadata = {
  title: 'Bookshelf',
  description: DESCRIPTION,
  alternates: { canonical: '/bookshelf' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_GB',
    title: 'Bookshelf',
    description: DESCRIPTION,
    url: '/bookshelf',
  },
};

// Read at build time. An invalid books.json fails the build with the entry and field named.
// Entries still containing "TODO:" (placeholders) show on previews and locally, never in
// production: the same rule as the rest of the site.
const SHELF = shelve(parseBooks(books), parseCovers(covers), {
  includePlaceholders: process.env.VERCEL_ENV !== 'production',
});

export default function BookshelfPage() {
  const stats = shelfStats(SHELF);
  return (
    <div className="bookshelf wide">
      {SHELF.length > 0 && (
        <JsonLd
          data={bookshelfJsonLd(SHELF, {
            url: absoluteUrl('/bookshelf'),
            reviewer: SITE_NAME,
            description: DESCRIPTION,
          })}
        />
      )}
      <header className="bookshelf-intro">
        <p className="label">Reading · Field notes</p>
        <h1>Bookshelf</h1>
        <p className="bookshelf-lede">
          Books I’ve read, each with a rating out of five and a few lines on it. Take one down from
          the shelf.
        </p>
        {stats.count > 0 && (
          <dl className="shelf-stats" aria-label="The shelf at a glance">
            <div>
              <dt>Volumes</dt>
              <dd>{stats.count}</dd>
            </div>
            <div>
              <dt>Average rating</dt>
              <dd>{stats.mean} / 5</dd>
            </div>
            <div>
              <dt>Last finished</dt>
              <dd>{stats.latest && formatDateRead(stats.latest)}</dd>
            </div>
          </dl>
        )}
      </header>
      {SHELF.length > 0 ? (
        <Bookshelf books={SHELF} />
      ) : (
        <p className="bookshelf-empty">The shelf is empty for now.</p>
      )}
    </div>
  );
}
