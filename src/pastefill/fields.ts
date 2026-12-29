// Reads a form as the model needs it, from the markup the page already has: labels, types, options, patterns.
// Secrets, card numbers, files and any field marked `data-pastefill="off"` are left out here, at the one place the
// form is read, so nothing after it can name them.

export type FieldKind = 'text' | 'date' | 'number' | 'choice';

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  hint?: string;
  // The control's own `pattern`, which the whole value has to match.
  pattern?: string;
  options?: { value: string; label: string }[];
  // The site's tool whose results are the only values this field takes (`data-pastefill-lookup`).
  lookup?: string;
}

export interface FormField extends FieldSpec {
  element: HTMLElement;
  read(): string;
  write(value: string): void;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const SKIPPED_TYPES = new Set(['password', 'hidden', 'file', 'submit', 'reset', 'button', 'image', 'checkbox']);
const SECRET_AUTOCOMPLETE = /(^|\s)(cc-\S+|one-time-code|current-password|new-password)(\s|$)/;
const CONTROLS = 'input[name], select[name], textarea[name]';

function isOffered(control: Control): boolean {
  return !control.disabled
    && !SKIPPED_TYPES.has(control.type)
    && !SECRET_AUTOCOMPLETE.test(control.getAttribute('autocomplete') ?? '')
    && !control.closest('[data-pastefill="off"]');
}

const tidy = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

// The words of a label without those of the control inside it, whose options would read as part of the name.
function wordsOf(label: Element | null | undefined): string {
  const copy = label?.cloneNode(true) as Element | undefined;
  copy?.querySelectorAll('input, select, textarea').forEach((control) => control.remove());
  return tidy(copy?.textContent);
}

function labelOf(control: Control): string {
  return tidy(control.getAttribute('aria-label')) || wordsOf(control.labels?.[0]) || control.name;
}

function kindOf(control: Control): FieldKind {
  if (control.type === 'date' || control.type === 'number') {
    return control.type;
  }
  return control.tagName === 'SELECT' ? 'choice' : 'text';
}

// Frameworks replace `value` on the element to follow what the page writes, so a controlled React input ignores a
// plain assignment. The prototype's setter is the one typing goes through.
function setNative(control: Control, key: 'value' | 'checked', value: string | boolean): void {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), key)?.set?.call(control, value);
  control.dispatchEvent(new Event('input', { bubbles: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
}

function ownSpec(control: Control): Pick<FieldSpec, 'hint' | 'pattern' | 'lookup'> {
  const hint = tidy(control.dataset.pastefillHint);
  const pattern = control.getAttribute('pattern');
  const lookup = control.dataset.pastefillLookup;
  return { ...(hint && { hint }), ...(pattern && { pattern }), ...(lookup && { lookup }) };
}

function controlField(control: Control): FormField {
  const kind = kindOf(control);
  const options = control.tagName === 'SELECT'
    ? [...(control as HTMLSelectElement).options].filter((option) => option.value)
      .map((option) => ({ value: option.value, label: tidy(option.textContent) }))
    : undefined;
  return {
    name: control.name,
    label: labelOf(control),
    kind,
    required: control.required,
    ...ownSpec(control),
    ...(options && { options }),
    element: control,
    read: () => control.value,
    write: (value) => setNative(control, 'value', value),
  };
}

function radioField(radios: HTMLInputElement[]): FormField {
  const [first] = radios;
  const group = first.closest('fieldset, [role="radiogroup"]');
  return {
    name: first.name,
    label: wordsOf(group?.querySelector('legend')) || tidy(group?.getAttribute('aria-label')) || first.name,
    kind: 'choice',
    required: radios.some((radio) => radio.required),
    ...ownSpec(first),
    options: radios.map((radio) => ({ value: radio.value, label: labelOf(radio) })),
    element: group instanceof HTMLElement ? group : first,
    read: () => radios.find((radio) => radio.checked)?.value ?? '',
    write: (value) => radios.forEach((radio) => {
      if (radio.checked !== (radio.value === value)) {
        setNative(radio, 'checked', radio.value === value);
      }
    }),
  };
}

export function readFields(form: HTMLFormElement): FormField[] {
  const controls = [...form.querySelectorAll<Control>(CONTROLS)].filter(isOffered);
  const seen = new Set<string>();
  return controls.flatMap((control) => {
    if (seen.has(control.name)) {
      return [];
    }
    seen.add(control.name);
    return control.type === 'radio'
      ? [radioField(controls.filter((other): other is HTMLInputElement => other.name === control.name))]
      : [controlField(control)];
  });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Why the control would refuse the value, in words the model can act on, or null when it fits.
export function problemWith(field: FieldSpec, value: string): string | null {
  if (!value.trim()) {
    return 'the value is empty; leave the field out instead';
  }
  if (field.kind === 'date') {
    if (!ISO_DATE.test(value)) {
      return 'write the date as YYYY-MM-DD';
    }
    return isRealDate(value) ? null : 'that day is not on the calendar';
  }
  if (field.kind === 'number') {
    return /^-?\d+(\.\d+)?$/.test(value) ? null : 'write a plain number such as 64.50';
  }
  if (field.kind === 'choice') {
    const values = field.options?.map((option) => option.value) ?? [];
    return values.includes(value) ? null : `choose one of: ${values.join(', ')}`;
  }
  return field.pattern && !new RegExp(`^(?:${field.pattern})$`, 'v').test(value)
    ? `the value has to match the pattern ${field.pattern}`
    : null;
}
