import type { CSSProperties } from 'react';

import { formatDateRead, spineAuthor, type ShelfBook } from '@/lib/bookshelf';

import { Stars } from './Stars';

/** What's printed on a spine; the same on the shelf and on the side of the book in the card. */
export function SpineFace({ book }: { book: ShelfBook }) {
  return (
    <>
      <span className="spine-title" aria-hidden="true">
        {book.spineLines.map((line, i) => (
          <span key={i} className="spine-line">
            {line}
          </span>
        ))}
      </span>
      <span className="spine-author" aria-hidden="true">
        {spineAuthor(book.author)}
      </span>
      <span className="spine-mark" aria-hidden="true" />
    </>
  );
}

/** A typeset cover for books without an image: printed in the spine's colours. */
function TypesetCover({ book }: { book: ShelfBook }) {
  return (
    <div className="typeset-cover">
      <span className="typeset-title">{book.title}</span>
      <span className="typeset-author">{book.author}</span>
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The card a book opens into: the book itself (a 3D box), then what I made of it. */
export function BookCard({
  book,
  number,
  total,
  onClose,
}: {
  book: ShelfBook;
  number: number;
  total: number;
  onClose: () => void;
}) {
  const aspect = book.cover ? book.cover.height / book.cover.width : 1.5;
  return (
    <article className="book-card" data-placeholder={book.placeholder || undefined}>
      <div className="book-card-surface" aria-hidden="true" />
      <header className="book-card-bar">
        <span>
          Vol. {pad(number)} / {pad(total)}
        </span>
        {/* First in the dialog, so it takes focus when the card opens. */}
        <button type="button" className="book-close" onClick={onClose}>
          Close <span aria-hidden="true">×</span>
        </button>
      </header>

      <div className="book-card-book">
        <div
          className="book3d"
          style={
            {
              '--ar': aspect,
              '--t': `${book.thickness}px`,
              '--c': book.color,
              '--ink': book.ink,
            } as CSSProperties
          }
        >
          <div className="book3d-front">
            {book.cover ? (
              // A plain img: the file is already a sized WebP, and it only loads once opened.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={book.cover.src}
                width={book.cover.width}
                height={book.cover.height}
                alt={`Cover of ${book.title}`}
                decoding="async"
              />
            ) : (
              <TypesetCover book={book} />
            )}
            <span className="shade" />
          </div>
          <div className="book3d-spine" aria-hidden="true">
            <SpineFace book={book} />
            <span className="shade" />
          </div>
        </div>
      </div>

      <div className="book-card-text">
        <h2 id="bookshelf-card-title" className="book-title">
          {book.title}
        </h2>
        <p className="book-author">{book.author}</p>
        <p className="book-rating">
          <Stars rating={book.rating} />
          <span className="book-rating-number" aria-hidden="true">
            {book.rating} / 5
          </span>
        </p>
        <p className="book-meta">
          Finished {formatDateRead(book.dateRead)}
          {book.tags.length > 0 && <> · {book.tags.join(', ')}</>}
        </p>
        {book.placeholder && (
          <p className="book-stamp">Placeholder: rating and notes not written yet</p>
        )}
        <div className="book-notes">
          {book.paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </div>
    </article>
  );
}
