import { describe, expect, it } from 'vitest';

import committed from '@/data/workbench.json';
import {
  buildActivity,
  repoShortName,
  sameContent,
  toSelectedPr,
  toSelectedRepo,
  workbenchSchema,
  type GhRepo,
  type GhSearchPr,
  type Workbench,
} from '@/lib/workbench';

const repo = (over: Partial<GhRepo>): GhRepo => ({
  full_name: 'me/a',
  html_url: 'https://github.com/me/a',
  description: null,
  language: 'Python',
  pushed_at: '2026-10-01T10:00:00Z',
  fork: false,
  archived: false,
  private: false,
  ...over,
});

const pr = (over: Partial<GhSearchPr>): GhSearchPr => ({
  number: 7,
  html_url: 'https://github.com/org/lib/pull/7',
  repository_url: 'https://api.github.com/repos/org/lib',
  state: 'open',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

describe('workbench', () => {
  it('the committed data file matches the schema', () => {
    expect(() => workbenchSchema.parse(committed)).not.toThrow();
  });

  it('activity skips forks, archived, private and excluded repos, newest first, capped', () => {
    const items = buildActivity(
      [
        repo({ full_name: 'me/old', pushed_at: '2026-01-01T00:00:00Z' }),
        repo({ full_name: 'me/new', pushed_at: '2026-12-01T00:00:00Z' }),
        repo({ full_name: 'me/fork', fork: true }),
        repo({ full_name: 'me/gone', archived: true }),
        repo({ full_name: 'me/secret', private: true }),
        repo({ full_name: 'Me/Site' }),
      ],
      [pr({ pull_request: { merged_at: '2026-11-02T00:00:00Z' } })],
      ['me/site'],
      2,
    );
    expect(items.map((i) => [i.date, i.repo, i.verb])).toEqual([
      ['2026-12-01', 'me/new', 'push'],
      ['2026-11-01', 'org/lib', 'PR #7 · merged'],
    ]);
  });

  it('labels PRs by state, never by who acted', () => {
    const [open] = buildActivity([], [pr({})], [], 5);
    const [closed] = buildActivity([], [pr({ state: 'closed' })], [], 5);
    expect(open?.verb).toBe('PR #7 · open');
    expect(closed?.verb).toBe('PR #7 · closed');
  });

  it('shapes selected repos and PRs', () => {
    expect(toSelectedRepo(repo({ description: '  Demo  ' }))).toMatchObject({
      kind: 'repo',
      description: 'Demo',
      pushedAt: '2026-10-01',
    });
    expect(
      toSelectedPr('org/lib', {
        number: 7,
        title: 'Fix',
        html_url: 'https://github.com/org/lib/pull/7',
        state: 'closed',
        merged_at: '2026-11-02T00:00:00Z',
        updated_at: '2026-11-03T00:00:00Z',
        milestone: { title: 'v2.0' },
      }),
    ).toMatchObject({ kind: 'pr', state: 'merged', milestone: 'v2.0', updatedAt: '2026-11-03' });
  });

  it('ignores updatedAt when deciding whether anything changed', () => {
    const a: Workbench = { updatedAt: '2026-01-01', user: 'me', selected: [], activity: [] };
    expect(sameContent(a, { ...a, updatedAt: '2026-02-02' })).toBe(true);
    expect(
      sameContent(a, {
        ...a,
        activity: [{ date: '2026-01-01', verb: 'push', repo: 'me/a', url: 'https://x.dev' }],
      }),
    ).toBe(false);
  });

  it('drops the owner prefix only for the owner', () => {
    expect(repoShortName('me/a', 'me')).toBe('a');
    expect(repoShortName('org/lib', 'me')).toBe('org/lib');
  });
});
