// The visitor's text: a place to paste it, and once fields are filled, the same text with the words of each lit up.

import { useEffect, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, Ref } from 'react';
import type { FilledField } from '../pastefill/index.ts';
import { segmentsOf } from './marks.ts';

export interface SourceTextProps {
  ref: Ref<HTMLDivElement>;
  text: string;
  filled: FilledField[];
  active: string | null;
  busy: boolean;
  labelOf: (name: string) => string;
  onChange: (text: string) => void;
  onPick: (name: string) => void;
}

function onEnter(event: KeyboardEvent, act: () => void): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    act();
  }
}

export function SourceText({ ref, text, filled, active, busy, labelOf, onChange, onPick }: SourceTextProps) {
  const lit = useRef<HTMLDivElement>(null);
  // Brings the active field's words into the box. `scrollIntoView` would move the page too, away from the field.
  useEffect(() => {
    const box = lit.current?.parentElement;
    const words = lit.current?.querySelector('mark[data-on]')?.getBoundingClientRect();
    const seen = box?.getBoundingClientRect();
    if (words && seen && (words.top < seen.top || words.bottom > seen.bottom)) {
      box!.scrollTop += words.top - seen.top - (seen.height - words.height) / 2;
    }
  }, [active]);

  if (filled.length === 0) {
    return (
      // The copy of the text in `data-text` gives the box its height, so the text area is as tall as what is in it.
      <div className="source" ref={ref} data-busy={busy || undefined} data-text={`${text}\n`}>
        <textarea aria-label="Text to fill the form from" value={text} readOnly={busy} spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Paste an email, a chat message or a booking confirmation about your flight." />
      </div>
    );
  }
  const inOrder = [...filled].sort((a, b) => a.span.start - b.span.start);
  return (
    <div className="source" ref={ref}>
      <div className="lit" ref={lit}
        data-active={active !== null && filled.some(({ name }) => name === active) || undefined}>
        {segmentsOf(text, filled).map(({ text: piece, names }, index) => {
          if (names.length === 0) {
            return piece;
          }
          const [first] = names;
          const field = filled.find(({ name }) => name === first)!;
          return (
            <mark key={index} data-names={names.join(' ')} data-basis={field.basis}
              data-on={active !== null && names.includes(active) || undefined}
              style={{ '--order': inOrder.indexOf(field) } as CSSProperties} role="button" tabIndex={0}
              aria-label={`${piece.trim()}, used for ${names.map(labelOf).join(' and ')}`}
              onClick={() => onPick(first)} onKeyDown={(event) => onEnter(event, () => onPick(first))}>{piece}</mark>
          );
        })}
      </div>
    </div>
  );
}
