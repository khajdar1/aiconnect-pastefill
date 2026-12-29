// Cuts a text at the edges of the marks on it, so each piece can be drawn with the fields that were read from it.

import type { Span } from '../pastefill/index.ts';

export interface Mark {
  name: string;
  span: Span;
}

export interface Segment {
  text: string;
  names: string[];
}

export function segmentsOf(text: string, marks: Mark[]): Segment[] {
  const edges = [...new Set([0, text.length, ...marks.flatMap(({ span }) => [span.start, span.end])])]
    .sort((a, b) => a - b);
  return edges.slice(0, -1).map((start, index) => ({
    text: text.slice(start, edges[index + 1]),
    names: marks.filter(({ span }) => span.start <= start && span.end > start).map(({ name }) => name),
  }));
}
