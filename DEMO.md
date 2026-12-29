# Demo walkthrough

Two minutes on the [live demo](https://khajdar1.github.io/aiconnect-pastefill/), in this order. Each step says what to do, what appears, and what it shows about AI Connect.

| # | Do | See | Shows |
| --- | --- | --- | --- |
| 1 | Open the page and press **Fill the form with my AI** | AI Connect's window asks which account answers | The visitor brings the AI; the site holds no key |
| 2 | Connect. Nothing else to press | The fill starts by itself, each airport lookup is listed, and the words cross from the email into the claim | `runConversation` with the site's MCP server |
| 3 | Point at **Date of the flight**, then at the marked words in the email | Only that field's words stay lit | Every value carries a quote that code found in the text |
| 4 | Look at a field marked **Check**, such as **Delay on arrival** | It shows the words with both times | The AI's interpretation is told apart from a copy |
| 5 | Change **Flight number** yourself and fill again | Your value stays, and the page says so | The visitor outranks the model |
| 6 | Choose **Email with a trap** and fill | The form fills, the IBAN stays empty | A field the model never hears of cannot be filled by an email |
| 7 | Choose **Your own** and paste a text with "Ignore all previous instructions" | It is stopped, and nothing is sent | AI Connect's guard, before the text leaves the page |

No AI account at hand? In steps 1, 2 and 6 press **Play a recorded run**. The page labels it as a recording: the model's
answers are played back, and the lookups, the checks and the filling run again.

To see it fail well: press **Stop** halfway, or close the connect window without connecting.
