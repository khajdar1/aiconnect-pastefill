import { McpToolSource } from '@tensorpass/aiconnect';
import { expect, test } from 'vitest';
import { AIRPORTS, findAirports } from './airports.ts';
import { handleMcp } from './mcp.ts';

const codes = (query: string) => findAirports(query).map((airport) => airport.code);

test('an airport is found by its city, its code, its name and a local spelling', () => {
  expect(codes('Sarajevo')).toEqual(['SJJ']);
  expect(codes('cph')).toEqual(['CPH']);
  expect(codes('Kastrup')).toEqual(['CPH']);
  expect(codes('Köln')).toEqual(['CGN']);
  expect(codes('Kopenhagen')).toEqual(['CPH']);
});

test('a city with several airports gives them all', () => {
  expect(codes('London')).toEqual(expect.arrayContaining(['LHR', 'LGW', 'STN']));
});

test('a place with no airport on the list gives none', () => {
  expect(codes('Atlantis')).toEqual([]);
  expect(codes(' ')).toEqual([]);
});

test('every code is three capitals and appears once', () => {
  const all = AIRPORTS.map((airport) => airport.code);
  expect(all.every((code) => /^[A-Z]{3}$/.test(code))).toBe(true);
  expect(new Set(all).size).toBe(all.length);
});

// AI Connect's own MCP client against the server, over the requests a browser would send.
const source = () => new McpToolSource('http://site.test/api/mcp', 'test', {
  fetch: (url, init) => handleMcp(new Request(url, init)), announce: false,
});

test('AI Connect reads the tool from the MCP server, marked read only', async () => {
  const [tool, ...others] = await source().listTools();
  expect(others).toEqual([]);
  expect(tool).toMatchObject({ name: 'find_airport', annotations: { readOnlyHint: true } });
});

test('AI Connect calls the tool and gets the airports back', async () => {
  const result = await source().callTool('find_airport', { query: 'Sarajevo' });
  expect(JSON.parse(result as string)).toEqual([
    { code: 'SJJ', name: 'Sarajevo International', city: 'Sarajevo', country: 'Bosnia and Herzegovina' },
  ]);
});

test('no match tells the model what to try next', async () => {
  expect(await source().callTool('find_airport', { query: 'Atlantis' })).toMatch(/No airport.*English/);
});

test('a call with a missing argument comes back as a tool error', async () => {
  expect(await source().callTool('find_airport', {})).toMatch(/^Tool error/);
});
