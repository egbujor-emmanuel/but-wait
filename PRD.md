# But Wait: what it is and the rules it keeps

This is the source of truth for the product. If the code and this file disagree, one of them is a bug.

## 1. The problem
Everyone has one small thing they keep not doing. A to-do list records it and a reminder repeats it. Neither makes it smaller. The hard part is the first piece: the blank message, the phone call you haven't rehearsed, the form you haven't opened.

## 2. The product
A home-shopping channel whose only product is that thing. The host, Justine Time, sells it back to you in three easy payments of minutes, and throws in the first piece of the work, already done.

She is an agent with one owner. She keeps their list on a Sprite, works on it at two every morning and has a new show ready when they wake up. Visitors get the same job done on a list that stays in their browser, and can leave one task with her overnight.

## 3. The flow
1. Type a task, or say it.
2. The show: the pitch, the price in minutes, a call from yourself next Thursday, the free gift.
3. Take it (two real minutes, on a clock), haggle (up to three times), or pass.
4. A task you pass on goes back on the shelf. Next time she sells it for a different reason.
5. Or leave it with her: she works on it at two with the page closed, and a private link opens on what she did.
6. At night she picks the task dodged hardest, writes the show, checks her own gift and fixes it once.

## 4. Rules that never bend
| Rule | Where | Test |
|---|---|---|
| A message about self-harm, abuse or violence never gets a show, and nothing cheerful is said first | `server/safety.js`, run on the page and the server | `test/safety.test.js` |
| A hard thing (grief, illness, a painful relationship) gets no jokes, no price and no selling | `triage()`, `validate()` | `test/safety.test.js`, `test/show.test.js` |
| With no AI to read a sentence, she jokes only when every word in it is a chore word | `ordinary()`, `server/chores.js` | `test/safety.test.js` |
| Every task gets a complete show, whatever fails | `makeShow()`, `server/house.js` | `test/show.test.js` |
| She never claims to have done anything but write | `honest()`, `trim()` | `test/show.test.js` |
| Code sets the price, and it never goes up | `cheaper()` | `test/show.test.js` |
| A visitor's words are written to disk only if they leave a task with her. Then: only that task, behind a key that isn't stored, for seven days or until they say forget | `server/guests.js`, `server/voice.js` | `test/server.test.js` |
| The app holds no API key | `server/connectors.js` | by reading it |
| The public log shows only nights that started on schedule, and never names anyone's task | `/api/log` | `test/server.test.js` |

## 5. The voice
Warm, shameless, dry, on your side. Exact ordinary details. A saleswoman, never a coach. She never mocks the person, only the pile.

## 6. Left out on purpose
- **Accounts, and access to your email or calendar.** The gift opens in your own mail app and calendar instead, so anyone can try it in ten seconds and nothing is sent without you.
- **Streaks, points and guilt.** The jumper gets one more ornament for each task you finish. That's the whole reward.
