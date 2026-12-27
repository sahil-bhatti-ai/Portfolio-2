import { useEffect, useRef, useState } from 'react';
import { type Activity, type Work, type Edition, localDate, statuses } from './model';
import Art from './Art';

export function Overlay({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button className="close" aria-label="Close" onClick={close}>
        ×
      </button>
      {children}
    </dialog>
  );
}
export function Detail({
  work: w,
  initial,
  groups,
  commit,
  close,
  similar,
  busy,
  error,
}: {
  work: Work;
  initial: Activity;
  groups: Edition['groups'];
  commit: (a: Activity) => void;
  close: () => void;
  similar: () => void;
  busy: boolean;
  error: string;
}) {
  const [a, set] = useState(initial);
  const book = ['essay', 'fiction'].includes(w.kind),
    series = w.kind === 'series';
  const change = (patch: Partial<Activity>) => set({ ...a, ...patch });
  const query = encodeURIComponent(w.title + ' ' + w.year);
  const sources = book
    ? [
        ['Goodreads', w.source],
        ['Goodbooks snapshot', 'https://github.com/zygmuntz/goodbooks-10k'],
        ['Open Library search', 'https://openlibrary.org/search?q=' + query],
      ]
    : [
        [series ? 'TVmaze' : 'IMDb snapshot', w.source],
        ['IMDb search', 'https://www.imdb.com/find/?q=' + query],
        ['Rotten Tomatoes search', 'https://www.rottentomatoes.com/search?search=' + query],
        [
          'JustWatch India search',
          'https://www.justwatch.com/in/search?q=' + encodeURIComponent(w.title),
        ],
      ];
  function leave(action: () => void) {
    if (!busy && (a === initial || window.confirm('Discard unsaved edits?'))) action();
  }
  return (
    <Overlay title={w.title} close={() => leave(close)}>
      <div className="vignette">
        <Art book={book} name={w.id} />
      </div>
      <small>
        {w.year} {w.minutes && ' · ' + w.minutes + ' min' + (series ? ' per episode' : '')}
      </small>
      <h2>{w.title}</h2>
      <p>{w.by}</p>
      <p>{w.extra}</p>
      {w.editionLink && (
        <p>
          <a href={w.editionLink} target="_blank" rel="noreferrer">
            Open Library edition ↗
          </a>{' '}
          · {w.publisher}{' '}
          {w.pages && (
            <>
              {' '}
              · {w.pages} pages · ~{Math.ceil(w.pages / 30)} hours at 30 pages/hour
              {a.progress > 0 &&
                ' · ' + Math.min(100, Math.floor((a.progress / w.pages) * 100)) + '% read'}
            </>
          )}
        </p>
      )}
      {w.seasons && (
        <p>
          {w.seasons} seasons {w.episodes && ' · ' + w.episodes + ' episodes'}
        </p>
      )}
      {w.mood && <p>Editor’s mood · {w.mood}</p>}
      <p>{w.tags.join(' • ')}</p>
      {w.reason && <blockquote>{w.reason}</blockquote>}
      {groups.map((g) => (
        <p key={g.title}>
          <strong>{g.title}</strong> · {g.why}
        </p>
      ))}
      <button className="line" onClick={() => leave(similar)}>
        More like this ↗
      </button>
      <hr />
      <small>Sources · retrieved {w.checked}</small>
      <p>
        {w.score} {series ? '' : '(historical snapshot)'}
      </p>
      {w.tomatoLink && (
        <a href={w.tomatoLink} target="_blank" rel="noreferrer">
          Tomatometer · {w.tomato}% ↗
        </a>
      )}
      <div className="links">
        {sources.map(([name, url]) => (
          <a key={name} rel="noreferrer" target="_blank" href={url}>
            {name} ↗
          </a>
        ))}
      </div>
      <hr />
      <h3>My journal</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit(a);
        }}
      >
        <div className="fields">
          <label>
            Status
            <select
              value={a.status}
              onChange={(e) => {
                const status = e.target.value as Activity['status'];
                change({
                  status,
                  started: status === 'In progress' && !a.started ? localDate() : a.started,
                  finished:
                    status === 'Finished' && a.status !== 'Finished'
                      ? [...a.finished, localDate()]
                      : a.finished,
                });
              }}
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s === 'Saved' ? (book ? 'Want to read' : 'Want to watch') : s}
                </option>
              ))}
            </select>
          </label>
          <label>
            My rating
            <select value={a.rating} onChange={(e) => change({ rating: +e.target.value })}>
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n ? '★'.repeat(n) : 'Unrated'}
                </option>
              ))}
            </select>
          </label>
          {series && (
            <label>
              Season
              <input
                type="number"
                min="0"
                max="500"
                value={a.season}
                onChange={(e) => change({ season: +e.target.value })}
              />
            </label>
          )}
          <label>
            {book ? 'Page' : series ? 'Episode' : 'Minute'}
            <input
              type="number"
              min="0"
              max={book || series ? 100000 : w.minutes || 100000}
              value={a.progress}
              onChange={(e) => change({ progress: +e.target.value })}
            />
          </label>
          <label>
            Started
            <input
              type="date"
              value={a.started}
              onChange={(e) => change({ started: e.target.value })}
            />
          </label>
          <label>
            My shelf
            <input
              maxLength={80}
              value={a.shelf}
              onChange={(e) => change({ shelf: e.target.value })}
            />
          </label>
        </div>
        {a.finished.map((date, i) => (
          <div key={i} className="links">
            <label>
              Completed {i + 1}
              <input
                type="date"
                required
                value={date}
                onChange={(e) =>
                  change({ finished: a.finished.map((v, j) => (i === j ? e.target.value : v)) })
                }
              />
            </label>
            <button
              type="button"
              onClick={() =>
                change({
                  finished: a.finished.filter((_, j) => j !== i),
                  status: a.finished.length === 1 ? 'None' : a.status,
                })
              }
            >
              Remove date
            </button>
          </div>
        ))}
        {a.status === 'Finished' && (
          <button
            type="button"
            className="line"
            onClick={() =>
              change({ status: 'In progress', progress: 0, season: 0, started: localDate() })
            }
          >
            Start again
          </button>
        )}
        <label>
          <input
            type="checkbox"
            checked={a.favorite}
            onChange={(e) => change({ favorite: e.target.checked })}
          />{' '}
          Favorite
        </label>
        <label>
          Private notes
          <textarea
            rows={4}
            value={a.notes}
            maxLength={12000}
            onChange={(e) => change({ notes: e.target.value })}
          />
        </label>
        <p role="alert">{error}</p>
        <button className="solid" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </Overlay>
  );
}
