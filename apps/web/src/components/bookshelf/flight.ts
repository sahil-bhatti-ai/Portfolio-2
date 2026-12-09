/**
 * The bookshelf's choreography, on the Web Animations API (no library).
 *
 * Opening a book is one FLIP: the card is laid out in its final place first, then the 3D
 * book on it is moved back over the spine on the shelf, turned 90° so its spine face is the
 * side you see (its depth is set so that face matches the spine exactly), and released: it
 * lifts out of the shelf and turns its cover to the reader on the way to the card.
 * Closing plays the same path backwards. Only transform and opacity are ever animated.
 */

const PERSPECTIVE = 1600;
const OPEN_MS = 760;
const CLOSE_MS = 620;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type Pose = { x: number; y: number; scale: number; z: number; turn: number };

const REST: Pose = { x: 0, y: 0, scale: 1, z: 0, turn: 0 };

/** Every keyframe lists the same functions, so each one interpolates on its own. */
function pose({ x, y, scale, z, turn }: Pose): string {
  return `translate(${x}px, ${y}px) perspective(${PERSPECTIVE}px) scale3d(${scale}, ${scale}, ${scale}) translateZ(${z}px) rotateY(${turn}deg)`;
}

/**
 * Where the book must start so that its spine face sits exactly over the spine on the shelf.
 * The spine face is the box's left side, at depth d/2 behind the cover: turned 90°, it faces
 * the reader W/2 in front of the box's centre and d/2 to its left (before scaling).
 */
function onShelf(book: HTMLElement, spineEl: HTMLElement): { pose: Pose; lift: number } {
  const spine = spineEl.getBoundingClientRect();
  const width = book.offsetWidth;
  const height = book.offsetHeight;
  const rest = book.getBoundingClientRect();
  const scale = spine.height / height;
  const depth = spine.width / scale;
  book.style.setProperty('--d', `${depth.toFixed(2)}px`);
  // Lettering on the spine face is the shelf's, divided by the scale, so it matches exactly.
  book.style.setProperty('--s', scale.toFixed(4));
  const title = spineEl.querySelector('.spine-title');
  if (title) {
    const style = getComputedStyle(title);
    book.style.setProperty('--title-size', style.fontSize);
    book.style.setProperty('--title-max', style.maxHeight);
  }
  return {
    pose: {
      x: spine.left + spine.width / 2 - (rest.left + rest.width / 2) + spine.width / 2,
      y: spine.top + spine.height / 2 - (rest.top + rest.height / 2),
      scale,
      z: -width / 2,
      turn: 90,
    },
    lift: Math.min(56, spine.height * 0.24),
  };
}

type Parts = {
  dialog: HTMLDialogElement;
  scrim: HTMLElement;
  surface: HTMLElement;
  content: HTMLElement[];
  book: HTMLElement;
  coverShade: HTMLElement;
  spineShade: HTMLElement;
};

function parts(dialog: HTMLDialogElement): Parts | null {
  const q = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector);
  const scrim = q('.book-scrim');
  const surface = q('.book-card-surface');
  const book = q('.book3d');
  const coverShade = q('.book3d-front .shade');
  const spineShade = q('.book3d-spine .shade');
  if (!scrim || !surface || !book || !coverShade || !spineShade) return null;
  const content = [...dialog.querySelectorAll<HTMLElement>('.book-card-bar, .book-card-text')];
  return { dialog, scrim, surface, content, book, coverShade, spineShade };
}

/** Waits for the cover image, briefly: a slow network still gets an animation, just plainer. */
async function coverReady(dialog: HTMLDialogElement): Promise<void> {
  const img = dialog.querySelector<HTMLImageElement>('.book3d img');
  if (!img) return;
  await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 350))]);
}

async function settle(animations: Animation[]): Promise<void> {
  await Promise.all(animations.map((a) => a.finished.catch(() => {})));
}

