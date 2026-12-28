import 'server-only';

import { inArray, like, sql } from 'drizzle-orm';

import { db } from '@/db';
import { vault } from '@/db/schema';
import { requireOwnerPage } from '@/lib/server/owner';

import type { List, Shelf } from './parse';

function missingTable(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause)
    if ((e as { code?: string }).code === '42P01') return true;
  return false;
}

/** Same statement as migration 0002: the first import works before migrations are run by hand. */
export async function ensureTable() {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS "vault" (
    "key" text PRIMARY KEY NOT NULL,
    "data" jsonb NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
  )`);
}

/** Owner check included: every page read goes through here. */
export async function readLists(shelves: Shelf[]): Promise<{ lists: List[]; done: string[] }> {
  await requireOwnerPage();
  try {
    const rows = await db
      .select()
      .from(vault)
      .where(
        inArray(
          vault.key,
          shelves.map((s) => 'list:' + s),
        ),
      );
    const ticks = await db.select({ key: vault.key }).from(vault).where(like(vault.key, 'done:%'));
    const lists = shelves.flatMap((s) =>
      rows.filter((r) => r.key === 'list:' + s).map((r) => r.data as List),
    );
    return { lists, done: ticks.map((t) => t.key.slice(5)) };
  } catch (error) {
    if (missingTable(error)) return { lists: [], done: [] };
    throw error;
  }
}
