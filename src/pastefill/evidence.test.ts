import { describe, expect, test } from 'vitest';
import { findQuote, support } from './evidence.ts';
import type { FieldSpec } from './fields.ts';

const text: FieldSpec = { name: 'x', label: 'X', kind: 'text', required: false };
const date: FieldSpec = { ...text, kind: 'date' };
const number: FieldSpec = { ...text, kind: 'number' };
const choice: FieldSpec = { ...text, kind: 'choice', options: [{ value: 'over4', label: 'More than 4 hours' }] };

describe('findQuote', () => {
  const email = 'Dear Ms Begić,\nwe looked into flight NV 482\n  from Sarajevo — sorry it’s late.';

  test('gives the place of the quote in the original text', () => {
    const span = findQuote(email, 'flight NV 482');
    expect(span && email.slice(span.start, span.end)).toBe('flight NV 482');
  });

  test('finds a quote whose line breaks, case, dashes and apostrophes the model tidied', () => {
    const span = findQuote(email, "Flight NV 482 from Sarajevo - sorry it's late");
    expect(span && email.slice(span.start, span.end)).toBe('flight NV 482\n  from Sarajevo — sorry it’s late');
  });

  test('finds nothing for words the text does not hold', () => {
    expect(findQuote(email, 'flight NV 483')).toBeNull();
  });

  test('finds nothing for a quote too short to point anywhere', () => {
    expect(findQuote(email, ' a ')).toBeNull();
  });

  test('keeps its place after a letter that grows when lowercased', () => {
    const turkish = 'İstanbul, flight TK 1';
    const span = findQuote(turkish, 'flight TK 1');
    expect(span && turkish.slice(span.start, span.end)).toBe('flight TK 1');
  });
});

describe('support', () => {
  test('text counts as copied when the quote holds it, whatever the spacing', () => {
    expect(support(text, 'NV482', 'flight NV 482 from Sarajevo')).toBe('copied');
  });

  test('text the quote does not hold has no support', () => {
    expect(support(text, 'NV 483', 'flight NV 482 from Sarajevo')).toBeNull();
  });

  test('a date counts as copied when day, month name and year are in the quote', () => {
    expect(support(date, '2026-12-12', 'Saturday 12 December 2026')).toBe('copied');
  });

  test('a month name in another language is read', () => {
    expect(support(date, '2026-12-21', 'am 21. Dezember 2026')).toBe('copied');
    expect(support(date, '2026-11-21', 'am 21. Dezember 2026')).toBeNull();
  });

  test('a date with another day, month or year than its quote has no support', () => {
    expect(support(date, '2026-12-13', 'Saturday 12 December 2026')).toBeNull();
    expect(support(date, '2026-11-12', 'Saturday 12 December 2026')).toBeNull();
    expect(support(date, '2025-12-12', 'Saturday 12 December 2026')).toBeNull();
  });

  test('a date the quote gives without its year is a reading', () => {
    expect(support(date, '2026-12-12', 'on 12 December')).toBe('read');
  });

  test('a numeric date whose day and month could be swapped is a reading', () => {
    expect(support(date, '2026-12-03', '03/12/2026')).toBe('read');
    expect(support(date, '2026-12-21', '21.12.2026.')).toBe('copied');
    expect(support(date, '2026-12-03', '2026-12-03')).toBe('copied');
  });

  test('a number is matched by value, with either decimal mark', () => {
    expect(support(number, '64.5', 'come to EUR 64.50')).toBe('copied');
    expect(support(number, '64.5', '64,50 EUR')).toBe('copied');
    expect(support(number, '1234.56', 'EUR 1.234,56')).toBe('copied');
    expect(support(number, '645', 'come to EUR 64.50')).toBeNull();
  });

  test('a choice is always a reading, since its words are the form’s own', () => {
    expect(support(choice, 'over4', 'due in at 17:40 and reached the stand at 22:05')).toBe('read');
  });
});

test('part of a word does not pass for the word', () => {
  const text = { kind: 'text' } as FieldSpec;
  expect(support(text, 'NV 48', 'flight NV 482')).toBeNull();
  expect(support(text, 'NV 482', 'flight NV482')).toBe('copied');
  expect(support(text, 'NV482', 'flight NV 482')).toBe('copied');
});
