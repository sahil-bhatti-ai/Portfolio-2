import { Suspense } from 'react';

import { Games } from '@/vault/Games';
import { readLists } from '@/vault/store';

export const metadata = {
  title: 'Games to play',
  robots: { index: false, follow: false, noarchive: true },
};

async function Room() {
  const { lists, done } = await readLists(['games']);
  return (
    <Games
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
