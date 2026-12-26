// The set: curtain, sunburst, counter, turntable and Justine Time. All drawn here, no image files.
import { PROPS } from './props.js';
const I = '#2A1233',
  B = '#FFE08A',
  T = '#CF2A22',
  G = '#0B6B6A',
  SK = '#C98A5E',
  SKD = '#A96B44',
  H = '#8E2F1C',
  HL = '#C2542F';
const BULBS = ['#FF4B3E', '#FFD447', '#4FE08A', '#5CC8FF'];
const range = n => [...Array(n).keys()];
const star = (r1, r2, n) =>
  range(n * 2)
    .map(i => {
      const r = i % 2 ? r2 : r1,
        a = (i * Math.PI) / n;
      return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

const curtain = range(17)
  .map(i => {
    const x = i * 75 - 30;
    return `<path d="M${x} 0C${x + 14} 200 ${x - 8} 420 ${x + 6} 620H${x + 44}C${x + 34} 420 ${x + 48} 200 ${x + 38} 0Z" fill="#9C547C"/><path d="M${x + 46} 0C${x + 56} 200 ${x + 40} 420 ${x + 52} 620H${x + 62}C${x + 54} 420 ${x + 66} 200 ${x + 58} 0Z" fill="#CC87AC"/>`;
  })
  .join('');
const valance = range(8)
  .map(i => {
    const x = i * 160 - 40;
    return `<path d="M${x} -10C${x + 10} 96 ${x + 150} 96 ${x + 160} -10Z" fill="#8A4570" stroke="${I}" stroke-width="4"/><path d="M${x + 12} 20C${x + 34} 84 ${x + 126} 84 ${x + 148} 20" fill="none" stroke="${B}" stroke-width="7"/><path d="M${x} 6v30m-7 0h14l-3 34h-8z" fill="${B}" stroke="${I}" stroke-width="3"/>`;
  })
  .join('');
// Fairy lights, still up. She keeps meaning to take them down.
const fairy = `<g id="fairy"><path d="${range(9)
  .map(i => `${i ? 'S' : 'M-20 88C40 132'} ${i * 150 + 70} ${i % 2 ? 126 : 118} ${i * 150 + 130} 88`)
  .join(' ')
  .replace('C40 132 S 70 118 130 88', 'C10 124 90 124 130 88')}" fill="none" stroke="${I}" stroke-width="4"/>${range(27)
  .map(i => {
    const x = i * 48 - 14,
      y = 104 + 13 * Math.sin(((i * 48 + 20) / 150) * Math.PI * 2 - 1.2);
    return `<g transform="translate(${x} ${y.toFixed(0)}) rotate(${((i * 37) % 40) - 20})"><rect x="-5" y="-9" width="10" height="9" fill="#1F6B43" stroke="${I}" stroke-width="2"/><path class="bulb b${i % 4}" d="M0 0C10 6 9 22 0 29-9 22-10 6 0 0Z" fill="${BULBS[i % 4]}" stroke="${I}" stroke-width="3"/></g>`;
  })
  .join('')}</g>`;
const blocks = range(14)
  .map(
    i =>
      `<g transform="translate(${28 + (i % 2) * 62} ${150 + Math.floor(i / 2) * 62})"><rect width="58" height="58" rx="7" fill="#9FD6D2" stroke="#fff" stroke-width="3"/><path d="M10 48C16 24 30 14 48 10" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/></g>`,
  )
  .join('');
const ficus = `<g transform="translate(1118 600)"><path d="M0 0C-6-90 8-150-4-240" stroke="#6B3F2A" stroke-width="11" fill="none"/>${range(
  16,
)
  .map(i => {
    const a = i * 137.5,
      r = 26 + (i % 5) * 15;
    return `<ellipse cx="${(r * Math.cos(a)).toFixed(0)}" cy="${(-235 + r * Math.sin(a) * 0.95).toFixed(0)}" rx="25" ry="12" transform="rotate(${((a * 57) % 180) | 0} ${(r * Math.cos(a)).toFixed(0)} ${(-235 + r * Math.sin(a) * 0.95).toFixed(0)})" fill="${i % 3 ? '#2E8B57' : '#1F6B43'}" stroke="${I}" stroke-width="3"/>`;
  })
  .join('')}<path d="M-38-54H38L28 4H-28Z" fill="${B}" stroke="${I}" stroke-width="4"/></g>`;
const zig = (y, c) =>
  `<polyline points="${range(23)
    .map(i => `${-220 + i * 20},${y + (i % 2 ? 0 : 17)}`)
    .join(' ')}" fill="none" stroke="${c}" stroke-width="9"/>`;
const eye = x =>
  `<g transform="translate(${x} 306)"><path d="M-20 -3C-14-27 14-27 20-3Z" fill="#3FA7B5"/><ellipse rx="15" ry="11" fill="#fff" stroke="${I}" stroke-width="2.5"/><g class="pupil"><circle r="7.5" fill="#3B2417"/><circle cx="2.5" cy="-2.5" r="2.4" fill="#fff"/></g><rect class="lid" x="-18" y="-13" width="36" height="26" rx="12" fill="#3FA7B5"/><path d="M-17-5C-10-15 10-15 17-5M-17-5l-7-5M-12-10l-5-7M17-5l7-5M12-10l5-7" fill="none" stroke="${I}" stroke-width="3.5" stroke-linecap="round"/></g>`;

const host = `<g id="host" transform="translate(346 0)"><g id="host-body">
<path d="M-128 420C-224 390-222 262-172 214-182 128-96 78-34 92 24 54 128 84 150 156 214 190 224 300 176 352 184 402 132 440 96 420Z" fill="${H}" stroke="${I}" stroke-width="5"/>
<path d="M-168 300c-8-50 10-82 40-104M-138 372c-34-28-40-60-34-84M166 300c10-46-8-84-36-104M150 372c24-22 32-46 30-70M-96 140c40-30 80-34 110-22M50 112c34 0 58 14 74 36" fill="none" stroke="${HL}" stroke-width="9" stroke-linecap="round"/>
<g id="torso"><path d="M-27 392V492H27V392Z" fill="${SKD}"/>
<clipPath id="tc"><path d="M-52 444C-120 440-196 446-204 506L-212 640H212L204 506C196 446 120 440 52 444 36 486-36 486-52 444Z"/></clipPath>
<path d="M-52 444C-120 440-196 446-204 506L-212 640H212L204 506C196 446 120 440 52 444 36 486-36 486-52 444Z" fill="${G}" stroke="${I}" stroke-width="5"/>
<g clip-path="url(#tc)">${zig(462, T)}${zig(486, B)}${zig(536, T)}${zig(562, '#fff')}${zig(586, B)}
${range(11)
  .map(i => {
    const x = -190 + i * 38,
      y = 508 + (i % 2 ? 9 : -2);
    return `<circle class="bulb b${i % 4}" cx="${x}" cy="${y}" r="8" fill="${BULBS[i % 4]}" stroke="${I}" stroke-width="2.5"/>`;
  })
  .join('')}</g>
<g transform="translate(-22 534)"><path d="M-30-14C-54-24-60-44-54-58M-46-30l-20-4M30-14C54-24 60-44 54-58M46-30l20-4" fill="none" stroke="${I}" stroke-width="12" stroke-linecap="round"/><path d="M-30-14C-54-24-60-44-54-58M-46-30l-20-4M30-14C54-24 60-44 54-58M46-30l20-4" fill="none" stroke="${B}" stroke-width="6" stroke-linecap="round"/>
<path d="M-28-12-54-20-36 4ZM28-12 54-20 36 4Z" fill="#8A5A34" stroke="${I}" stroke-width="4" stroke-linejoin="round"/><path d="M-33-8C-36 20-22 48 0 48S36 20 33-8C22-24-22-24-33-8Z" fill="#A8703F" stroke="${I}" stroke-width="4"/>
<circle cx="-13" cy="4" r="8" fill="#fff" stroke="${I}" stroke-width="3"/><circle cx="14" cy="2" r="10" fill="#fff" stroke="${I}" stroke-width="3"/><circle cx="-10" cy="6" r="3.5" fill="${I}"/><circle cx="10" cy="0" r="3.5" fill="${I}"/><circle id="nose" cy="26" r="13" fill="#FF2B1F" stroke="${I}" stroke-width="4"/><circle cx="-4" cy="21" r="4" fill="#fff" opacity=".85"/></g><g id="medals"></g>
<path d="M-56 441C-42 492 42 492 56 441" fill="none" stroke="${T}" stroke-width="13" stroke-linecap="round"/>${range(9)
  .map(i => {
    const a = (Math.PI * (i + 0.5)) / 9;
    return `<circle cx="${(-56 * Math.cos(a)).toFixed(0)}" cy="${(441 + 39 * Math.sin(a)).toFixed(0)}" r="11" fill="#fff" stroke="${I}" stroke-width="3"/>`;
  })
  .join('')}
<g transform="translate(-132 476) rotate(-14)"><path d="M-22-14H16L30 0 16 14H-22Z" fill="${B}" stroke="${I}" stroke-width="4"/><circle cx="16" r="3.5" fill="${I}"/><path d="M-14-3h18M-14 5h12" stroke="${I}" stroke-width="3"/></g></g>
<g id="head"><path d="M-76 296C-80 376-44 426 0 426 44 426 80 376 76 296 74 224 44 200 0 200-44 200-74 224-76 296Z" fill="${SK}" stroke="${I}" stroke-width="4"/>
<ellipse cx="-46" cy="346" rx="17" ry="11" fill="#D9584F" opacity=".5"/><ellipse cx="46" cy="346" rx="17" ry="11" fill="#D9584F" opacity=".5"/>
${eye(-32)}${eye(32)}<g id="brows"><path d="M-54 274c10-14 30-15 40-6M54 274c-10-14-30-15-40-6" fill="none" stroke="${H}" stroke-width="7" stroke-linecap="round"/></g>
<path d="M-3 316c-5 14-10 22-5 27 4 3 9 2 13 0" fill="none" stroke="${SKD}" stroke-width="4" stroke-linecap="round"/><circle cx="35" cy="372" r="3.4" fill="${I}"/>
<g id="mouth"><path id="lips" fill="#5A0F16" stroke="${T}" stroke-width="8" stroke-linejoin="round"/><path id="teeth" fill="#fff"/></g>
<path d="M-104 318C-124 210-62 158 8 164 92 164 122 226 104 318 98 270 84 246 50 234 12 262-46 250-72 268-92 280-98 298-104 318Z" fill="${H}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/>
<path d="M-78 244c22-42 62-54 104-48M44 206c22 8 36 22 42 40" fill="none" stroke="${HL}" stroke-width="9" stroke-linecap="round"/>
<g id="hat" transform="translate(58 146) rotate(19)"><path d="M-78 8C-66-50-14-104 58-92 96-86 124-52 126-14 102-40 82-42 72-34 78-20 80-8 78 8Z" fill="${T}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/><rect x="-92" y="-4" width="184" height="34" rx="17" fill="#fff" stroke="${I}" stroke-width="5"/><circle cx="126" cy="-6" r="19" fill="#fff" stroke="${I}" stroke-width="5"/></g>
${[-92, 92].map(x => `<g class="ear" transform="translate(${x} 352)"><g><circle r="10" fill="${T}" stroke="${I}" stroke-width="3"/><path d="M0 9 19 46H-19Z" fill="${B}" stroke="${I}" stroke-width="4" stroke-linejoin="round"/></g></g>`).join('')}</g>
</g><g id="arm"><path d="M168 502C222 566 250 556 288 508" fill="none" stroke="${I}" stroke-width="70" stroke-linecap="round" stroke-linejoin="round"/><path d="M168 502C222 566 250 556 288 508" fill="none" stroke="${G}" stroke-width="60" stroke-linecap="round" stroke-linejoin="round"/><path d="M262 486 304 530" stroke="${T}" stroke-width="14" stroke-linecap="round"/>
<g transform="translate(304 486) rotate(-14)"><path d="M-24 18C-26-6-6-24 12-26L74-32C84-32 84-20 74-18L46-13 82-10C92-8 90 4 80 4L46 3 74 10C82 13 79 23 70 21L38 17C26 34-14 40-24 18Z" fill="${SK}" stroke="${I}" stroke-width="4" stroke-linejoin="round"/><path d="M68-30h13q4 5-4 10l-9 1zM74-9h13q3 6-6 11l-8-1zM66 9l12 4q1 7-8 6l-7-2z" fill="${T}"/></g></g></g>`;

export const SET = `<svg id="set" viewBox="0 0 1200 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
<rect y="-400" width="1200" height="1200" fill="#B56A93"/>${curtain}${blocks}
<g transform="translate(850 372)"><circle r="226" fill="${B}" stroke="${I}" stroke-width="5"/><g id="rays"><circle r="208" fill="${G}"/>${range(
  16,
)
  .map(i => `<path d="M0 0 208 -20A209 209 0 0 1 208 20Z" transform="rotate(${i * 22.5})" fill="#128C8A"/>`)
  .join('')}</g></g>
${ficus}${valance}${fairy}${host}
<g id="counter"><path d="M-50 598H1250V800H-50Z" fill="#7A3A63"/><path d="M-50 590H1250V616H-50Z" fill="${B}" stroke="${I}" stroke-width="5"/></g>
<g transform="translate(850 0)"><path d="M-138 578V600C-138 628 138 628 138 600V578Z" fill="#E3B94A" stroke="${I}" stroke-width="5"/><ellipse cy="578" rx="138" ry="25" fill="${B}" stroke="${I}" stroke-width="5"/><g id="product"></g></g>
<g transform="translate(992 214) scale(.94)"><g id="burst"><polygon points="${star(118, 94, 18)}" fill="${T}" stroke="${I}" stroke-width="5"/><polygon points="${star(101, 80, 18)}" fill="none" stroke="${B}" stroke-width="4"/><text id="burst-a" text-anchor="middle" y="-36" font-size="25" class="cg" fill="#fff">Yours for</text><text id="burst-n" text-anchor="middle" y="28" font-size="72" class="fat" fill="${B}">9</text><text id="burst-b" text-anchor="middle" y="58" font-size="26" class="cg" fill="#fff">minutes</text></g></g>
<rect id="dim" x="-100" y="-400" width="1500" height="1300" fill="${I}" opacity="0"/></svg>`;

const NS = 'http://www.w3.org/2000/svg';
const node = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
/** A picture standing on the turntable, a little larger than the props so it can be recognised. */
function framed({ src, w, h }) {
  const k = Math.min(280 / w, 232 / h),
    [pw, ph] = [w * k, h * k],
    at = { x: 100 - pw / 2, y: 196 - ph, width: pw, height: ph };
  const g = node('g', { transform: 'rotate(-3 100 196)' });
  g.append(
    node('rect', { ...at, fill: '#fff', stroke: I, 'stroke-width': 10, 'stroke-linejoin': 'round' }),
    node('image', { ...at, href: src }),
  );
  return g;
}

const mouthPath = o => {
  const w = 27 - o * 5,
    h = 3 + o * 24;
  return [
    `M${-w} 367C${-w * 0.5} ${373 - o * 4} ${w * 0.5} ${373 - o * 4} ${w} 367 ${w * 0.62} ${382 + h} ${-w * 0.62} ${382 + h} ${-w} 367Z`,
    o > 0.12 ? `M${-w + 6} 371C${-w * 0.4} 373 ${w * 0.4} 373 ${w - 6} 371L${w - 10} ${377 + o * 3}H${-w + 10}Z` : 'M0 374',
  ];
};
export function makeStage(root, { still }) {
  root.innerHTML = SET;
  const $ = s => root.querySelector(s),
    g = window.gsap;
  const lips = $('#lips'),
    teeth = $('#teeth');
  const mouth = o => {
    const [a, b] = mouthPath(Math.max(0, Math.min(1, o)));
    lips.setAttribute('d', a);
    teeth.setAttribute('d', b);
  };
  mouth(0);
  g.set('#burst', { scale: 0, transformOrigin: '50% 50%' });
  g.set('.lid', { scaleY: 0, transformOrigin: '50% 0%' });
  g.set('#arm', { rotation: 4, svgOrigin: '168 502' });
  g.set('#rays', { svgOrigin: '0 0' });
  // Every task you finish adds one more thing to the jumper. It does not get better.
  const MEDALS = [
    [-150, 548, 'bow'],
    [92, 520, 'bell'],
    [-92, 566, 'bell'],
    [132, 560, 'bow'],
    [60, 566, 'pom'],
    [-172, 520, 'pom'],
    [-76, 498, 'bow'],
    [160, 520, 'pom'],
  ];
  const SHAPE = {
    pom: `<circle r="15" fill="#FF7AC6" stroke="${I}" stroke-width="3.5"/><path d="M-8-4h16M-6 5h12" stroke="#fff" stroke-width="3"/>`,
    bell: `<path d="M-14 10C-14-16 14-16 14 10L18 14H-18Z" fill="#FFD447" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/><circle cy="17" r="5" fill="${I}"/>`,
    bow: `<path d="M0 0-22-13V13ZM0 0 22-13V13Z" fill="#5CC8FF" stroke="${I}" stroke-width="3.5" stroke-linejoin="round"/><circle r="6" fill="${T}" stroke="${I}" stroke-width="3"/>`,
  };
  let worn = 0;
  let spin = null,
    sway = null;
  if (!still) {
    g.to('#head', { rotation: 2.2, svgOrigin: '0 430', duration: 2.1, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    g.to('.ear > g', { rotation: 9, svgOrigin: '0 -8', duration: 0.9, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    const blink = () => {
      g.to('.lid', { scaleY: 1, duration: 0.07, yoyo: true, repeat: 1 });
      setTimeout(blink, 2200 + Math.random() * 3200);
    };
    setTimeout(blink, 1500);
    spin = g.to('#rays', { rotation: 360, duration: 90, repeat: -1, ease: 'none' });
  }
  const crop = () => {
    const w = Math.min(1200, Math.max(980, (760 * root.clientWidth) / root.clientHeight));
    $('#set').setAttribute('viewBox', `${612 - w / 2} 0 ${w} 760`);
  }; // keep her and the product in shot at any shape
  crop();
  new ResizeObserver(crop).observe(root);
  return {
    jumper(n) {
      const next = Math.min(MEDALS.length, n),
        fresh = next > worn && worn + 1 >= next;
      worn = next;
      $('#medals').innerHTML = MEDALS.slice(0, next)
        .map(([x, y, k]) => `<g transform="translate(${x} ${y})"><g class="medal">${SHAPE[k]}</g></g>`)
        .join('');
      if (fresh && !still) g.from('.medal:last-child', { scale: 0, duration: 0.6, ease: 'back.out(3)' });
    },
    mouth,
    // Something the viewer held up goes on the turntable as it is.
    product(name, picture) {
      const el = $('#product');
      sway?.kill();
      el.innerHTML = name
        ? `<g id="prop"><g transform="translate(-128 326) scale(1.28)">${picture ? '' : PROPS[name] || PROPS.box}</g></g>`
        : '';
      if (name && picture) $('#prop > g').append(framed(picture));
      if (!name || still) return;
      g.from('#prop', { y: -420, duration: 0.75, ease: 'bounce.out' });
      sway = g.to('#prop', {
        scaleX: 0.82,
        skewY: 2,
        svgOrigin: '0 578',
        duration: 1.5,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
        delay: 0.8,
      });
    },
    price(n) {
      if (n == null) {
        g.to('#burst', { scale: 0, duration: still ? 0 : 0.2 });
        return;
      }
      $('#burst-n').textContent = n;
      $('#burst-b').textContent = n === 1 ? 'minute' : 'minutes';
      g.to('#burst', { scale: 1, rotation: -8, duration: still ? 0 : 0.7, ease: 'elastic.out(1,.5)' });
    },
    gesture(up) {
      g.to('#arm', { rotation: up ? -22 : 4, svgOrigin: '168 502', duration: still ? 0 : 0.5, ease: 'back.out(1.8)' });
      g.to('#brows', { y: up ? -7 : 0, duration: still ? 0 : 0.3 });
    },
    frenzy(on) {
      if (spin) g.to(spin, { timeScale: on ? 18 : 1, duration: 0.6 });
    },
    lights(level) {
      g.to('#dim', { opacity: level, duration: still ? 0 : 0.9 });
      root.classList.toggle('dark', level > 0);
      if (spin) spin.paused(level > 0);
      if (level > 0) sway?.pause(0);
    },
  };
}
