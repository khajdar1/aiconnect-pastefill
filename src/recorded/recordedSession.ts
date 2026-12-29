// Plays back the answers a real model gave to a sample, for a visitor with no AI account at hand. Only the model's
// answers are recorded: AI Connect's loop, the airport lookups, the checks and the filling run again each time.

import type { ChatResponse, ProviderSession } from '@tensorpass/aiconnect';

export interface RecordedRun {
  sample: string;
  // The text the answers belong to. A changed text has no recording.
  text: string;
  model: string;
  recordedOn: string;
  answers: { ms: number; response: ChatResponse }[];
}

// A slow answer is cut short in the playback, which the page says.
const LONGEST_WAIT_MS = 1000;

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

export function recordedSession(run: RecordedRun): ProviderSession {
  const left = [...run.answers];
  return {
    providerId: 'recorded',
    model: run.model,
    chat: async ({ signal }) => {
      const next = left.shift();
      if (!next) {
        throw new Error('The recorded run has no more answers');
      }
      await wait(Math.min(next.ms, LONGEST_WAIT_MS), signal);
      return next.response;
    },
  };
}
