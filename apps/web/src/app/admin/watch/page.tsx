import { Suspense } from 'react';

import { Watch } from '@/vault/Watch';
import { readLists } from '@/vault/store';

export const metadata = {
  title: 'Movies and TV to watch',
  robots: { index: false, follow: false, noarchive: true },
};

async function Room() {
  const { lists, done } = await readLists(['watch']);
  return (
    <Watch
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
