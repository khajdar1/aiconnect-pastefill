// The demo page: a claims site whose form fills itself from a pasted text, on the visitor's own AI.

import { useAiConnect } from '@tensorpass/aiconnect-react';
import type { ConnectedState } from '@tensorpass/aiconnect';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readFields } from '../pastefill/index.ts';
import type { FilledField } from '../pastefill/index.ts';
import { recordedSession } from '../recorded/recordedSession.ts';
import type { RecordedRun } from '../recorded/recordedSession.ts';
import recordings from '../recorded/runs.json';
import { ClaimForm } from './ClaimForm.tsx';
import { siteTools } from './connection.ts';
import { flyToForm } from './flights.ts';
import { GoIcon, PlayIcon, PlugIcon, StopIcon } from './icons.tsx';
import { countOf, Outcome } from './Outcome.tsx';
import { SAMPLES } from './samples.ts';
import { SourceText } from './SourceText.tsx';
import { useFill } from './useFill.ts';

const RUNS = recordings as unknown as RecordedRun[];
const OWN = 'own';
const NARROW = '(max-width: 1099px)';

const matches = (query: string): boolean => window.matchMedia(query).matches;
const goTo = (part: HTMLElement | null) => (
  part?.scrollIntoView({ behavior: matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth' })
);

const dayOf = (iso: string): string => (
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
);

function Connection() {
  const { state, client, openPicker } = useAiConnect();
  if (state.status === 'connected') {
    return (
      <p className="connection"><span>Your AI: <strong>{state.providerName}</strong></span>
        <button type="button" className="button quiet" onClick={() => void client.disconnect()}>Disconnect</button></p>
    );
  }
  const waiting = { checking: 'Looking for your AI…', connecting: 'Waiting for AI Wallet…',
    signingIn: 'Waiting for your sign in…' }[state.status as string];
  return waiting
    ? <p className="connection">{waiting}</p>
    : (
      <p className="connection">
        <button type="button" className="button" onClick={openPicker}><PlugIcon />Connect your AI</button>
      </p>
    );
}

// Runs what the visitor asked for as soon as an AI is connected, and forgets it when they close the window instead.
function useOnceConnected(act: (state: ConnectedState) => void): () => void {
  const { state, openPicker, isPickerOpen } = useAiConnect();
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!waiting) {
      return;
    }
    if (state.status === 'connected') {
      setWaiting(false);
      act(state);
    } else if (!isPickerOpen && state.status !== 'connecting' && state.status !== 'signingIn') {
      setWaiting(false);
    }
  }, [waiting, state, isPickerOpen, act]);
  return () => {
    if (state.status === 'connected') {
      act(state);
    } else {
      setWaiting(true);
      openPicker();
    }
  };
}

