'use client';

import { useState } from 'react';

import { fell } from './fonts';
import { hash, type Item } from './parse';
import { Importer, Modal, Rooms } from './Shared';
import { sections, useVault, type WorldProps } from './useVault';
import './shared.css';
import './books.css';

const CLOTH = [
  ['#6d1f24', '#e8c477'],
  ['#1f4a3d', '#e6cf94'],
  ['#1d3357', '#dfc27d'],
  ['#7a4a1c', '#f7dfa7'],
  ['#3e2350', '#e5c07b'],
  ['#d9c7a0', '#5b2318'],
  ['#23262e', '#d6a95b'],
  ['#8b3a1e', '#f6d9a0'],
  ['#4b5a35', '#f1deaa'],
  ['#a88a56', '#2f1a10'],
] as const;

function Spine({ item, done, open }: { item: Item; done: boolean; open: () => void }) {
  const h = hash(item.id);
  const [cloth, gilt] = CLOTH[h % CLOTH.length]!;
  const name = item.title.split(': ')[0]!;
  const style = {
    '--cloth': cloth,
    '--gilt': gilt,
    '--tall': `${204 + ((h >> 5) % 5) * 9}px`,
    '--wide': `${(name.length > 30 ? 72 : name.length > 18 ? 54 : 36) + ((h >> 9) % 4) * 3}px`,
  } as React.CSSProperties;
  return (
    <button
      className="spine"
      style={style}
      data-band={(h >> 3) % 4}
      data-done={done || undefined}
      title={`${item.title} — ${item.by ?? ''}`}
      aria-label={`${item.title} by ${item.by ?? 'unknown'}${done ? ', read' : ''}`}
      onClick={open}
    >
      <span>{name}</span>
    </button>
  );
}

function Trinket({ kind }: { kind: number }) {
  if (kind === 0)
    return (
      <i className="trinket candle" aria-hidden="true">
        <b />
      </i>
    );
  return (
    <svg className="trinket" viewBox="0 0 80 110" aria-hidden="true" fill="none">
      {kind === 1 ? (
        <g stroke="#d9a952" strokeWidth="3">
          <circle cx="40" cy="44" r="27" fill="#285a63" />
          <path
            d="M24 30q12-9 18 2t-8 14-10 0ZM44 52q14-8 17-2t-11 14Z"
            fill="#a9b36a"
            stroke="none"
          />
          <path d="M18 14a37 37 0 1 0 50 54M40 81v16M20 106q20-14 40 0Z" />
        </g>
      ) : (
        <g stroke="#d9a952" strokeWidth="4" strokeLinejoin="round">
          <path d="M16 12h48M16 104h48" strokeLinecap="round" />
          <path d="M22 14q0 28 18 44Q22 74 22 102h36q0-28-18-44Q58 42 58 14Z" fill="#cde4e033" />
          <path d="M28 34h24L40 54ZM26 100q14-24 28 0Z" fill="#e9c98a" stroke="none" />
          <path d="M40 54v34" strokeWidth="1.5" strokeDasharray="3 3" />
        </g>
      )}
    </svg>
  );
}

function Window() {
  return (
    <svg className="window" viewBox="0 0 300 380" aria-hidden="true">
      <defs>
        <linearGradient id="v-night" x2="0" y2="1">
          <stop stopColor="#0c1636" />
          <stop offset="1" stopColor="#41568b" />
        </linearGradient>
        <clipPath id="v-arch">
          <path d="M20 370V150a130 130 0 0 1 260 0V370Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#v-arch)">
        <path fill="url(#v-night)" d="M0 0h300v380H0Z" />
        {Array.from({ length: 46 }, (_, i) => (
          <circle
            key={i}
            className="star"
            style={{ animationDelay: `${(i % 9) * -0.7}s` }}
            cx={(i * 73) % 300}
            cy={(i * 41) % 260}
            r={i % 7 ? 0.9 : 2}
            fill="#fff3cf"
          />
        ))}
        <circle cx="196" cy="118" r="62" fill="#ffefc1" opacity=".1" />
        <circle cx="196" cy="118" r="41" fill="#ffefc1" />
        <circle cx="183" cy="108" r="8" fill="#e8d29b" />
        <circle cx="207" cy="130" r="11" fill="#e8d29b" />
        <path
          fill="#0a1026"
          d="M0 380V300l30-8v-34l16-28 16 28v28l40 8v-60l22-44 22 44v66l34-6 8-30 12 28 40 8v-46l14-24 14 24v52l32 10v64Z"
        />
        <g fill="#ffc75f">
          <path d="M42 264h7v12h-7ZM119 246h9v16h-9ZM238 270h7v12h-7ZM60 316h7v9h-7ZM180 320h7v9h-7Z" />
        </g>
      </g>
      <g fill="none" stroke="#5a3218" strokeWidth="12">
        <path d="M20 370V150a130 130 0 0 1 260 0V370Z" />
        <path strokeWidth="6" d="M150 20V370M20 160H280M20 268H280" />
      </g>
      <path stroke="#d9a952" strokeWidth="2" fill="none" d="M12 372V150a138 138 0 0 1 276 0V372" />
    </svg>
  );
}