/** Plays the open choreography; resolves when it has finished (or been cut short). */
export async function flyOpen(
  dialog: HTMLDialogElement,
  spine: HTMLElement | null,
  hideSpine: () => void,
): Promise<void> {
  const p = parts(dialog);
  if (!p || !spine || prefersReducedMotion()) return fade(dialog, 'in');

  const { pose: start, lift } = onShelf(p.book, spine);
  const fill = 'both' as const;
  const flight = p.book.animate(
    [
      { transform: pose(start), offset: 0, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
      {
        transform: pose({ ...start, y: start.y - lift }),
        offset: 0.2,
        easing: 'cubic-bezier(0.2, 0.75, 0.15, 1)',
      },
      { transform: pose(REST), offset: 1 },
    ],
    { duration: OPEN_MS, fill },
  );
  const animations = [
    flight,
    // Light falls on the cover as it turns towards the reader, and leaves the spine.
    p.coverShade.animate([{ opacity: 0.55 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0 }], {
      duration: OPEN_MS,
      fill,
    }),
    p.spineShade.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 0.6 }], {
      duration: OPEN_MS,
      fill,
    }),
    p.scrim.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 520,
      easing: 'ease-out',
      fill,
    }),
    p.surface.animate(
      [
        { opacity: 0, transform: 'scale(0.965)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 460, delay: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill },
    ),
    ...p.content.map((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(10px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 440, delay: 340 + i * 70, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill },
      ),
    ),
  ];
  // Hold everything on its first frame (the book exactly over the spine, so swapping the two
  // is invisible) until the cover has decoded.
  animations.forEach((a) => a.pause());
  hideSpine();
  await coverReady(dialog);
  animations.forEach((a) => a.play());
  await settle(animations);
  // At rest the book needs no transform at all: drop the animations so the cover is drawn
  // flat and crisp, not through a perspective.
  animations.forEach((a) => a.cancel());
}

/** Plays the close choreography: the book turns back and slides into its gap on the shelf. */
export async function flyClose(dialog: HTMLDialogElement, spine: HTMLElement | null) {
  const p = parts(dialog);
  if (!p || !spine || prefersReducedMotion()) return fade(dialog, 'out');

  const { pose: end, lift } = onShelf(p.book, spine);
  const fill = 'forwards' as const;
  const animations = [
    p.book.animate(
      [
        { transform: pose(REST), offset: 0, easing: 'cubic-bezier(0.55, 0, 0.75, 0.35)' },
        {
          transform: pose({ ...end, y: end.y - lift }),
          offset: 0.78,
          easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
        },
        { transform: pose(end), offset: 1 },
      ],
      { duration: CLOSE_MS, fill },
    ),
    p.coverShade.animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.78 }, { opacity: 0.55 }], {
      duration: CLOSE_MS,
      fill,
    }),
    p.spineShade.animate([{ opacity: 0.6 }, { opacity: 0, offset: 0.78 }, { opacity: 0 }], {
      duration: CLOSE_MS,
      fill,
    }),
    ...p.content.map((el) =>
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in', fill }),
    ),
    p.surface.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(0.97)' },
      ],
      { duration: 260, delay: 60, easing: 'ease-in', fill },
    ),
    p.scrim.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: CLOSE_MS - 60,
      easing: 'ease-in-out',
      fill,
    }),
  ];
  await settle(animations);
}

/** Reduced motion: the card simply fades in or out, in place. */
async function fade(dialog: HTMLDialogElement, direction: 'in' | 'out'): Promise<void> {
  const frames =
    direction === 'in' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];
  const targets = [...dialog.querySelectorAll<HTMLElement>('.book-scrim, .book-card')];
  const animations = targets.map((el) =>
    el.animate(frames, { duration: 200, easing: 'ease-out', fill: 'forwards' }),
  );
  await settle(animations);
  if (direction === 'in') animations.forEach((a) => a.cancel());
}

/** Stops whatever is running in the dialog and returns everything to its resting state. */
export function stopAll(dialog: HTMLDialogElement): void {
  for (const animation of dialog.getAnimations({ subtree: true })) {
    // CSS animations (the stars) belong to the stylesheet; only cancel our own.
    if (!(animation instanceof CSSAnimation)) animation.cancel();
  }
}
