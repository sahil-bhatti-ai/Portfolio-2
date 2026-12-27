'use server';
import { eq, sql } from 'drizzle-orm';
import { requireOwner } from '@/lib/server/owner';
import { db } from '@/db';
import { collectionWorks, collectionActivity as log } from '@/db/schema';
import { change } from '@/collection/model';
export async function save(input: unknown) {
  const owner = await requireOwner();
  const { work, revision, data } = change.parse(input);
  if (
    work !== 'settings' &&
    !(
      await db
        .select({ id: collectionWorks.id })
        .from(collectionWorks)
        .where(eq(collectionWorks.id, work))
    ).length
  )
    throw Error('Unknown title');
  const result =
    revision === 0
      ? await db.insert(log).values({ owner, work, data }).onConflictDoNothing().returning()
      : await db
          .update(log)
          .set({ data, revision: revision + 1 })
          .where(sql`${log.owner}=${owner} AND ${log.work}=${work} AND ${log.revision}=${revision}`)
          .returning();
  return result.length === 1;
}
