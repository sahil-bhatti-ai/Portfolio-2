'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState, useMemo } from 'react';
import { save } from '@/app/admin/collection/save';
import {
  type Work,
  type Activity,
  type Edition,
  type Journal,
  type Kind,
  labels,
  kinds,
  activity,
  rank,
  statuses,
  localDate,
} from './model';
import { Detail } from './Detail';
import Art from './Art';
import './collection.css';

function randomDraw() {
  return Math.random();
}
const tabs = ['Discover', 'All titles', 'Collections', 'My list', 'Journal', 'Archive'];
const empty = activity.parse({});
export default function Collection({
  works,
  editions,
  journal,
}: {
  works: Work[];
  editions: Edition[];
  journal: Journal;
}) {
  const path = usePathname();
  const [log, setLog] = useState(journal),
    [kind, setKind] = useState<Kind>(path === '/admin/library' ? 'fiction' : 'movie'),
    [tab, setTab] = useState('Discover');
  const [search, query] = useState(''),
    [tag, genre] = useState(''),
    [time, limit] = useState(0),
    [order, sort] = useState('Recommended'),
    [selected, open] = useState<Work>(),
    [group, focusGroup] = useState(''),
    [date, issue] = useState(0),
    [status, filter] = useState(''),
    [count, more] = useState(12),
    [night, dark] = useState(false);
  const [mood, setMood] = useState('');
  const [busy, setBusy] = useState(false),
    [message, tell] = useState(''),
    [error, fail] = useState('');
  const [choices, pick] = useState<Work[]>([]),
    [related, like] = useState<Work>();
  const book = kind === 'fiction' || kind === 'essay',
    current = editions[date]!,
    settings = log.settings?.data || empty;
  const catalog = useMemo(() => works.filter((w) => w.kind === kind), [works, kind]);
  const groups = current.groups.filter((g) => g.kind === kind);
  const byId = useMemo(() => new Map(works.map((w) => [w.id, w])), [works]);
  const ranked = useMemo(
    () => rank(works, log, current.picks).filter((r) => r.w.kind === kind),
    [works, log, current, kind],
  );
  const weekly = current.picks.map((i) => byId.get(i)!).filter((w) => w.kind === kind);
  const hero = weekly.find((w) => ranked.some((r) => r.w === w)) || ranked[0]?.w;
  const entry = (w: Work) => log[w.id]?.data || empty;
  function reset() {
    query('');
    setMood('');
    genre('');
    limit(0);
    sort('Recommended');
    focusGroup('');
    filter('');
    more(12);
    pick([]);
    like(undefined);
  }
  function go(t: string, k = kind) {
    reset();
    setTab(t);
    setKind(k);
    if (k !== kind)
      window.history.replaceState(
        null,
        '',
        k === 'movie' || k === 'series' ? '/admin/cinema' : '/admin/library',
      );
    issue(0);
    tell('');
    fail('');
  }
  async function commit(work: string, data: Activity) {
    setBusy(true);
    fail('');
    tell('');
    const revision = log[work]?.revision || 0;
    try {
      if (await save({ work, revision, data })) {
        setLog({ ...log, [work]: { data, revision: revision + 1 } });
        open(undefined);
        tell('Journal saved');
      } else fail('Another tab changed this entry. Copy your notes and reload.');
    } catch {
      fail('Could not save. Check your connection and sign-in, then retry.');
    } finally {
      setBusy(false);
    }
  }
  const active = groups.find((g) => g.title === group);
  const list = catalog.filter((w) => {
    const a = entry(w);
    if (
      tab === 'My list' &&
      (status === 'Favorites' ? !a.favorite : status ? a.status !== status : !log[w.id])
    )
      return false;
    if (active && !active.ids.includes(w.id)) return false;
    if (tag && !w.tags.includes(tag)) return false;
    if (mood && w.mood !== mood) return false;
    const duration = book ? w.pages : w.minutes;
    if (time && (!duration || duration > time)) return false;
    const haystack = [
      w.title,
      w.year,
      w.by,
      w.extra,
      w.reason,
      ...w.tags,
      a.shelf,
      a.notes,
      ...groups.filter((g) => g.ids.includes(w.id)).map((g) => g.title),
    ]
      .join(' ')
      .toLowerCase();
    return search
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((s) => haystack.includes(s));
  });
  const similarity = (w: Work) =>
    related
      ? (related.by === w.by ? 3 : 0) +
        related.tags.filter((t) => w.tags.includes(t)).length +
        groups.filter((g) => g.ids.includes(w.id) && g.ids.includes(related.id)).length * 3
      : 0;
  const positions = new Map(ranked.map((r, i) => [r.w, i]));
  list.sort((a, b) =>
    order === 'Newest'
      ? b.year - a.year
      : order === 'Oldest'
        ? a.year - b.year
        : order === 'Title'
          ? a.title.localeCompare(b.title)
          : related
            ? similarity(b) - similarity(a)
            : active
              ? active.ids.indexOf(a.id) - active.ids.indexOf(b.id)
              : (positions.get(a) ?? 999) - (positions.get(b) ?? 999),
  );
  const pool = list.filter(
    (w) => positions.has(w) && w !== related && (!related || similarity(w) > 0),
  );
  function surprise(n: number) {
    const options = [...pool];
    const result = [];
    while (options.length && result.length < n)
      result.push(...options.splice(Math.floor(randomDraw() * options.length), 1));
    pick(result);
  }
  function show(w: Work) {
    fail('');
    tell('');
    open(w);
  }
  function grid(items: Work[], caption = false) {
    return (
      <div className="shelf">
        {items.map((w) => (
          <button className="item" key={w.id} onClick={() => show(w)}>
            <div className="print">
              <Art name={w.id} book={book} />
              <span>{w.title.split(/:| \(/)[0]?.slice(0, 56)}</span>
            </div>
            <small>
              {w.year}
              {w.minutes ? ' · ' + w.minutes + ' min' : w.pages ? ' · ' + w.pages + ' pp' : ''}
              {entry(w).favorite ? ' ★' : ''}
            </small>
            <strong>{w.title}</strong>
            <span>
              {entry(w).status !== 'None'
                ? entry(w).status
                : caption
                  ? ranked.find((r) => r.w === w)?.why
                  : w.by}
            </span>
          </button>
        ))}
      </div>
    );
  }
  const finished = catalog.filter((w) => entry(w).finished.length);
  const inProgress = catalog.filter((w) => entry(w).status === 'In progress');
  const year = localDate().slice(0, 4);
  const completions = finished.flatMap((w) => entry(w).finished).filter((d) => d.startsWith(year));
  const allBooks = works.filter(
    (w) =>
      ['fiction', 'essay'].includes(w.kind) && entry(w).finished.some((d) => d.startsWith(year)),
  ).length;
  const visible = related ? pool : list;
  return (
    <main className={'pc ' + (book ? 'paper ' : '') + (night ? 'night' : '')}>
      <div className="wrap">
        <header>
          <Link href="/admin">← Admin</Link>
          <b>✦ &nbsp; The Private Collection</b>
          <button onClick={() => dark(!night)}>{night ? 'Default theme' : 'Night mode'}</button>
        </header>
        <nav aria-label="Libraries">
          {(['movie', 'fiction'] as const).map((k, i) => (
            <button key={k} aria-pressed={book === !!i} onClick={() => go('Discover', k)}>
              {i ? 'Athenæum' : 'Cinémathèque'}
            </button>
          ))}
        </nav>
        <div className="bar">
          <div>
            {kinds
              .filter((k) =>
                book ? ['fiction', 'essay'].includes(k) : ['movie', 'series'].includes(k),
              )
              .map((k) => (
                <button aria-pressed={kind === k} key={k} onClick={() => go('Discover', k)}>
                  {labels[k]}
                </button>
              ))}
          </div>
          <div className="tabs">
            {tabs.map((t) => (
              <button aria-pressed={t === tab} key={t} onClick={() => go(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <p role="status">{message}</p>
        {tab === 'Discover' && (
          <>
            {hero && (
              <section className="hero">
                <div className="scene">
                  <Art name={hero.id} book={book} wide />
                </div>
                <div className="copy">
                  <small>
                    № {String(editions.length).padStart(2, '0')} &nbsp; / &nbsp; {current.date}{' '}
                    &nbsp; · &nbsp; Editor’s pick
                  </small>
                  <h1>{hero.title.split(':')[0]}</h1>
                  <p>{hero.reason || groups.find((g) => g.ids.includes(hero.id))?.why}</p>
                  <div className="links">
                    <button className="solid" onClick={() => show(hero)}>
                      Explore {book ? 'book' : kind === 'movie' ? 'film' : 'series'} ↗
                    </button>
                    <button
                      className="line"
                      onClick={() => {
                        go('All titles');
                        pick([ranked[Math.floor(randomDraw() * ranked.length)]!.w]);
                      }}
                    >
                      Surprise me
                    </button>
                  </div>
                </div>
              </section>
            )}
            {inProgress.length > 0 && (
              <>
                <h2>Continue {book ? 'reading' : 'watching'}</h2>
                {grid(inProgress.slice(0, 6))}
              </>
            )}
            <h2>This week’s selection</h2>
            {grid(weekly.filter((w) => positions.has(w) && w !== hero))}
            <h2>For Sahil</h2>
            {grid(
              ranked
                .filter((r) => !weekly.includes(r.w))
                .slice(0, 6)
                .map((r) => r.w),
              true,
            )}
            <h2>From the stacks</h2>
          </>
        )}
        {(tab === 'Discover' || (tab === 'Collections' && !active)) && (
          <div className="groups">
            {groups.slice(0, tab === 'Discover' ? 3 : undefined).map((g, i) => (
              <button
                key={g.title}
                onClick={() => {
                  go('Collections');
                  focusGroup(g.title);
                  window.scrollTo(0, 0);
                }}
              >
                <small>
                  № {i + 1} / {g.ids.length} titles ↗
                </small>
                <h3>{g.title}</h3>
                <p>{g.why}</p>
              </button>
            ))}
          </div>
        )}
        {tab === 'Archive' && (
          <>
            <h2>Weekly editions</h2>
            <select aria-label="Edition date" value={date} onChange={(e) => issue(+e.target.value)}>
              {editions.map((e, i) => (
                <option value={i} key={e.date}>
                  {e.date}
                </option>
              ))}
            </select>
            {grid(weekly)}
          </>
        )}
        {(tab === 'All titles' || tab === 'My list' || active) && (
          <>
            {active && (
              <button className="line" onClick={() => go('Collections')}>
                ← All collections
              </button>
            )}
            <h2>
              {active?.title ||
                (related
                  ? 'Similar to ' + related.title
                  : tab === 'My list'
                    ? book
                      ? 'Reading list'
                      : 'Watchlist'
                    : labels[kind])}
            </h2>
            <p>{active?.why}</p>
            <div
              className="tools"
              onChangeCapture={() => {
                pick([]);
                more(12);
              }}
            >
              <input
                type="search"
                aria-label="Search"
                placeholder="Title, person, theme, notes…"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
              <select aria-label="Genre" value={tag} onChange={(e) => genre(e.target.value)}>
                <option value="">All genres</option>
                {Array.from(new Set(catalog.flatMap((w) => w.tags)))
                  .sort()
                  .map((t) => (
                    <option key={t}>{t}</option>
                  ))}
              </select>
              <select aria-label="Mood" value={mood} onChange={(e) => setMood(e.target.value)}>
                <option value="">Any mood</option>
                {Array.from(new Set(catalog.map((w) => w.mood)))
                  .filter(Boolean)
                  .sort()
                  .map((v) => (
                    <option key={v}>{v}</option>
                  ))}
              </select>
              {
                <select
                  aria-label="Time available"
                  value={time}
                  onChange={(e) => limit(+e.target.value)}
                >
                  <option value="0">{book ? 'Any page count' : 'Any length'}</option>
                  {(book ? [150, 250, 350, 500, 750] : [30, 60, 90, 120, 150, 180]).map((n) => (
                    <option key={n} value={n}>
                      ≤ {n} {book ? 'pages' : 'min'}
                    </option>
                  ))}
                </select>
              }
              {tab === 'My list' && (
                <select aria-label="Status" value={status} onChange={(e) => filter(e.target.value)}>
                  <option value="">All activity</option>
                  {[...statuses.slice(1), 'Favorites'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              <select aria-label="Sort" value={order} onChange={(e) => sort(e.target.value)}>
                {['Recommended', 'Title', 'Newest', 'Oldest'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  reset();
                  if (active) focusGroup(active.title);
                }}
              >
                Reset
              </button>
            </div>
            {tab !== 'My list' && pool.length > 0 && (
              <div className="links">
                <button className="solid" onClick={() => surprise(1)}>
                  Pick for me
                </button>
                <button className="line" onClick={() => surprise(3)}>
                  Up to three ideas
                </button>
              </div>
            )}
            {choices.length > 0 && (
              <>
                <h3>Try this</h3>
                {grid(
                  choices.filter((w) => pool.includes(w)),
                  true,
                )}
              </>
            )}
            <p>
              {visible.length
                ? visible.length + ' titles'
                : 'No titles here yet. Try another filter or save a title from Discover.'}
            </p>
            {grid(visible.slice(0, count))}
            {visible.length > count && (
              <button className="line" onClick={() => more(count + 12)}>
                Show more ↓
              </button>
            )}
          </>
        )}
        {tab === 'Journal' && (
          <>
            <h2>
              {labels[kind]} in {year}
            </h2>
            <p>
              {completions.length} completions · {inProgress.length} in progress ·{' '}
              {catalog.filter((w) => entry(w).favorite).length} favorites
            </p>
            {completions.length > 0 && (
              <div className="months">
                {Array.from({ length: 12 }, (_, i) => {
                  const n = completions.filter((d) => Number(d.slice(5, 7)) === i + 1).length;
                  return (
                    <span key={i}>
                      <meter value={n} max={completions.length} />
                      {'JFMAMJJASOND'[i]} · {n}
                    </span>
                  );
                })}
              </div>
            )}
            <h3>Discovery preferences</h3>
            <p>
              Weekly picks come first. Interests, stars and feedback on shared genres adjust the
              order. Leave the field blank for wider exploration.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                commit('settings', {
                  ...settings,
                  preferences: String(form.get('interests')),
                  goal: Number(form.get('goal')),
                });
              }}
            >
              <label>
                Interests, separated by commas
                <input
                  name="interests"
                  maxLength={500}
                  defaultValue={
                    log.settings?.data.preferences ??
                    'science,technology,physics,engineering,philosophy,business,psychology,design,strategy'
                  }
                />
              </label>
              <label>
                Annual book goal · {allBooks} read
                <input type="number" name="goal" min={0} max={10000} defaultValue={settings.goal} />
              </label>
              <button className="solid" disabled={busy}>
                Save preferences
              </button>
              <p role="alert">{error}</p>
            </form>
            <h2>Completion history</h2>
            {grid(finished.slice(0, count))}
            {finished.length > count && <button onClick={() => more(count + 12)}>Show more</button>}
          </>
        )}
        <footer>
          ✦ &nbsp; Private edition · {catalog.length} {labels[kind].toLowerCase()} · Original
          illustrated covers
        </footer>
        {selected && (
          <Detail
            work={selected}
            initial={entry(selected)}
            groups={groups.filter((g) => g.ids.includes(selected.id))}
            commit={(a) => commit(selected.id, a)}
            close={() => open(undefined)}
            similar={() => {
              go('All titles');
              like(selected);
              open(undefined);
              window.scrollTo(0, 0);
            }}
            busy={busy}
            error={error}
          />
        )}
      </div>
    </main>
  );
}
