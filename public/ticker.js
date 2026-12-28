// The line of small print that crawls along the bottom of the screen.
import { $, gsap, still } from './page.js';

const TICKS = [
    'The decorations come down tomorrow. She has been saying that since tomorrow.',
    'Operators are standing by. There is one operator. She lives on a very small computer.',
    'All tasks sold as seen, mostly avoided.',
    'No refunds on minutes already spent.',
    'Call now. Or tomorrow. She will still be here tomorrow.',
    'Not available in shops, because it is already in your house.',
    'Your task may appear larger than it is.',
  ],
  SPEED = 75; // pixels a second

export function startTicker() {
  $('tick').textContent = TICKS.join('          ');
  $('hold').hidden = still;
  if (still) return;
  let crawl = null;
  document.fonts.ready.then(() => {
    const width = $('tick').scrollWidth;
    crawl = gsap.fromTo('#tick', { x: innerWidth }, { x: -width, duration: (width + innerWidth) / SPEED, ease: 'none', repeat: -1 });
    crawl.progress(0.13);
  });
  $('hold').onclick = e => {
    if (!crawl) return;
    const paused = !crawl.paused();
    crawl.paused(paused);
    e.target.textContent = paused ? 'Play' : 'Pause';
    e.target.setAttribute('aria-pressed', paused);
  };
}
