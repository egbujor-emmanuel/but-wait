// What is going on right now. Everything that changes while the page is open is in here, so there is one place to look for it.
export const live = {
  turn: 0, // goes up when something new starts, so whatever was still talking stops
  offer: null, // the show on air: { id, show, voices, round, first, filled }
  clock: null, // the two-minute timer
  clicked: false, // browsers keep a page silent until the first click, so she waits for one and says so
  held: null, // a paper she has read, waiting for the viewer to say what the job is
  list: [], // every task on the line-up
  mine: {}, // the viewer's own name, typed once and offered in the next gift until the page closes
  up: null, // whether her Sprite answers. null: not known yet
  shift: [1, 0], // when she gets up, in hours and minutes UTC. Her own log puts it right, whatever timezone her owner is in
};
