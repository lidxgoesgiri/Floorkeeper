import { Fragment, type CSSProperties, type SVGProps } from 'react';
import { part, type Picture } from '@/drawing/picture';
import { SIDE } from '@/drawing/plot';

/** The lines and areas of a drawing. */
export const Paths = (props: SVGProps<SVGSVGElement>) => (
  <svg className="paths" viewBox={`0 0 ${SIDE} ${SIDE}`} preserveAspectRatio="none" aria-hidden="true" {...props} />
);

/** Where the lender sells. */
export const Cross = (props: SVGProps<SVGSVGElement>) => (
  <svg className="mark cross" viewBox="-10 -10 20 20" aria-hidden="true" {...props}>
    <path d="M-9-9l18 18m0-18l-18 18" />
  </svg>
);

/** What `measure` says. */
export const Measure = ({ name, picture }: { name: string; picture: Picture }) => (
  <div className={`measure ${name}`} {...part(name, picture)}>
    <i className="shaft" {...part(`${name}-shaft`, picture)} />
    <i className="end" {...part(`${name}-top`, picture)} />
    <i className="end" {...part(`${name}-foot`, picture)} />
    <span className="halo" {...part(`${name}-text`, picture)} />
  </div>
);

/** A number whose digits all take the same room, so that it can change without moving what stands beside it. `roll` changes it. */
export const Digits = ({ name, text }: { name?: string; text: string }) => (
  <span className="digits" data-read={name}>
    <span className="sr">{text}</span>
    <span aria-hidden="true">{Array.from(text, (sign, n) => (/\d/.test(sign) ? <i key={n}>{sign}</i> : <span key={n}>{sign}</span>))}</span>
  </span>
);

/** Words that stand up from their ground line one after the other. The box around them is `.stand`, see globals.css. */
export const Words = ({ children, from = 0 }: { children: string; from?: number }) =>
  children.split(' ').map((word, n) => (
    <Fragment key={n}>
      {n > 0 && ' '}
      <span className="word" style={{ '--n': from + n } as CSSProperties}>
        {word}
      </span>
    </Fragment>
  ));

/** What `.stand` has to know: how many words there are. */
export const standing = (words: number) => ({ className: 'stand', style: { '--of': words } as CSSProperties });

export const Title = ({ id, children }: { id: string; children: string }) => (
  <h2 id={id} {...standing(children.split(' ').length)}>
    <Words>{children}</Words>
  </h2>
);
