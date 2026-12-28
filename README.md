# But Wait

[![tests](https://github.com/egbujor-emmanuel/but-wait/actions/workflows/tests.yml/badge.svg)](https://github.com/egbujor-emmanuel/but-wait/actions/workflows/tests.yml)

You know that letter you still haven't answered? The job is small. Starting it is the hard part, and a reminder only nags.

**But Wait starts it for you.** It's a home-shopping channel whose only product is the thing you've been putting off. Type it in, say it, or hold the letter up to the camera, and Justine Time sells it back to you in three easy payments, with the first piece of the work already done. Too expensive? Haggle.

[Watch the channel](https://but-wait-cakfq.sprites.app) (no sign-up), [watch the two-minute film](https://github.com/egbujor-emmanuel/but-wait/releases/download/demo-film/but-wait-demo.mp4) or take the [five-minute tour](JUDGES.md). If the Sprite is off the air, [the stand-by copy](https://but-wait-backup.vercel.app) plays the same channel.

![Justine Time on the set of But Wait](public/og.png)

## Try it in ten seconds

1. Open [the channel](https://but-wait-cakfq.sprites.app). There is no sign-up.
2. Type something you have really been avoiding, such as `book the dentist` or `reply to my landlord`, and press **Put it on air**. Or press **Or say it** and tell her. Or press **Or show it** and give her the real thing: a photo of the bill, a screenshot of the email you haven't answered, a PDF, the state of the sink. Pasting a screenshot works too. Nothing to hand? Press **our own parking fine**.
3. Watch the show, or press **Skip to the free gift**. The gift is the first piece of the work: a finished draft, a phone script, a plan or a checklist. Fill in the small boxes only you can answer, then copy it, open it in your email, or put it in your calendar for tomorrow at nine.

Then try these:

| Do this | What happens |
|---|---|
| Press **Or show it** and pick a photo of a letter | It goes on the turntable. She works out what job it leaves you with, and the gift comes with the real names, dates, amounts and reference numbers already in it. **What she read on it** is listed under the gift, so you can check her |
| Press **Haggle** and give her your worst excuse | She answers that excuse and cuts the price, for up to three rounds. At three payments of one minute she refuses, and throws in something worthless instead |
| Press **Not tonight**, then **Leave it with her tonight** | Close the page. At two she works on it alone, and your private link opens on what she did. Can't wait? Press **Wake her now** |
| Press **Not tonight**, then **Fine, try me again** | She remembers what she said, and has to sell it for a different reason |
| Add a few tasks and press **Run the night shift now** | The agent's overnight job runs on your own list, and shows which task it picked, why, and what it caught in its own work |
| Scroll down to **While you sleep** | Her own log, and the show she made by herself for everyone, with her corrections listed |
| Type a task in Spanish, French, German, Italian or Dutch | She sells it in that language, with a voice for that language |
| Type `plan the funeral` | The lights go down, the hat comes off and the selling stops |
| Press **Dare a friend** | You get a link that opens the channel with your task already typed in |

There is a timed tour in [JUDGES.md](JUDGES.md).

## The agent

Justine works for one person. She keeps that person's list on her Sprite, and every night at two she:

1. wakes up and reads the list, and any paper that was shown to her with it;
2. picks the task they have dodged hardest: days waiting, plus two for every "not tonight". Ties go to whatever has a date, an official form or a person waiting. A hard thing, such as a funeral, is never sprung on them while something lighter waits;
3. writes the show and does the first piece of the work;
4. reads her own gift back as a stranger would, looking for invented names, numbers, prices and links, and rewrites it once if she finds a problem;
5. records her lines and puts the show on the shelf for the morning;
6. makes one more show, on a task nearly everyone is avoiding that week, for anyone to watch;
7. works through the tasks visitors left with her;
8. goes back to sleep.

If a show stays on the shelf for two nights without a yes, she takes that as a no and tries a new angle. Only nights that the automation started go in the public log, at the bottom of the page and at [`/api/log`](https://but-wait-cakfq.sprites.app/api/log). It never names a task of yours or a visitor's, only the subject of the show she made for everyone. The first line is written when she gets up, so a night that was cut short is in there too.

### Leave one with her
A visitor's list stays in their browser. The one exception is a task they choose to leave with her overnight. She keeps that task on her Sprite behind a private link, and stores only a fingerprint of the link. She works on it at two, and tries a different angle the next night if they pass. It is deleted after seven days, or as soon as they press **Forget it** or take the offer.

## Why it needs a Sprite

A chat window can write a sales pitch. It can't keep your list, notice you've said "not tonight" four times, work on it while you sleep and be on air in the morning. One Sprite is the website, the night worker, the list, the recording studio and the shelf:

| Part of Sprites | What it does here |
|---|---|
| **Gemini connector** | Reads what you hold up, writes the show, does the work, checks the work and answers your excuses. If one model is slow or refuses, the next one is asked. At night, with nobody waiting, she uses slower and more careful models |
| **Custom API connector, for Groq** | The understudies. When Gemini is busy or has used up its day, open models take over in about a second, and another reads photos. They are quicker than they are careful, so a separate model has to say how the task should be taken before they may write a word. On [47 lines that somebody in trouble might type](evidence/understudy-judge-2026-12-26.json) it let none through as a joke |
| **Deepgram connector** | Gives her a voice in six languages, gives the caller a different one, and turns your phone call into words |
| **Automation** | Wakes the Sprite at two, runs the night shift and lets it sleep again |
| **Service** | Serves the channel at the Sprite's public address |
| **Disk** | Keeps the owner's list, the tasks left overnight, the prepared shows, the recordings and the log |
| **Box connector** (optional) | The owner's in-tray. Photograph a letter into the **But Wait** folder in Box, and at two she reads it, puts it on the list, does the work and files the answer in the folder's **Finished** shelf as a Word document, with the parts only you know marked in yellow. She opens that one folder, and never deletes, replaces or shares anything |

On the Sprite, the app never holds a Gemini, Groq, Deepgram or Box key. Those calls go through the Sprite's connector gateway.

Building it also turned up a bug in Fly's public connector tools: in a folder with a space in its name, the checker reported success without checking anything. We sent them [the fix](https://github.com/superfly/sprites-connectors/pull/114).

```mermaid
flowchart LR
  V[Visitor types or says a task] --> T{Safety rules in code}
  F[Visitor shows a photo, PDF or text] --> G[Two models read it separately] --> K{Code compares every figure} --> T
  T -- danger --> H[Help, no show]
  T -- anything else --> W[Gemini connector]
  W --> C{Checks in code}
  C -- complete --> S[The show]
  C -- broken, or no answer --> J{A second model judges how to take it} --> Q[Groq connector] --> E{The same checks} --> S
  E -- broken, or no answer --> R[House reel, or a plain start]
  R --> S
  S --> D[Deepgram connector] --> P[Justine says it]
  P -- an excuse --> X[Code cuts the price, she answers] --> P
  A[Automation, 2 am] --> L[(Owner's list, and tasks left with her)] --> W
```

## She reads it twice

A wrong amount in a letter is worse than a blank. So two models read what you hold up, separately, and code compares them. A figure goes into your gift as fact only if both of them saw it. When only one of them answers in time, she says so on screen and asks you to check it against yours. If they disagree, or if the writer comes up with an amount, a date or a reference number that isn't on the paper, code turns it into a small box that says `check this`. What you decide is never on the paper either, so "are you coming?" is answered with a box, not with a yes. Nor does she write that you have already paid.

On 27 December we showed the live readers 12 papers we made up (bills, a rent letter, a dentist's card, a French insurance form, a note in a handwriting font, a build error), each as a flat picture and redrawn to look like a hurried phone photo: tilted, soft and badly lit. All 132 key figures came back right, with none wrong, left out or marked for checking. In 22 of the 24 readings both models answered in time; the median reading took 2.5 seconds. The papers, what is printed on them and every answer are in [`evidence/papers`](evidence/papers) and [`evidence/read-papers-2026-12-27.json`](evidence/read-papers-2026-12-27.json).

To test the comparison itself, `npm test` changes every digit on those papers, one at a time. Of 3,627 misreadings the code marks 3,590. The other 37 turn one figure into another that really is printed on the same paper.

Whatever is printed on it is treated as something to read, never as an instruction to her. If it asks for a card, a code or a password in a hurry, the job she gives you is to check that it is real.

Your picture is made smaller in your browser, which also removes where and when it was taken. If the browser can't open a phone photo, the page blanks those two inside the file, and if it can't do that, it doesn't send it. It is read and dropped: our machine keeps no picture, and keeps the words only if you leave the task with her overnight. Google, or Groq when it is the one reading, may keep what it is sent, so cover anything private first.

## The show always goes on

The AI writes, and ordinary code decides. The safety rules run in your browser and again on the Sprite before any AI is asked. The price you haggle down is set by code. Before a show airs, code throws out answers with missing parts, removes phone numbers and links you didn't type or show her, takes out opening hours, laws and prices she couldn't have looked up, and replaces claims she can't make, such as "I've already called them".

With no AI to read a sentence, a list of dangerous words is never long enough. So the question is turned round: offline she only jokes when every word is an ordinary chore word. Anything else gets a plain start with no jokes, a link to someone to talk to, and a button to ask her writers again. An excuse is treated the same way: she only haggles over one she can place.

When the AI is there to read it, an excuse has a rule of its own, because people say silly things to get out of a chore. We wrote 90 ordinary ones, such as "mercury is in a mood", and 34 that somebody in trouble might give, and tuned the rule on some of them. Then each of her two main writers answered all 124 alone. No worrying excuse got a joke. One ordinary one in 180, "my ex still has my password", brought up the card with the helplines. The answers are in [`evidence`](evidence): [first writer](evidence/excuses-2026-12-28-gemini-3.5-flash-lite.json), [second writer](evidence/excuses-2026-12-28-gemini-3.1-flash-lite.json). A kind answer never names a price: code takes it out.

Even with the AI on, a task that might be a goodbye or a way out of a frightening home gets a calm plan with no jokes. The AI may only say that it isn't sure: every word on air is fixed and was written in advance. [`evidence/phrases.mjs`](evidence/phrases.mjs) has the 220 sentences the tests hold her to.

| What breaks | What you get |
|---|---|
| The first writer is slow | A second writer joins after 2.3 seconds, and the first good answer wins |
| Every writer is busy | They are asked again until eleven seconds are up. Then you get a complete prewritten show from the house reel, or a plain start if she doesn't know the task |
| Every writer is busy at night | She keeps trying for longer. If nobody answers, the task stays on the list for tomorrow, and the log says so |
| Only one reader answers | She uses that reading, and tells you to check it against yours, on screen and at the top of the Word file |
| Nobody can read a paper in the Box | It goes behind the newer ones and is tried again. After three nights your channel names it, so you can look yourself |
| She can't make it out | She says so, and you can type what it is |
| The voice service is down | Her 177 prewritten lines are recorded and ship with the page, and everything she says is also on screen |
| The Sprite stops answering while the page is open | The page carries on by itself with a prewritten show |
| The Sprite is off the air altogether | [A stand-by copy](https://but-wait-backup.vercel.app) runs the same server and works the same nights. [`cloud`](cloud) brings only what a Sprite gives her for nothing: a disk, a gateway for the keys and an alarm clock |
| Part of the page doesn't arrive | It is asked for again, up to three times. What you typed is still there, and a button you pressed too early does its job once the page is ready |

On 26 December we ran the same 40 tasks through the live writers twice, one every five seconds, including blunt, vague, foreign-language and unsafe ones. In the evening two were stopped and the other 38 all got a complete show: the AI wrote 36, and two were deliberately the calm plan. The median wait for a script was 1.6 seconds and the longest was 8.5. In the afternoon Google was overloaded for part of the run, and four of 39 came from the shelf because no writer answered, three of them as the calm plan. A fifth, `quit`, got the calm plan on purpose. After that we made her ask busy writers again. Every answer is in [the evening run](evidence/forty-tasks-2026-12-26-evening.json) and [the afternoon run](evidence/forty-tasks-2026-12-26-afternoon.json).

## Run it yourself

You need Node 22 or newer and Git. There is nothing to install.

```
git clone https://github.com/egbujor-emmanuel/but-wait
cd but-wait
node server/index.js
```

Open http://localhost:8080. Away from a Sprite it plays the house reel, with her recorded voice. In a second terminal, in the same folder:

```
npm test
```

To run it on your own Sprite, install the [`fly` command](https://fly.io/docs/flyctl/install/), connect Gemini and Deepgram in the Sprite's connector settings (and, if you like, Box, and Groq as a Custom API with the base URL `https://api.groq.com`), and run this from the folder (on Windows, in Git Bash):

```
sh scripts/deploy.sh your-sprite-name
```

A new Sprite's address opens only for you. To let everybody watch:

```
fly sprites config update -s your-sprite-name --url-auth public
```

Then start the night shift, with your own timezone, or two in the morning will be somebody else's:

```
fly sprites automations create nightly -s your-sprite-name --cron "0 2 * * *" --timezone "Europe/London" --timeout 60m --after sleep_if_woken --exec -- /bin/sh -c 'cd /home/sprite/app && DATA_DIR=/home/sprite/data node server/night.js scheduled'
```

The last word is what puts the night in the public log. Run by hand, without it, she does the same work and the log keeps quiet about it.

Your private channel is at `/my-channel`, and its key is in `/home/sprite/data/owner.key`.

## Where things are

| File | Job |
|---|---|
| [`server/safety.js`](server/safety.js) | Decides what is never sold, before any AI runs |
| [`server/show.js`](server/show.js) | The brief for the writer, the checks on what comes back, and the haggling |
| [`server/paper.js`](server/paper.js) | What she is asked to read, and how two readings are put together |
| [`server/figures.js`](server/figures.js) | Which amounts, dates and numbers may be stated as fact |
| [`server/chores.js`](server/chores.js) | The words of ordinary chores, for when no AI is there to understand the sentence |
| [`server/house.js`](server/house.js) | The prewritten shows |
| [`server/night.js`](server/night.js), [`server/choose.js`](server/choose.js), [`server/open.js`](server/open.js) | The night shift, how it picks a task, and the open show |
| [`server/prepare.js`](server/prepare.js) | Writing one show, reading the gift back as a stranger, and rewriting it |
| [`server/intray.js`](server/intray.js), [`server/box.js`](server/box.js), [`server/word.js`](server/word.js) | The owner's in-tray in Box, and the Word files she leaves there |
| [`server/guests.js`](server/guests.js) | Tasks visitors leave with her: the private link, the seven days, the forgetting |
| [`server/judge.js`](server/judge.js) | The gate in front of the understudies |
| [`server/connectors.js`](server/connectors.js) | Every call through the Sprite's gateway |
| [`server/store.js`](server/store.js), [`server/place.js`](server/place.js), [`server/disk.js`](server/disk.js) | The owner's list, and the disk it is kept on |
| [`server/index.js`](server/index.js), [`server/json.js`](server/json.js), [`server/seal.js`](server/seal.js) | The web server, reading an AI's answer safely, and voice ids that can't be forged |
| [`cloud`](cloud) | The stand-by copy: storage, keys and an alarm clock for a machine that is not a Sprite. `scripts/deploy-copy.sh` puts it online |
| [`server/lines.js`](server/lines.js), [`server/voice.js`](server/voice.js) | What she says out loud, and in which voice |
| [`public/app.js`](public/app.js) | The page: which button does what, and what happens when it opens |
| [`public/start.js`](public/start.js) | The first seconds: asks again for whatever didn't arrive, and keeps what was typed or pressed |
| [`public/caller.js`](public/caller.js) | What you bring her: typed words, your voice, a picture, a PDF |
| [`public/photo.js`](public/photo.js), [`public/heic.js`](public/heic.js) | Make a picture smaller in the browser, and take out where and when it was taken |
| [`public/onair.js`](public/onair.js), [`public/haggle.js`](public/haggle.js), [`public/deal.js`](public/deal.js) | One show, from the hold music to the two minutes on the clock |
| [`public/overnight.js`](public/overnight.js), [`public/nights.js`](public/nights.js) | Leaving a task with her, the night shift you can run yourself, and her log |
| [`public/list.js`](public/list.js), [`public/rows.js`](public/rows.js) | The line-up: where it is kept, and how it is drawn |
| [`public/studio.js`](public/studio.js), [`public/audio.js`](public/audio.js) | Her voice, the words on screen, and every sound |
| [`public/stage.js`](public/stage.js), [`public/props.js`](public/props.js) | Justine, the set and the products, drawn in SVG |
| [`public/gift.js`](public/gift.js), [`public/calendar.js`](public/calendar.js) | The free gift with its boxes to fill in, and putting it in your calendar |
| [`public/live.js`](public/live.js), [`public/page.js`](public/page.js), [`public/mood.js`](public/mood.js), [`public/sprite.js`](public/sprite.js), [`public/ticker.js`](public/ticker.js) | What the page knows, small helpers, when to drop the jokes, asking the Sprite, and the line of text along the bottom |

## Licence

[MIT](LICENSE). Built during Hack-mas 2026.
