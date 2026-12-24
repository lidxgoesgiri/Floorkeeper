const COLUMN = '<b>0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</b>';

/** Puts a number into the markup of `Digits`. Every digit stands in a column that rolls to it, unless the stylesheet lets it jump. */
export function roll(node: HTMLElement, text: string) {
  const [spoken, face] = node.children as unknown as [HTMLElement, HTMLElement];
  if (spoken.textContent === text) return;
  spoken.textContent = text;
  // Counted from the right, so that a digit keeps its column when the number gets longer
  while (face.children.length < text.length) face.prepend(document.createElement('span'));
  while (face.children.length > text.length) face.firstElementChild!.remove();
  for (const [n, sign] of Array.from(text).entries()) {
    const name = /\d/.test(sign) ? 'i' : 'span';
    let cell = face.children[n] as HTMLElement;
    if (cell.localName !== name) {
      const other = document.createElement(name);
      cell.replaceWith(other);
      cell = other;
    }
    if (name === 'span') cell.textContent = sign;
    else {
      if (!cell.firstElementChild) cell.innerHTML = COLUMN;
      (cell.firstElementChild as HTMLElement).style.transform = `translateY(-${sign}0%)`;
    }
  }
}

/** Something is read out once nothing has followed it for this long. */
const QUIET_MS = 400;

/** Has a sentence read out. It is for what somebody has asked for: most texts of the page also change because it scrolls, which nobody wants to hear. */
export function teller(root: HTMLElement, signal: AbortSignal) {
  const status = root.querySelector('[role="status"]')!;
  let timer = 0;
  signal.addEventListener('abort', () => clearTimeout(timer));
  return (sentence: string) => {
    status.textContent = ''; // so that the same sentence is news again
    clearTimeout(timer);
    timer = window.setTimeout(() => (status.textContent = sentence), QUIET_MS);
  };
}

/** Writes texts by the names of their elements, `data-read`, and only those that have changed. */
export function reader(root: HTMLElement) {
  const nodes = new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-read]'), (node) => [node.dataset.read!, node]));
  return (texts: Record<string, string>) => {
    for (const [name, text] of Object.entries(texts)) {
      const node = nodes.get(name);
      if (node?.classList.contains('digits')) roll(node, text);
      else if (node && node.textContent !== text) node.textContent = text;
    }
  };
}
