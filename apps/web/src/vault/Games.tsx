'use client';

import { useState } from 'react';

import { pixel } from './fonts';
import { hash, type Item } from './parse';
import { Importer, Modal, Rooms } from './Shared';
import { sections, useVault, type WorldProps } from './useVault';
import './shared.css';
import './games.css';

const ROUTES: Record<string, string> = {
  Mac: 'Native Mac',
  CX: 'CrossOver',
  'CX*': 'CrossOver, test first',
  VM: 'Virtual machine',
};
const INK = ['#ffd166', '#7ee081', '#ff8f6b', '#7cc7ff', '#f5a3c7', '#c9b6ff'];

/** Low and high ends of an estimate such as "20–30". */
function span(hours = ''): [number, number] {
  const n = (hours.match(/\d+/g) ?? []).map(Number);
  return [n[0] ?? 0, n[1] ?? n[0] ?? 0];
}

/** An original mirrored creature grown from the title's hash. */
function Sprite({ id }: { id: string }) {
  const h = hash(id);
  let bits = h;
  let path = '';
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 5; x++) {
      bits = (Math.imul(bits, 1103515245) + 12345) >>> 0;
      const core = x > 1 && y > 1 && y < 7;
      if (((bits >>> 16) & 7) < (core ? 6 : x === 0 || y === 0 ? 2 : 4))
        path += `M${x} ${y}h1v1h-1Z` + (x < 4 ? `M${8 - x} ${y}h1v1h-1Z` : '');
    }
  return (
    <svg viewBox="-1 -1 11 11" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#0007" d={path} transform="translate(.5 .5)" />
      <path fill={INK[h % INK.length]} d={path} />
      <path fill="#fff" d="M2 3h2v2h-2ZM5 3h2v2h-2Z" />
      <path fill="#101427" d="M3 4h1v1h-1ZM5 4h1v1h-1Z" />
    </svg>
  );
}

function Land() {
  const hill = (seed: number, base: number, amp: number) => {
    let d = 'M0 90';
    for (let x = 0; x <= 320; x += 8)
      d += `V${Math.round((base + Math.sin(x / 31 + seed) * amp + Math.sin(x / 11 + seed * 3) * amp * 0.4) / 4) * 4}H${x + 8}`;
    return d + 'V90Z';
  };
  return (
    <svg
      className="land"
      viewBox="0 0 320 90"
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {Array.from({ length: 60 }, (_, i) => (
        <rect
          key={i}
          className="px"
          style={{ animationDelay: `${(i % 8) * -0.5}s` }}
          x={(i * 67) % 320}
          y={(i * 23) % 56}
          width="1"
          height="1"
          fill="#fff"
        />
      ))}
      <path fill="#ffe9a8" d="M246 10h16v4h4v16h-4v4h-16v-4h-4v-16h4Z" />
      <path fill="#e2bd6a" d="M250 16h4v4h-4ZM258 24h4v4h-4Z" />
      <path fill="#35427d" d={hill(1, 54, 10)} />
      <path fill="#26346a" d={hill(4, 66, 7)} />
      <path fill="#2f8a5f" d={hill(2.2, 78, 4)} />
      <g className="cloud" fill="#8fa3e0">
        <path d="M20 18h28v4h8v4H12v-4h8ZM150 30h20v4h8v4h-34v-4h6Z" />
      </g>
    </svg>
  );
}

function Facts({ item }: { item: Item }) {
  const [, high] = span(item.hours);
  return (
    <>
      <div className="stat">
        <span>TIME</span>
        <i style={{ '--n': Math.min(10, Math.ceil(high / 10)) } as React.CSSProperties} />
        <b>{item.hours}h</b>
      </div>
      <p className="route" data-route={item.route}>
        {ROUTES[item.route ?? ''] ?? item.route}
      </p>
    </>
  );
}

