import { getLastUpdated } from '@/lib/content/public';
import { isoDay } from '@/lib/dates';
import { SOURCE_URL } from '@/lib/site';

export async function SiteFooter() {
  const lastUpdated = await getLastUpdated();
  return (
    <footer className="site-footer">
      <p className="colophon">Set in Arial Black, Helvetica and IBM Plex Mono.</p>
      <p className="footer-links">
        {lastUpdated && <span>Last updated {isoDay(lastUpdated)}</span>}
        <a href="/feed.xml">RSS</a>
        <a href={SOURCE_URL} rel="noopener noreferrer">
          Source
        </a>
      </p>
    </footer>
  );
}
