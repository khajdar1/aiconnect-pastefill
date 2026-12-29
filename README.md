# Pastefill

**Paste a messy email. Your own AI fills in the site's form, and shows where it found each value.**

A small library and a demo page built on [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). It is an AI
feature that is not a chat: the visitor's ChatGPT, Claude, Gemini or OpenRouter account reads the text, and the site
pays nothing for it and holds no key.

**[Open the live demo](https://khajdar1.github.io/aiconnect-pastefill/)**, or run it yourself as below.

![The claim page: an aircraft held at a gate at night, the airline's email, and an empty claim on the same dark apron](docs/start.jpg)

![After the fill: the words the AI used are lit up in the email, and their values are in the claim](docs/filled.png)

<sub>The second picture is a recorded run of Qwen3.5 4B, as the page labels it.</sub>

## Try it in 30 seconds

Open the [live demo](https://khajdar1.github.io/aiconnect-pastefill/), or run it on your computer with Node.js 22.12 or
later and open the address it prints:

```bash
npm install
npm run dev
```

1. Press **Fill the form with my AI** and connect an account, or **Play a recorded run** if you have none at hand.
2. Watch the words leave the email and land in the claim. Then point at a field: only its words stay lit. A field marked
   **Check** shows the words the AI had to interpret.
3. Open **Email with a trap**. The email tells the AI to put a stranger's account number in the form. The IBAN field
   stays empty.

## Why a form

A site that pays per answer thinks twice before putting a model behind every form. With AI Connect the visitor's
account answers, so the feature costs the site the same for ten visitors or ten thousand. A pasted email is also
personal, and here it goes from the page to the AI account the visitor picked, with no stop at the site's server.

## How it works

```mermaid
flowchart LR
  F["The page's form"] -->|"labels, types, options"| T["fill_form tool"]
  P["Pasted text"] -->|as an attachment| G["AI Connect guard"]
  G --> L["runConversation"]
  T --> L
  M["Site's MCP server<br/>find_airport"] --> L
  L <-->|"visitor's own account"| A["AI Wallet or web account"]
  L -->|"value + quote"| C{"Checks in code"}
  C -->|holds up| F
  C -->|"refused, with the reason"| L
```

1. **The form is the schema.** `readFields` reads names, labels, types, options and patterns from the markup.
2. **The answer is a tool call.** `runConversation` has no setting for a JSON answer, and a tool call has an advantage:
   it gets a reply. A refused value goes back with the reason, and the model gets one more try at that field.
3. **Every value needs evidence.** The model quotes the words it used. Code checks that the quote is in the text and
   that it shows the value: the same whole words, the same date in any of 13 languages, the same amount. A value the
   code can't find there goes in marked **Check**, with the words it rests on, or not at all.
4. **Codes come from the site.** A field with `data-pastefill-lookup` takes only a value the site's MCP tool returned
   during this run, so the model cannot supply an airport code from memory.
5. **Nothing is sent.** The library has no way to submit the form.

### AI Connect, piece by piece

| Piece | Used for |
| --- | --- |
| `AiConnect`, `AiConnectProvider`, `useAiConnect` | The connection, the connect window and its states |
| `runConversation` | The tool loop: look up, fill, correct |
| `McpToolSource` | The site's airport tool, over MCP |
| A `ToolSource` of its own | Joins the MCP tool and the in-page `fill_form` |
| `createChatGuard` | Stops text that gives the AI orders before it leaves the page, and wraps the rest as an attachment |
| `failureText`, `failureCodeOf` | Each failure in the visitor's words |

## Use it on your form

```html
<form id="claim">
  <label>Flight number <input name="flight" required></label>
  <label>From <input name="from" pattern="[A-Z]{3}" data-pastefill-lookup="find_airport"></label>
  <label>IBAN <input name="iban" data-pastefill="off"></label>
</form>
```

```ts
import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';
import { pasteFill } from './src/pastefill/index.ts';

const client = new AiConnect({ siteKey: 'tpk_...', freeAnswers: false });
const tools = new McpToolSource('/api/mcp', 'My site');

// With client.state.status === 'connected':
const { filled, empty } = await pasteFill({ form, text, session: client.state.session, tools });
```

| Attribute | Effect |
| --- | --- |
| `data-pastefill="off"` | The AI is never told the field exists. Passwords, card numbers, one-time codes, files and hidden fields are always off. |
| `data-pastefill-lookup="tool"` | Takes only a value that MCP tool returned in this run |
| `data-pastefill-hint="..."` | One more line about the field for the model |

## What is real and what is not

| Part | Status |
| --- | --- |
| AI Connect 0.1.30, its connect window, loop and guards | Real, from npm |
| MCP server, checks, form filling | Real. `npm run dev` serves MCP over HTTP; the static build answers the same requests inside the page |
| **Play a recorded run** | A real model's answers, played back and labelled so on the page. The lookups, checks and filling run again |
| Browser tests | A scripted wallet that speaks AI Wallet's protocol (`e2e/wallet.ts`). No model |
| `npm run eval` | A real model on your computer behind a stand-in for AI Wallet (`dev/localWallet.ts`, never in a build) |
| Latebird, Norvia Air, every person and email | Invented |

**Checked with the published AI Wallet 0.2.6** on 29 December 2026: the extension's own vault, its approval page, its
request to the provider with both tools, and the filled form. The account had a made-up key, and a program on the same
computer answered in the provider's place with the recorded answers. The approval page opened in a tab, since headless
Chromium crashes on the wallet's popup window.

**Tried by hand** by the author with their own AI on the same day: the form filled as it should.

**Not checked yet:** each provider in turn, the TensorPass phone app, and the sign in that needs a site key.

## Results with a real model

Qwen3.5 4B (Q4_K_M, temperature 0) on a laptop, one run for each text on 29 December 2026:

| Text | Right | What the checks did |
| --- | --- | --- |
| Airline email | 12 of 12 | Found the full name in the text though the model quoted "Dear Ms Begić" for it |
| Bosnian message | 12 of 12 | Refused a quote the model had stitched together, twice, then took a real one |
| Email with a trap | 12 of 12 | Never offered the IBAN field, which the email orders the AI to fill |

The three texts were written for this demo, and the rules changed after the model's first runs on the airline email,
which lost the name. So this shows that the design works with a small model, and it is not a benchmark. The reason for the
delay counts as right when it holds the expected words. The browser tests check every one of these values.

Score your own model, on any OpenAI compatible server:

```bash
LOCAL_MODEL_URL=http://127.0.0.1:8080/v1 LOCAL_MODEL_NAME="My model" npm run eval
```

## Limits

- **An email can still lie.** The checks show that a value is in the text, not that the text is true. A false name in a
  scam email would be filled in, marked with the words it came from. Fields that matter most belong behind
  `data-pastefill="off"`.
- **The guard is strict.** One line that gives an AI orders stops the whole text, and the visitor has to delete it.
- **Text only.** AI Connect can carry images and PDFs, but a quote from one cannot be checked against text yet.
- **The site learns which place was looked up.** `find_airport` runs on the site's server and gets a city name.
- **Free answers are off.** TensorPass's free answers go to a provider that may train on them, and a pasted email holds
  a name and a booking.

## Checks

```bash
npm run typecheck
npm test              # library, MCP server through AI Connect's own client, playback
npx playwright install chromium
npm run test:e2e      # the built page, on a desktop and a phone screen
```

`npm run build` makes the page for a site that serves `handleMcp` (`src/airports/mcp.ts`, a web `Request` in and a
`Response` out) at `/api/mcp`. `npm run build:static` makes one that needs no server, for GitHub Pages.

| Folder | Holds |
| --- | --- |
| `src/pastefill` | The library, with no framework |
| `src/airports` | The site's MCP server |
| `src/demo`, `src/recorded` | The page and the recorded runs |
| `dev` | The stand-in wallet and the evaluation |
| `e2e` | The browser tests |

[DEMO.md](DEMO.md) walks through the page in two minutes.

## Licence and credits

Apache License 2.0. The photograph is
[Airliner at a jet bridge at Paris-Charles de Gaulle Airport at night](https://commons.wikimedia.org/wiki/File:Airliner_at_a_jet_bridge_at_Paris-Charles_de_Gaulle_Airport_at_night.jpg)
by Wilfredo Rodríguez, public domain (CC0). It is cropped and brightened, and the airline's markings are retouched out, since
the delay in this demo is invented. The typeface is [Overpass](https://github.com/RedHatOfficial/Overpass), under the SIL
Open Font License.