function Settings({ item }: { item: Item }) {
  if (!item.settings) return null;
  return (
    <div className="best">
      <h4>
        S++ settings <small>{item.tested ? 'M4 tested' : 'Estimate'}</small>
      </h4>
      <ul>
        {item.settings.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}

export function Games({ items, done: initial, blurbs }: WorldProps) {
  const v = useVault(items, initial);
  const [route, setRoute] = useState('');
  const [cap, setCap] = useState(0);
  const [gems, setGems] = useState(false);
  const shown = v.found.filter(
    (i) =>
      (!route || i.route === route) &&
      (!cap || span(i.hours)[1] <= cap) &&
      (!gems || i.gem === true),
  );
  const banked = items.filter((i) => v.done.has(i.id)).reduce((n, i) => n + span(i.hours)[0], 0);
  const pick = v.picked;
  const actions = (g: Item) => (
    <div className="acts">
      <button
        className="btn go"
        aria-pressed={v.done.has(g.id)}
        aria-label={`${v.done.has(g.id) ? 'Undo clear' : 'Mark cleared'}: ${g.title}`}
        onClick={() => v.toggle(g.id)}
      >
        {v.done.has(g.id) ? 'CLEARED' : 'CLEAR'}
      </button>
      {g.url && (
        <a className="btn" href={g.url} target="_blank" rel="noreferrer">
          STEAM
        </a>
      )}
    </div>
  );
  return (
    <main className={`vault vg ${pixel.variable}`}>
      <div className="sky">
        <Land />
        <div className="wrap">
          <Rooms here="/admin/games" />
          <header className="hero">
            <h1>
              Sahil’s <span>Backlog Quest</span>
            </h1>
            {items.length > 0 ? (
              <button className="start" onClick={() => v.surprise(shown)}>
                ▶ Press start for a random game
              </button>
            ) : (
              <p className="start">No cartridge inserted</p>
            )}
          </header>
        </div>
      </div>
      <div className="wrap">
        {items.length > 0 && (
          <>
            <div className="hud" aria-label="Progress">
              <p>
                <span>LEVEL</span> {1 + Math.floor(v.finished / 5)}
              </p>
              <p>
                <span>CLEARED</span> {v.finished}/{items.length}
              </p>
              <p>
                <span>HOURS BANKED</span> {banked}+
              </p>
              <div className="xp">
                <i style={{ width: `${(v.finished / items.length) * 100}%` }} />
              </div>
            </div>
            <div className="controls">
              <input
                type="search"
                aria-label="Search games"
                placeholder="Search games"
                value={v.search}
                onChange={(e) => v.setSearch(e.target.value)}
              />
              <select
                aria-label="How it runs"
                value={route}
                onChange={(e) => setRoute(e.target.value)}
              >
                <option value="">Any way to run</option>
                {Object.entries(ROUTES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Length"
                value={cap}
                onChange={(e) => setCap(Number(e.target.value))}
              >
                <option value="0">Any length</option>
                {[10, 15, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    Up to {n} hours
                  </option>
                ))}
              </select>
              <label>
                <input type="checkbox" checked={gems} onChange={(e) => setGems(e.target.checked)} />
                Gems only
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={v.hide}
                  onChange={(e) => v.setHide(e.target.checked)}
                />
                Hide cleared
              </label>
            </div>
          </>
        )}
        {items.some((i) => i.settings) && (
          <p className="legend">
            S++ settings aim for the best picture that stays smooth on the base Mac mini M4 (16 GB).{' '}
            <b>M4 tested</b> follows a player report on a base M4. <b>Estimate</b> is a starting
            point to adjust in a busy scene.
          </p>
        )}
        <p className="alert" role="alert">
          {v.error}
        </p>
        {sections(shown).map(([key, games]) => {
          const [tier = '', name = ''] = games[0]!.section.split(' — ');
          const world = tier.replace('Tier ', '');
          return (
            <section className="world" data-world={world} key={key}>
              <header>
                <b>WORLD {world}</b>
                <h2>{name}</h2>
                <p>{blurbs[games[0]!.section]}</p>
              </header>
              <div className="carts">
                {games.map((g) => (
                  <article className="cart" key={g.id} data-done={v.done.has(g.id) || undefined}>
                    <div className="label">
                      <small>№{String(g.order).padStart(3, '0')}</small>
                      {g.gem && <em>◆ GEM</em>}
                      <Sprite id={g.id} />
                    </div>
                    <h3>
                      {g.title} {g.year && !g.title.includes(g.year) && <small>{g.year}</small>}
                    </h3>
                    <Facts item={g} />
                    {g.note && <p className="note">{g.note}</p>}
                    <Settings item={g} />
                    {actions(g)}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
        {items.length > 0 && !shown.length && (
          <p className="none">No games match. Loosen a filter.</p>
        )}
        <Importer open={!items.length} />
      </div>
      {pick && (
        <Modal key={pick.id} label={pick.title} close={() => v.pick(null)}>
          <div className="screen">
            <p className="found">A challenger appears</p>
            <Sprite id={pick.id} />
            <h2>{pick.title}</h2>
            <Facts item={pick} />
            {pick.note && <p>{pick.note}</p>}
            <Settings item={pick} />
            {actions(pick)}
            <button className="reroll" onClick={() => v.surprise(shown)}>
              ↻ Reroll
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
