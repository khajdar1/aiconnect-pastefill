// A scripted AI Wallet for the browser tests: it speaks the wallet's protocol to AI Connect and gives the answers the
// test wrote. No model runs.

import type { Page } from '@playwright/test';

export interface Turn {
  // Calls the model makes, or the text it ends on.
  calls?: { name: string; arguments: Record<string, unknown> }[];
  text?: string;
  // A refusal in place of an answer, with the wallet's status and code.
  refuse?: { status: number; code: string };
  // An answer that never comes, until the visitor stops.
  hang?: boolean;
}

export async function installWallet(page: Page, turns: Turn[]): Promise<void> {
  await page.addInitScript((script: Turn[]) => {
    const link = { connected: true, providerName: 'Claude', model: 'scripted' };
    const asked: unknown[] = [];
    let connected = false;
    const chat = async (params: unknown, signal?: AbortSignal) => {
      asked.push(params);
      const turn = script[asked.length - 1] ?? { text: 'Done' };
      if (turn.hang) {
        await new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason));
        });
      }
      if (turn.refuse) {
        throw Object.assign(new Error('refused'), turn.refuse);
      }
      const toolCalls = turn.calls?.map((call, index) => ({ id: `call_${asked.length}_${index}`, ...call }));
      return { message: { role: 'assistant', content: turn.text ?? '', ...(toolCalls && { toolCalls }) },
        finishReason: toolCalls ? 'toolCalls' : 'stop', model: 'scripted' };
    };
    Object.assign(window, {
      asked,
      aiwallet: {
        isAIWallet: true,
        host: 'extension',
        onLink: () => () => undefined,
        request: async (method: string, params: unknown, _onEvent: unknown, signal?: AbortSignal) => {
          if (method === 'chat') {
            return chat(params, signal);
          }
          connected = method === 'connect' || (connected && method !== 'disconnect');
          return connected ? link : { connected: false };
        },
      },
    });
  }, turns);
}

export const askedOf = (page: Page) => page.evaluate(() => (window as unknown as { asked: unknown[] }).asked);
