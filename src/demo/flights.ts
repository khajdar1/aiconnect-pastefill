// The words the AI used leave the text as lit signs, cross the page and land in the claim as its values. Decoration
// only: the values are in the form before the first sign leaves, and nothing moves for someone who asked for less motion.

import type { FilledField } from '../pastefill/index.ts';

const FLIGHT_MS = 820;
const BETWEEN_MS = 95;
const STEPS = 24;

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

interface Point {
  x: number;
  y: number;
}

const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The value as the field shows it. A date is shown in the visitor's own format, which only the browser knows.
function shownIn(control: Control): string {
  if (control instanceof HTMLSelectElement) {
    return control.selectedOptions[0]?.text ?? '';
  }
  return control.type === 'date' ? '' : control.value;
}

function sign(className: string, text: string, at: Point): HTMLElement {
  const element = document.createElement('span');
  element.className = `flight ${className}`;
  element.textContent = text;
  element.setAttribute('aria-hidden', 'true');
  element.style.left = `${at.x + window.scrollX}px`;
  element.style.top = `${at.y + window.scrollY}px`;
  document.body.append(element);
  return element;
}

// Points on an arc over the straight line from `a` to `b`, slow at both ends.
function arc(a: Point, b: Point): Point[] {
  const lift = Math.min(150, 40 + Math.abs(b.x - a.x) * 0.14);
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const linear = step / STEPS;
    const t = linear < 0.5 ? 4 * linear ** 3 : 1 - (-2 * linear + 2) ** 3 / 2;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * lift };
  });
}

// The first words of a long quote: a sign holds one line.
function oneLine(quote: string): string {
  const line = quote.trim().split('\n')[0];
  return line.length <= 40 ? line : `${line.slice(0, line.lastIndexOf(' ', 38))}…`;
}

const fade = (at: number, from: number, to: number): number => Math.min(1, Math.max(0, (at - from) / (to - from)));

async function fly(words: string, from: DOMRect, control: Control, color: string, delay: number): Promise<void> {
  const style = getComputedStyle(control);
  const box = control.getBoundingClientRect();
  const start = { x: from.left, y: from.top + from.height / 2 };
  const end = { x: box.left + parseFloat(style.paddingLeft), y: box.top + parseFloat(style.paddingTop)
    + (parseFloat(style.lineHeight) || box.height) / 2 };
  const path = arc(start, end);
  const timing: KeyframeAnimationOptions = { duration: FLIGHT_MS, delay, fill: 'both' };
  const moves = (scale: (t: number) => number, opacity: (t: number) => number) => path.map(({ x, y }, step) => {
    const t = step / STEPS;
    return { transform: `translate(${x - start.x}px, ${y - start.y}px) translateY(-50%) scale(${scale(t)})`,
      opacity: opacity(t) };
  });

  const words_ = sign('words', words, start);
  const flights = [words_.animate(moves((t) => 1 + 0.25 * t, (t) => 1 - fade(t, 0.6, 0.85)), timing)];
  const landed = [words_];
  const value = shownIn(control);
  if (value) {
    const value_ = sign('value', value, start);
    Object.assign(value_.style, { color, font: style.font, letterSpacing: style.letterSpacing,
      maxWidth: `${control.clientWidth}px` });
    const small = Math.min(1, 17 / parseFloat(style.fontSize));
    flights.push(value_.animate(moves((t) => small + (1 - small) * fade(t, 0.35, 1), (t) => fade(t, 0.5, 0.75)), timing));
    landed.push(value_);
  }
  await Promise.allSettled(flights.map(({ finished }) => finished));
  landed.forEach((element) => element.remove());
}

// Sends the words of each field from the marked text to its place in the form, in the order they stand in the text.
export function flyToForm(source: HTMLElement, form: HTMLFormElement, text: string, fields: FilledField[]): void {
  if (calm() || !('animate' in source)) {
    return;
  }
  [...fields].sort((a, b) => a.span.start - b.span.start).forEach(({ name, span }, order) => {
    const mark = source.querySelector(`mark[data-names~="${CSS.escape(name)}"]`);
    const control = form.querySelector<Control>(`[name="${CSS.escape(name)}"]`);
    const field = control?.closest<HTMLElement>('.field');
    if (!mark || !control || !field) {
      return;
    }
    const seen = source.getBoundingClientRect();
    const [first] = mark.getClientRects();
    // Words scrolled out of the text box leave from its edge.
    const from = new DOMRect(first.left, Math.min(Math.max(first.top, seen.top), seen.bottom - first.height),
      first.width, first.height);
    // Before the field hides its own value until the flying one lands on it.
    const { color } = getComputedStyle(control);
    field.dataset.landing = '';
    void fly(oneLine(text.slice(span.start, span.end)), from, control, color,
      order * BETWEEN_MS)
      .finally(() => { delete field.dataset.landing; });
  });
}
