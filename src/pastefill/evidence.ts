// Checks what the model says against the visitor's text, in code. A value goes in the form only with a quote that is
// in the text. `copied` means the code found the value itself in the quote. `read` means the quote is real but the
// value is the model's reading of it, such as a choice or a date without its year, which the visitor should look at.

import type { FieldSpec } from './fields.ts';

export interface Span {
  start: number;
  end: number;
}

export type Basis = 'copied' | 'read';

const SHORTEST_QUOTE = 2;

const SAME: Record<string, string> = {
  '‘': "'", '’': "'", '“': '"', '”': '"', '„': '"', '–': '-', '—': '-', '\u2011': '-',
};

// The text as a quote is compared, with the place in the original of each character kept.
function comparable(text: string): { plain: string; at: number[] } {
  let plain = '';
  const at: number[] = [];
  let index = 0;
  for (const character of text) {
    const folded = /\s/.test(character) ? ' ' : SAME[character] ?? character.toLowerCase();
    if (folded !== ' ' || (plain !== '' && !plain.endsWith(' '))) {
      plain += folded;
      // A letter may grow when lowercased, as İ does, so each unit it became points at the same place.
      for (let unit = 0; unit < folded.length; unit += 1) {
        at.push(index);
      }
    }
    index += character.length;
  }
  return { plain, at };
}

export function findQuote(text: string, quote: string): Span | null {
  const wanted = comparable(quote).plain.trim();
  if (wanted.length < SHORTEST_QUOTE) {
    return null;
  }
  const { plain, at } = comparable(text);
  const found = plain.indexOf(wanted);
  if (found < 0) {
    return null;
  }
  const last = at[found + wanted.length - 1];
  return { start: at[found], end: last + String.fromCodePoint(text.codePointAt(last)!).length };
}

// Finds a value in a text as whole words, whatever stands between them: NV482 is found in "NV 482", and NV 48 is not.
export function findValue(text: string, value: string): Span | null {
  const words = value.match(/\p{L}+|\p{N}+/gu);
  if (!words) {
    return null;
  }
  const found = new RegExp(`(?<![\\p{L}\\p{N}])${words.join('[^\\p{L}\\p{N}]*')}(?![\\p{L}\\p{N}])`, 'iu').exec(text);
  return found && { start: found.index, end: found.index + found[0].length };
}

const MONTH_LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'sv', 'tr', 'bs', 'hr', 'sr-Latn'];

// The month names of each language, as in "12 December" and as the name stands alone, with the month's number.
const MONTHS = new Map(MONTH_LANGUAGES.flatMap((language) => (
  Array.from({ length: 12 }, (_, month) => month).flatMap((month) => {
    const day = new Date(Date.UTC(2026, month, 15));
    const alone = new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(day);
    const dated = new Intl.DateTimeFormat(language, { month: 'long', day: 'numeric', timeZone: 'UTC' })
      .formatToParts(day).find((part) => part.type === 'month')?.value ?? alone;
    return [alone, dated].map((name): [string, number] => [name.toLowerCase(), month + 1]);
  })
)));

const SHORT_MONTH = 3;

// The month a word names, whole or cut short as in "Dec".
function monthOf(word: string): number | undefined {
  return MONTHS.get(word)
    ?? (word.length >= SHORT_MONTH ? [...MONTHS].find(([name]) => name.startsWith(word))?.[1] : undefined);
}

const HIGHEST_MONTH = 12;

function supportDate(value: string, quote: string): Basis | null {
  if (quote.includes(value)) {
    return 'copied';
  }
  const [year, month, day] = value.split('-').map(Number);
  const numbers = (quote.match(/\d+/g) ?? []).map(Number);
  const words = quote.toLowerCase().match(/\p{L}+/gu) ?? [];
  const months = words.map(monthOf).filter((found) => found !== undefined);
  const years = numbers.filter((found) => found >= 1900 && found <= 2100);
  if (!numbers.includes(day) || (years.length > 0 && !years.includes(year))) {
    return null;
  }
  if (months.length > 0) {
    return months.includes(month) ? (years.length > 0 ? 'copied' : 'read') : null;
  }
  if (!numbers.includes(month)) {
    return null;
  }
  // 03/12 is the third of December or the twelfth of March, which nothing in the quote settles.
  const swappable = day <= HIGHEST_MONTH && day !== month;
  return swappable || years.length === 0 ? 'read' : 'copied';
}

// A number as written, with either mark for its decimals: the last mark followed by one or two digits holds them.
function numberOf(written: string): number {
  const decimals = /[.,](\d{1,2})$/.exec(written);
  const whole = (decimals ? written.slice(0, decimals.index) : written).replace(/\D/g, '');
  return Number(`${whole}.${decimals?.[1] ?? 0}`);
}

function supportNumber(value: string, quote: string): Basis | null {
  const written = quote.match(/\d(?:[\d.,'’\u00a0\u202f]*\d)?/g) ?? [];
  return written.some((found) => numberOf(found) === Number(value)) ? 'copied' : null;
}

// How the quote supports the value, or null when it does not.
export function support(field: FieldSpec, value: string, quote: string): Basis | null {
  if (field.kind === 'choice' || field.lookup) {
    return 'read';
  }
  if (field.kind === 'date') {
    return supportDate(value, quote);
  }
  return field.kind === 'number' ? supportNumber(value, quote) : findValue(quote, value) && 'copied';
}
