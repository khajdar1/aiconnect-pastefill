import { afterEach, expect, test, vi } from 'vitest';
import { createLocalWallet } from './localWallet.ts';

afterEach(() => vi.unstubAllGlobals());

function answering(body: unknown, status = 200) {
  const send = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', send);
  return send;
}

const question = { messages: [{ role: 'user', content: 'hi' }] };
const said = (message: unknown, finish_reason = 'stop') => ({ model: 'm', choices: [{ message, finish_reason }] });

test('connects only once the page asks, as AI Wallet does', async () => {
  const wallet = createLocalWallet('http://local/v1', 'Local');
  expect(await wallet.request('status')).toEqual({ connected: false });
  await expect(wallet.request('chat', question)).rejects.toMatchObject({ status: 401 });
  expect(await wallet.request('connect')).toMatchObject({ connected: true, providerName: 'Local' });
  expect(await wallet.request('status')).toMatchObject({ connected: true });
});

test('sends tools and earlier calls in OpenAI’s words, and reads a tool call back', async () => {
  const send = answering(said({ content: null, tool_calls: [
    { id: 'b', function: { name: 'find', arguments: '{"query":"Oslo"}' } }] }, 'tool_calls'));
  const wallet = createLocalWallet('http://local/v1', 'Local');
  await wallet.request('connect');
  const response = await wallet.request('chat', {
    messages: [
      { role: 'assistant', content: '', toolCalls: [{ id: 'a', name: 'find', arguments: { query: 'Rome' } }] },
      { role: 'tool', toolCallId: 'a', name: 'find', content: 'FCO' },
    ],
    tools: [{ name: 'find', description: 'Finds', inputSchema: { type: 'object' } }],
  });
  const sent = JSON.parse(send.mock.calls[0][1].body as string);
  expect(sent.messages).toEqual([
    { role: 'assistant', content: '',
      tool_calls: [{ id: 'a', type: 'function', function: { name: 'find', arguments: '{"query":"Rome"}' } }] },
    { role: 'tool', tool_call_id: 'a', content: 'FCO' },
  ]);
  expect(sent.tools[0].function).toEqual({ name: 'find', description: 'Finds', parameters: { type: 'object' } });
  expect(response).toEqual({
    message: { role: 'assistant', content: '', toolCalls: [{ id: 'b', name: 'find', arguments: { query: 'Oslo' } }] },
    finishReason: 'toolCalls', model: 'm',
  });
});

test('a refusal keeps the server’s status', async () => {
  answering({ error: { message: 'busy' } }, 503);
  const wallet = createLocalWallet('http://local/v1', 'Local');
  await wallet.request('connect');
  await expect(wallet.request('chat', question)).rejects.toMatchObject({ status: 503 });
});
