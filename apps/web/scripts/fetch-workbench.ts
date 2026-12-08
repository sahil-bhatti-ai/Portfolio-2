/**
 * Fetches the "From the workbench" data from the GitHub REST API into
 * src/data/workbench.json. Run by .github/workflows/workbench.yml on a schedule;
 * the file only changes (and the site only rebuilds) when the data does.
 *
 *   GITHUB_TOKEN=... pnpm --filter @bysahil/web exec tsx scripts/fetch-workbench.ts
 *
 * A token is optional locally (public data), but avoids the 60 requests/hour limit.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  buildActivity,
  sameContent,
  toSelectedPr,
  toSelectedRepo,
  WORKBENCH_CONFIG as config,
  workbenchSchema,
  type GhPull,
  type GhRepo,
  type GhSearchPr,
  type Workbench,
} from '../src/lib/workbench';

const OUT = join(import.meta.dirname, '../src/data/workbench.json');
const token = process.env.GITHUB_TOKEN;

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'bysahil-workbench',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}: ${await res.text()}`);
  return (await res.json()) as T;
}

const selected = await Promise.all(
  config.selected.map(async (item) =>
    item.kind === 'repo'
      ? toSelectedRepo(await gh<GhRepo>(`repos/${item.repo}`))
      : toSelectedPr(item.repo, await gh<GhPull>(`repos/${item.repo}/pulls/${item.number}`)),
  ),
);

const [repos, search] = await Promise.all([
  gh<GhRepo[]>(`users/${config.user}/repos?type=owner&sort=pushed&per_page=30`),
  gh<{ items: GhSearchPr[] }>(
    `search/issues?q=${encodeURIComponent(`author:${config.user} type:pr -user:${config.user}`)}&sort=updated&order=desc&per_page=20`,
  ),
]);

const next: Workbench = workbenchSchema.parse({
  updatedAt: new Date().toISOString().slice(0, 10),
  user: config.user,
  selected,
  activity: buildActivity(repos, search.items, config.excludeFromActivity, config.activityLimit),
});

let current: Workbench | null = null;
try {
  current = workbenchSchema.parse(JSON.parse(await readFile(OUT, 'utf8')));
} catch {
  // Missing or invalid: write a fresh file.
}

if (current && sameContent(current, next)) {
  console.log('workbench: unchanged');
} else {
  await writeFile(OUT, `${JSON.stringify(next, null, 2)}\n`);
  console.log(
    `workbench: wrote ${next.selected.length} selected, ${next.activity.length} activity items`,
  );
}
