import Link from 'next/link';

import { JsonLd } from '@/components/content/JsonLd';
import { Markdown } from '@/components/content/Markdown';
import { ProjectRow } from '@/components/home/ProjectRow';
import { SectionHead } from '@/components/home/SectionHead';
import { Workbench } from '@/components/home/Workbench';
import { GroundStation } from '@/components/orbital/GroundStation';
import { WelcomeBeacon } from '@/components/orbital/WelcomeBeacon';
import { ObfuscatedEmail } from '@/components/site/ObfuscatedEmail';
import { getCurrentCv, getImageDims, getProfile, listPublic } from '@/lib/content/public';
import { SITE_URL } from '@/lib/site';

/*
 * The homepage reads as one document for a prospective PhD supervisor:
 * who → what I'm working on → the research → the code → the record → one action (the CV).
 * The ground station is an appendix after the action, not a gate in front of the name.
 */
export default async function HomePage() {
  const [profile, projects, log, cv, dims] = await Promise.all([
    getProfile(),
    listPublic('project'),
    listPublic('log'),
    getCurrentCv(),
    getImageDims(),
  ]);
  const featured = projects
    .filter((p) => p.data.featured)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const name = profile?.name ?? 'Sahil Bhatti';
  const [first, ...rest] = name.split(' ');
  const reversedEmail = profile?.email ? profile.email.split('').reverse().join('') : null;
  // Email sits with the closing action only: its no-JS fallback is a long readable address
  // that shortens after hydration, which would shift the hero on phones.
  const email = (label?: string) =>
    reversedEmail ? <ObfuscatedEmail reversed={reversedEmail} label={label} /> : null;
  const cvHref = cv?.url ?? '/cv';
  const cvLabel = cv ? 'View CV (PDF)' : 'View CV';

  const sameAs = [
    profile?.githubUrl,
    profile?.scholarUrl,
    profile?.orcidUrl,
    profile?.linkedinUrl,
  ].filter(Boolean);

  // Sections are numbered in reading order; empty ones are skipped and the folio follows.
  const sections = [
    profile?.bioMarkdown ? 'about' : null,
    featured.length > 0 ? 'research' : null,
    'workbench',
    log.length > 0 ? 'log' : null,
    'next',
  ].filter((s): s is string => s !== null);
  const total = sections.length;
  const num = (key: string) => sections.indexOf(key) + 1;
  const thesis = featured[0];
  const latest = log[0];

  return (
    <div className="home">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          name,
          url: SITE_URL,
          ...(sameAs.length ? { sameAs } : {}),
        }}
      />

      <section className="hero" aria-labelledby="name">
        <div className="hero-main">
          <p className="label">Applied ML · AI security · Field notes</p>
          <h1 id="name" className="hero-name">
            <span>{first}</span> <span>{rest.join(' ')}</span>
          </h1>
          {profile?.researchStatement && <p className="hero-lede">{profile.researchStatement}</p>}
          <p className="hero-actions">
            <a className="cta" href={cvHref}>
              {cvLabel} <span aria-hidden="true">→</span>
            </a>
            {profile?.githubUrl && <a href={profile.githubUrl}>GitHub</a>}
            {profile?.scholarUrl && <a href={profile.scholarUrl}>Scholar</a>}
            {profile?.orcidUrl && <a href={profile.orcidUrl}>ORCID</a>}
          </p>
        </div>

        <dl className="spec" aria-label="At a glance">
          {profile && profile.interests.length > 0 && (
            <div>
              <dt>Interests</dt>
              <dd>
                <ul>
                  {profile.interests.map((interest) => (
                    <li key={interest}>{interest}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {thesis && (
            <div>
              <dt>Thesis</dt>
              <dd>
                <a href="#research">{thesis.data.title}</a>
              </dd>
            </div>
          )}
          {latest && (
            <div>
              <dt>Latest</dt>
              <dd>
                <time dateTime={latest.data.date}>{latest.data.date}</time> —{' '}
                {latest.data.url ? (
                  <a href={latest.data.url}>{latest.data.text}</a>
                ) : (
                  latest.data.text
                )}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {profile?.bioMarkdown && (
        <section className="sec" aria-labelledby="about">
          <SectionHead id="about" n={num('about')} total={total}>
            About
          </SectionHead>
          <div className="sec-body">
            <Markdown source={profile.bioMarkdown} />
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="sec" aria-labelledby="research">
          <SectionHead id="research" n={num('research')} total={total}>
            Selected research
          </SectionHead>
          <div className="rows">
            {featured.map((project, i) => (
              <ProjectRow
                key={project.id}
                project={project}
                dims={dims}
                index={`${num('research')}.${i + 1}`}
                open={i === 0}
              />
            ))}
          </div>
        </section>
      )}

      <section className="sec" aria-labelledby="workbench">
        <SectionHead id="workbench" n={num('workbench')} total={total}>
          From the workbench
        </SectionHead>
        <Workbench />
      </section>

      {log.length > 0 && (
        <section className="sec" aria-labelledby="log">
          <SectionHead id="log" n={num('log')} total={total}>
            Log
          </SectionHead>
          <table className="ledger">
            <caption className="sr-only">Latest log entries, newest first</caption>
            <tbody>
              {log.slice(0, 5).map((item) => (
                <tr key={item.id}>
                  <td>
                    <time dateTime={item.data.date}>{item.data.date}</time>
                  </td>
                  <td>
                    {item.data.url ? <a href={item.data.url}>{item.data.text}</a> : item.data.text}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="more">
            <Link href="/log">All log entries</Link>
          </p>
        </section>
      )}

      <section className="sec next" aria-labelledby="next">
        <SectionHead id="next" n={num('next')} total={total}>
          The full record
        </SectionHead>
        <div className="next-body">
          <p>Education, thesis, teaching and projects, in one place.</p>
          <p className="hero-actions">
            <a className="cta" href={cvHref}>
              {cvLabel} <span aria-hidden="true">→</span>
            </a>
            {cv && <Link href="/cv">CV as a web page</Link>}
            {reversedEmail && <span className="or">or {email('email me')}</span>}
          </p>
        </div>
      </section>

      <section id="ground-station" className="appendix" aria-labelledby="ground-station-heading">
        <SectionHead id="ground-station-heading" n="A">
          Appendix: ground station
        </SectionHead>
        <p className="orb-intro">
          A small window into orbit, computed live in your browser. Data: NASA GIBS · CelesTrak ·
          SatNOGS network (CC BY-SA).
        </p>
        <WelcomeBeacon />
        <GroundStation />
      </section>
    </div>
  );
}
