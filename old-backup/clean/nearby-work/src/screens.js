import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import * as Location from 'expo-location';
import { AREAS, SKILLS, hash, km, rating, suspendedUntil, uid } from './store';
import { Btn, C, Card, Chips, Field, Radar, Stars, Steps, T } from './ui';

const Page = ({ children }) => <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>{children}</ScrollView>;

function ProfileFields({ role, f, set }) {
  const gps = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location not allowed', 'Choose an area instead.');
      const { coords } = await Location.getCurrentPositionAsync({});
      set({ ...f, area: 'My location', loc: { lat: coords.latitude, lng: coords.longitude } });
    } catch { Alert.alert('Could not get location', 'Choose an area instead.'); }
  };
  return <View>
    <Field label={role === 'giver' ? 'Business name' : 'Your name'} value={f.name} onChangeText={name => set({ ...f, name })} />
    <Field label="Phone" keyboardType="phone-pad" value={f.phone} onChangeText={phone => set({ ...f, phone })} />
    <T>Area: {f.area || 'not chosen'}</T>
    <Chips items={Object.keys(AREAS)} value={f.area} onPick={area => set({ ...f, area, loc: AREAS[area] })} />
    <Btn ghost small title="📍 Use my GPS location" onPress={gps} />
    {role === 'giver'
      ? <Chips items={['Shop', 'Company', 'Organisation', 'Other']} value={f.type} onPick={type => set({ ...f, type })} />
      : <View><T>Skills</T>
        <Chips items={SKILLS} value={f.skills} onPick={s => set({ ...f, skills: f.skills.includes(s) ? f.skills.filter(x => x !== s) : [...f.skills, s] })} />
        <Field label="Work experience" multiline value={f.exp} onChangeText={exp => set({ ...f, exp })} /></View>}
  </View>;
}
const blank = { name: '', phone: '', area: '', loc: null, type: 'Shop', skills: [], exp: '', email: '', password: '', adult: '' };

export function Auth({ db, update }) {
  const [role, setRole] = useState('');
  const [mode, setMode] = useState('Create account');
  const [f, set] = useState(blank);
  const submit = async () => {
    const email = f.email.trim().toLowerCase(), pass = await hash(f.password);
    const found = db.users.find(u => u.role === role && u.email === email);
    if (mode === 'Log in') return found?.pass === pass ? update(d => { d.uid = found.id; }) : Alert.alert('Email or password does not match');
    if (found) return Alert.alert('This email already has an account');
    if (!f.name.trim() || !email.includes('@') || f.password.length < 8 || f.phone.length < 10 || !f.loc || !f.adult)
      return Alert.alert('Check your details', 'Name, email, 10-digit phone, 8+ character password, area and the 18+ box are needed.');
    const { password, adult, ...profile } = f;
    const user = { ...profile, id: uid(), role, email, pass, reviews: [] };
    update(d => { d.users.push(user); d.uid = user.id; });
  };
  if (!role) return <Page>
    <T h style={{ fontSize: 34, marginVertical: 30 }}>Work near you, today or long term</T>
    <Btn sun title="I need work" onPress={() => setRole('seeker')} />
    <Btn title="I need workers" onPress={() => setRole('giver')} />
  </Page>;
  return <Page>
    <Btn ghost small title="Back" onPress={() => setRole('')} />
    <Chips items={['Create account', 'Log in']} value={mode} onPick={setMode} />
    {mode === 'Create account' && <ProfileFields role={role} f={f} set={set} />}
    <Field label="Email" autoCapitalize="none" keyboardType="email-address" value={f.email} onChangeText={email => set({ ...f, email })} />
    <Field label="Password" secureTextEntry value={f.password} onChangeText={password => set({ ...f, password })} />
    {mode === 'Create account' && <Chips items={['I am 18+ and agree to share my details']} value={f.adult} onPick={adult => set({ ...f, adult: f.adult ? '' : adult })} />}
    <Btn title={mode} onPress={submit} />
    <T mute>Your account is saved on this phone only.</T>
  </Page>;
}

export function Home({ db, update }) {
  const me = db.users.find(u => u.id === db.uid);
  const tabs = me.role === 'seeker' ? ['Jobs', 'My work', 'Profile'] : ['Post', 'My jobs', 'Profile'];
  const [tab, setTab] = useState(tabs[0]);
  const [f, set] = useState(me);
  return <View style={{ flex: 1 }}>
    <View style={{ paddingHorizontal: 16 }}><Chips items={tabs} value={tab} onPick={setTab} /></View>
    {tab === 'Profile' ? <Page>
      <ProfileFields role={me.role} f={f} set={set} />
      <Btn title="Save profile" onPress={() => { update(d => Object.assign(d.users.find(u => u.id === me.id), f)); Alert.alert('Saved'); }} />
      <Btn ghost title="Log out" onPress={() => update(d => { d.uid = ''; })} />
    </Page> : me.role === 'seeker'
      ? <Seeker db={db} update={update} me={me} tab={tab} />
      : <Giver db={db} update={update} me={me} tab={tab} posted={() => setTab('My jobs')} />}
  </View>;
}

function Job({ job, me, db, children, lit }) {
  return <Card lit={lit}>
    <T h>{job.title}</T>
    <T>{db.users.find(u => u.id === job.owner)?.name}, {job.area} · {km(me.loc, job.loc).toFixed(1)} km</T>
    <T color={job.term === 'Urgent today' ? C.bad : C.ok}>{job.pay} · {job.term}</T>
    <T mute>{job.desc}</T>{children}
  </Card>;
}

