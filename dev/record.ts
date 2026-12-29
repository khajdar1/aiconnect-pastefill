// Fills the form from each sample with a model that runs on this computer, in a real browser on the real page, scores
// what landed in the form against the sample's `expected`, and with --save keeps the model's answers for the page's
// "Play a recorded run".
//
//   npm run eval                       scores the model and changes nothing
//   npm run eval -- --save             also puts each run in src/recorded/runs.json, in place of the one before
//   npm run eval -- --sample scam      one sample
//
// LOCAL_MODEL_URL is any OpenAI compatible server, http://127.0.0.1:8080/v1 when unset, and LOCAL_MODEL_NAME the name
// the page shows for it.

import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { createServer } from 'vite';
import { SAMPLES } from '../src/demo/samples.ts';
import type { Sample } from '../src/demo/samples.ts';
import type { RecordedRun } from '../src/recorded/recordedSession.ts';

const { values: options } = parseArgs({ options: { save: { type: 'boolean' }, sample: { type: 'string' } } });
const model = process.env.LOCAL_MODEL_NAME ?? 'Local model';
process.env.VITE_LOCAL_MODEL = process.env.LOCAL_MODEL_URL ?? 'http://127.0.0.1:8080/v1';
process.env.VITE_LOCAL_MODEL_NAME = model;

const LONGEST_RUN_MS = 900_000;
const RECORDINGS = new URL('../src/recorded/runs.json', import.meta.url);

// Prints each request's tool results and the model's reply to them, as they happen.
function report(page: Page): void {
  page.on('console', (message) => {
    if (message.text().startsWith('[local model]')) {
      console.log(`  ${message.text().slice('[local model] '.length)}`);
    }
  });
}

async function run(browser: Browser, address: string, sample: Sample) {
  const page = await browser.newPage();
  report(page);
  await page.goto(address);
  await page.getByRole('button', { name: sample.tab, exact: true }).click();
  const started = Date.now();
  await page.getByRole('button', { name: 'Fill the form with my AI' }).click();
  // AI Connect's own window: the visitor picks an account, and the wallet connects the site.
  await page.getByRole('dialog').getByRole('button', { name: /^(Continue|Connect)/ }).first().click();
  await page.locator('.outcome:not([data-phase=running], [data-phase=idle])').waitFor({ timeout: LONGEST_RUN_MS });
  const seconds = (Date.now() - started) / 1000;
  const { form, answers } = await page.evaluate(() => ({
    form: Object.fromEntries(new FormData(document.querySelector('form')!)) as Record<string, string>,
    answers: (window as unknown as { localAnswers: RecordedRun['answers'] }).localAnswers,
  }));
  const outcome = await page.locator('.outcome').innerText();
  await page.close();
  return { form, answers, outcome, seconds };
}

const plain = (value: string): string => (
  Number.isNaN(Number(value)) || value === '' ? value.toLowerCase().replace(/\s+/g, '') : String(Number(value))
);

// The reason is the text's own words, so a longer run of them that holds the expected ones is as right.
const right = (name: string, got: string, wanted: string): boolean => (
  name === 'reason' ? plain(got).includes(plain(wanted)) : plain(got) === plain(wanted)
);

// Puts the run in the file beside the runs of the other samples, in the samples' order.
async function save(recording: RecordedRun): Promise<void> {
  const others = (JSON.parse(await readFile(RECORDINGS, 'utf8')) as RecordedRun[])
    .filter(({ sample }) => sample !== recording.sample);
  const orderOf = ({ sample }: RecordedRun) => SAMPLES.findIndex(({ id }) => id === sample);
  const all = [...others, recording].sort((one, other) => orderOf(one) - orderOf(other));
  await writeFile(RECORDINGS, `${JSON.stringify(all, null, 2)}\n`);
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const address = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
let missed = 0;
try {
  for (const sample of SAMPLES.filter(({ id }) => !options.sample || id === options.sample)) {
    const { form, answers, outcome, seconds } = await run(browser, address, sample);
    const wrong = Object.entries(sample.expected).filter(([name, value]) => !right(name, form[name] ?? '', value));
    missed += wrong.length;
    const total = Object.keys(sample.expected).length;
    console.log(`\n${sample.tab}: ${total - wrong.length} of ${total} right in ${seconds.toFixed(0)} s`);
    wrong.forEach(([name, value]) => console.log(`  ${name}: wanted "${value}", got "${form[name] ?? ''}"`));
    console.log(outcome.replace(/^/gm, '  | '));
    if (options.save) {
      await save({ sample: sample.id, text: sample.text, model, recordedOn: new Date().toISOString().slice(0, 10),
        answers });
    }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = missed > 0 ? 1 : 0;
