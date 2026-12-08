'use client';

import './orbital.css';

import { OverheadCorner } from './OverheadCorner';
import { SignalCorner } from './SignalCorner';
import { useTracked } from './sky';
import { SstvCorner } from './SstvCorner';
import { useNow, useOrbital } from './store';
import { VisitorCorner } from './VisitorCorner';

/** Four small instruments: your patch of Earth, the sky above it, the ISS's pictures and voice. */
export function GroundStation() {
  const orbital = useOrbital();
  const now = useNow();
  const data = orbital.status === 'ready' ? orbital.data : null;
  const loading = orbital.status === 'loading';
  const tracked = useTracked(data);

  return (
    <div className="orb-grid">
      <VisitorCorner visitor={data?.visitor ?? null} now={now} lost={orbital.status === 'error'} />
      <OverheadCorner
        visitor={data?.visitor ?? null}
        tracked={tracked}
        now={now}
        unavailable={orbital.status === 'error' || (data !== null && !data.tles)}
      />
      <SstvCorner frames={data?.sstv ?? null} loading={loading} />
      <SignalCorner signal={data?.signal ?? null} loading={loading} />
    </div>
  );
}
