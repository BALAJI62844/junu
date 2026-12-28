// Our own help agent: no API. To teach it something new, add a topic to TOPICS.
export const nav = { go: null };

const SAME = { work: 'job', vacancy: 'job', velai: 'job', vela: 'job', salary: 'pay', money: 'pay', wage: 'pay', payment: 'pay', paid: 'pay', address: 'location', map: 'location', place: 'location', gps: 'location', stars: 'rate', rating: 'rate', review: 'rate', recruit: 'hire', selected: 'hire', candidate: 'applicant', worker: 'applicant', blocked: 'suspend', banned: 'suspend', suspended: 'suspend', call: 'phone', contact: 'phone', number: 'phone', harassment: 'harass', threaten: 'threat', threatened: 'threat', applied: 'status', application: 'status', forgot: 'password', notify: 'alert', notification: 'alert' };
const norm = w => SAME[w] || SAME[w.replace(/(ing|s)$/, '')] || w.replace(/(ing|s)$/, '');
const close = (a, b) => {
  if (a === b) return true;
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
};

const TOPICS = [
  { keys: 'danger unsafe harass attack threat hurt emergency abuse scared afraid', answer: () => ({ text: 'If you are in danger, leave if you can and call 112 now. Tell someone you trust where you are.' }) },
  { keys: 'location pin change set area landmark', answer: () => ({ text: 'Open Profile, tap Change location, search a landmark, check the pin, confirm, then press Save profile.', tab: 'Profile' }) },
  { keys: 'post create new add job hire need', role: 'giver', answer: () => ({ text: 'Open Post, add a title, skill, duration, pay and details, then tap Post job. It uses your saved location.', tab: 'Post' }) },
  { keys: 'find search nearby near job get show available', role: 'seeker', answer: c => {
    const n = c.db.jobs.filter(j => !j.filled && !c.db.apps.some(a => a.job === j.id && a.worker === c.me.id) && (j.skill === 'Other' || c.me.skills.includes(j.skill)) && c.km(c.me.loc, j.loc) <= 10).length;
    return { text: `${n} open job(s) match your skills within 10 km.${n ? '' : ' Check your skills and location in Profile.'}`, tab: 'Jobs' };
  } },
  { keys: 'status accept hire my job', role: 'seeker', answer: c => {
    const mine = c.db.apps.filter(a => a.worker === c.me.id), count = s => mine.filter(a => a.status === s).length;
    return { text: `Waiting: ${count('applied')}, hired: ${count('hired')}, completed: ${count('done')}, not selected: ${count('rejected')}.`, tab: 'My work' };
  } },
  { keys: 'applicant who accept hire decline status my', role: 'giver', answer: c => {
    const ids = c.db.jobs.filter(j => j.owner === c.me.id).map(j => j.id);
    const n = c.db.apps.filter(a => ids.includes(a.job) && a.status === 'applied').length;
    return { text: `${n} applicant(s) are waiting. In My jobs, check their reviews, then tap Hire or Decline.`, tab: 'My jobs' };
  } },
  { keys: 'rate complete finish done', answer: c => c.me.role === 'giver'
    ? { text: 'After hiring, open My jobs, tap the stars, write a review and press Mark done and paid.', tab: 'My jobs' }
    : { text: 'The job giver rates you after the work. Workers cannot rate job givers yet.' } },
  { keys: 'suspend strike illegal ban', answer: c => {
    const until = c.me.role === 'seeker' && c.suspendedUntil(c.me);
    return { text: (until ? `Your account is suspended until ${new Date(until).toDateString()}. ` : '') + 'Two bad ratings or illegal activity reports within a year suspend a worker for one year.' };
  } },
  { keys: 'phone number', answer: () => ({ text: 'Phone numbers appear only after hiring: workers see it in My work, job givers in My jobs.' }) },
  { keys: 'pay cheat fraud', answer: () => ({ text: 'The app does not handle money. Agree pay before starting and pay directly, for example by UPI. Report problems in Profile.' }) },
  { keys: 'skill experience profile edit name update', answer: () => ({ text: 'Open Profile, change your details, then press Save profile.', tab: 'Profile' }) },
  { keys: 'password login reset logout', answer: () => ({ text: 'Log out is at the bottom of Profile. Password reset is not available yet.', tab: 'Profile' }) },
  { keys: 'alert chat delete remove close withdraw cancel report complaint account', answer: () => ({ text: 'To report a problem or delete your account, open Profile. Alerts while the app is closed and in-app chat are not available yet. You can close a job in My jobs or withdraw an application in My work.' }) },
  { keys: 'hi hello hey vanakkam thank', answer: c => ({ text: `Hello ${c.me.name}. Ask me about jobs, location, hiring, ratings or your account.` }) },
];

export function answer(question, ctx) {
  const words = question.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(norm);
  const usable = TOPICS.map(t => ({ ...t, list: t.keys.split(' ').map(norm) }));
  const hits = t => t.list.filter(k => words.some(w => close(w, k)));
  if (hits(usable[0]).length) return usable[0].answer(ctx);
  let best, top = 0;
  for (const t of usable) {
    // Rare words count for more than words shared by many topics
    const score = hits(t).reduce((s, k) => s + 1 / usable.filter(u => u.list.includes(k)).length, 0) * (t.role && t.role !== ctx.me.role ? 0.6 : 1);
    if (score > top) { best = t; top = score; }
  }
  if (!best) return { text: 'I do not know that yet. Try asking about jobs, location, hiring, ratings, payment or your account.' };
  if (best.role && best.role !== ctx.me.role) return { text: `That needs a job ${best.role === 'giver' ? 'giver' : 'seeker'} account. You are logged in as a job ${ctx.me.role}.` };
  return best.answer(ctx);
}