export function App() {
  const form = useRef<HTMLFormElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const claim = useRef<HTMLElement>(null);
  const [tab, setTab] = useState(SAMPLES[0].id);
  const [text, setText] = useState(SAMPLES[0].text);
  const [focused, setFocused] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const active = pointed ?? focused;
  // A mouse that rests on the form does not hold the marks from someone who moves on with the keyboard.
  const focus = useCallback((name: string | null) => {
    setPointed(null);
    setFocused(name);
  }, []);
  const { state, fill, stop, clear, claim: claimField } = useFill(form, siteTools);
  const running = state.phase === 'running';
  const hasFilled = state.filled.length > 0;
  const recording = RUNS.find((run) => run.sample === tab && run.text === text);

  const labelOf = useCallback((name: string) => (
    (form.current && readFields(form.current).find((field) => field.name === name)?.label) ?? name
  ), []);

  const fillLive = useOnceConnected(useCallback(({ session, providerName }: ConnectedState) => {
    void fill({ text, session, by: providerName, recorded: false });
  }, [fill, text]));

  const playRecording = (run: RecordedRun) => fill({
    text, session: recordedSession(run), by: run.model, recorded: true,
  });

  // The words of each newly filled field fly to it. On a narrow screen the form is below, so the page goes along.
  const flown = useRef<FilledField[]>([]);
  useLayoutEffect(() => {
    const fresh = state.filled.filter((field) => !flown.current.includes(field));
    const first = flown.current.length === 0;
    flown.current = state.filled;
    if (fresh.length === 0 || !source.current || !form.current) {
      return;
    }
    flyToForm(source.current, form.current, text, fresh);
    if (first && matches(NARROW)) {
      goTo(claim.current);
    }
  }, [state.filled, text]);

  // Side by side, the text and the claim fill the screen while the AI works.
  useEffect(() => {
    if (running && !matches(NARROW)) {
      goTo(work.current);
    }
  }, [running]);

  const choose = (id: string) => {
    clear();
    setTab(id);
    setText(SAMPLES.find((sample) => sample.id === id)?.text ?? '');
  };

  const pick = (name: string) => {
    const [first] = readFields(form.current!).filter((field) => field.name === name)
      .map(({ element }) => (element.matches('input, select, textarea') ? element
        : element.querySelector<HTMLElement>('input:checked')));
    first?.focus();
  };

  return (
    <>
      <header className="top">
        <p className="brand" translate="no">Latebird</p>
        <Connection />
      </header>

      <main>
        <div className="intro">
          <h1><span>Claim for a late flight</span> <span>with the email you already have</span></h1>
          <picture className="photo">
            <source media="(max-width: 1099px)" srcSet="./photos/apron-phone-1100.jpg" width="1100" height="818" />
            <img src="./photos/apron-1600.jpg" srcSet="./photos/apron-1600.jpg 1600w, ./photos/apron-2560.jpg 2560w"
              sizes="100vw" width="2560" height="1467" fetchPriority="high"
              alt="An airliner held at gate 61 at night, service vehicles around it on the wet ground." />
          </picture>
          <p>Your own AI account reads the email and puts each detail in its place. This site gets only the city names,
            to look up their airports. You type the IBAN, and only you can send.</p>
        </div>

        <div className="work" ref={work}>
          <section className="given" id="text" aria-label="The text">
            <div className="samples" role="group" aria-label="Example texts">
              {[...SAMPLES, { id: OWN, tab: 'Your own' }].map(({ id, tab: words }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => choose(id)}>{words}</button>
              ))}
            </div>

            <div className="actions">
              {running ? (
                <button key="stop" type="button" className="button quiet" onClick={stop}><StopIcon />Stop</button>
              ) : (
                <>
                  <button key="fill" type="button" className="button main" onClick={fillLive} disabled={!text.trim()}>
                    Fill the form with my AI<GoIcon /></button>
                  {recording ? (
                    <button key="play" type="button" className="button quiet" onClick={() => void playRecording(recording)}>
                      <PlayIcon />Play a recorded run</button>
                  ) : null}
                </>
              )}
            </div>

            <Outcome state={state} labelOf={labelOf} />
            {state.recorded && recording ? (
              <p className="recorded"><strong>Recorded run.</strong> No AI is being asked now. {recording.model} gave
                these answers on {dayOf(recording.recordedOn)}, more slowly. The lookups, checks and filling are
                live.</p>
            ) : null}

            <SourceText ref={source} text={text} filled={state.filled} active={active} busy={running}
              labelOf={labelOf} onChange={setText} onPick={pick} />
          </section>

          <section className="taken" ref={claim} aria-label="The claim form">
            {/* On a narrow screen the text and the result are above, out of sight. */}
            {hasFilled ? (
              <p className="beside">
                {state.recorded ? <strong>Recorded run. </strong> : null}
                <span>{countOf(state.filled.length)} filled.</span> <a href="#text">See the text</a>
              </p>
            ) : null}
            <ClaimForm ref={form} text={text} filled={state.filled} busy={running} onActive={focus}
              onPointed={setPointed} onChanged={claimField} onClear={hasFilled && !running ? clear : undefined} />
          </section>
        </div>
      </main>

      <footer>
        <p>Latebird, Norvia Air and everyone in the examples are invented. This is a demo of Pastefill, built
          on <a href="https://github.com/tensorpass/aiconnect">TensorPass AI Connect</a>.</p>
        <p>Photograph by <a href="https://commons.wikimedia.org/wiki/File:Airliner_at_a_jet_bridge_at_Paris-Charles_de_Gaulle_Airport_at_night.jpg">Wilfredo
          Rodríguez</a>, public domain (CC0), with the airline’s markings removed.</p>
      </footer>
    </>
  );
}
