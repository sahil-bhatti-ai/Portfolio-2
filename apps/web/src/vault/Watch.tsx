'use client';

import { useState } from 'react';

import { limelight } from './fonts';
import { hash, type Item } from './parse';
import { Importer, Modal, Rooms } from './Shared';
import { sections, useVault, type WorldProps } from './useVault';
import './shared.css';
import './watch.css';

const STOCK = ['#f3dfb0', '#f0b8a0', '#b9d6c3', '#f2cd74', '#bccbe4', '#e8bfd0'];
const SETS = ['#a5482f', '#2f6f73', '#c48a2c', '#5a4a80', '#6e7a3a'];

function Reel() {
  return (
    <svg className="reel" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#1a1013" stroke="#e5b85c" strokeWidth="4" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle
          key={a}
          cx="60"
          cy="27"
          r="13"
          fill="#e5b85c"
          transform={`rotate(${a} 60 60)`}
          opacity=".85"
        />
      ))}
      <circle cx="60" cy="60" r="8" fill="#e5b85c" />
    </svg>
  );
}

function Ticket({ item, done, toggle }: { item: Item; done: boolean; toggle: () => void }) {
  const h = hash(item.id);
  const row = 'ABCDEFGHJKLMNP'[h % 14];
  const tv = item.medium === 'tv';
  const style = {
    '--stock': STOCK[h % STOCK.length],
    '--case': SETS[h % SETS.length],
    '--tilt': `${((h >> 4) % 5) * 0.4 - 0.8}deg`,
  } as React.CSSProperties;
  const label = `${done ? 'Mark unwatched' : 'Mark watched'}: ${item.title}`;
  const detail = [item.year, item.place].filter(Boolean).join(' · ');
  return tv ? (
    <button className="tube" style={style} aria-pressed={done} aria-label={label} onClick={toggle}>
      <span className="glass">
        <strong>{item.title}</strong>
        {detail && <small>{detail}</small>}
        {item.note && <span>{item.note}</span>}
        {done && <em>Seen</em>}
      </span>
      <span className="knobs" aria-hidden="true">
        <i />
        <i />
        CH {(h % 88) + 2}
      </span>
    </button>
  ) : (
    <button
      className="ticket"
      style={style}
      aria-pressed={done}
      aria-label={label}
      onClick={toggle}
    >
      <span className="body">
        <small>Admit one{detail && ' · ' + detail}</small>
        <strong>{item.title}</strong>
        {item.note && <span>{item.note}</span>}
      </span>
      <span className="stub" aria-hidden="true">
        ROW {row}
        <b>{(h % 40) + 1}</b>
      </span>
      {done && <em>Seen</em>}
    </button>
  );
}

export function Watch({ items, done: initial }: WorldProps) {
  const v = useVault(items, initial);
  const [medium, setMedium] = useState('');
  const [bill, setBill] = useState('');
  const shown = v.found.filter(
    (i) => (!medium || i.medium === medium) && (!bill || i.group === bill),
  );
  const pick = v.picked;
  const count = (m: string) => items.filter((i) => i.medium === m).length;
  return (
    <main className={`vault vw ${limelight.variable}`}>
      <div className="stage">
        <div className="curtain" aria-hidden="true" />
        <div className="curtain right" aria-hidden="true" />
        <div className="valance" aria-hidden="true" />
        <div className="wrap">
          <Rooms here="/admin/watch" />
          <header className="marquee">
            <div className="board">
              <p>Tonight at</p>
              <h1>Sahil’s Picture Palace</h1>
              <p className="letters">
                {items.length
                  ? `${count('movie')} movies · ${count('tv')} shows · ${v.finished} seen`
                  : 'Coming soon'}
              </p>
            </div>
          </header>
          {items.length > 0 && (
            <div className="booth">
              <Reel />
              <button className="roll" onClick={() => v.surprise(shown)}>
                Roll the projector
              </button>
              <Reel />
            </div>
          )}
        </div>
      </div>
      <div className="strip" aria-hidden="true" />
      <div className="wrap">
        {items.length > 0 && (
          <div className="controls">
            <input
              type="search"
              aria-label="Search movies and shows"
              placeholder="Title, year or mood"
              value={v.search}
              onChange={(e) => v.setSearch(e.target.value)}
            />
            <select aria-label="Format" value={medium} onChange={(e) => setMedium(e.target.value)}>
              <option value="">Movies and TV</option>
              <option value="movie">Movies</option>
              <option value="tv">TV shows</option>
            </select>
            <select aria-label="Programme" value={bill} onChange={(e) => setBill(e.target.value)}>
              <option value="">Full programme</option>
              {[...new Set(items.map((i) => i.group!))].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={v.hide}
                onChange={(e) => v.setHide(e.target.checked)}
              />
              Hide seen
            </label>
          </div>
        )}
        <p className="alert" role="alert">
          {v.error}
        </p>
        {sections(shown).map(([key, list], i, all) => {
          const first = list[0]!;
          const fresh = i === 0 || all[i - 1]![1][0]!.group !== first.group;
          return (
            <section key={key}>
              {fresh && (
                <h2 className="bill">
                  <span>{first.group}</span>
                </h2>
              )}
              <h3>
                {first.section}
                <small>
                  {first.medium === 'tv' ? 'TV' : 'Movies'},{' '}
                  {list.filter((x) => v.done.has(x.id)).length} of {list.length} seen
                </small>
              </h3>
              <div className={first.medium === 'tv' ? 'tubes' : 'tickets'}>
                {list.map((item) => (
                  <Ticket
                    key={item.id}
                    item={item}
                    done={v.done.has(item.id)}
                    toggle={() => v.toggle(item.id)}
                  />
                ))}
              </div>
            </section>
          );
        })}
        {items.length > 0 && !shown.length && (
          <p className="none">Nothing showing. Try another search.</p>
        )}
        <Importer open={!items.length} />
      </div>
      {pick && (
        <Modal key={pick.id} label={pick.title} close={() => v.pick(null)}>
          <div className="projection">
            <p>Now showing</p>
            <h2>{pick.title}</h2>
            <p>
              {[pick.medium === 'tv' ? 'TV series' : 'Movie', pick.year, pick.place, pick.section]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {pick.note && <p className="note">{pick.note}</p>}
            <div className="acts">
              <button className="roll" onClick={() => v.toggle(pick.id)}>
                {v.done.has(pick.id) ? 'Mark unseen' : 'Mark as seen'}
              </button>
              <button className="plain" onClick={() => v.surprise(shown)}>
                Next reel
              </button>
              <a
                className="plain"
                target="_blank"
                rel="noreferrer"
                href={'https://www.justwatch.com/in/search?q=' + encodeURIComponent(pick.title)}
              >
                Where to watch ↗
              </a>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
