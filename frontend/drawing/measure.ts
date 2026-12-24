import type { Picture } from './picture';
import { at, SIDE } from './plot';

interface Options {
  side?: 'left' | 'right';
  /** The height of the text, when it is not halfway. */
  middle?: number;
  opacity?: number;
}

/** An architect's measure from one height to another at x: a shaft, two ends, and a text beside it. */
export function measure(name: string, x: number, top: number, foot: number, text: string, options: Options = {}): Picture {
  const { side = 'right', middle = (top + foot) / 2, opacity = 1 } = options;
  return {
    [name]: { opacity },
    [`${name}-shaft`]: { transform: `${at(x, top)} scaleY(${+((foot - top) / SIDE).toFixed(4)})` },
    [`${name}-top`]: { transform: at(x, top) },
    [`${name}-foot`]: { transform: at(x, foot) },
    [`${name}-text`]: { text, transform: at(x, middle), 'data-side': side },
  };
}
