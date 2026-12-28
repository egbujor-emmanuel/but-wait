// The open channel: one show a night that anyone can watch in the morning, on a task half the country is avoiding that week.
// They are nobody's private business, so the whole night's work can be shown, including what she got wrong at first.
export const OPEN = [
  'write the thank-you messages for the presents',
  'take the decorations down',
  'work out what to do with the leftover turkey',
  'return the jumper that does not fit',
  'cancel the free trial before it charges me',
  'clear out the kitchen drawer nobody can shut',
  'reply to the message that starts "no rush"',
  'throw away the box of cables',
  'back up the photos on my phone',
  'write down everything I spent this month',
  'unsubscribe from the emails I never open',
  'descale the kettle',
  'book the eye test',
  'finish the book I told everyone I was reading',
  'find out what the freezer bags contain',
  'fix the drawer handle that comes off in my hand',
  'change the password I use for everything',
  'write the first line of the difficult email',
  'sort the socks with no partner',
  'plan one proper weekend off',
];
export const openTask = (episodes = []) => {
  const aired = episodes.map(e => e.task);
  return OPEN.find(t => !aired.includes(t)) || OPEN[episodes.length % OPEN.length];
};
