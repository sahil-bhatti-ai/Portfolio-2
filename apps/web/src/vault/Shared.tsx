'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { importLists } from './actions';

const ROOMS = [
  ['/admin/books', 'Read'],
  ['/admin/games', 'Play'],
  ['/admin/watch', 'Watch'],
] as const;

export function Rooms({ here }: { here: string }) {
  return (
    <nav className="rooms" aria-label="Lists">
      <Link href="/admin">← Admin</Link>
      <span>
        {ROOMS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={href === here ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </span>
    </nav>
  );
}

export function Modal({
  label,
  close,
  children,
}: {
  label: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="sheet">
        <button className="shut" aria-label="Close" onClick={close}>
          ×
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function Importer({ open = false }: { open?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  async function send(list: FileList | null) {
    if (!list?.length || busy) return;
    setBusy(true);
    setLines(['Reading…']);
    try {
      const result = await importLists(
        await Promise.all(Array.from(list, async (f) => ({ name: f.name, text: await f.text() }))),
      );
      setLines(result.lines);
      if (result.ok) window.location.reload();
    } catch {
      setLines(['Import failed. Check your connection and sign-in, then retry.']);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="importer" open={open}>
      <summary>Update lists</summary>
      <label
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void send(e.dataTransfer.files);
        }}
      >
        <strong>Drop your Markdown lists here</strong>
        <span>
          Fiction, Nonfiction, Watchlist and mac-mini-m4-steam. All four at once is fine. They go to
          the private database, and your ticks are kept.
        </span>
        <input
          type="file"
          multiple
          accept=".md,text/markdown"
          disabled={busy}
          onChange={(e) => void send(e.target.files)}
        />
      </label>
      <p role="status">{lines.join(' · ')}</p>
    </details>
  );
}
