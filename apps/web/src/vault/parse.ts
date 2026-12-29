/** Turns the Markdown lists into items. Pure, so the importer and the tests share it. */
export const shelves = ['fiction', 'nonfiction', 'watch', 'games'] as const;
export type Shelf = (typeof shelves)[number];

export type Item = {
  id: string;
  title: string;
  section: string;
  /** Heading above the section (watchlist only). */
  group?: string;
  by?: string;
  note?: string;
  year?: string;
  place?: string;
  /** Book club selection date. */
  chosen?: string;
  medium?: 'movie' | 'tv';
  order?: number;
  hours?: string;
  route?: string;
  url?: string;
  gem?: boolean;
  /** Recommended graphics settings, one per entry (games only). */
  settings?: string[];
  /** The settings come from a player report on the same hardware. */
  tested?: boolean;
};
export type List = { shelf: Shelf; items: Item[]; blurbs: Record<string, string> };
export type Parsed = { list: List; done: string[] };

const slug = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);

/** Drops link targets, emphasis and escapes. */
const plain = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\\([*_|])/g, '$1')
    .trim();

function detect(source: string): Shelf {
  const heading = source.match(/^# (.+)$/m)?.[1]?.toLowerCase() ?? '';
  if (heading.includes('nonfiction') || heading.includes('non-fiction')) return 'nonfiction';
  if (heading.includes('fiction')) return 'fiction';
  if (heading.includes('watchlist')) return 'watch';
  if (heading.includes('steam') || heading.includes('games')) return 'games';
  throw new Error('Unrecognised list. Expected fiction, nonfiction, watchlist or Steam campaigns.');
}

export function parseList(input: string): Parsed {
  const source = input.replace(/\r\n?/g, '\n');
  const shelf = detect(source);
  const items: Item[] = [];
  const done: string[] = [];
  const blurbs: Record<string, string> = {};
  const seen = new Map<string, number>();
  let group = '';
  let section = '';

  function add(item: Omit<Item, 'id'>, key: string, ticked: boolean) {
    const base = `${shelf}:${slug(key)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const id = n > 1 ? `${base}-${n}` : base;
    items.push({ id, ...item });
    if (ticked) done.push(id);
  }

  for (const line of source.split('\n')) {
    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (heading) {
      section = heading[2]!.trim();
      if (heading[1] === '##') group = section;
      continue;
    }
    if (!section || section === 'Browse') continue;

    if (shelf === 'games') {
      const cells = line.split(/(?<!\\)\|/).map((c) => c.trim());
      if (/^\d+$/.test(cells[1] ?? '') && cells.length >= 7) {
        const [, order, name = '', hours = '', route = '', rawNote = '', rawSettings = ''] = cells;
        const link = name.match(/^\[(.+?)\]\((https:\/\/[^)\s]+)\)\s*(?:\((\d{4})\))?/);
        const title = link?.[1] ?? plain(name);
        const gem = rawNote.startsWith('**Gem**');
        const note = plain(rawNote.replace(/^\*\*Gem\*\*\s*·?\s*/, ''));
        const tested = rawSettings.startsWith('**Tested**');
        const settings = plain(rawSettings.replace(/^\*\*(Tested|Estimate)\*\*\s*·?\s*/, ''))
          .split(' · ')
          .filter((s) => s && s !== '—');
        add(
          {
            title,
            section,
            order: Number(order),
            hours,
            route: plain(route),
            ...(link && { url: link[2] }),
            ...(link?.[3] && { year: link[3] }),
            ...(note && note !== '—' && { note }),
            ...(gem && { gem }),
            ...(settings.length && { settings, tested }),
          },
          title,
          false,
        );
      } else if (line && !line.startsWith('|') && !blurbs[section]) blurbs[section] = plain(line);
      continue;
    }

    const entry = line.match(/^- \[([ xX])\] (.+?)\s*$/);
    if (!entry) {
      const last = items.at(-1);
      if (/^\s{2,}\S/.test(line)) {
        if (last && last.section === section) last.note = plain(line);
      } else if (line.trim() && !blurbs[section]) blurbs[section] = plain(line);
      continue;
    }
    const ticked = entry[1] !== ' ';
    const [head = '', ...rest] = entry[2]!.split(' — ');
    const tail = rest.join(' — ');
    if (shelf === 'watch') {
      const medium = group === 'TV shows' || section.startsWith('TV') ? 'tv' : 'movie';
      const dated = head.match(/^(.+?) \(((?:19|20)\d\d)(?:, ([^)]+))?\)$/);
      const title = plain(dated?.[1] ?? head);
      add(
        {
          title,
          section: section.replace(/^(Movies|TV) • /, ''),
          group,
          medium,
          ...(dated && { year: dated[2] }),
          ...(dated?.[3] && { place: dated[3] }),
          ...(tail && { note: plain(tail) }),
        },
        [medium, title, dated?.[2] ?? ''].join(' '),
        ticked,
      );
    } else {
      const title = plain(head);
      // "Author · Summer 2024": the part after the dot is when a book club chose it.
      const [by = '', chosen] = plain(tail).split(' · ');
      add(
        { title, section, ...(by && { by }), ...(chosen && { chosen }) },
        title + ' ' + by,
        ticked,
      );
    }
  }
  if (!items.length) throw new Error('No titles found in this file.');
  return { list: { shelf, items, blurbs }, done };
}

/** Stable pseudo-random integer, used to vary artwork per title. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  return (h ^ (h >>> 15)) >>> 0;
}
