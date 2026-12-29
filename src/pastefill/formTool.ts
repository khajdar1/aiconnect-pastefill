// The tools the model gets: the site's own, and `fill_form`, which runs in the page. The answer comes as a tool call
// and not as JSON text, since every account AI Connect reaches can call tools, and since a call has a reply: a value
// the page refuses goes back with the reason, and the model can look again.

import { isToolError } from '@tensorpass/aiconnect';
import type {
  ToolCallOptions, ToolDefinition, ToolListOptions, ToolResultPart, ToolSource,
} from '@tensorpass/aiconnect';
import { findQuote, findValue, support } from './evidence.ts';
import type { Basis, Span } from './evidence.ts';
import { problemWith } from './fields.ts';
import type { FormField } from './fields.ts';

export const FILL_TOOL = 'fill_form';

// A shorter value, such as a lone digit, stands in most texts by chance.
const SHORTEST_OWN_QUOTE = 4;

export interface FilledField {
  name: string;
  value: string;
  basis: Basis;
  span: Span;
}

export interface RefusedField {
  name: string;
  reason: string;
}

export interface FormToolOptions {
  fields: FormField[];
  text: string;
  site?: ToolSource;
  onFilled: (filled: FilledField[]) => void;
  onRefused: (refused: RefusedField[]) => void;
}

function fillTool(fields: FormField[]): ToolDefinition {
  return {
    name: FILL_TOOL,
    description: 'Puts values in the form the visitor sees. Send every field you can support in one call.'
      + ' The reply lists the values that went in, those refused with the reason, and the fields still empty.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['fields'],
      properties: {
        fields: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['field', 'value', 'quote'],
            properties: {
              field: { type: 'string', enum: fields.map((field) => field.name) },
              value: { type: 'string', description: 'The value, in the format the field asks for.' },
              quote: {
                type: 'string',
                description: 'The shortest run of words in the visitor\'s text that shows the value,'
                  + ' copied character for character. Never a word of the form that the text does not use.',
              },
            },
          },
        },
      },
    },
  };
}

interface Asked {
  field: string;
  value: string;
  quote: string;
}

function askedFields(args: Record<string, unknown>): Asked[] {
  const list = Array.isArray(args.fields) ? args.fields : [];
  return list.map((item: Partial<Record<keyof Asked, unknown>> | null) => ({
    field: String(item?.field ?? ''),
    value: String(item?.value ?? '').trim(),
    quote: String(item?.quote ?? ''),
  }));
}

// Whether a tool's result holds the value as a whole word, so that SJ does not pass for SJJ.
function returnedAs(value: string, result: string): boolean {
  const escaped = value.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(result);
}

export class FormToolSource implements ToolSource {
  readonly filled = new Map<string, FilledField>();
  readonly kept = new Set<string>();
  // What each of the site's tools returned in this run: a lookup field takes no other value.
  private readonly returned = new Map<string, string[]>();
  private readonly refusals = new Map<string, number>();
  private readonly options: FormToolOptions;

  constructor(options: FormToolOptions) {
    this.options = options;
  }

  async listTools(options?: ToolListOptions): Promise<ToolDefinition[]> {
    const site = await this.options.site?.listTools(options) ?? [];
    return [...site, fillTool(this.options.fields)];
  }

  async callTool(
    name: string, args: Record<string, unknown>, options?: ToolCallOptions,
  ): Promise<string | ToolResultPart[]> {
    if (name === FILL_TOOL) {
      return this.fill(askedFields(args));
    }
    const result = await this.options.site!.callTool(name, args, options);
    if (typeof result === 'string' && !isToolError(result)) {
      this.returned.set(name, [...this.returned.get(name) ?? [], result]);
    }
    return result;
  }

  get empty(): string[] {
    return this.options.fields.filter((field) => !field.read()).map((field) => field.name);
  }

  private fill(asked: Asked[]): string {
    const filled: FilledField[] = [];
    const changed: FilledField[] = [];
    const refused: RefusedField[] = [];
    for (const item of asked) {
      const outcome = this.check(item);
      if ('reason' in outcome) {
        refused.push(outcome);
        continue;
      }
      this.options.fields.find((field) => field.name === outcome.name)!.write(outcome.value);
      if (this.filled.get(outcome.name)?.value !== outcome.value) {
        changed.push(outcome);
      }
      this.filled.set(outcome.name, outcome);
      filled.push(outcome);
    }
    if (changed.length > 0) {
      this.options.onFilled(changed);
    }
    if (refused.length > 0) {
      this.options.onRefused(refused);
    }
    return JSON.stringify({
      filled: filled.map((field) => field.name), refused, still_empty: this.empty, next: this.next(refused),
    });
  }

  // One more try for each refused field, and for no other. Without this a model sends the whole form again, or keeps
  // looking for a quote the text does not hold.
  private next(refused: RefusedField[]): string {
    const again = refused.map(({ name }) => name).filter((name) => {
      const times = (this.refusals.get(name) ?? 0) + 1;
      this.refusals.set(name, times);
      return times === 1 && !this.kept.has(name) && this.options.fields.some((field) => field.name === name);
    });
    return again.length === 0 ? 'Answer Done.'
      : `Call ${FILL_TOOL} once more with only ${again.join(', ')}, or answer Done if the text does not show it.`;
  }

  private check({ field: name, value, quote }: Asked): FilledField | RefusedField {
    const refuse = (reason: string): RefusedField => ({ name, reason });
    const field = this.options.fields.find((candidate) => candidate.name === name);
    if (!field) {
      return refuse('the form has no such field');
    }
    if (field.read() && field.read() !== this.filled.get(name)?.value) {
      this.kept.add(name);
      return refuse('the visitor filled this field in themselves, so it stays as it is');
    }
    const problem = problemWith(field, value);
    if (problem) {
      return refuse(problem);
    }
    if (field.lookup && !this.returned.get(field.lookup)?.some((result) => returnedAs(value, result))) {
      return refuse(`call ${field.lookup} first and use a value it returns`);
    }
    const span = findQuote(this.options.text, quote);
    const basis = span && support(field, value, quote);
    if (basis) {
      return { name, value, basis, span };
    }
    // A text value that stands in the text is its own quote, whatever words the model gave for it.
    const own = field.kind === 'text' && !field.lookup && value.length >= SHORTEST_OWN_QUOTE
      ? findValue(this.options.text, value) : null;
    if (own) {
      return { name, value, basis: 'copied', span: own };
    }
    return refuse(span ? 'the quote does not show this value'
      : 'the quote is not in the text; copy it exactly, or leave the field out');
  }
}
