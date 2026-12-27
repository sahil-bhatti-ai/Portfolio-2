import { Suspense } from 'react';
import { desc, eq } from 'drizzle-orm';
import { requireOwnerPage } from '@/lib/server/owner';
import { db } from '@/db';
import { collectionWorks, collectionEditions, collectionActivity } from '@/db/schema';
import { bundle, edition, activity } from '@/collection/model';
import Collection from '@/collection/Collection';
export const metadata = {
  title: 'Private Collection',
  robots: { index: false, follow: false, noarchive: true },
};
async function Protected() {
  const owner = await requireOwnerPage();
  const editions = (
    await db.select().from(collectionEditions).orderBy(desc(collectionEditions.date))
  ).map((r) => edition.parse(r.data));
  if (!editions.length)
    return <main className="p-10">No editions yet. Import the private catalog to begin.</main>;
  const works = bundle.shape.works.parse(
    (await db.select().from(collectionWorks)).map((r) => r.data),
  );
  const journal = Object.fromEntries(
    (await db.select().from(collectionActivity).where(eq(collectionActivity.owner, owner))).map(
      (r) => [r.work, { data: activity.parse(r.data), revision: r.revision }],
    ),
  );
  return <Collection {...{ works, editions, journal }} />;
}
export default function Page() {
  return (
    <Suspense fallback={<main className="p-10">Opening collection…</main>}>
      <Protected />
    </Suspense>
  );
}
