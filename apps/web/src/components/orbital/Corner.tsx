/** A viewfinder-framed panel: registration marks on the corners, a code and a status lamp. */
export function Corner({
  code,
  title,
  status,
  live = false,
  children,
}: {
  code: string;
  title: string;
  status: string;
  live?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="orb-corner" aria-label={title}>
      <header className="orb-corner-head">
        <span>
          <span className="orb-code">{code}</span> {title}
        </span>
        <span className={live ? 'orb-status orb-live' : 'orb-status'}>
          <span aria-hidden="true" className="orb-lamp" />
          {status}
        </span>
      </header>
      {children}
    </section>
  );
}

export function Readout({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="orb-readout">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Placeholder({ children }: { children: React.ReactNode }) {
  return <p className="orb-placeholder">{children}</p>;
}
