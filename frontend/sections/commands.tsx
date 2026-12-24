'use client';

import { commands } from '@/lib/commands';
import { useScene } from '@/lib/use-scene';
import { commands as scene } from '@/scenes/commands';

/** The commands type themselves as they come up the window, and a button copies each. */
export const Commands = () => (
  <div ref={useScene(scene)}>
    <ol className="commands">
      {commands.map(({ title, note, code }) => (
        <li key={title}>
          <div>
            <h3>{title}</h3>
            {note && <p>{note}</p>}
          </div>
          <pre>
            <code>
              <span className="typed">{code}</span>
              <span className="rest" />
            </code>
          </pre>
          <button className="copy live" type="button" aria-label={`Copy the command: ${title}`}>
            Copy
          </button>
        </li>
      ))}
    </ol>
    <p className="sr" role="status" />
  </div>
);
