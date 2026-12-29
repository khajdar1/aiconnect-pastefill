import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Connect, Plugin } from 'vite';
import { handleMcp } from './src/airports/mcp.ts';

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const answered = await handleMcp(new Request(`http://${request.headers.host}/api/mcp`, {
    method: request.method,
    headers: Object.entries(request.headers).map(([name, value]): [string, string] => [name, String(value)]),
    ...(hasBody && { body: Readable.toWeb(request) as ReadableStream, duplex: 'half' }),
  } as RequestInit));
  response.writeHead(answered.status, Object.fromEntries(answered.headers));
  if (answered.body) {
    Readable.fromWeb(answered.body as never).pipe(response);
  } else {
    response.end();
  }
}

// Serves the site's MCP server at /api/mcp beside the page, in `npm run dev` and `npm run preview`.
function mcpServer(): Plugin {
  const mount = (middlewares: Connect.Server) => {
    middlewares.use('/api/mcp', (request, response, next) => {
      answer(request, response).catch(next);
    });
  };
  return {
    name: 'site-mcp-server',
    configureServer: ({ middlewares }) => mount(middlewares),
    configurePreviewServer: ({ middlewares }) => mount(middlewares),
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), mcpServer()],
  build: { target: 'es2023' },
  test: { include: ['src/**/*.test.ts', 'dev/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
