/** A finger that has moved this many pixels has shown where it wants to go. */
const CLEAR = 8;

/**
 * Draws with a pointer on a surface over which the page scrolls too. A mouse draws from where it goes down.
 * A finger has to move sideways first, because most fingers that land there only want to scroll, unless it takes the handle.
 */
export function drag(surface: HTMLElement, draw: (event: PointerEvent) => void, signal: AbortSignal, handle?: Element) {
  /** Where a finger went down, until it is clear what it wants. */
  let down: PointerEvent | null = null;
  /** The pointer that draws. */
  let drawing: number | null = null;
  const take = (id: number) => surface.setPointerCapture((drawing = id));
  const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', act: (event: PointerEvent) => void) =>
    surface.addEventListener(type, act, { signal });

  on('pointerdown', (event) => {
    down = null; // a second finger wants to zoom
    if (event.button || !event.isPrimary) return;
    if (event.pointerType === 'touch' && event.target !== handle) {
      down = event;
      return;
    }
    take(event.pointerId);
    draw(event);
  });
  on('pointermove', (event) => {
    if (down?.pointerId === event.pointerId) {
      const [sideways, upright] = [Math.abs(event.clientX - down.clientX), Math.abs(event.clientY - down.clientY)];
      if (Math.max(sideways, upright) < CLEAR) return;
      if (sideways > upright) take(event.pointerId);
      down = null;
    }
    if (event.pointerId !== drawing) return;
    if (event.buttons) draw(event);
    else leave(event); // a menu that opened has taken the release
  });
  const leave = (event: PointerEvent) => {
    if (event.pointerId === drawing) drawing = null;
    down = null;
  };
  on('pointerup', leave);
  on('pointercancel', leave);
}

/** Reads the place under a pointer: a mouse wherever it goes, a finger where it taps or once it moves sideways. */
export function hover(surface: HTMLElement, read: (event: MouseEvent) => void, signal: AbortSignal) {
  surface.addEventListener('pointermove', (event) => event.pointerType !== 'touch' && read(event), { signal });
  surface.addEventListener('click', read, { signal });
  drag(surface, read, signal);
}
