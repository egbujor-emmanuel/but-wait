// Records every line of the house reel once, so she can speak even when every service is down.
// Run where the Deepgram connector is: node scripts/record.js [folder]
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { everyShow } from '../server/house.js';
import { finish } from '../server/show.js';
import { LINES, parts, voiceFor, recording } from '../server/lines.js';

export async function houseLines() {
  const all = Object.values(LINES)
    .flat()
    .map(text => ({ text, voice: voiceFor('line') }));
  for (const show of everyShow())
    for (const [part, text] of Object.entries(parts(finish('', show, 'house')))) all.push({ text, voice: voiceFor(part, show.lang) });
  const named = await Promise.all(all.map(async l => [await recording(l.text, l.voice), l]));
  return new Map(named);
}
async function main(dir) {
  const { speak } = await import('../server/connectors.js');
  await mkdir(dir, { recursive: true });
  const todo = [...(await houseLines())];
  let made = 0,
    failed = 0;
  const worker = async () => {
    for (let job; (job = todo.shift());) {
      const [name, l] = job,
        f = join(dir, name);
      if (
        await access(f).then(
          () => true,
          () => false,
        )
      )
        continue;
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++)
        try {
          await writeFile(f, await speak(l.text, l.voice));
          ok = true;
        } catch (e) {
          if (i === 2) console.error(name, e.message);
          else await new Promise(r => setTimeout(r, 1500));
        }
      ok ? made++ : failed++;
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  console.log(JSON.stringify({ made, failed }));
  if (failed) process.exit(1);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv[2] || 'public/voice');
