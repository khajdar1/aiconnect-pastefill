// Runs a fill and keeps what the page shows of it: the steps, the fields with their evidence, and how it ended.

import { GuardStop } from '@tensorpass/aiconnect';
import type { ProviderSession, ToolSource } from '@tensorpass/aiconnect';
import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { pasteFill, readFields } from '../pastefill/index.ts';
import type { FilledField, PasteFillEvent, PasteFillResult } from '../pastefill/index.ts';

export interface Step {
  text: string;
  tone?: 'refused';
}

export interface FillState {
  phase: 'idle' | 'running' | 'done' | 'failed' | 'stopped';
  // Who answers, as the page names it, and whether the answers are a recording.
  by: string;
  recorded: boolean;
  steps: Step[];
  filled: FilledField[];
  result?: PasteFillResult;
  error?: unknown;
}

const IDLE: FillState = { phase: 'idle', by: '', recorded: false, steps: [], filled: [] };

export interface FillRequest {
  text: string;
  session: ProviderSession;
  by: string;
  recorded: boolean;
}

interface Place {
  code: string;
  city: string;
}

function lookupStep(args: Record<string, unknown>, result: string): Step {
  const asked = `Looked up “${String(args.query ?? '')}”`;
  try {
    const places = JSON.parse(result) as Place[];
    return { text: `${asked}: ${places.map(({ code, city }) => `${city} is ${code}`).join(', ')}` };
  } catch {
    return { text: `${asked}: no match` };
  }
}

function stepsOf(event: PasteFillEvent, labelOf: (name: string) => string): Step[] {
  switch (event.kind) {
    case 'lookupResult':
      return [lookupStep(event.args, event.result)];
    case 'refused':
      // After the semicolon the reason tells the AI what to do next, which is of no use to the visitor.
      return event.fields.map(({ name, reason }) => (
        { text: `Refused a value for ${labelOf(name)}: ${reason.split(';')[0]}`, tone: 'refused' as const }
      ));
    default:
      return [];
  }
}

// A later value for a field replaces the earlier one.
function merged(earlier: FilledField[], later: FilledField[]): FilledField[] {
  return [...earlier.filter(({ name }) => !later.some((field) => field.name === name)), ...later];
}

export function useFill(form: RefObject<HTMLFormElement | null>, tools: ToolSource) {
  const [state, setState] = useState<FillState>(IDLE);
  // The state as last set, for the callbacks that act on the form between two renders.
  const latest = useRef(state);
  const running = useRef<AbortController | null>(null);

  const show = useCallback((next: FillState) => {
    latest.current = next;
    setState(next);
  }, []);

  // Empties what the AI filled in and leaves what the visitor wrote or changed.
  const clear = useCallback(() => {
    running.current?.abort();
    running.current = null;
    const { filled } = latest.current;
    show(IDLE);
    const fields = form.current ? readFields(form.current) : [];
    for (const { name, value } of filled) {
      const field = fields.find((candidate) => candidate.name === name);
      if (field?.read() === value) {
        field.write('');
      }
    }
  }, [form, show]);

  const fill = useCallback(async ({ text, session, by, recorded }: FillRequest) => {
    clear();
    const stop = new AbortController();
    running.current = stop;
    const update = (change: Partial<FillState>) => {
      if (running.current === stop) {
        show({ ...latest.current, ...change });
      }
    };
    show({ ...IDLE, phase: 'running', by, recorded });
    const labels = new Map(readFields(form.current!).map(({ name, label }) => [name, label]));
    const onEvent = (event: PasteFillEvent) => update({
      steps: [...latest.current.steps, ...stepsOf(event, (name) => labels.get(name) ?? `“${name}”`)],
      ...(event.kind === 'filled' && { filled: merged(latest.current.filled, event.fields) }),
    });
    try {
      const result = await pasteFill({ form: form.current!, text, session, tools, signal: stop.signal, onEvent });
      update({ phase: 'done', result });
    } catch (error) {
      update(stop.signal.aborted ? { phase: 'stopped' } : { phase: 'failed', error });
    }
  }, [clear, form, show, tools]);

  const stop = useCallback(() => running.current?.abort(), []);

  // A field the visitor changes is theirs, so it loses its mark.
  const claim = useCallback((name: string, value: string) => {
    const { filled } = latest.current;
    if (filled.some((field) => field.name === name && field.value !== value)) {
      show({ ...latest.current, filled: filled.filter((field) => field.name !== name) });
    }
  }, [show]);

  return { state, fill, stop, clear, claim };
}

export function guardWords(error: unknown): string | null {
  if (!(error instanceof GuardStop) || error.stage !== 'question') {
    return null;
  }
  return {
    injection: 'This text gives orders to an AI, so it was stopped on this page and nothing was sent.'
      + ' Delete those lines and try again.',
    'too-long': 'This text is too long to read in one go. Paste the part about your flight.',
    empty: 'Paste some text first.',
  }[error.reason as 'injection' | 'too-long' | 'empty'] ?? null;
}
