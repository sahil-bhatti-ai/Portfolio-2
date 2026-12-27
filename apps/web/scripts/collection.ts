import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { sql } from 'drizzle-orm';
import { validate, kinds, edition, localDate } from '../src/collection/model';
import { collectionWorks as works, collectionEditions as issues } from '../src/db/schema';
const [file, mode] = process.argv.slice(2);
if (!file) throw Error('Supply private JSON path');
const b = validate(JSON.parse(readFileSync(file, 'utf8')));
console.table(
  kinds.map((kind) => ({
    kind,
    works: b.works.filter((w) => w.kind === kind).length,
    groups: b.edition.groups.filter((g) => g.kind === kind).length,
    notes: b.works.filter((w) => w.kind === kind && w.reason).length,
  })),
);
console.log('Edition', b.edition.date, 'India today', localDate());
if (mode === '--apply') {
  const { db } = await import('../src/db');
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(3126845)`);
      const old = await tx.select().from(issues);
      const existing = old.find((row) => row.date === b.edition.date);
      if (existing && !isDeepStrictEqual(existing.data, b.edition))
        throw Error('Edition immutable. Choose another date.');
      if (old.some((row) => row.date > b.edition.date)) throw Error('Refusing stale import');
      const prior = await tx.select().from(works);
      const next = new Map(b.works.map((w) => [w.id, w]));
      for (const row of prior) {
        const w = next.get(row.id);
        if (!w || w.kind !== (row.data as { kind: string }).kind)
          throw Error('Missing or reclassified ' + row.id);
      }
      const last = old
        .map((r) => edition.parse(r.data))
        .filter((e) => e.date < b.edition.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      console.log(
        'New works',
        next.size - prior.length,
        'changed',
        prior.filter((r) => !isDeepStrictEqual(r.data, next.get(r.id))).length,
        'repeat picks',
        last?.picks.filter((i) => b.edition.picks.includes(i)),
      );
      await tx
        .insert(works)
        .values(b.works.map((data) => ({ id: data.id, data })))
        .onConflictDoUpdate({ target: works.id, set: { data: sql`excluded.data` } });
      if (!existing) await tx.insert(issues).values({ date: b.edition.date, data: b.edition });
    });
  } finally {
    await db.$client.end();
  }
}
