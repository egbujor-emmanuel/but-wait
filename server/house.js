// The house reel: complete shows that need no AI at all. Used whenever the AI is slow, down or out of quota.
const R = [
  { id: 'medical', re: /\b(dentist|doctor|gp|optician|check-?up|vaccin\w*|blood test|appointment)\b/i, prop: 'phone', minutes: 9,
    pitch: "It's the call you have rehearsed in the shower for weeks, and it lasts about four minutes. Most of it is hold music. You get a date in your calendar and your evenings back.",
    but: "I've written the whole call out, so you can read it off the screen like a professional.",
    said: "They just asked my name and gave me a Tuesday. That was it.",
    gift: ['Your call, word for word', "Hi, my name is [your name] and I'd like to book an appointment for [reason].\nI'm a [new / existing] patient and my date of birth is [date of birth].\nI can do [two days and times that suit you].\nIf nothing is free then, what's your next opening?\nCould you also put me on the cancellation list?\n\nBefore you hang up, ask:\n- What should I bring?\n- What will it cost?\n- How do I change it if I need to?"],
    first: 'Find their number and put it on your screen. Do not call yet.' },
  { id: 'call', re: /\b(call|phone|ring|llamar)\b/i, prop: 'phone', minutes: 8,
    pitch: "It's one phone call. You have already spent longer avoiding it than it will take to make. Look at that finish, and it comes with the lovely sound of hanging up.",
    but: 'the opening line is already written. The opening line is the only hard part.',
    said: "I said the first sentence and then we were just two people talking.",
    gift: ['Your opening line, and a way out', "Hi, it's [your name]. Have you got two minutes?\nI'm calling about [the one thing].\nWhat I need is [the one answer you want].\n\nIf it goes to voicemail:\nHi, it's [your name] about [the one thing]. Please call me back on [your number]. I'm free [time].\n\nIf you want to end it:\nThat's everything I needed. Thank you, I'll let you go."],
    first: 'Write the one answer you want from this call on any bit of paper.' },
  { id: 'cancel', re: /\b(cancel|unsubscribe|membership|subscription|refund|return)\b/i, prop: 'card', minutes: 12,
    pitch: "Every month it quietly takes a little money and gives you a little guilt. Tonight you can own the end of it. This one pays for itself, ladies and gentlemen.",
    but: 'the cancellation message is written, polite, and impossible to misunderstand.',
    said: 'I got the confirmation and walked around the kitchen like I owned the place.',
    gift: ['Cancellation message, ready to send', "Subject: Please cancel: [your name], [account or membership number]\n\nHello,\n\nPlease cancel my [membership / subscription / order] from [date].\nPlease confirm in writing that it is cancelled and that no more payments will be taken.\nIf there is a notice period, tell me the exact last payment date and amount.\n\nThank you,\n[your name]"],
    first: "Search your inbox for the company's name and open the oldest email." },
  { id: 'code', re: /\b(code|bug|tests?|deploy|refactor|pull request|\bpr\b|readme|docs|website|server|script|hackathon|github|issue)\b/i, prop: 'laptop', minutes: 25,
    pitch: "It has been open in a tab since the tab was young. It is not as big as it looks; nobody has measured it. One small working piece tonight, and the rest stops looming.",
    but: "I've cut it into pieces small enough to finish.",
    said: 'I did the first ten minutes and forgot I was avoiding it.',
    gift: ['A plan that fits in one sitting', "1. Write what 'done' looks like in one sentence: [done means ...]\n2. List what you already know, and the one thing you don't: [unknown]\n3. Make the smallest version that runs, even if it is ugly.\n4. Check it with one real example: [example]\n5. Save it and write down the next step for tomorrow you: [next step]\n\nStop after 25 minutes. Stopping is allowed. Starting was the job."],
    first: "Open the project and write 'done means' followed by one sentence." },
  { id: 'clean', re: /\b(clean|tidy|laundry|wash|dishes|fridge|garage|kitchen|bathroom|vacuum|hoover|declutter|sort|wardrobe|desk|iron|bins?|laver|socks?|🧦|plants?)\b/i, prop: 'sponge', minutes: 20,
    pitch: "Feel the weight of it. Now imagine it gone. You are not buying a perfect home tonight, you are buying one clear surface and the smug walk past it.",
    but: 'I have drawn up the exact order, so you never stand in the middle holding one spoon.',
    said: 'I set a timer for twenty minutes. I was finished in fourteen and mildly unbearable about it.',
    gift: ['The twenty-minute order', "0 to 2 min: bin bag in hand, take out anything that is obviously rubbish\n2 to 6 min: anything that lives in another room goes in one pile by the door\n6 to 14 min: do one area only: [the bit you look at most]\n14 to 18 min: wipe it, top to bottom\n18 to 20 min: carry the pile out, and stop\n\nRule: when the timer ends, you are done, even if it isn't."],
    first: 'Pick up one thing that is rubbish and put it in the bin.' },
  { id: 'paper', re: /\b(tax(es)?|form|passport|visa|licen[cs]e|insurance|invoice|expenses?|receipts?|bank|bill|council|application|apply|renew|paperwork|contract|lease)\b/i, prop: 'form', minutes: 30,
    pitch: "Paperwork! It has never once bitten anybody. It wants your name, a date and something from a drawer, and in return it will never cross your mind at three in the morning again.",
    but: 'the hunt through the drawers is already planned for you.',
    said: "It asked me for my address four times. I knew it every time.",
    gift: ['Everything to gather before you start', "Put these in one pile first:\n[ ] Photo ID\n[ ] The reference or account number: [number]\n[ ] The last letter or email they sent you\n[ ] A payment card\n[ ] Any dates they will ask for: [dates]\n\nThen, in this order:\n1. Find the official site or the original letter. Check the current rules and fee there.\n2. Fill in only what you know. Leave gaps.\n3. Make a list of the gaps: [gaps]\n4. Fill the gaps, read it once, send it.\n5. Save the confirmation where you will find it."],
    first: 'Get one document out of its drawer and put it on the table.' },
  { id: 'message', re: /\b(e-?mails?|text|message|reply|write back|respond|letter|thank[- ]?you|dm|answer|apologi[sz]e|invite|notes?)\b/i, prop: 'letter', minutes: 6,
    pitch: "You have written this message forty times, all of them in your head. Tonight we take one of those and let it out. Six minutes, and no more flinching at your own inbox.",
    but: "it's already drafted. You just fill in the gaps and press send.",
    said: "They replied with a thumbs up. I had been dreading a thumbs up.",
    gift: ['Your message, drafted', "Hi [name],\n\nSorry this took me a while.\n[The one thing you need to say, in one sentence.]\n[If you need something back: Could you let me know by [day]?]\n\nThanks,\n[your name]\n\nShorter still:\nHi [name], yes / no / not this week. More soon. [your name]"],
    first: 'Open the message and type only their name.' },
  { id: 'fix', re: /\b(fix|repair|replace|change|battery|tap|light ?bulb|shelf|leak|install|assemble|mend)\b/i, prop: 'wrench', minutes: 25,
    pitch: "It has been broken for so long it's practically furniture. It drips, it wobbles, it looks at you. Twenty-five minutes and you become a person who fixes things.",
    but: "I've written the checklist that stops you making three trips to the shop.",
    said: 'I turned it on and off nine times just to admire it.',
    gift: ['One trip to the shop, not three', "Before you touch anything:\n[ ] Take a photo of it as it is now\n[ ] Turn off the water or power to it if there is any\n[ ] Read the size, type or model number off it: [model]\n[ ] Measure it: [size]\n\nTake the photo and the numbers with you to the shop.\n\nWhile you work:\n[ ] Lay the parts out in the order they came off\n[ ] Photo at each step\n[ ] Test it before you tidy up\n\nIf it involves mains wiring or gas, book a professional instead."],
    first: 'Take one photo of the thing that is broken.' },
  { id: 'move', re: /\b(gym|run|exercise|workout|walk|yoga|stretch|swim|cycle|fitness)\b/i, prop: 'shoe', minutes: 15,
    pitch: "No membership, no headband, no personality change. Fifteen minutes of moving, sold as seen. It comes with a shower that feels thoroughly deserved.",
    but: 'the plan is written, and it is almost insultingly gentle.',
    said: 'I went out for five minutes to prove it was a bad idea. I was out for twenty.',
    gift: ['The gentle fifteen', "0 to 5 min: walk, no faster than you like\n5 to 12 min: one minute a bit quicker, one minute easy, and repeat\n12 to 15 min: walk home slowly\n\nTonight, put these by the door:\n[ ] Shoes\n[ ] Keys\n[ ] Something with sleeves\n\nBad day version: put the shoes on, stand outside for one minute, come back in. It counts."],
    first: 'Put your shoes by the door.' },
  { id: 'learn', re: /\b(learn|study|practi[cs]e|read|course|book|revise|spanish|french|guitar|piano|language)\b/i, prop: 'book', minutes: 10,
    pitch: "You bought the book, you told people about it, and it has made a wonderful coaster. Ten minutes tonight and you are officially someone who is learning it.",
    but: "here's your first ten minutes, planned to the second so you can't spend them choosing a notebook.",
    said: "I did ten minutes and then told absolutely everyone.",
    gift: ['Your first ten minutes', "Minute 0 to 1: put the phone in another room\nMinute 1 to 7: do one small section only: [section or page]\nMinute 7 to 9: close it and write down three things you remember:\n1. [ ]\n2. [ ]\n3. [ ]\nMinute 9 to 10: write where to start next time: [next]\n\nSame time tomorrow: [time]"],
    first: 'Put the book, app or instrument where you will be sitting tonight.' },
  { id: 'rest', re: /\b(sleep|rest|bed|nap|relax|break|holiday|nothing)\b/i, prop: 'pillow', minutes: 10,
    pitch: "The only item on this channel you can enjoy lying down. No assembly, no batteries, and it has a five-star rating from every cat who ever lived.",
    but: 'I have written your excuse in advance, in case anybody asks where you are.',
    said: 'I did nothing at all and somehow everything was still there afterwards.',
    gift: ['Permission slip', "Out of office:\nI'm away from [time] to [time] and won't be checking messages. If it's urgent, please contact [name]. Otherwise I'll reply on [day].\n\nWind-down:\n[ ] Phone on charge in another room\n[ ] Water by the bed\n[ ] Write tomorrow's one job here: [job]\n[ ] Lights low"],
    first: 'Put your phone on charge somewhere you cannot reach it.' }
];
const GENERIC = { id: 'any', prop: 'box', minutes: 15,
  pitch: "It has been on your list so long it knows the other items by name. Nobody is asking you to finish it tonight. You're buying the first fifteen minutes, and those are the only ones that ever hurt.",
  but: "I've already broken it open for you, so you start on step two.",
  said: "It took less time than the feeling about it did.",
  gift: ['The first fifteen minutes', "What 'done' looks like, in one sentence: [done means ...]\nThe very first thing my hands do: [open / find / write / pick up]\nWhat I need next to me: [things]\nWho could answer my one question: [name]\n\nPlan:\n0 to 2 min: gather the things\n2 to 12 min: do only the first bit\n12 to 15 min: write down where you stopped, so next time is easy: [next step]"],
  first: 'Say out loud what the very first movement is, then make it.' };
