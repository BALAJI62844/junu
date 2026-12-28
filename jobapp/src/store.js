// All data rules live here. Replace these with backend calls later.
import { supabase } from './supabase';
export const AREAS = {
  Velachery: { lat: 12.9815, lng: 80.218 }, Guindy: { lat: 13.0067, lng: 80.2206 },
  Adyar: { lat: 13.0012, lng: 80.2565 }, 'T. Nagar': { lat: 13.0418, lng: 80.2341 },
  'Anna Nagar': { lat: 13.085, lng: 80.2101 }, Tambaram: { lat: 12.9249, lng: 80.1 },
};
export const TIMINGS = ['9am–5pm', '11am–7pm', '6pm–10pm'];
export const SKILLS = ['Server', 'Cook', 'Shop helper', 'Cashier', 'Delivery', 'Cleaner', 'Electrician', 'Tutor', 'Data entry', 'Other'];
const YEAR = 365 * 864e5;
export const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 108);
export const suspendedUntil = u => {
  const d = (u.reviews || []).filter(r => r.strike).map(r => r.at).sort((a, b) => a - b);
  let end = 0;
  for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] < YEAR) end = d[i] + YEAR;
  return end > Date.now() ? end : 0;
};
export const rating = u => u.reviews?.length
  ? `★ ${(u.reviews.reduce((s, r) => s + r.stars, 0) / u.reviews.length).toFixed(1)} (${u.reviews.length})` : 'New worker';
const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
export async function load(uid) {
  const [s, e, c, j, apps, r] = await Promise.all(['seekers', 'employers', 'contacts', 'jobs', 'applications', 'reviews'].map(t => ok(supabase.from(t).select('*'))));
  const p = [...s.map(x => ({ ...x, role: 'seeker' })), ...e.map(x => ({ ...x, role: 'giver' }))];
  const loc = x => ({ lat: x.lat, lng: x.lng });
  return {
    uid, apps,
    users: p.map(u => ({ ...u, loc: loc(u), phone: c.find(x => x.id === u.id)?.phone, address: c.find(x => x.id === u.id)?.address,
      reviews: r.filter(x => x.worker === u.id).map(x => ({ stars: x.stars, text: x.body, strike: x.strike, at: Date.parse(x.created_at) })) })),
    jobs: j.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(x => ({ ...x, desc: x.description, loc: loc(x) })),
  };
}
const fields = f => ({ name: f.name, area: f.area, lat: f.loc.lat, lng: f.loc.lng, type: f.type, skills: f.skills, exp: f.exp });
export const api = {
  signUp: (f, role) => ok(supabase.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { ...fields(f), role, phone: f.phone, address: f.address } } })),
  logIn: async (f, role) => {
    const { user } = await ok(supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password }));
    const found = await ok(supabase.from(role === 'seeker' ? 'seekers' : 'employers').select('id').eq('id', user.id));
    if (!found.length) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error(`This email is not a ${role === 'seeker' ? 'Need work' : 'Need workers'} account. Use the other button, or register with a different email.`);
    }
  },
  logOut: () => supabase.auth.signOut(),
  saveProfile: async (id, f) => {
    const { type, skills, exp, ...common } = fields(f);
    await ok(f.role === 'seeker'
      ? supabase.from('seekers').update({ ...common, skills, exp }).eq('id', id)
      : supabase.from('employers').update({ ...common, type }).eq('id', id));
    await ok(supabase.from('contacts').update({ phone: f.phone, address: f.address }).eq('id', id));
  },
  postJob: j => ok(supabase.from('jobs').insert({ title: j.title, skill: j.skill, term: j.term, pay: j.pay, timing: j.timing, description: j.desc, area: j.area, lat: j.loc.lat, lng: j.loc.lng })),
  withdraw: id => ok(supabase.from('applications').delete().eq('id', id)),
  closeJob: job_id => ok(supabase.rpc('close_job', { job_id })),
  report: message => ok(supabase.from('complaints').insert({ message })),
  deleteAccount: async () => { await ok(supabase.rpc('delete_account')); await supabase.auth.signOut({ scope: 'local' }); },
  apply: job => ok(supabase.from('applications').insert({ job })),
  decide: (app, hire) => ok(supabase.rpc('decide', { app, hire })),
  finish: (app, stars, body, illegal) => ok(supabase.rpc('finish_job', { app, stars, body, illegal })),
};
