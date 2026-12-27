import { expect, it } from 'vitest';
import { activity, rank, validate, change, kinds, type Work } from '../../src/collection/model';
const works: Work[] = kinds.flatMap((kind) =>
  Array.from({ length: kind === 'movie' || kind === 'essay' ? 10 : 5 }, (_, i) => ({
    id: 'film-' + kind + i,
    kind,
    title: 'Title ' + i,
    reason: 'A reason',
    by: 'Creator',
    tags: [i === 2 ? 'science' : 'drama'],
    source: 'https://example.com',
    year: 2020,
    checked: '2026-01-01',
  })),
);
const edition = {
  date: '2026-01-01',
  picks: works.map((w) => w.id),
  groups: kinds.map((kind) => ({
    title: 'Group',
    kind,
    why: 'Context',
    ids: works.filter((w) => w.kind === kind).map((w) => w.id),
  })),
};
it('accepts complete editions and rejects duplicate records or mixed groups', () => {
  expect(validate({ works, edition }).works).toHaveLength(30);
  expect(() => validate({ works: [...works, ...works], edition })).toThrow();
  expect(() =>
    validate({
      works,
      edition: {
        ...edition,
        groups: [{ ...edition.groups[0], ids: ['film-movie0', 'film-series0'] }],
      },
    }),
  ).toThrow();
  expect(() =>
    validate({ works, edition: { ...edition, picks: edition.picks.slice(1) } }),
  ).toThrow();
});
it('respects explicit exclusions and preferences without changing catalog order', () => {
  const result = rank(
    works,
    {
      'film-movie0': { revision: 1, data: activity.parse({ status: 'Finished' }) },
      'film-movie1': { revision: 1, data: activity.parse({ status: 'Dismissed' }) },
    },
    [],
  );
  expect(result).toHaveLength(28);
  expect(result[0]?.w.id).toBe('film-movie2');
  expect(works[0]?.id).toBe('film-movie0');
});
it('rejects invalid scores, unexpected owner IDs and malformed sources', () => {
  expect(change.safeParse({ work: 'film-1', revision: 0, data: { rating: 7 } }).success).toBe(
    false,
  );
  expect(change.safeParse({ work: 'film-1', revision: 0, owner: 'other', data: {} }).success).toBe(
    false,
  );
  expect(() =>
    validate({ works: works.map((w) => ({ ...w, source: 'javascript:alert(1)' })), edition }),
  ).toThrow();
});
