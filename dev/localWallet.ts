// Development only, and never in a build: puts a model that runs on this computer behind `window.aiwallet`, where AI
// Wallet would be. The page's AI Connect client talks to it with the wallet's own protocol, so a run goes through the
// connection, the loop, the guards and the tools as it does for a visitor. It takes the place of the extension and of
// the visitor's account, and shows nothing about either. dev/record.ts makes the recorded runs with it.

import { WalletRequestError } from '@tensorpass/aiconnect';
import type { ChatMessage, ChatResponse, WalletChatParams, WalletProvider } from '@tensorpass/aiconnect';

export interface Answered {
  ms: number;
  response: ChatResponse;
}

interface WireAnswer {
  model: string;
  choices: {
    finish_reason: string;
    message: {
      content: string | null;
      tool_calls?: { id: string; function: { name: string; arguments: string } }[];
    };
  }[];
}

function wireMessage(message: ChatMessage): Record<string, unknown> {
  if (message.role === 'tool') {
    return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
  }
  if (message.role === 'assistant' && message.toolCalls?.length) {
    return {
      role: 'assistant',
      content: message.content,
      tool_calls: message.toolCalls.map(({ id, name, arguments: args }) => (
        { id, type: 'function', function: { name, arguments: JSON.stringify(args) } }
      )),
    };
  }
  return { role: message.role, content: message.content };
}

async function ask(base: string, { messages, tools }: WalletChatParams, signal?: AbortSignal): Promise<ChatResponse> {
  const answered = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: messages.map(wireMessage),
      tools: tools?.map(({ name, description, inputSchema }) => (
        { type: 'function', function: { name, description, parameters: inputSchema } }
      )),
      temperature: 0,
    }),
  });
  if (!answered.ok) {
    throw new WalletRequestError(`The local model answered ${answered.status}`, answered.status);
  }
  const { model, choices: [{ message, finish_reason: reason }] } = await answered.json() as WireAnswer;
  const toolCalls = message.tool_calls?.map((call) => (
    { id: call.id, name: call.function.name, arguments: JSON.parse(call.function.arguments || '{}') }
  ));
  return {
    message: { role: 'assistant', content: message.content ?? '', ...(toolCalls?.length ? { toolCalls } : {}) },
    finishReason: toolCalls?.length ? 'toolCalls' : reason === 'length' ? 'length' : 'stop',
    model,
  };
}

export function createLocalWallet(
  base: string, name = 'Local model', answers: Answered[] = [], log: (line: string) => void = () => undefined,
): WalletProvider {
  let connected = false;
  const link = () => (connected ? { connected, providerName: name, model: name } : { connected });
  return {
    isAIWallet: true,
    host: 'extension',
    onLink: () => () => undefined,
    request: async (method, params, onEvent, signal) => {
      if (method === 'connect' || method === 'disconnect') {
        connected = method === 'connect';
      }
      if (method !== 'chat') {
        return link();
      }
      if (!connected) {
        throw new WalletRequestError('This site is not connected', 401, undefined, 'site_not_connected');
      }
      const { messages } = params as WalletChatParams;
      messages.slice(messages.findLastIndex(({ role }) => role !== 'tool') + 1)
        .forEach(({ content }) => log(`page:  ${content as string}`));
      const started = performance.now();
      const response = await ask(base, params as WalletChatParams, signal);
      log(`model: ${JSON.stringify(response.message.toolCalls?.map(({ name, arguments: args }) => ({ name, args }))
        ?? response.message.content)}`);
      onEvent?.({ kind: 'start', providerName: name, model: response.model });
      if (response.message.content) {
        onEvent?.({ kind: 'text', delta: response.message.content });
      }
      answers.push({ ms: Math.round(performance.now() - started), response });
      return response;
    },
  };
}

// `window.localAnswers` holds what the model answered, for dev/record.ts.
export function installLocalWallet(base: string, name?: string): void {
  const localAnswers: Answered[] = [];
  const log = (line: string) => console.debug(`[local model] ${line}`);
  Object.assign(window, { localAnswers, aiwallet: createLocalWallet(base, name, localAnswers, log) });
}
