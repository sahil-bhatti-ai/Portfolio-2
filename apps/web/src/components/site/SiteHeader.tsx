import Link from 'next/link';

import { ThemeToggle } from './ThemeToggle';

const NAV = [
  { href: '/research', label: 'Research' },
  { href: '/reproductions', label: 'Reproductions' },
  { href: '/notes', label: 'Notes' },
  { href: '/log', label: 'Log' },
  { href: '/bookshelf', label: 'Bookshelf' },
  { href: '/cv', label: 'CV' },
] as const;

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" aria-label="Sahil Bhatti" className="brand">
        <span className="brand-mark" aria-hidden="true" />
        <span aria-hidden="true">
          Sahil Bhatti <span className="brand-sub">/ Field Notes</span>
        </span>
      </Link>
      <nav aria-label="Main">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={item.href === '/cv' ? 'nav-cv' : undefined}
          >
            {item.label}
          </Link>
        ))}
        <ThemeToggle />
      </nav>
    </header>
  );
}
