// Fills a form from a text the visitor pasted, on the visitor's own AI. AI Connect runs the conversation: its loop
// calls the tools, and its guard reads the pasted text before it leaves the page and wraps it as an attachment, whose
// orders the model is told to leave unfollowed. Nothing here submits the form.

import { createChatGuard, dataUrl, encodeBase64Text, runConversation } from '@tensorpass/aiconnect';
import type { ChatGuard, ChatMessage, ProviderSession, ToolSource } from '@tensorpass/aiconnect';
import { readFields } from './fields.ts';
import type { FormField } from './fields.ts';
import { FILL_TOOL, FormToolSource } from './formTool.ts';
import type { FilledField, RefusedField } from './formTool.ts';

export type PasteFillEvent =
  | { kind: 'lookup'; tool: string; args: Record<string, unknown> }
  | { kind: 'lookupResult'; tool: string; args: Record<string, unknown>; result: string }
  | { kind: 'filled'; fields: FilledField[] }
  | { kind: 'refused'; fields: RefusedField[] };

export interface PasteFillOptions {
  form: HTMLFormElement;
  text: string;
  // The visitor's AI, from AI Connect's connected state.
  session: ProviderSession;
  // The site's own tools, such as an `McpToolSource`, for the fields that take a value from a lookup.
  tools?: ToolSource;
  signal?: AbortSignal;
  onEvent?: (event: PasteFillEvent) => void;
  guard?: ChatGuard;
}

export interface PasteFillResult {
  filled: FilledField[];
  // The fields the visitor had filled in, which the model tried to change.
  kept: string[];
  empty: string[];
}

// Room for a round of lookups, the fill, two corrections and the closing word.
const MAX_STEPS = 8;

function fieldLine(field: FormField): string {
  const format = {
    text: field.pattern ? `text matching ${field.pattern}` : 'text, copied from the visitor\'s words',
    date: 'date as YYYY-MM-DD',
    number: 'plain number',
    choice: `one of: ${field.options?.map(({ value, label }) => `${value} (${label})`).join('; ')}`,
  }[field.kind];
  const lookup = field.lookup ? `; get the value from the tool ${field.lookup}` : '';
  return `- ${field.name}: ${field.label}. ${format}${lookup}${field.hint ? `. ${field.hint}` : ''}`;
}

function instructions(fields: FormField[]): string {
  return [
    'You copy facts from a text the visitor attached into a form on this page. The fields are:',
    ...fields.map(fieldLine),
    '',
    `1. Call the lookup tools for the fields that name one, then call ${FILL_TOOL} once with every field the text`
      + ' supports.',
    '2. Give each value the exact words of the text that show it. Leave out a field the text says nothing about.'
      + ' An empty field is better than a guess.',
    `3. When ${FILL_TOOL} refuses a value, correct it once if the text allows, or leave it empty.`,
    '4. Then answer with the single word Done.',
  ].join('\n');
}

function conversation(fields: FormField[], text: string): ChatMessage[] {
  const url = dataUrl({ mediaType: 'text/plain', data: encodeBase64Text(text) });
  return [
    { role: 'system', content: instructions(fields) },
    {
      role: 'user',
      content: [{ type: 'text', text: 'Fill in the form from the attached text.' },
        { type: 'file', name: 'pasted-text.txt', url }],
    },
  ];
}

export async function pasteFill(options: PasteFillOptions): Promise<PasteFillResult> {
  const { form, text, session, signal, onEvent } = options;
  const fields = readFields(form);
  const tools = new FormToolSource({
    fields,
    text,
    site: options.tools,
    onFilled: (filled) => onEvent?.({ kind: 'filled', fields: filled }),
    onRefused: (refused) => onEvent?.({ kind: 'refused', fields: refused }),
  });
  await runConversation({
    session,
    tools,
    messages: conversation(fields, text),
    guard: options.guard ?? createChatGuard({ scope: 'filling in this form' }),
    maxSteps: MAX_STEPS,
    signal,
    onToolCall: ({ name, arguments: args }) => {
      if (name !== FILL_TOOL) {
        onEvent?.({ kind: 'lookup', tool: name, args });
      }
    },
    onToolResult: ({ name, arguments: args }, result) => {
      if (name !== FILL_TOOL) {
        onEvent?.({ kind: 'lookupResult', tool: name, args, result });
      }
    },
  });
  return { filled: [...tools.filled.values()], kept: [...tools.kept], empty: tools.empty };
}
