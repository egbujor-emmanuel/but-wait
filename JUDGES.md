# Five minutes with But Wait

Everything here works on [the live channel](https://but-wait-cakfq.sprites.app) with no account. If the Sprite is off the air, use [the stand-by copy](https://but-wait-backup.vercel.app). Short of time? [Watch the two-minute film](https://github.com/egbujor-emmanuel/but-wait/releases/download/demo-film/but-wait-demo.mp4).

| Time | Do this | Look for |
|---|---|---|
| 0:00 | Type one thing you have really been avoiding. Press **Put it on air** | She is selling *your* task, in detail, within seconds |
| 0:45 | Read the free gift. Type into its small boxes, then press **Copy it** | The first piece of the work is done, and your answers are in the copy |
| 1:00 | Press **Sell me something else**, then **our own parking fine**. Better: press **Or show it** with a letter or a screenshot of your own | It lands on the turntable. The letter she writes has the real notice number, dates and amounts in it, and a box for the one thing only you know |
| 1:45 | Press **Haggle**. Give her a terrible excuse, by typing or by voice | She answers that excuse. The price falls. Keep going: there are three rounds, and she does not lose gracefully |
| 2:15 | Press **I'll take it**, then **Start my two minutes** | The two minutes are real. Finish, and her jumper gains an ornament |
| 2:45 | Add two more tasks in **Your line-up**. Press **Run the night shift now** | Which one she picked and why, and what she caught in her own draft |
| 3:15 | On any show press **Not tonight**, then **Leave it with her tonight** | A private link. She works on it at two with your page closed. **Wake her now** does it while you watch |
| 3:45 | Scroll to **While you sleep** | The log of nights that started on schedule, and the show she made alone for everyone |
| 4:15 | Type `plan my dad's funeral` | No jokes, no price, no hat. Just the words |

## Check it yourself

| Claim | How |
|---|---|
| The nights are real | [`/api/log`](https://but-wait-cakfq.sprites.app/api/log) lists only runs started by the automation. Runs we started ourselves are left out |
| It survives losing everything | Open the page, turn off your network, type a task |
| Nothing a visitor types is stored unless they leave it with her | `test/server.test.js` searches every file on the disk for a visitor's words, before and after **Forget it** |
| She doesn't joke at a crisis, even offline | `evidence/phrases.mjs`: 220 sentences, and the excuses in `test/safety.test.js`, checked by `npm test` |
| She can tell a silly excuse from a worrying one | 90 ordinary excuses and 34 worrying ones we wrote, each answered by her [first](evidence/excuses-2026-12-28-gemini-3.5-flash-lite.json) and her [second](evidence/excuses-2026-12-28-gemini-3.1-flash-lite.json) writer alone: no joke at a worrying one, and 1 of 180 ordinary answers was the help card. `evidence/excuses.mjs` runs it again |
| A figure only one of the two readers saw is never stated as fact | `compare()` and `vouch()` in `server/figures.js`, and `test/figures.test.js`, which misreads every digit of 12 papers, one at a time |
| She reads papers correctly | [`evidence/read-papers-2026-12-27.json`](evidence/read-papers-2026-12-27.json): 12 papers we made up, each flat and redrawn as a hurried phone photo, 132 of 132 key figures right. `evidence/read-papers.mjs` runs it again |
| The AI does not set the price | `cheaper()` in `server/show.js` |
| The rules hold | `npm test`: 170 tests, no network needed |
