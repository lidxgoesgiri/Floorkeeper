import { commands as list } from '@/lib/commands';
import { enter } from '@/lib/scroll';

/** How long a button tells what it has done. */
const TOLD_MS = 1_600;

export function commands(root: HTMLElement, signal: AbortSignal) {
  const status = root.querySelector('[role="status"]')!;
  for (const [n, row] of root.querySelectorAll('li').entries()) {
    const { title, code } = list[n]!;
    const [typed, rest] = row.querySelectorAll('code span') as unknown as [Element, Element];
    const button = row.querySelector('button')!;

    // What is still to be typed is there all the time, so that the command is whole for whoever reads, searches or copies it.
    enter(
      row,
      0.98,
      0.72,
      (place) => {
        const signs = Math.round(place * code.length);
        typed.textContent = code.slice(0, signs);
        rest.textContent = code.slice(signs);
        row.dataset.typing = String(signs > 0 && signs < code.length);
      },
      signal,
    );

    let told = 0;
    const tell = (word: string) => {
      button.textContent = word;
      status.textContent = `${word}: ${title}`;
      clearTimeout(told);
      told = window.setTimeout(() => (button.textContent = 'Copy'), TOLD_MS);
    };
    button.addEventListener(
      'click',
      async () => {
        try {
          await navigator.clipboard.writeText(code);
          tell('Copied');
        } catch {
          getSelection()!.selectAllChildren(typed.parentElement!); // the browser does not let the page copy, but the visitor can
          tell('Selected');
        }
      },
      { signal },
    );
    signal.addEventListener('abort', () => clearTimeout(told));
  }
}
