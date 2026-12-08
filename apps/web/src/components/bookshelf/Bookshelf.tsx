'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';

import { SectionHead } from '@/components/home/SectionHead';
import { formatDateRead, spineAuthor, spineLabel, type ShelfBook } from '@/lib/bookshelf';

import { BookCard, SpineFace } from './BookCard';
import { flyClose, flyOpen, prefersReducedMotion, stopAll } from './flight';
import { Stars } from './Stars';
import './bookshelf.css';

type HistoryState = { bookshelf?: string } | null;

const preloaded = new Set<string>();

/** Starts the cover download on hover or focus, so it has usually decoded by the click. */
function preload(book: ShelfBook) {
  if (!book.cover || preloaded.has(book.cover.src)) return;
  preloaded.add(book.cover.src);
  const img = new Image();
  img.decoding = 'async';
  img.src = book.cover.src;
}

/**
 * The shelf, the index and the card. A book's card is a modal <dialog> (focus stays inside,
 * Escape closes it, the page behind is inert); its URL is /bookshelf#slug, and the browser's
 * Back button closes a card that was opened by a click.
 */
export function Bookshelf({ books }: { books: ShelfBook[] }) {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const spines = useRef(new Map<string, HTMLButtonElement>());
  const current = useRef<string | null>(null);
  const busy = useRef(false);
  const closeQueued = useRef(false);

  const index = books.findIndex((b) => b.slug === openSlug);
  const book = index >= 0 ? books[index] : null;

  function showSpine(slug: string) {
    spines.current.get(slug)?.removeAttribute('data-out');
  }

  async function open(slug: string, { push }: { push: boolean }) {
    const dialog = dialogRef.current;
    const target = books.find((b) => b.slug === slug);
    if (!dialog || !target || busy.current || current.current) return;
    busy.current = true;
    current.current = slug;
    if (push) window.history.pushState({ bookshelf: slug }, '', `#${slug}`);

    const spine = spines.current.get(slug) ?? null;
    spine?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    preload(target);
    flushSync(() => setOpenSlug(slug));
    dialog.showModal();
    await flyOpen(dialog, spine, () => spine?.setAttribute('data-out', ''));

    busy.current = false;
    if (closeQueued.current) {
      closeQueued.current = false;
      void close();
    }
  }

  async function close() {
    const dialog = dialogRef.current;
    const slug = current.current;
    if (!dialog || !slug) return;
    if (busy.current) {
      closeQueued.current = true;
      return;
    }
    busy.current = true;
    const spine = spines.current.get(slug) ?? null;
    // On a phone the shelf scrolls sideways: bring the gap into view before the book returns.
    spine?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await flyClose(dialog, spine);
    finish(slug);
    spine?.focus({ preventScroll: true });
  }

  /** Puts everything back: dialog shut, spine on the shelf, no animation left running. */
  function finish(slug: string) {
    const dialog = dialogRef.current;
    if (dialog) {
      if (dialog.open) dialog.close();
      stopAll(dialog);
    }
    showSpine(slug);
    current.current = null;
    busy.current = false;
    closeQueued.current = false;
    setOpenSlug(null);
  }

  /** Close from the card (button, scrim, Escape): undo our history entry if we made one. */
  function requestClose() {
    const slug = current.current;
    if (!slug) return;
    if ((window.history.state as HistoryState)?.bookshelf === slug) {
      window.history.back(); // popstate → syncWithUrl → close()
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      void close();
    }
  }

  function openFromPage(event: React.MouseEvent, slug: string) {
    event.preventDefault();
    void open(slug, { push: true });
  }

  const syncWithUrl = useEffectEvent(() => {
    const slug = decodeURIComponent(window.location.hash.slice(1));
    const wanted = books.some((b) => b.slug === slug) ? slug : null;
    if (wanted === current.current) return;
    if (current.current) void close();
    else if (wanted) void open(wanted, { push: false });
  });

  // Back/Forward and edited fragments open and close cards.
  useEffect(() => {
    window.addEventListener('popstate', syncWithUrl);
    window.addEventListener('hashchange', syncWithUrl);
    return () => {
      window.removeEventListener('popstate', syncWithUrl);
      window.removeEventListener('hashchange', syncWithUrl);
    };
  }, []);

  // A deep link (/bookshelf#slug) takes its book down once the shelf has been put up.
  useEffect(() => {
    if (!window.location.hash) return;
    const timer = window.setTimeout(syncWithUrl, prefersReducedMotion() ? 0 : 700);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <section className="sec" aria-labelledby="bookshelf-shelf">
        <SectionHead id="bookshelf-shelf" n={1} total={2}>
          The shelf
        </SectionHead>
        <figure className="shelf-fig">
          <div className="shelf-scroll">
            <ul className="shelf">
              {books.map((b, i) => (
                <li
                  key={b.slug}
                  className="shelf-slot"
                  style={
                    {
                      '--i': i,
                      '--t': `${b.thickness}px`,
                      '--hf': b.height,
                      '--c': b.color,
                      '--ink': b.ink,
                      // Lettering is sized to fit: characters per line, and the author's length.
                      '--lines': b.spineLines.length,
                      '--tl': Math.max(...b.spineLines.map((line) => line.length)),
                      '--al': spineAuthor(b.author).length,
                    } as CSSProperties
                  }
                >
                  <button
                    ref={(el) => {
                      if (!el) return;
                      spines.current.set(b.slug, el);
                      return () => {
                        spines.current.delete(b.slug);
                      };
                    }}
                    id={b.slug}
                    type="button"
                    className="spine"
                    aria-label={spineLabel(b)}
                    aria-haspopup="dialog"
                    onClick={() => void open(b.slug, { push: true })}
                    onPointerEnter={() => preload(b)}
                    onPointerDown={() => preload(b)}
                    onFocus={() => preload(b)}
                  >
                    <SpineFace book={b} />
                  </button>
                </li>
              ))}
              <li
                className="shelf-bookend"
                aria-hidden="true"
                style={{ '--i': books.length } as CSSProperties}
              />
            </ul>
          </div>
          <figcaption>
            The shelf, newest on the left.{' '}
            <span className="hint-wide">Choose a spine to take the book down.</span>
            <span className="hint-narrow">Swipe along the shelf; tap a spine.</span>
          </figcaption>
        </figure>
      </section>

      <section className="sec bookshelf-index" aria-labelledby="bookshelf-index">
        <SectionHead id="bookshelf-index" n={2} total={2}>
          Index
        </SectionHead>
        <table className="ledger">
          <caption className="sr-only">Every book on the shelf, newest first</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Finished</th>
              <th scope="col">Rating</th>
              <th scope="col">Title and author</th>
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.slug}>
                <td>
                  <time dateTime={b.dateRead}>{formatDateRead(b.dateRead)}</time>
                </td>
                <td>
                  <Stars rating={b.rating} />
                </td>
                <td>
                  <a
                    href={`#${b.slug}`}
                    className="index-link"
                    aria-haspopup="dialog"
                    onClick={(event) => openFromPage(event, b.slug)}
                    onPointerEnter={() => preload(b)}
                  >
                    <span className="index-title">{b.title}</span>{' '}
                    <span className="index-author">{b.author}</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <dialog
        ref={dialogRef}
        className="book-dialog"
        aria-labelledby="bookshelf-card-title"
        onKeyDown={(event) => {
          // Tab wraps inside the card (a modal <dialog> alone lets it out to the browser's UI).
          if (event.key !== 'Tab') return;
          const focusable = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ];
          const first = focusable[0];
          const last = focusable.at(-1);
          if (!first || !last) return;
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        onCancel={(event) => {
          // Escape: play the way out instead of vanishing.
          event.preventDefault();
          requestClose();
        }}
        onClose={() => {
          // The browser closed it on its own (a second Escape, for one): tidy up at once.
          if (current.current) {
            const slug = current.current;
            if (window.location.hash) {
              window.history.replaceState(
                null,
                '',
                window.location.pathname + window.location.search,
              );
            }
            finish(slug);
            spines.current.get(slug)?.focus({ preventScroll: true });
          }
        }}
      >
        <div className="book-scrim" aria-hidden="true" onClick={requestClose} />
        {book && (
          <BookCard book={book} number={index + 1} total={books.length} onClose={requestClose} />
        )}
      </dialog>
    </>
  );
}
