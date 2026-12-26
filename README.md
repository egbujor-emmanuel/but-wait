# But Wait

**A home-shopping channel whose only product is the thing you've been putting off.** Type it in and Justine Time sells it back to you in three easy payments, with the first piece of the work already done.

[Watch the channel](https://but-wait-cakfq.sprites.app) or [the second address](https://butwait-tv.netlify.app)

![Justine Time on the set of But Wait](public/og.png)

## Try it in ten seconds

1. Open [the channel](https://but-wait-cakfq.sprites.app). There is no sign-up.
2. Type something you have really been avoiding, such as `book the dentist` or `reply to my landlord`, and press **Put it on air**.
3. Watch the show, or press **Skip to the free gift**. The gift is the first piece of the work: a finished draft, a phone script, a plan or a checklist. Copy it and use it.

Then try these:

| Do this | What happens |
|---|---|
| Press **Not tonight**, then **Fine, try me again** | She remembers, and comes back with a different pitch |
| Add a few tasks and press **Run the night shift now** | The agent's overnight job runs on your own list, and shows which task it picked and why |
| Type a task in Spanish, French, German, Italian or Dutch | She answers in that language, in that voice |
| Type `plan the funeral` | The lights go down and the selling stops |
| Press **Dare a friend** | You get a link that opens the channel with your task already typed in |

## The agent

Justine has one owner. She keeps their list on her Sprite, and every night at two she:

1. wakes up and reads the list;
2. picks the task they have dodged hardest: days waiting, plus two for every "not tonight";
3. writes the show and does the first piece of the work;
4. checks the gift for invented names, numbers and links, and rewrites it once if it finds any;
5. records her lines, files the show for the morning and goes back to sleep.

If a show sits unwatched for two nights, she takes that as a no and tries a new angle. Her real nights are at the bottom of the page and at [`/api/log`](https://but-wait-cakfq.sprites.app/api/log), with the task names left out.

Visitors get the same agent for their own list. That list stays in their browser and is never saved on the Sprite.

## How it uses Fly.io Sprites

| Part of Sprites | What it does here |
|---|---|
| **Gemini connector** | Writes the show and does the work. If one model is slow, a second starts and the first good answer wins |
| **Deepgram connector** | Seven Aura-2 voices: Justine in six languages, and the caller on the phone line |
| **Automation** | Wakes the Sprite at two, runs the night shift and lets it sleep again |
| **Service** | Serves the channel at the Sprite's public address |
| **Disk** | Keeps the owner's list, the prepared shows, the recordings and the log |

The app never holds an API key. Every outside call goes through the Sprite's connector gateway.

```mermaid
flowchart LR
  V[Visitor types a task] --> T{Safety rules}
  T -- stop --> H[Help, no show]
  T -- show or gentle --> W[Gemini connector]
  W --> C{Checks in code}
  C -- complete --> S[The show]
  C -- too slow or broken --> R[House reel]
  R --> S
  S --> D[Deepgram connector] --> P[Justine says it]
  A[Automation, 2 am] --> L[(Owner's list)] --> W
```

## The show always goes on

The AI writes, and ordinary code decides. Safety rules run before any AI does. Every answer is checked for missing parts, made-up contact details and claims she can't make, such as "I've already called them".

| What breaks | What you get |
|---|---|
| The first writer is slow | A second writer joins after 2.3 seconds |
| Every writer is down | A complete prewritten show that fits the task, from the house reel |
| The voice service is down | All 105 of her prewritten lines are recorded and ship with the page; her words are always on screen too |
| The whole Sprite is down | The second address plays the show by itself, with her voice |

On 26 December we ran 40 tasks through the live channel, including blunt, vague, foreign-language and unsafe ones. Two were correctly stopped and the other 38 all got a complete show: 34 written by the AI and 4 from the house reel. The median wait for a script was 1.6 seconds and the longest was 6.3.

## Run it yourself

You need Node 22 or newer. There is nothing to install.

```
node server/index.js
```

Open http://localhost:8080. Away from a Sprite it plays the house reel, with her recorded voice.

```
npm test
```

To run it on your own Sprite, connect Gemini and Deepgram in the Sprite's connector settings, then:

```
sh scripts/deploy.sh your-sprite-name
sprite-env automation create nightly --cron "0 2 * * *" --exec --timeout 600 --after sleep_if_woken -- /bin/sh -c 'cd /home/sprite/app && DATA_DIR=/home/sprite/data node server/night.js'
```

Run the second command on the Sprite. Your private channel is at `/my-channel`, and its key is in `/home/sprite/data/owner.key`.

## Where things are

| File | Job |
|---|---|
| `server/safety.js` | Decides what is never sold, before any AI runs |
| `server/show.js` | The brief for the writer, and the checks on what comes back |
| `server/house.js` | The prewritten shows |
| `server/night.js`, `server/choose.js` | The night shift and how it picks a task |
| `server/connectors.js` | Every call through the Sprite's gateway |
| `server/lines.js`, `server/voice.js` | What she says out loud, and in which voice |
| `public/stage.js` | Justine and the set, drawn by hand in SVG |
| `scripts/backup.sh` | Builds the second address |

Built during Hack-mas 2026. MIT licence.
