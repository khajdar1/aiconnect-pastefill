// @vitest-environment happy-dom
import { beforeEach, describe, expect, test } from 'vitest';
import { problemWith, readFields } from './fields.ts';

function formOf(html: string): HTMLFormElement {
  document.body.innerHTML = `<form>${html}</form>`;
  return document.querySelector('form')!;
}

const named = (form: HTMLFormElement, name: string) => readFields(form).find((field) => field.name === name)!;

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('readFields', () => {
  test('describes each control from the page’s own markup', () => {
    const form = formOf(`
      <label for="f">Flight number</label>
      <input id="f" name="flight" required pattern="[A-Z]{2}\\d+" data-pastefill-hint="Airline code, then digits">
      <label>Date <input type="date" name="day"></label>
      <label>Cost <input type="number" name="cost"></label>
      <label>Delay <select name="delay"><option value="">Choose</option><option value="3">3 hours</option></select></label>`);
    expect(readFields(form).map(({ element: _element, read: _read, write: _write, ...spec }) => spec)).toEqual([
      { name: 'flight', label: 'Flight number', kind: 'text', required: true, pattern: '[A-Z]{2}\\d+',
        hint: 'Airline code, then digits' },
      { name: 'day', label: 'Date', kind: 'date', required: false },
      { name: 'cost', label: 'Cost', kind: 'number', required: false },
      { name: 'delay', label: 'Delay', kind: 'choice', required: false, options: [{ value: '3', label: '3 hours' }] },
    ]);
  });

  test('reads a radio group as one choice named by its legend', () => {
    const form = formOf(`<fieldset><legend>What happened?</legend>
      <label><input type="radio" name="what" value="late">Late</label>
      <label><input type="radio" name="what" value="off">Cancelled</label></fieldset>`);
    const [field] = readFields(form);
    expect(field).toMatchObject({ name: 'what', label: 'What happened?', kind: 'choice',
      options: [{ value: 'late', label: 'Late' }, { value: 'off', label: 'Cancelled' }] });
    field.write('off');
    expect(field.read()).toBe('off');
  });

  test('never offers a secret, a card, a file or a field the site turned off', () => {
    const form = formOf(`
      <input name="ok" aria-label="Ok">
      <input name="pw" type="password"><input name="hid" type="hidden"><input name="doc" type="file">
      <input name="card" autocomplete="billing cc-number"><input name="otp" autocomplete="one-time-code">
      <input name="iban" data-pastefill="off"><input name="gone" disabled><button name="go">Go</button>`);
    expect(readFields(form).map((field) => field.name)).toEqual(['ok']);
  });

  test('writing a field tells the page, as typing does', () => {
    const form = formOf('<input name="a" aria-label="A">');
    const heard: string[] = [];
    form.addEventListener('input', () => heard.push('input'));
    form.addEventListener('change', () => heard.push('change'));
    named(form, 'a').write('hello');
    expect(form.querySelector('input')!.value).toBe('hello');
    expect(heard).toEqual(['input', 'change']);
  });
});

describe('problemWith', () => {
  const base = { name: 'x', label: 'X', required: false } as const;

  test('says what is wrong with a value the control would refuse', () => {
    expect(problemWith({ ...base, kind: 'date' }, '12/12/2026')).toMatch(/YYYY-MM-DD/);
    expect(problemWith({ ...base, kind: 'date' }, '2026-02-31')).toMatch(/calendar/);
    expect(problemWith({ ...base, kind: 'number' }, 'sixty')).toMatch(/number/);
    expect(problemWith({ ...base, kind: 'choice', options: [{ value: 'a', label: 'A' }] }, 'b')).toMatch(/a/);
    expect(problemWith({ ...base, kind: 'text', pattern: '[A-Z0-9]{6}' }, 'K7QX2')).toMatch(/pattern/);
    expect(problemWith({ ...base, kind: 'text' }, '  ')).toMatch(/empty/);
  });

  test('has nothing to say about a value that fits', () => {
    expect(problemWith({ ...base, kind: 'date' }, '2026-12-12')).toBeNull();
    expect(problemWith({ ...base, kind: 'text', pattern: '[A-Z0-9]{6}' }, 'K7QX2M')).toBeNull();
  });
});