export function Books({ items, done: initial, blurbs }: WorldProps) {
  const v = useVault(items, initial);
  const [wing, setWing] = useState('');
  const shown = v.found.filter((i) => !wing || i.id.startsWith(wing + ':'));
  const pick = v.picked;
  return (
    <main className={`vault vb ${fell.variable}`}>
      <div className="dust" aria-hidden="true">
        {Array.from({ length: 22 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              animationDelay: `${i * -1.9}s`,
              animationDuration: `${17 + (i % 6) * 4}s`,
            }}
          />
        ))}
      </div>
      <div className="wrap">
        <Rooms here="/admin/books" />
        <header className="hero">
          <div>
            <p className="orn" aria-hidden="true">
              ❦ ── ✦ ── ❦
            </p>
            <h1>The Library After Dark</h1>
            <p>
              {items.length
                ? `${items.length} books on the shelves. ${v.finished} read so far.`
                : 'The shelves are empty.'}
            </p>
            {items.length > 0 && (
              <>
                <div
                  className="ribbon"
                  role="progressbar"
                  aria-label="Books read"
                  aria-valuemin={0}
                  aria-valuemax={items.length}
                  aria-valuenow={v.finished}
                >
                  <i style={{ width: `${(v.finished / items.length) * 100}%` }} />
                </div>
                <button className="seal" onClick={() => v.surprise(shown)}>
                  Pull a book for me
                </button>
              </>
            )}
          </div>
          <Window />
        </header>
        {items.length > 0 && (
          <div className="controls">
            <input
              type="search"
              aria-label="Search books"
              placeholder="Title, author or shelf"
              value={v.search}
              onChange={(e) => v.setSearch(e.target.value)}
            />
            <select aria-label="Wing" value={wing} onChange={(e) => setWing(e.target.value)}>
              <option value="">Both wings</option>
              <option value="fiction">Fiction</option>
              <option value="nonfiction">Nonfiction</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={v.hide}
                onChange={(e) => v.setHide(e.target.checked)}
              />
              Hide read
            </label>
          </div>
        )}
        <p className="alert" role="alert">
          {v.error}
        </p>
        {(['fiction', 'nonfiction'] as const).map((w) => {
          const list = shown.filter((i) => i.id.startsWith(w + ':'));
          if (!list.length) return null;
          return (
            <section key={w}>
              <h2 className="wing">{w === 'fiction' ? 'Fiction' : 'Nonfiction'}</h2>
              {sections(list).map(([key, books], n) => (
                <section className="case" key={key}>
                  <h3>
                    <span>{books[0]!.section}</span>
                  </h3>
                  {blurbs[books[0]!.section] && (
                    <p className="blurb">{blurbs[books[0]!.section]}</p>
                  )}
                  <div className="shelf">
                    {books.flatMap((b, i) => [
                      ...(i % 19 === 11
                        ? [<Trinket key={'t' + i} kind={(n + Math.floor(i / 19)) % 3} />]
                        : []),
                      <Spine key={b.id} item={b} done={v.done.has(b.id)} open={() => v.pick(b)} />,
                    ])}
                  </div>
                </section>
              ))}
            </section>
          );
        })}
        {items.length > 0 && !shown.length && (
          <p className="none">Nothing on these shelves matches. Try another search.</p>
        )}
        <Importer open={!items.length} />
      </div>
      {pick && (
        <Modal key={pick.id} label={pick.title} close={() => v.pick(null)}>
          <div className="volume">
            <div className="plate">
              <p className="orn" aria-hidden="true">
                ✦ ❦ ✦
              </p>
              <h2>{pick.title}</h2>
              <p className="by">{pick.by}</p>
              <p className="orn" aria-hidden="true">
                ───── ◆ ─────
              </p>
              {pick.note && <p className="note">{pick.note}</p>}
              <p className="where">{[pick.section, pick.chosen].filter(Boolean).join(' · ')}</p>
              {v.done.has(pick.id) && <b className="exlibris">Read</b>}
              <div className="acts">
                <button className="seal" onClick={() => v.toggle(pick.id)}>
                  {v.done.has(pick.id) ? 'Mark unread' : 'Mark as read'}
                </button>
                <button className="quiet" onClick={() => v.surprise(shown)}>
                  Pull another
                </button>
                <a
                  className="quiet"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    'https://www.goodreads.com/search?q=' +
                    encodeURIComponent(`${pick.title} ${pick.by ?? ''}`)
                  }
                >
                  Goodreads ↗
                </a>
              </div>
              <p role="alert">{v.error}</p>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
