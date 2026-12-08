/** A numbered section heading with a folio ("03 / 05"), like a page in a printed manual. */
export function SectionHead({
  id,
  n,
  total,
  children,
}: {
  id: string;
  n: number | string;
  total?: number;
  children: React.ReactNode;
}) {
  const pad = (v: number | string) => (typeof v === 'number' ? String(v).padStart(2, '0') : v);
  return (
    <div className="sec-head">
      <span className="sec-num" aria-hidden="true">
        § {pad(n)}
      </span>
      <h2 id={id}>{children}</h2>
      {total !== undefined && (
        <span className="sec-folio" aria-hidden="true">
          {pad(n)} / {pad(total)}
        </span>
      )}
    </div>
  );
}
