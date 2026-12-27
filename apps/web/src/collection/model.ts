import { z } from 'zod';

export const kinds = ['movie', 'series', 'fiction', 'essay'] as const;
export type Kind = (typeof kinds)[number];
export const labels = {
  movie: 'Movies',
  series: 'Series',
  fiction: 'Fiction',
  essay: 'Non-fiction',
};
const id = z
  .string()
  .regex(/^(film|gr|tv)-[a-z0-9-]+$/)
  .max(180);
const line = z.string().trim().min(1).max(500);
const work = z.strictObject({
  id,
  kind: z.enum(kinds),
  title: line,
  by: line,
  year: z.number().int().min(-4000).max(2200),
  tags: z.array(line).max(12),
  mood: line.optional(),
  pages: z.int().positive().optional(),
  editionLink: z.url({ protocol: /^https$/ }).optional(),
  publisher: line.optional(),
  seasons: z.int().positive().optional(),
  episodes: z.int().positive().optional(),
  tomato: z.int().min(0).max(100).optional(),
  tomatoLink: z.url({ protocol: /^https$/ }).optional(),
  minutes: z.int().positive().optional(),
  extra: line.nullish(),
  score: line.optional(),
  checked: z.iso.date(),
  source: z.url({ protocol: /^https$/ }),
  reason: line.optional(),
});
export type Work = z.infer<typeof work>;
const group = z.strictObject({
  kind: z.enum(kinds),
  title: line,
  why: line,
  ids: z.array(id).min(2),
});
export const edition = z.strictObject({
  date: z.iso.date(),
  groups: z.array(group).min(1),
  picks: z.array(id),
});
export type Edition = z.infer<typeof edition>;
export const bundle = z.strictObject({ works: z.array(work), edition });
export function validate(input: unknown) {
  const result = bundle.parse(input),
    { works, edition: e } = result;
  const map = new Map(works.map((w) => [w.id, w]));
  function unique(values: string[]) {
    if (new Set(values).size !== values.length) throw Error('Duplicate ID or title');
  }
  unique(works.map((w) => w.id));
  unique(works.map((w) => [w.kind, w.title.toLowerCase(), w.year].join('|')));
  unique(e.picks);
  unique(e.groups.map((g) => g.kind + g.title));
  for (const g of e.groups) {
    unique(g.ids);
    if (g.ids.some((i) => map.get(i)?.kind !== g.kind)) throw Error('Invalid group ' + g.title);
  }
  for (const k of kinds) {
    const picks = e.picks.filter((i) => map.get(i)?.kind === k);
    if (
      picks.length !== (k === 'movie' || k === 'essay' ? 10 : 5) ||
      picks.some((i) => !map.get(i)?.reason)
    )
      throw Error('Check weekly picks for ' + k);
  }
  if (e.picks.length !== 30) throw Error('Unknown recommendation');
  return result;
}
export const statuses = [
  'None',
  'Saved',
  'In progress',
  'Paused',
  'Finished',
  'Dropped',
  'Dismissed',
] as const;
export const activity = z.strictObject({
  status: z.enum(statuses).default('None'),
  notes: z.string().max(12000).default(''),
  shelf: z.string().max(80).default(''),
  rating: z.int().min(0).max(5).default(0),
  favorite: z.boolean().default(false),
  progress: z.int().min(0).max(100000).default(0),
  season: z.int().min(0).max(500).default(0),
  started: z.union([z.iso.date(), z.literal('')]).default(''),
  finished: z.array(z.iso.date()).max(500).default([]),
  preferences: z.string().max(500).default(''),
  goal: z.int().min(0).max(10000).default(0),
});
export type Activity = z.infer<typeof activity>;
export type Journal = Record<string, { data: Activity; revision: number }>;
export const change = z.strictObject({
  work: z.union([id, z.literal('settings')]),
  revision: z.int().nonnegative(),
  data: activity,
});
export function localDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
export function rank(works: Work[], journal: Journal, picks: string[]) {
  const interests = (
    journal.settings?.data.preferences ??
    'science,technology,physics,engineering,philosophy,business,psychology,design,strategy'
  )
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const weights = new Map<string, number>();
  for (const w of works) {
    const a = journal[w.id]?.data;
    if (!a) continue;
    const value =
      (a.favorite ? 3 : 0) +
      (a.rating ? a.rating - 3 : 0) +
      (['Dismissed', 'Dropped'].includes(a.status) ? -2 : 0);
    for (const tag of w.tags) weights.set(tag, (weights.get(tag) || 0) + value);
  }
  return works
    .filter(
      (w) =>
        !['Finished', 'Dropped', 'Dismissed', 'In progress', 'Paused'].includes(
          journal[w.id]?.data.status || '',
        ),
    )
    .map((w) => {
      const match = interests.find((i) =>
        [...w.tags, w.title, w.reason].join(' ').toLowerCase().includes(i),
      );
      const taste = w.tags.reduce((a, t) => a + (weights.get(t) || 0), 0);
      const weekly = picks.includes(w.id);
      return {
        w,
        value: (weekly ? 4 : 0) + (match ? 2 : 0) + Math.max(-3, Math.min(3, taste)),
        why:
          [
            weekly ? 'Weekly selection' : '',
            match ? 'Interest · ' + match : '',
            taste > 0 ? 'Similar to your favorites' : '',
          ]
            .filter(Boolean)
            .join(' / ') || 'Explore the archive',
      };
    })
    .sort((a, b) => b.value - a.value);
}
