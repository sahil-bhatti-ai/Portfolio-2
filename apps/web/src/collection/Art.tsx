import { useId } from 'react';
// Original screen-printed landscapes. Shapes vary with the work's stable key.
export default function Art({
  name,
  book,
  wide = false,
}: {
  name: string;
  book: boolean;
  wide?: boolean;
}) {
  const seed = Array.from(name).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 0);
  const id = useId().replace(/:/g, '');
  const [sky, sun, rock, ink] = (
    book
      ? [
          ['#aac3ad', '#fff1c6', '#427364', '#103e37'],
          ['#e2be86', '#fff1cc', '#bb6743', '#692e2e'],
          ['#93acb3', '#ffdfad', '#41637b', '#182f45'],
          ['#c9b990', '#fff7d9', '#928555', '#343a2a'],
        ]
      : [
          ['#df7044', '#ffdc9b', '#9e3830', '#2f1820'],
          ['#727cb0', '#ffd1af', '#454678', '#15182c'],
          ['#efad64', '#ffe397', '#bb4222', '#381b21'],
          ['#6eafad', '#fce6b9', '#255367', '#111e33'],
        ]
  )[wide ? 0 : seed % 4]!;
  const x = wide ? 340 : 230 + (seed % 140),
    y = wide ? 185 : 170 + (seed % 122);
  const motif = wide ? 0 : Math.floor(seed / 7) % 4;
  const wave = (i: number, j: number) =>
    Math.sin(i / (5 + j) + seed + j * 12) * 47 +
    Math.sin(i / 3 + j) * 12 +
    Math.cos(i * 2 + seed) * 3;
  return (
    <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id={id + 'lines'} width="3" height="5" patternUnits="userSpaceOnUse">
          <path stroke={ink} strokeWidth=".85" d="M0 0H3" />
        </pattern>
        <radialGradient id={id + 'glow'}>
          <stop stopColor={sun} />
          <stop offset="1" stopColor={sky} />
        </radialGradient>
      </defs>
      <path fill={'url(#' + id + 'glow)'} d="M0 0H600V600H0Z" />
      <circle cx={x} cy={y} r={wide ? 99 : 65 + (seed % 65)} fill={sun} />
      {Array.from({ length: 5 }, (_, i) => (
        <circle key={i} cx={x} cy={y} r={125 + i * 17} stroke={sun} strokeWidth=".9" fill="none" />
      ))}
      {book ? (
        <g stroke={ink} fill="none" strokeWidth="2">
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M${x - 96 + i * 31} ${y - 24 + Math.sin(i * 7) * 33}q10 -3 14 5q3 -8 12 -9`}
            />
          ))}
        </g>
      ) : (
        <g transform={`rotate(-24 ${x} ${y})`}>
          <ellipse cx={x} cy={y} rx="235" ry="38" stroke={sun} strokeWidth="2" fill="none" />
          <circle cx={x + 196} cy={y + 21} r="9" fill={ink} />
        </g>
      )}
      {motif === 0 &&
        Array.from({ length: 6 }, (_, j) => (
          <path
            key={j}
            fill={j < 3 ? rock : ink}
            opacity={j === 5 ? 1 : 0.32 + j * 0.105}
            d={
              'M0 600 ' +
              Array.from(
                { length: 121 },
                (_, i) => 'L' + i * 5 + ' ' + Math.round(243 + j * 49 + wave(i, j)),
              ).join(' ') +
              ' V600Z'
            }
          />
        ))}
      {motif === 1 && (
        <g fill={ink}>
          {Array.from({ length: 23 }, (_, i) => {
            const height = 100 + ((i * seed) % 270);
            return (
              <g key={i}>
                <rect x={i * 28} y={600 - height} width={30} height={height} />
                {Array.from({ length: 7 }, (_, j) => (
                  <path
                    key={j}
                    stroke={sun}
                    opacity={(j + i) % 3 === 0 ? 0.8 : 0.2}
                    strokeWidth="4"
                    d={'M' + (i * 28 + 5) + ' ' + (610 - height + j * 11) + 'h12'}
                  />
                ))}
              </g>
            );
          })}
        </g>
      )}
      {motif === 2 && (
        <g>
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              stroke={i % 2 ? rock : ink}
              strokeWidth="38"
              fill="none"
              d={
                'M-50 ' +
                (330 + i * 26) +
                'Q175 ' +
                (140 + i * 27) +
                ' 320 ' +
                (310 + i * 26) +
                ' T690 ' +
                (340 + i * 26)
              }
            />
          ))}
        </g>
      )}
      {motif === 3 && (
        <g>
          {Array.from({ length: 12 }, (_, i) => (
            <rect
              key={i}
              x={120 + i * 12}
              y={88 + i * 12}
              width={360 - i * 24}
              height={460 - i * 24}
              stroke={ink}
              fill="none"
              strokeWidth={2 + i / 2}
              transform={'rotate(' + i * 5 + ' 300 300)'}
            />
          ))}
        </g>
      )}
      {book &&
        motif === 0 &&
        Array.from({ length: 45 }, (_, i) => {
          const a = ((seed * i) % 430) + 80,
            b = 450 + Math.sin(i) * 28,
            h = 25 + (i % 8) * 9;
          return <path key={i} fill={ink} d={`M${a} ${b - h}l${h / 5} ${h}h-${h / 2.5}Z`} />;
        })}
      <path fill={'url(#' + id + 'lines)'} opacity=".5" d="M0 0H600V600H0Z" />
    </svg>
  );
}
