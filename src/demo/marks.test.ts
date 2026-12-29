import { expect, test } from 'vitest';
import { segmentsOf } from './marks.ts';

const at = (name: string, start: number, end: number) => ({ name, span: { start, end } });

test('text with no marks is one plain segment', () => {
  expect(segmentsOf('hello', [])).toEqual([{ text: 'hello', names: [] }]);
});

test('a mark splits the text around it', () => {
  expect(segmentsOf('fly NV 482 now', [at('flight', 4, 10)])).toEqual([
    { text: 'fly ', names: [] }, { text: 'NV 482', names: ['flight'] }, { text: ' now', names: [] },
  ]);
});

test('two fields read from overlapping words share the part they have in common', () => {
  expect(segmentsOf('from A to B', [at('from', 0, 6), at('to', 5, 11)])).toEqual([
    { text: 'from ', names: ['from'] }, { text: 'A', names: ['from', 'to'] }, { text: ' to B', names: ['to'] },
  ]);
});

test('the segments always add up to the text', () => {
  const text = 'abcdefghij';
  const segments = segmentsOf(text, [at('a', 0, 4), at('b', 2, 8), at('c', 2, 8), at('d', 9, 10)]);
  expect(segments.map((segment) => segment.text).join('')).toBe(text);
});
