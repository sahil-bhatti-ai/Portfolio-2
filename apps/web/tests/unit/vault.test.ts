import { expect, it } from 'vitest';

import { parseList } from '../../src/vault/parse';

it('reads books with notes, ticks and same-title authors', () => {
  const { list, done } = parseList(
    '# Nonfiction reading list\n\n## Browse\n\n- [First](#first) (2)\n\n## First\n\nAn intro.\n\n- [x] **Twin** — A. One · Summer 2024  \n  A note.\n- [ ] **Twin** — B. Two\n',
  );
  expect(list.shelf).toBe('nonfiction');
  expect(list.items).toEqual([
    {
      id: 'nonfiction:twin-a-one',
      title: 'Twin',
      by: 'A. One',
      section: 'First',
      chosen: 'Summer 2024',
      note: 'A note.',
    },
    { id: 'nonfiction:twin-b-two', title: 'Twin', by: 'B. Two', section: 'First' },
  ]);
  expect(list.blurbs).toEqual({ First: 'An intro.' });
  expect(done).toEqual(['nonfiction:twin-a-one']);
});

it('separates movies from shows and pulls out year and country', () => {
  const { list } = parseList(
    '# The big watchlist\n\n## Hidden gems\n\n### Movies • Twists\n\n- [ ] Film (2018, Denmark) — A call.\n\n### TV • Odd\n\n- [ ] Show (US)\n\n## TV shows\n\n### Comedy\n\n- [ ] Other\n',
  );
  expect(list.items.map((i) => [i.title, i.medium, i.year, i.place, i.section])).toEqual([
    ['Film', 'movie', '2018', 'Denmark', 'Twists'],
    ['Show (US)', 'tv', undefined, undefined, 'Odd'],
    ['Other', 'tv', undefined, undefined, 'Comedy'],
  ]);
});

it('reads the Steam table and only accepts https links', () => {
  const { list } = parseList(
    '# Steam campaigns\n\n## Tier 1 — Start\n\nBlurb **here**.\n\n| Order | Steam game | Est. hours | Mac route | Campaign notes |\n|---:|---|---:|---|---|\n| 1 | [Game](https://store.steampowered.com/app/1/) (2014) | 5–8 | [CX\\*](https://example.com) | **Gem** · Go. |\n| 2 | [Bad](javascript:alert) | 5 | Mac | — |\n',
  );
  expect(list.items[0]).toMatchObject({
    title: 'Game',
    year: '2014',
    route: 'CX*',
    gem: true,
    note: 'Go.',
    url: 'https://store.steampowered.com/app/1/',
  });
  expect(list.items[1]?.url).toBeUndefined();
  expect(list.items[1]?.note).toBeUndefined();
  expect(list.blurbs['Tier 1 — Start']).toBe('Blurb here.');
});

it('reads settings from the optional last column', () => {
  const row = (n: number, tail: string) =>
    `| ${n} | [G${n}](https://store.steampowered.com/app/${n}/) | 5 | Mac | — |${tail}\n`;
  const { list } = parseList(
    '# Steam campaigns\n\n## Tier 1 — Start\n\n' +
      row(1, ' **Tested** · 1080p · Medium |') +
      row(2, ' **Estimate** · 900p |') +
      row(3, ' — |') +
      row(4, ''),
  );
  expect(list.items.map((i) => [i.settings, i.tested])).toEqual([
    [['1080p', 'Medium'], true],
    [['900p'], false],
    [undefined, undefined],
    [undefined, undefined],
  ]);
  expect(list.items[0]?.note).toBeUndefined();
});

it('rejects other files', () => {
  expect(() => parseList('# Shopping\n\n- [ ] Milk')).toThrow(/Unrecognised/);
});
