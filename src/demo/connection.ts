// The page's AI Connect client and the site's tools.

import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';

export const client = new AiConnect({
  siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY || undefined,
  // The free answers go to a provider that may train on them, and a pasted email holds a name, an address and a
  // booking. So the text goes only to an account the visitor picked.
  freeAnswers: false,
});

// A static host runs no server, so that build answers the MCP requests inside the page, with the same handler.
const IN_PAGE = import.meta.env.VITE_MCP === 'in-page';

export const siteTools = new McpToolSource('/api/mcp', 'Latebird', IN_PAGE ? {
  announce: false,
  fetch: async (url, init) => (await import('../airports/mcp.ts')).handleMcp(new Request(url, init)),
} : {});
