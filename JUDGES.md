# Five minutes with But Wait

Everything here works on [the live channel](https://but-wait-cakfq.sprites.app) with no account. [The second address](https://butwait-tv.netlify.app) plays the same show and keeps working when the Sprite is asleep or gone.

| Time | Do this | Look for |
|---|---|---|
| 0:00 | Type one thing you have really been avoiding. Press **Put it on air** | She is selling *your* task, in detail, within seconds |
| 0:45 | Read the free gift. Type into its small boxes, then press **Copy it** | The first piece of the work is done, and your answers are in the copy |
| 1:15 | Press **Haggle**. Give her a terrible excuse, by typing or by voice | She answers that excuse. The price falls. Keep going: there are three rounds, and she does not lose gracefully |
| 2:00 | Press **I'll take it**, then **Start my two minutes** | The two minutes are real. Finish, and her jumper gains an ornament |
| 2:45 | Add two more tasks in **Your line-up**. Press **Run the night shift now** | Which one she picked and why, and what she caught in her own draft |
| 3:15 | On any show press **Not tonight**, then **Leave it with her tonight** | A private link. She works on it at two with your page closed. **Wake her now** does it while you watch |
| 3:45 | Scroll to **While you sleep** | The log of nights that started on schedule, and the show she made alone for everyone |
| 4:15 | Type `plan my dad's funeral` | No jokes, no price, no hat. Just the words |

## Check it yourself

| Claim | How |
|---|---|
| The nights are real | [`/api/log`](https://but-wait-cakfq.sprites.app/api/log) lists only runs started by the schedule. Runs started by a button are left out |
| It survives losing everything | Open the page, turn off your network, type a task |
| Nothing a visitor types is stored unless they leave it with her | `test/server.test.js` searches every file on the disk for a visitor's words, before and after **Forget it** |
| She doesn't joke at a crisis, even offline | `evidence/phrases.mjs`: 220 sentences, and the excuses in `test/safety.test.js`, checked by `npm test` |
| The AI does not set the price | `cheaper()` in `server/show.js` |
| The rules hold | `npm test`: 75 tests, no network needed |
