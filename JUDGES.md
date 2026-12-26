# Five minutes with But Wait

Everything here works on [the live channel](https://but-wait-cakfq.sprites.app) with no account. [The second address](https://butwait-tv.netlify.app) plays the same show and keeps working when the Sprite is asleep or gone.

| Time | Do this | Look for |
|---|---|---|
| 0:00 | Type one thing you have really been avoiding. Press **Put it on air** | She is selling *your* task, in detail, within seconds |
| 0:45 | Read the free gift | The first piece of the work is done, with [brackets] where only you know the answer |
| 1:15 | Press **Haggle**. Give her a terrible excuse, by typing or by voice | She answers that excuse. The price falls, and so does the size of the first step |
| 2:00 | Press **I'll take it**, then **Start my two minutes** | The two minutes are real. Finish, and her jumper gains an ornament |
| 2:45 | Add two more tasks in **Your line-up**. Press **Run the night shift now** | Which one she picked and why, and what she caught in her own draft |
| 3:30 | Scroll to **Last night's open show** and the table under it | Work she did alone at two in the morning, on a schedule |
| 4:15 | Type `plan my dad's funeral` | No jokes, no price, no hat. Just the words |

## Check it yourself

| Claim | How |
|---|---|
| The nights are real | [`/api/log`](https://but-wait-cakfq.sprites.app/api/log) lists only runs started by the schedule. Runs started by a button are left out |
| It survives losing everything | Open the page, turn off your network, type a task |
| Visitors' lists are not stored | `server/index.js`: `/api/pitch` and `/api/haggle` keep a show in memory for playback, and write nothing to disk |
| The AI does not set the price | `cheaper()` in `server/show.js` |
| The rules hold | `npm test`: 49 tests, no network needed |
