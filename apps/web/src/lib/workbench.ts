/**
 * "From the workbench": selected GitHub work and recent public activity.
 *
 * The data is fetched by a scheduled GitHub Action (scripts/fetch-workbench.ts) into
 * src/data/workbench.json and committed, so the page is static and the browser never
 * calls the GitHub API. This module holds the schema and the pure shaping functions,
 * shared by the fetch script, the homepage and the unit tests.
 */
import { z } from 'zod';

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const selectedRepo = z.object({
  kind: z.literal('repo'),
  name: z.string(),
  url: z.url(),
  description: z.string(),
  language: z.string().nullable(),
  pushedAt: isoDay,
});

const selectedPr = z.object({
  kind: z.literal('pr'),
  name: z.string(),
  url: z.url(),
  number: z.number().int().positive(),
  title: z.string(),
  state: z.enum(['open', 'merged', 'closed']),
  milestone: z.string().nullable(),
  updatedAt: isoDay,
});

export const workbenchItem = z.discriminatedUnion('kind', [selectedRepo, selectedPr]);

export const activityItem = z.object({
  date: isoDay,
  verb: z.string(),
  repo: z.string(),
  url: z.url(),
});

export const workbenchSchema = z.object({
  /** The day the data last changed (not the day it was last checked), so rebuilds stay rare. */
  updatedAt: isoDay,
  user: z.string(),
  selected: z.array(workbenchItem),
  activity: z.array(activityItem),
});

export type Workbench = z.infer<typeof workbenchSchema>;
export type WorkbenchItem = z.infer<typeof workbenchItem>;
export type ActivityItem = z.infer<typeof activityItem>;

/** What to feature, in order. Edit this list to change the section. */
export const WORKBENCH_CONFIG = {
  user: 'sahil-bhatti-ai',
  selected: [
    { kind: 'repo', repo: 'sahil-bhatti-ai/verifiable-eval-claims' },
    { kind: 'repo', repo: 'sahil-bhatti-ai/api-reliability-framework' },
    { kind: 'pr', repo: 'pytest-dev/pytest-asyncio', number: 1444 },
  ],
  /** Never listed as activity: this site's own repo and the profile README. */
  excludeFromActivity: ['sahil-bhatti-ai/Portfolio-2', 'sahil-bhatti-ai/sahil-bhatti-ai'],
  activityLimit: 6,
} as const;

/* ---- Shapes of the GitHub REST responses we read (only the fields used). ---- */

export type GhRepo = {
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  pushed_at: string;
  fork: boolean;
  archived: boolean;
  private: boolean;
};

export type GhPull = {
  number: number;
  title: string;
  html_url: string;
  state: 'open' | 'closed';
  merged_at: string | null;
  updated_at: string;
  milestone: { title: string } | null;
};

/** One item from the issue-search API (type:pr). */
export type GhSearchPr = {
  number: number;
  html_url: string;
  repository_url: string;
  state: 'open' | 'closed';
  updated_at: string;
  pull_request?: { merged_at: string | null };
};

const day = (iso: string) => iso.slice(0, 10);

export function toSelectedRepo(repo: GhRepo): WorkbenchItem {
  return {
    kind: 'repo',
    name: repo.full_name,
    url: repo.html_url,
    description: (repo.description ?? '').trim(),
    language: repo.language,
    pushedAt: day(repo.pushed_at),
  };
}

export function toSelectedPr(repo: string, pull: GhPull): WorkbenchItem {
  return {
    kind: 'pr',
    name: repo,
    url: pull.html_url,
    number: pull.number,
    title: pull.title.trim(),
    state: pull.merged_at ? 'merged' : pull.state,
    milestone: pull.milestone?.title ?? null,
    updatedAt: day(pull.updated_at),
  };
}

/**
 * Recent activity: the latest pushes to the user's own public repos, plus pull requests
 * they authored elsewhere. Newest first, deduplicated, capped.
 */
export function buildActivity(
  repos: GhRepo[],
  prs: GhSearchPr[],
  exclude: readonly string[],
  limit: number,
): ActivityItem[] {
  const skip = new Set(exclude.map((name) => name.toLowerCase()));
  const items: ActivityItem[] = [];
  for (const repo of repos) {
    if (repo.private || repo.fork || repo.archived) continue;
    if (skip.has(repo.full_name.toLowerCase())) continue;
    items.push({
      date: day(repo.pushed_at),
      verb: 'push',
      repo: repo.full_name,
      url: repo.html_url,
    });
  }
  for (const pr of prs) {
    const repo = pr.repository_url.replace('https://api.github.com/repos/', '');
    if (skip.has(repo.toLowerCase())) continue;
    // The date is the PR's last update by anyone, so say what it is, not who acted.
    const state = pr.pull_request?.merged_at ? 'merged' : pr.state;
    const verb = `PR #${pr.number} · ${state}`;
    items.push({ date: day(pr.updated_at), verb, repo, url: pr.html_url });
  }
  return items
    .sort((a, b) => b.date.localeCompare(a.date) || a.repo.localeCompare(b.repo))
    .slice(0, limit);
}

/** Stable comparison that ignores updatedAt, so an unchanged fetch writes nothing. */
export function sameContent(a: Workbench, b: Workbench): boolean {
  const strip = (w: Workbench) => JSON.stringify({ ...w, updatedAt: '' });
  return strip(a) === strip(b);
}

export function repoShortName(fullName: string, user: string): string {
  return fullName.startsWith(`${user}/`) ? fullName.slice(user.length + 1) : fullName;
}
