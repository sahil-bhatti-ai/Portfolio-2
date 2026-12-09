import type { CSSProperties } from 'react';

import { ratingLabel } from '@/lib/bookshelf';

/** Five stars, filled to the rating in half steps. One image to assistive tech, with its label. */
export function Stars({ rating, className = '' }: { rating: number; className?: string }) {
  return (
    <span className={`stars ${className}`} role="img" aria-label={ratingLabel(rating)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="star"
          data-fill={rating >= i ? 'full' : rating >= i - 0.5 ? 'half' : 'empty'}
          style={{ '--i': i } as CSSProperties}
          aria-hidden="true"
        >
          ★
        </span>
      ))}
    </span>
  );
}
