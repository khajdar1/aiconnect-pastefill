// The claim form, as any site would write it: plain controls with labels. The `data-pastefill` attributes are all
// Pastefill needs from it.

import { useState } from 'react';
import type { FormEvent, PointerEvent, ReactNode, Ref } from 'react';
import type { FilledField } from '../pastefill/index.ts';
import { Pictogram, TaxiLine } from './icons.tsx';

interface FieldProps {
  name: string;
  label: string;
  filled?: FilledField;
  quote?: string;
  size?: 'third' | 'full' | 'code';
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

// A copied value is the words themselves, and they are lit in the text, so its evidence is only read out.
function Evidence({ id, filled, quote }: { id: string; filled: FilledField; quote: string }) {
  return (
    <p className={filled.basis === 'read' ? 'evidence' : 'evidence unseen'} id={id}>
      {filled.basis === 'read' ? <strong>Check</strong> : 'From'} <q>{quote}</q>
    </p>
  );
}

function Field({ name, label, filled, quote, size, children }: FieldProps) {
  const id = `field-${name}`;
  const evidenceId = filled ? `${id}-evidence` : undefined;
  return (
    <div className="field" data-basis={filled?.basis} data-size={size}>
      <label htmlFor={id}>{label}</label>
      {children(id, evidenceId)}
      {filled ? <Evidence id={evidenceId!} filled={filled} quote={quote ?? ''} /> : null}
    </div>
  );
}

const PROBLEMS = [['delayed', 'Delayed'], ['cancelled', 'Cancelled'], ['refused', 'Boarding refused']];
const DELAYS = [
  ['under3', 'Less than 3 hours'], ['3to4', '3 to 4 hours'], ['over4', 'More than 4 hours'],
  ['never', 'I never arrived on this booking'],
];
const CURRENCIES = [
  ['EUR', 'Euro (EUR)'], ['BAM', 'Bosnian mark (BAM, KM)'], ['GBP', 'Pound (GBP)'], ['DKK', 'Danish krone (DKK)'],
  ['SEK', 'Swedish krona (SEK)'], ['CHF', 'Swiss franc (CHF)'], ['USD', 'US dollar (USD)'],
];

const Options = ({ of }: { of: string[][] }) => (
  <>
    <option value="">Choose</option>
    {of.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </>
);

export interface ClaimFormProps {
  ref: Ref<HTMLFormElement>;
  text: string;
  filled: FilledField[];
  busy: boolean;
  onActive: (name: string | null) => void;
  onPointed: (name: string | null) => void;
  onChanged: (name: string, value: string) => void;
  onClear?: () => void;
}

export function ClaimForm({ ref, text, filled, busy, onActive, onPointed, onChanged, onClear }: ClaimFormProps) {
  const [sent, setSent] = useState(false);
  const field = (name: string, label: string, size?: FieldProps['size']) => {
    const found = filled.find((candidate) => candidate.name === name);
    return { name, label, size, filled: found, quote: found && text.slice(found.span.start, found.span.end) };
  };
  const nameOf = (event: FormEvent<HTMLFormElement>) => (event.target as HTMLInputElement).name || null;
  const pointedAt = (event: PointerEvent<HTMLFormElement>) => (
    (event.target as Element).closest('.field')?.querySelector<HTMLInputElement>('[name]')?.name ?? null
  );

  // `pointermove`, because a page that scrolls under a resting mouse sends `pointerover` too.
  return (
    <form ref={ref} className="claim" aria-busy={busy} aria-labelledby="claim-title" autoComplete="off" spellCheck={false}
      onFocus={(event) => onActive(nameOf(event))} onBlur={() => onActive(null)}
      onPointerMove={(event) => onPointed(pointedAt(event))} onPointerLeave={() => onPointed(null)}
      onInput={(event) => {
        setSent(false);
        onChanged(nameOf(event) ?? '', (event.target as HTMLInputElement).value);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        setSent(true);
      }}>
      <div className="sign">
        <div className="head">
          <h2 id="claim-title">Your claim</h2>
          {onClear ? <button type="button" className="button quiet clear" onClick={onClear}>Clear</button> : null}
        </div>
        <fieldset className="route">
          <legend className="unseen">Route</legend>
          <Field {...field('from', 'From', 'code')}>
            {(id, by) => <input id={id} aria-describedby={by} name="from" required pattern="[A-Z]{3}" maxLength={3}
              title="3-letter airport code" placeholder="Airport code" data-pastefill-lookup="find_airport"
              data-pastefill-hint="The airport the flight left from" />}
          </Field>
          <TaxiLine />
          <Field {...field('to', 'To', 'code')}>
            {(id, by) => <input id={id} aria-describedby={by} name="to" required pattern="[A-Z]{3}" maxLength={3}
              title="3-letter airport code" placeholder="Airport code" data-pastefill-lookup="find_airport"
              data-pastefill-hint="The airport the flight was going to" />}
          </Field>
        </fieldset>
      </div>

      <div className="details">
        <fieldset>
          <legend className="unseen">Flight</legend>
          <Pictogram of="flight" />
          <div className="fields">
            <Field {...field('flight', 'Flight number', 'third')}>
              {(id, by) => <input id={id} aria-describedby={by} name="flight" required placeholder=" " />}
            </Field>
            <Field {...field('date', 'Date of the flight', 'third')}>
              {(id, by) => <input id={id} aria-describedby={by} name="date" type="date" required />}
            </Field>
            <Field {...field('booking', 'Booking reference', 'third')}>
              {(id, by) => <input id={id} aria-describedby={by} name="booking" required pattern="[A-Z0-9]{6}"
                title="6 letters or digits" placeholder=" " />}
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="unseen">Passenger</legend>
          <Pictogram of="passenger" />
          <div className="fields">
            <Field {...field('name', 'Full name')}>
              {(id, by) => <input id={id} aria-describedby={by} name="name" required placeholder=" "
                data-pastefill-hint="The passenger, not the sender of the text" />}
            </Field>
            <Field {...field('email', 'Email')}>
              {(id, by) => <input id={id} aria-describedby={by} name="email" type="email" required placeholder=" "
                data-pastefill-hint="The passenger's address, never the airline's" />}
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="unseen">What happened</legend>
          <Pictogram of="late" />
          <div className="fields">
            <Field {...field('problem', 'Problem')}>
              {(id, by) => <select id={id} aria-describedby={by} name="problem" required>
                <Options of={PROBLEMS} /></select>}
            </Field>
            <Field {...field('delay', 'Delay on arrival')}>
              {(id, by) => <select id={id} aria-describedby={by} name="delay"
                data-pastefill-hint="The time between the planned and the actual arrival; quote both times">
                <Options of={DELAYS} /></select>}
            </Field>
            <Field {...field('reason', 'Reason the airline gave', 'full')}>
              {(id, by) => <textarea id={id} aria-describedby={by} name="reason" rows={2} placeholder=" "
                data-pastefill-hint="The cause alone, in the exact words of the text" />}
            </Field>
            <Field {...field('expenses', 'What you spent')}>
              {(id, by) => <input id={id} aria-describedby={by} name="expenses" type="number" min="0" step="0.01"
                inputMode="decimal" placeholder=" " data-pastefill-hint="The amount alone" />}
            </Field>
            <Field {...field('currency', 'Currency')}>
              {(id, by) => <select id={id} aria-describedby={by} name="currency"
                data-pastefill-hint="The currency of the amount spent"><Options of={CURRENCIES} /></select>}
            </Field>
          </div>
        </fieldset>
      </div>

      {/* Apart from the rest, and never lit: the visitor alone fills it in. */}
      <fieldset className="yours">
        <legend className="unseen">Payout</legend>
        <Pictogram of="own" />
        <div className="fields">
          <div className="field">
            <label htmlFor="field-iban">Your IBAN</label>
            <input id="field-iban" name="iban" required autoComplete="off" aria-describedby="iban-note"
              placeholder=" " data-pastefill="off" />
        </div>
        <button type="submit" className="button send">Send claim</button>
        <p id="iban-note">You type this one. The AI is never told the field exists, so no email can fill it.</p>
        <p role="status">{sent ? 'This demo stops here. A real site would send the claim now, on your click.' : ''}</p>
        </div>
      </fieldset>
    </form>
  );
}