const GENTLE = { id: 'gentle', prop: 'letter', minutes: 10,
  pitch: "The lights are down for this one, and there's no sales pitch. This is a heavy thing to carry, and it makes sense that you've put it off. You only need one small piece of it today.",
  but: '', said: '',
  gift: ['Some words, if they help', "To someone you trust:\nI've got something hard to deal with and I keep putting it off. You don't need to fix it. Could you sit with me, or stay on the phone, while I do the first bit?\n\nTo the person or place that can help:\nHello, my name is [your name]. I need some help with [what it is, in as few words as you like]. What is the first step, and how soon could I be seen?\n\nIf you feel unsafe right now, call your local emergency number."],
  first: 'Choose one person who could be with you for this, and send them just the word hello.' };
const AGAIN = ["You've seen it before, and it's back at the same honest price. ", "It came back from the returns desk without a scratch on it. ", "Yes, this again. It has been very patient. "];

function dress(r, skips, mode) {
  const pitch = mode === 'show' && skips > 0 ? AGAIN[(skips - 1) % AGAIN.length] + r.pitch : r.pitch;
  return { mode, reel: r.id, prop: r.prop, minutes: r.minutes, retail: 'weeks of thinking about it', pitch, but: r.but, said: r.said, gift: { title: r.gift[0], body: r.gift[1] }, first: r.first };
}
export function houseShow(task, { skips = 0, mode = 'show' } = {}) {
  return dress(mode === 'gentle' ? GENTLE : R.find(x => x.re.test(task)) || GENERIC, skips, mode);
}
// Every show the reel can play, so each line can be recorded in advance and none is missed.
export const everyShow = () => [...[...R, GENERIC].flatMap(r => [undefined, ...AGAIN].map((_, skips) => dress(r, skips, 'show'))), dress(GENTLE, 0, 'gentle')];
export const PROPS = ['box', 'phone', 'letter', 'form', 'laptop', 'sponge', 'wrench', 'shoe', 'book', 'pillow', 'card', 'plant', 'suitcase', 'gift'];
