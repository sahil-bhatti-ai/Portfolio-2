import { Suspense } from 'react';

import { Books } from '@/vault/Books';
import { readLists } from '@/vault/store';

export const metadata = {
  title: 'Books to read',
  robots: { index: false, follow: false, noarchive: true },
};

async function Room() {
  const { lists, done } = await readLists(['fiction', 'nonfiction']);
  return (
    <Books
      items={lists.flatMap((l) => l.items)}
      done={done}
      blurbs={Object.assign({}, ...lists.map((l) => l.blurbs))}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="p-10">Opening…</main>}>
      <Room />
    </Suspense>
  );
}