function Seeker({ db, update, me, tab }) {
  const [radius, setRadius] = useState('5 km');
  const [q, setQ] = useState('');
  const [lit, setLit] = useState('');
  const mine = db.apps.filter(a => a.worker === me.id);
  const until = suspendedUntil(me), r = parseInt(radius, 10);
  if (tab === 'My work') return <Page>{mine.length ? mine.map(a => {
    const job = db.jobs.find(j => j.id === a.job);
    return <Job key={a.id} job={job} me={me} db={db}>
      {a.status === 'rejected' ? <T>Not selected</T> : <Steps status={a.status} />}
      {a.status === 'hired' && <T>Call {db.users.find(u => u.id === job.owner).phone}</T>}
    </Job>;
  }) : <T>Accept a job to see it here.</T>}</Page>;
  const list = db.jobs.filter(j => !j.filled && !mine.some(a => a.job === j.id) && (j.skill === 'Other' || me.skills.includes(j.skill))
    && km(me.loc, j.loc) <= r && `${j.title} ${j.area}`.toLowerCase().includes(q.toLowerCase()));
  list.sort((a, b) => (b.id === lit) - (a.id === lit) || km(me.loc, a.loc) - km(me.loc, b.loc));
  return <Page>
    {!!until && <T color={C.bad}>Suspended until {new Date(until).toDateString()}</T>}
    <Chips items={['3 km', '5 km', '10 km', '20 km']} value={radius} onPick={setRadius} />
    <Radar me={me} jobs={list} radius={r} onPick={setLit} />
    <Field label="Search jobs" value={q} onChangeText={setQ} />
    {list.map(j => <Job key={j.id} job={j} me={me} db={db} lit={lit === j.id}>
      <Btn title="Accept job" disabled={!!until} onPress={() => update(d => { d.apps.push({ id: uid(), job: j.id, worker: me.id, status: 'applied' }); })} />
    </Job>)}
    {!list.length && <T>No matching jobs. Widen the distance or add skills.</T>}
  </Page>;
}

function Applicant({ a, db, update }) {
  const w = db.users.find(u => u.id === a.worker);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [illegal, setIllegal] = useState('');
  const setStatus = status => update(d => {
    const x = d.apps.find(y => y.id === a.id); x.status = status;
    if (status === 'hired') d.jobs.find(j => j.id === a.job).filled = true;
  });
  const finish = () => update(d => {
    d.apps.find(y => y.id === a.id).status = 'done';
    d.users.find(u => u.id === w.id).reviews.push({ stars, text, at: Date.now(), strike: stars <= 2 || !!illegal });
  });
  return <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 10, paddingTop: 8 }}>
    <T h>{w.name}</T><T>{rating(w)}</T><T mute>{w.skills.join(', ')}. {w.exp}</T>
    {w.reviews.map((x, i) => <T key={i} mute>{'★'.repeat(x.stars)} {x.text}</T>)}
    <Steps status={a.status} />
    {a.status === 'applied' && <View>
      <Btn sun title="Hire" disabled={!!suspendedUntil(w) || db.jobs.find(j => j.id === a.job).filled} onPress={() => setStatus('hired')} />
      <Btn ghost title="Decline" onPress={() => setStatus('rejected')} /></View>}
    {a.status === 'hired' && <View><T>Call {w.phone}</T>
      <Stars value={stars} onPick={setStars} />
      <Field label="Review" value={text} onChangeText={setText} />
      <Chips items={['Report illegal activity']} value={illegal} onPick={v => setIllegal(illegal ? '' : v)} />
      <Btn title="Mark done and paid" disabled={!stars} onPress={finish} /></View>}
  </View>;
}

function Giver({ db, update, me, tab, posted }) {
  const [f, set] = useState({ title: '', skill: 'Server', term: 'Urgent today', pay: '', desc: '' });
  const nearby = db.users.filter(u => u.role === 'seeker' && !suspendedUntil(u) && (f.skill === 'Other' || u.skills.includes(f.skill)) && km(u.loc, me.loc) <= 10);
  const post = () => {
    if (!f.title.trim() || !f.pay.trim()) return Alert.alert('Add a title and pay');
    const job = { ...f, id: uid(), owner: me.id, area: me.area, loc: me.loc };
    update(d => { d.jobs.unshift(job); });
    posted();
  };
  if (tab === 'My jobs') return <Page>{!db.jobs.some(j => j.owner === me.id) && <T>No jobs posted yet.</T>}{db.jobs.filter(j => j.owner === me.id).map(j =>
    <Job key={j.id} job={j} me={me} db={db}>
      {!db.apps.some(a => a.job === j.id) && <T mute>Waiting for workers to accept.</T>}
      {db.apps.filter(a => a.job === j.id).map(a => <Applicant key={a.id} a={a} db={db} update={update} />)}
    </Job>)}</Page>;
  return <Page>
    <Field label="Job title" value={f.title} onChangeText={title => set({ ...f, title })} />
    <Chips items={SKILLS} value={f.skill} onPick={skill => set({ ...f, skill })} />
    <T color={C.ok}>{nearby.length} worker(s) within 10 km match</T>
    <Chips items={['Urgent today', 'Long term']} value={f.term} onPick={term => set({ ...f, term })} />
    <Field label="Pay" placeholder="₹600 per day" value={f.pay} onChangeText={pay => set({ ...f, pay })} />
    <Field label="Details" multiline value={f.desc} onChangeText={desc => set({ ...f, desc })} />
    <Btn sun title="Post job" onPress={post} />
  </Page>;
}
