'use server';

import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { vault } from '@/db/schema';
import { requireOwner } from '@/lib/server/owner';

import { parseList, shelves, type Parsed } from './parse';
import { ensureTable } from './store';

const files = z
  .array(z.object({ name: z.string().max(200), text: z.string().max(1_000_000) }))
  .min(1)
  .max(4);

export type ImportResult = { ok: boolean; lines: string[] };

/** Replaces the uploaded lists. Existing ticks are kept; `[x]` in a file adds one. */
export async function importLists(input: unknown): Promise<ImportResult> {
  await requireOwner();
  const batch = files.safeParse(input);
  if (!batch.success) return { ok: false, lines: ['Choose one to four Markdown files.'] };
  const parsed: Parsed[] = [];
  for (const file of batch.data) {
    try {
      parsed.push(parseList(file.text));
    } catch (error) {
      return { ok: false, lines: [`${file.name}: ${(error as Error).message}`] };
    }
  }
  if (new Set(parsed.map((p) => p.list.shelf)).size !== parsed.length)
    return { ok: false, lines: ['Two of these files are the same list.'] };
  await ensureTable();
  await db.transaction(async (tx) => {
    await tx
      .insert(vault)
      .values(parsed.map(({ list }) => ({ key: 'list:' + list.shelf, data: list })))
      .onConflictDoUpdate({
        target: vault.key,
        set: { data: sql`excluded.data`, updatedAt: sql`now()` },
      });
    const ticks = parsed.flatMap((p) => p.done);
    if (ticks.length)
      await tx
        .insert(vault)
        .values(ticks.map((id) => ({ key: 'done:' + id, data: true })))
        .onConflictDoNothing();
  });
  return { ok: true, lines: parsed.map((p) => `${p.list.shelf}: ${p.list.items.length} titles`) };
}

const tick = z.object({
  id: z
    .string()
    .max(160)
    .refine((id) => shelves.some((s) => id.startsWith(s + ':'))),
  done: z.boolean(),
});

export async function setDone(input: unknown): Promise<void> {
  await requireOwner();
  const { id, done } = tick.parse(input);
  const key = 'done:' + id;
  if (done) await db.insert(vault).values({ key, data: true }).onConflictDoNothing();
  else await db.delete(vault).where(eq(vault.key, key));
}
