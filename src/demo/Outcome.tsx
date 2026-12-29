// What the AI did, step by step, and how the fill ended, in words the visitor can act on.

import { builtInFailureMessages, failureText } from '@tensorpass/aiconnect-react';
import { failureCodeOf } from '@tensorpass/aiconnect';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { client } from './connection.ts';
import { guardWords } from './useFill.ts';
import type { FillState, Step } from './useFill.ts';

const list = (words: string[]): string => new Intl.ListFormat('en', { type: 'conjunction' }).format(words);

function failureWords({ error, by }: FillState): string {
  if (failureCodeOf(error) === 'site_tools_failed') {
    return 'The airport lookup did not answer, so nothing was filled in. Try again in a moment.';
  }
  return guardWords(error)
    ?? failureText(error, { account: by, host: client.walletHost, messages: builtInFailureMessages.en });
}

export const countOf = (fields: number): string => `${fields} ${fields === 1 ? 'field' : 'fields'}`;

function doneWords({ filled }: FillState, empty: string[], kept: string[]): ReactNode {
  if (filled.length === 0) {
    return 'Nothing in this text fits the form. Paste the airline’s email or your booking confirmation.';
  }
  const toCheck = filled.filter(({ basis }) => basis === 'read').length;
  return (
    <>
      <strong>{countOf(filled.length)} filled.</strong>
      {toCheck > 0 ? ` Look at the ${toCheck === 1 ? 'one' : toCheck} marked “Check”, where the AI had to interpret`
        + ' the text.' : ''}
      {empty.length > 0 ? ` Left for you: ${list(empty)}.` : ''}
      {kept.length > 0 ? ` Kept as you wrote it: ${list(kept)}.` : ''}
    </>
  );
}

function words(state: FillState, labelOf: (name: string) => string): ReactNode {
  switch (state.phase) {
    case 'running':
      if (state.recorded) {
        return 'Playing the recording…';
      }
      return state.steps.length === 0 ? `${state.by} is reading the text…` : `${state.by} is working…`;
    case 'done':
      return doneWords(state, state.result!.empty.map(labelOf), state.result!.kept.map(labelOf));
    case 'failed':
      return failureWords(state);
    case 'stopped':
      return 'Stopped. What was already filled in is still there.';
    default:
      return null;
  }
}

// The same step once, with how often it came.
function timesOver(steps: Step[]): (Step & { times: number })[] {
  return steps.filter((step, index) => steps.findIndex(({ text }) => text === step.text) === index)
    .map((step) => ({ ...step, times: steps.filter(({ text }) => text === step.text).length }));
}

export function Outcome({ state, labelOf }: { state: FillState; labelOf: (name: string) => string }) {
  const panel = useRef<HTMLDivElement>(null);
  // On a phone the words are under the button, below the edge of the screen. A fill that went well leads to the form.
  const { phase } = state;
  const saysMore = phase === 'failed' || phase === 'stopped' || (phase !== 'idle' && state.filled.length === 0);
  useEffect(() => {
    if (saysMore) {
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [saysMore, phase]);

  return (
    <div className="outcome" ref={panel} data-phase={phase}>
      <p role={state.phase === 'failed' ? 'alert' : 'status'}>{words(state, labelOf)}</p>
      {state.steps.length > 0 ? (
        <ol className="steps">
          {timesOver(state.steps).map(({ text, tone, times }) => (
            <li key={text} data-tone={tone}>{text}{times > 1 ? ` (${times} times)` : ''}</li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
