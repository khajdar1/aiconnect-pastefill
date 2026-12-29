import type { ChatResponse } from '@tensorpass/aiconnect';
import { expect, test } from 'vitest';
import { recordedSession } from './recordedSession.ts';
import type { RecordedRun } from './recordedSession.ts';

const answer = (content: string): ChatResponse => (
  { message: { role: 'assistant', content }, finishReason: 'stop', model: 'm' }
);
const run: RecordedRun = {
  sample: 's', text: 't', model: 'Model', recordedOn: '2026-12-29',
  answers: [{ ms: 5, response: answer('one') }, { ms: 5, response: answer('two') }],
};

test('gives the recorded answers in the order they were given', async () => {
  const session = recordedSession(run);
  expect((await session.chat({ messages: [] })).message.content).toBe('one');
  expect((await session.chat({ messages: [] })).message.content).toBe('two');
});

test('says so when the conversation asks for more than was recorded', async () => {
  const session = recordedSession({ ...run, answers: [] });
  await expect(session.chat({ messages: [] })).rejects.toThrow(/recorded run has no more answers/);
});

test('stops waiting when the visitor stops', async () => {
  const session = recordedSession({ ...run, answers: [{ ms: 60_000, response: answer('late') }] });
  const stop = new AbortController();
  const asked = session.chat({ messages: [], signal: stop.signal });
  stop.abort();
  await expect(asked).rejects.toThrow();
});
