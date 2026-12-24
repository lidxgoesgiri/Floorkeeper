import type { CSSProperties } from 'react';

/** What a moment of a scene says about one element: its text, its path, its flags, and for the rest its style. */
export interface Part {
  text?: string;
  d?: string;
  transform?: string;
  clipPath?: string;
  opacity?: number;
  left?: string;
  top?: string;
  width?: string;
  height?: string;
  [flag: `data-${string}`]: string | number | boolean;
}

/** One moment of a scene, by the names of its elements. */
export type Picture = Record<string, Part>;

/** The props of an element of a picture, for the server. */
export function part(name: string, picture: Picture) {
  const { text, d, ...rest } = picture[name] ?? {};
  const [flags, style] = [true, false].map((flag) => Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith('data-') === flag)));
  return { 'data-part': name, d, style: style as CSSProperties, ...flags, children: text };
}
