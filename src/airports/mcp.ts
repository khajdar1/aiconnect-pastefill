// The site's MCP server: one read-only tool that turns a place into an airport code. It takes a web `Request` and
// gives a `Response`, so the same code answers `/api/mcp` on a server and inside the page on static hosting.

import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { findAirports } from './airports.ts';

function airportServer(): McpServer {
  const server = new McpServer({ name: 'latebird-airports', version: '0.1.0' });
  server.registerTool('find_airport', {
    title: 'Find an airport',
    description: 'Finds airports by city, airport name or 3-letter code. Returns the code, name, city and country.',
    inputSchema: z.object({
      query: z.string().min(1).max(80).describe('One city, airport name or code, such as "Copenhagen"'),
    }),
    annotations: { readOnlyHint: true },
  }, ({ query }) => {
    const found = findAirports(query);
    const text = found.length > 0
      ? JSON.stringify(found)
      : `No airport matches "${query}". Try the English name of the city.`;
    return { content: [{ type: 'text', text }] };
  });
  return server;
}

const handler = createMcpHandler(airportServer);

export const handleMcp = (request: Request): Promise<Response> => handler.fetch(request);
