import Image from 'next/image';

import { ChipRow, MetaLine, StatusBadge } from '@/components/content/bits';
import type { PublicEntry } from '@/lib/content/public';
import { formatMonth } from '@/lib/dates';
import type { ImageDims } from '@/lib/markdown/render';

/** An expandable project row: native <details>, so it works without JavaScript. */
export function ProjectRow({
  project,
  index,
  dims,
  open = false,
}: {
  project: PublicEntry<'project'>;
  index: string;
  dims: ImageDims;
  open?: boolean;
}) {
  const { data } = project;
  const thumb = data.thumbnailUrl ? dims[data.thumbnailUrl] : undefined;
  return (
    <details className="row" open={open}>
      <summary>
        <span className="row-num">{index}</span>
        <span className="row-title">{data.title}</span>
        <span className="row-tag">{formatMonth(data.startMonth)}</span>
        <span className="row-toggle" aria-hidden="true" />
      </summary>
      <div className="row-body">
        {data.thumbnailUrl && thumb && (
          <figure className="row-fig">
            <Image
              src={data.thumbnailUrl}
              alt={data.thumbnailAlt}
              width={thumb.width}
              height={thumb.height}
              sizes="(min-width: 640px) 14rem, 100vw"
            />
            <figcaption aria-hidden="true">{data.thumbnailAlt}</figcaption>
          </figure>
        )}
        <div className="row-text">
          <p>{data.summary}</p>
          <div className="row-meta">
            <StatusBadge status={data.projectStatus} />
            <MetaLine parts={[data.tags.join(', ')]} />
          </div>
          <ChipRow
            links={[
              { label: 'read the write-up', href: `/research/${project.slug}` },
              { label: 'code', href: data.links.code },
              { label: 'data', href: data.links.data },
              {
                label: 'external write-up',
                href:
                  data.links.writeup && data.links.writeup !== `/research/${project.slug}`
                    ? data.links.writeup
                    : null,
              },
            ]}
          />
        </div>
      </div>
    </details>
  );
}
