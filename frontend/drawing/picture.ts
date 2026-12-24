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
  [flag: `data-${string}` | `aria-${string}`]: string | number | boolean;
}

const isFlag = (key: string) => /^(data|aria)-/.test(key);

/** One moment of a scene, by the names of its elements. */
export type Picture = Record<string, Part>;

/** The props of an element of a picture, for the server. */
export function part(name: string, picture: Picture) {
  const { text, d, ...rest } = picture[name] ?? {};
  const [flags, style] = [true, false].map((flag) => Object.fromEntries(Object.entries(rest).filter(([key]) => isFlag(key) === flag)));
  return { 'data-part': name, d, style: style as CSSProperties, ...flags, children: text };
}

/** Writes pictures onto the elements of a scene, and of each picture only what has changed. */
export function painter(root: HTMLElement) {
  const nodes = [root, ...root.querySelectorAll<HTMLElement>('[data-part]')];
  const parts = new Map(nodes.map((node) => [node.dataset.part!, { node, shown: {} as Record<string, unknown> }]));
  return (picture: Picture) => {
    for (const [name, now] of Object.entries(picture)) {
      const part = parts.get(name);
      if (!part) continue;
      for (const [key, value] of Object.entries(now)) {
        if (part.shown[key] === value) continue;
        part.shown[key] = value;
        if (key === 'text') part.node.textContent = String(value);
        else if (key === 'd' || isFlag(key)) part.node.setAttribute(key, String(value));
        else Object.assign(part.node.style, { [key]: value });
      }
    }
  };
}
