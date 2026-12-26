# But Wait

**A home-shopping channel whose only product is the thing you've been putting off.** Type it in, and Justine Time sells it back to you in three easy payments, with the first piece of the work already done. Too expensive? Haggle.

[Watch the channel](https://but-wait-cakfq.sprites.app) or [the second address](https://butwait-tv.netlify.app)

![Justine Time on the set of But Wait](public/og.png)

## Try it in ten seconds

1. Open [the channel](https://but-wait-cakfq.sprites.app). There is no sign-up.
2. Type something you have really been avoiding, such as `book the dentist` or `reply to my landlord`, and press **Put it on air**. Or press **Or call in and say it** and tell her.
3. Watch the show, or press **Skip to the free gift**. The gift is the first piece of the work: a finished draft, a phone script, a plan or a checklist. Copy it, open it in your email, or put it in your calendar for tomorrow at nine.

Then try these:

| Do this | What happens |
|---|---|
| Press **Haggle** and give her your worst excuse | She answers that excuse and cuts the price, up to three times. The smaller price comes with a smaller first step |
| Press **Not tonight**, then **Fine, try me again** | She remembers what she said, and has to sell it for a different reason |
| Add a few tasks and press **Run the night shift now** | The agent's overnight job runs on your own list, and shows which task it picked, why, and what it caught in its own work |
| Scroll down to **Last night's open show** | One show she made by herself at two in the morning, with her own corrections listed |
| Type a task in Spanish, French, German, Italian or Dutch | She sells it in that language, with a voice for that language |
| Type `plan the funeral` | The lights go down, the hat comes off and the selling stops |
| Press **Dare a friend** | You get a link that opens the channel with your task already typed in |

There is a timed tour in [JUDGES.md](JUDGES.md).

## The agent

Justine works for one person. She keeps that person's list on her Sprite, and every night at two she:

1. wakes up and reads the list;
2. picks the task they have dodged hardest: days waiting, plus two for every "not tonight";
3. writes the show and does the first piece of the work;
4. reads her own gift back as a stranger would, looking for invented names, numbers, prices and links, and rewrites it once if she finds a problem;
5. records her lines and puts the show on the shelf for the morning;
6. makes one more show, on a task nearly everyone is avoiding that week, for anyone to watch;
7. goes back to sleep.

If a show stays on the shelf for two nights without a yes, she takes that as a no and tries a new angle. The nights she started by herself are at the bottom of the page and at [`/api/log`](https://but-wait-cakfq.sprites.app/api/log). The owner's task names are left out.

Visitors can run the same night job on their own list. That list stays in their browser and is never saved on the Sprite.

## Why it needs a Sprite

A chat window can write a sales pitch. It can't keep your list, notice you've said "not tonight" four times, work on it while you sleep and be on air in the morning. One Sprite is the website, the night worker, the list, the recording studio and the shelf:

| Part of Sprites | What it does here |
|---|---|
| **Gemini connector** | Writes the show, does the work, checks the work and answers your excuses. If one model is slow or refuses, a second one is asked |
| **Deepgram connector** | Gives her a voice in six languages, gives the caller a different one, and turns your phone call into words |
| **Automation** | Wakes the Sprite at two, runs the night shift and lets it sleep again |
| **Service** | Serves the channel at the Sprite's public address |
| **Disk** | Keeps the owner's list, the prepared shows, the recordings and the log |

The app never holds a Gemini or Deepgram key. Those calls go through the Sprite's connector gateway.

```mermaid
flowchart LR
  V[Visitor types or says a task] --> T{Safety rules in code}
  T -- danger --> H[Help, no show]
  T -- anything else --> W[Gemini connector]
  W --> C{Checks in code}
  C -- complete --> S[The show]
  C -- broken, or no answer --> R[House reel]
  R --> S
  S --> D[Deepgram connector] --> P[Justine says it]
  P -- an excuse --> X[Code cuts the price, she answers] --> P
  A[Automation, 2 am] --> L[(Owner's list)] --> W
```

## The show always goes on

The AI writes, and ordinary code decides. The safety rules run in your browser and again on the Sprite before any AI is asked. The price you haggle down is set by code. Before a show airs, code throws out answers with missing parts, removes phone numbers and links you didn't type, and replaces claims she can't make, such as "I've already called them".

| What breaks | What you get |
|---|---|
| The first writer is slow | A second writer joins after 2.3 seconds, and the first good answer wins |
| Every writer is down | A complete prewritten show that fits the task, from the house reel |
| The voice service is down | Her 159 prewritten lines are recorded and ship with the page, and everything she says is also on screen |
| The whole Sprite is down | The second address plays the show by itself, with her voice |

On 26 December we ran 40 tasks through the live writers, including blunt, vague, foreign-language and unsafe ones. Two were correctly stopped. The other 38 all got a complete show: 36 written by the AI and 2 from the house reel. The median wait for a script was 1.6 seconds and the longest was 6.0.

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

To run it on your own Sprite, install the [`fly` command](https://fly.io/docs/flyctl/install/), connect Gemini and Deepgram in the Sprite's connector settings, and run this from the folder (on Windows, in Git Bash):

```
sh scripts/deploy.sh your-sprite-name
```

Then, on the Sprite itself, start the night shift:

```
sprite-env automation create nightly --cron "0 2 * * *" --exec --timeout 600 --after sleep_if_woken -- /bin/sh -c 'cd /home/sprite/app && DATA_DIR=/home/sprite/data node server/night.js'
```

Your private channel is at `/my-channel`, and its key is in `/home/sprite/data/owner.key`.

## Where things are

| File | Job |
|---|---|
| `server/safety.js` | Decides what is never sold, before any AI runs |
| `server/show.js` | The brief for the writer, the checks on what comes back, and the haggling |
| `server/house.js` | The prewritten shows |
| `server/night.js`, `server/choose.js`, `server/open.js` | The night shift, how it picks a task, and the open show |
| `server/connectors.js` | Every call through the Sprite's gateway |
| `server/lines.js`, `server/voice.js` | What she says out loud, and in which voice |
| `public/stage.js` | Justine and the set, drawn by hand in SVG |
| `scripts/backup.sh` | Builds the second address |

Built during Hack-mas 2026. MIT licence.
