import 'server-only';
import { gunzipSync } from 'node:zlib';
import Link from 'next/link';
import { requireOwnerPage } from '@/lib/server/owner';
import { renderMarkdown } from '@/lib/markdown/render';
import style from './guide.module.css';

type Section = 'training' | 'nutrition';

// Private snapshots are split into two production-only variables per guide.
// Keep both the source and the decoded result out of public assets and build caches.
function readGuide(section: Section) {
  const key = 'FORGE_' + section.toUpperCase();
  const a = process.env[key + '_1'],
    b = process.env[key + '_2'];
  if (!a || !b) return null;
  return gunzipSync(Buffer.from(a + b, 'base64'), { maxOutputLength: 256000 }).toString('utf8');
}

function Emblem({ training }: { training: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 200"
      className={style.emblem}
      fill="none"
      stroke="currentColor"
    >
      <circle cx="100" cy="100" r="91" strokeDasharray="1 5" strokeWidth="5" />
      <circle cx="100" cy="100" r="80" opacity=".4" />
      {training ? (
        <g transform="rotate(-32 100 100)" strokeWidth="5" strokeLinejoin="round">
          <path d="M23 100h10m34 0h66m34 0h10" />
          {[34, 52, 134, 152].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={i === 0 || i === 3 ? 77 : 62}
              width="14"
              height={i === 0 || i === 3 ? 46 : 76}
              rx="4"
            />
          ))}
        </g>
      ) : (
        <g strokeWidth="4" strokeLinecap="round">
          <path
            d="M42 132Q100 166 158 132M41 105Q100 81 159 105C145 165 55 165 41 105Z"
            transform="translate(0 6)"
          />
          <path d="M100 106Q99 43 149 43Q153 88 100 94M101 105l30-42M95 97Q56 92 54 58Q90 55 95 97M94 95L73 73" />
        </g>
      )}
    </svg>
  );
}

export async function Guide({ section }: { section: Section }) {
  await requireOwnerPage();
  const raw = readGuide(section);
  if (!raw) return <p role="status">This guide is not configured on this deployment.</p>;
  const training = section === 'training';
  const updated = raw.match(/^updated: ([\d-]+)/m)?.[1];
  const source = raw.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
  const [title = 'Guide', summary = '', ...rest] = source.replace(/^# /, '').split(/\n\n+/);
  // The original navigation is replaced by the route switcher and heading links.
  const body = rest
    .filter((p) => !p.startsWith('[Schedule](') && !p.startsWith('[Training plan]('))
    .join('\n\n')
    .replace(/\[\[GYM_CUT_PLAYBOOK\]\]/g, '[the training guide](/admin/forge/training)')
    .replace(/\[\[INDEX\|Vault home\]\]/g, '[Admin](/admin)')
    .replace(
      /\[\[BODYWEIGHT_DUMBBELL_RUNNING_PLAN\|Previous home block\]\]/g,
      '[Previous home block](https://github.com/sahil-bhatti-ai/scratch/blob/main/03_Knowledge/Health_Nutrition/BODYWEIGHT_DUMBBELL_RUNNING_PLAN.md)',
    );
  const { headings, blocks } = await renderMarkdown(body, { headingOffset: 1 });
  const html = blocks
    .map((block) => (block.kind === 'html' ? block.html : ''))
    .join('')
    .replaceAll('<table>', '<div tabindex="0" role="region" aria-label="Scrollable table"><table>')
    .replace(
      /<table>(?=\s*<thead>\s*<tr>\s*<th>(Exercise|Time)<\/th>\s*<th>(Sets × reps|Meal)<\/th>)/g,
      '<table data-kind="$1">',
    )
    .replaceAll('</table>', '</table></div>');
  return (
    <div id="guide" className={style.guide} data-section={section}>
      <header className={style.hero}>
        <div>
          <p>
            Trident Forge &nbsp; / &nbsp; {training ? '01' : '02'} &nbsp; · &nbsp; {updated}
          </p>
          <h1>{title.split(' · ').pop()}</h1>
          <div>{summary.replaceAll('**', '')}</div>
        </div>
        <Emblem training={training} />
      </header>
      <nav aria-label="Guides" className={style.tabs}>
        {(['training', 'nutrition'] as const).map((key) => (
          <Link
            key={key}
            href={'/admin/forge/' + key}
            aria-current={section === key ? 'page' : undefined}
          >
            {key === 'training' ? 'Training' : 'Nutrition'}
          </Link>
        ))}
        <a href="#guide">Back to top ↑</a>
      </nav>
      <div className={style.grid}>
        <nav aria-label="On this page" className={style.contents}>
          {headings
            .filter((h) => h.depth === 2)
            .map((h) => (
              <a key={h.id} href={'#' + h.id}>
                {h.text}
              </a>
            ))}
        </nav>
        <article className={style.article} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
