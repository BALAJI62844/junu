import { useEffect, useState } from 'react';
import { Account, confirm } from './extras';
import { Alert, BackHandler, Platform, ScrollView, View } from 'react-native';
import LocationAssistant from './LocationAssistant';
import { AREAS, SKILLS, TIMINGS, api, km, rating, suspendedUntil } from './store';
import { Btn, C, Card, Chips, Field, Split, Stars, Steps, T, useWide } from './ui';
import MapBox from './Map';
import { nav } from './agent';
import SeekerHome from './SeekerScreen';
import GiverScreen from './GiverScreen';

const Page = ({ children }) => <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, width: '100%', maxWidth: 1600, alignSelf: 'center' }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>{children}</ScrollView>;

function ProfileFields({ role, f, set }) {
  return <View>
    <Field label={role === 'giver' ? 'Business name' : 'Your name'} value={f.name} onChangeText={name => set({ ...f, name })} />
    <Field label="Phone" keyboardType="phone-pad" value={f.phone} onChangeText={phone => set({ ...f, phone })} />
    <LocationAssistant value={f} onSave={v => set(p => ({ ...p, ...v }))} />
    {role === 'giver'
      ? <Chips items={['Shop', 'Company', 'Organisation', 'Other']} value={f.type} onPick={type => set({ ...f, type })} />
      : <View><T>Skills</T>
        <Chips items={SKILLS} value={f.skills} onPick={s => set({ ...f, skills: f.skills.includes(s) ? f.skills.filter(x => x !== s) : [...f.skills, s] })} />
        <Field label="Work experience" multiline value={f.exp} onChangeText={exp => set({ ...f, exp })} /></View>}
  </View>;
}
const blank = { name: '', phone: '', area: '', loc: null, address: '', type: 'Shop', skills: [], exp: '', email: '', password: '', adult: '' };

export function Auth({ run }) {
  const [role, setRole] = useState(() => {
    const r = Platform.OS === 'web' ? new URLSearchParams(window.location.search).get('role') : '';
    return r === 'seeker' || r === 'giver' ? r : '';
  });
  const [mode, setMode] = useState('Create account');
  const [f, set] = useState(blank);
  const submit = () => run(async () => {
    if (mode === 'Log in') return api.logIn(f);
    if (!f.name.trim() || !f.email.includes('@') || f.password.length < 8 || f.phone.length < 10 || !f.loc || !f.adult)
      return Alert.alert('Check your details', 'Name, email, 10-digit phone, 8+ character password, area and the 18+ box are needed.');
    const { session } = await api.signUp(f, role);
    if (!session) Alert.alert('Check your email', 'Confirm your address, then log in.');
  });
  if (!role) return <Page><Split left={<View>
    <T h style={{ fontSize: 34, marginVertical: 30 }}>JUNU: work near you, today or long term</T>
    <Btn sun title="I need work" onPress={() => setRole('seeker')} />
    <Btn title="I need workers" onPress={() => setRole('giver')} />
  </View>} right={<Card><T h>How it works</T><T>1. Create your account and set your location.</T><T>2. Post a job, or accept one near you.</T><T>3. Hire, finish the work and rate it.</T></Card>} /></Page>;
  return <Page>
    <Btn ghost small title="Back" onPress={() => setRole('')} />
    <Chips items={['Create account', 'Log in']} value={mode} onPick={setMode} />
    {mode === 'Create account' && <ProfileFields role={role} f={f} set={set} />}
    <Field label="Email" autoCapitalize="none" keyboardType="email-address" value={f.email} onChangeText={email => set({ ...f, email })} />
    <Field label="Password" secureTextEntry value={f.password} onChangeText={password => set({ ...f, password })} />
    {mode === 'Create account' && <Chips items={['I am 18+ and agree to share my details']} value={f.adult} onPick={adult => set({ ...f, adult: f.adult ? '' : adult })} />}
    <Btn title={mode} onPress={submit} />
  </Page>;
}

export function Home(props) {
  return props.db.users.find(u => u.id === props.db.uid).role === 'seeker' ? <SeekerHome {...props} /> : <GiverScreen {...props} />;
}

function GiverHome({ db, run }) {
  const me = db.users.find(u => u.id === db.uid);
  const tabs = me.role === 'seeker' ? ['Jobs', 'My work', 'Profile'] : ['Post', 'My jobs', 'Profile'];
  const [trail, setTrail] = useState([tabs[0]]);
  const tab = trail[trail.length - 1];
  const setTab = t => setTrail(x => x[x.length - 1] === t ? x : [...x, t].slice(-10));
  const back = () => setTrail(x => x.length > 1 ? x.slice(0, -1) : x);
  nav.go = setTab;
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (trail.length < 2) return false; back(); return true; });
    return () => sub.remove();
  }, [trail]);
  const [f, set] = useState(me);
  return <View style={{ flex: 1 }}>
    <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>{trail.length > 1 && <Btn small ghost title="← Back" onPress={back} />}<Chips items={tabs} value={tab} onPick={setTab} /></View>
    {tab === 'Profile' ? <Page>
      <ProfileFields role={me.role} f={f} set={set} />
      <Btn title="Save profile" onPress={() => run(async () => { await api.saveProfile(me.id, f); Alert.alert('Saved'); })} />
      <Btn ghost title="Log out" onPress={api.logOut} />
      <Account run={run} />
    </Page> : me.role === 'seeker'
      ? <Seeker db={db} run={run} me={me} tab={tab} />
      : <Giver db={db} run={run} me={me} tab={tab} posted={() => setTab('My jobs')} />}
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

function Seeker({ db, run, me, tab }) {
  const [radius, setRadius] = useState('5 km');
  const [q, setQ] = useState('');
  const [lit, setLit] = useState('');
  const wide = useWide();
  const mine = db.apps.filter(a => a.worker === me.id);
  const until = suspendedUntil(me), r = parseInt(radius, 10);
  if (tab === 'My work') return <Page>{mine.length ? mine.map(a => {
    const job = db.jobs.find(j => j.id === a.job);
    return <Job key={a.id} job={job} me={me} db={db}>
      {a.status === 'applied' && <Btn ghost small title="Withdraw" onPress={() => confirm('Withdraw this application?', () => run(() => api.withdraw(a.id)))} />}
      {a.status === 'rejected' ? <T>Not selected</T> : <Steps status={a.status} />}
      {a.status === 'hired' && <T>Call {db.users.find(u => u.id === job.owner).phone}. {db.users.find(u => u.id === job.owner).address}</T>}
    </Job>;
  }) : <T>Accept a job to see it here.</T>}</Page>;
  const list = db.jobs.filter(j => !j.filled && !mine.some(a => a.job === j.id) && (j.skill === 'Other' || me.skills.includes(j.skill))
    && km(me.loc, j.loc) <= r && `${j.title} ${j.area}`.toLowerCase().includes(q.toLowerCase()));
  list.sort((a, b) => (b.id === lit) - (a.id === lit) || km(me.loc, a.loc) - km(me.loc, b.loc));
  return <Page><Split left={<View>
    {!!until && <T color={C.bad}>Suspended until {new Date(until).toDateString()}</T>}
    <Chips items={['3 km', '5 km', '10 km', '20 km']} value={radius} onPick={setRadius} />
    <Field label="Search jobs" value={q} onChangeText={setQ} />
    {list.map(j => <Job key={j.id} job={j} me={me} db={db} lit={lit === j.id}>
      <Btn title="Accept job" disabled={!!until} onPress={() => run(() => api.apply(j.id))} />
    </Job>)}
    {!list.length && <T>No matching jobs. Widen the distance or add skills.</T>}
  </View>} right={<MapBox height={wide ? 760 : 320} center={me.loc} selected={me.loc} radius={r} onMarker={setLit}
    markers={list.map(j => ({ id: j.id, title: j.title, lat: j.loc.lat, lng: j.loc.lng })).sort((a, b) => a.id.localeCompare(b.id))} />} /></Page>;
}

function Applicant({ a, db, run }) {
  const w = db.users.find(u => u.id === a.worker);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [illegal, setIllegal] = useState('');
  const setStatus = status => run(() => api.decide(a.id, status === 'hired'));
  const finish = () => run(() => api.finish(a.id, stars, text, !!illegal));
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

function Giver({ db, run, me, tab, posted }) {
  const [f, set] = useState({ title: '', skill: 'Server', term: 'Urgent today', pay: '', desc: '' });
  const post = () => {
    if (!f.title.trim() || !f.pay.trim()) return Alert.alert('Add a title and pay');
    run(async () => { await api.postJob({ ...f, area: me.area, loc: me.loc }); posted(); });
  };
  const posts = <View>
    <MapBox center={me.loc} selected={me.loc} markers={db.apps.filter(a => a.status !== 'rejected' && db.jobs.some(j => j.id === a.job && j.owner === me.id))
      .map(a => { const w = db.users.find(u => u.id === a.worker); return { id: a.id, title: `${w.name} (${a.status})`, lat: w.loc.lat, lng: w.loc.lng }; })
      .sort((a, b) => a.id.localeCompare(b.id))} />
    <T mute>Dark pin: your location. Yellow pins: applicants.</T>{!db.jobs.some(j => j.owner === me.id) && <T>No jobs posted yet.</T>}{db.jobs.filter(j => j.owner === me.id).map(j =>
    <Job key={j.id} job={j} me={me} db={db}>
      {j.filled ? <T mute>Closed to new workers</T>
        : <Btn small ghost title="Close job" onPress={() => confirm('Close this job?', () => run(() => api.closeJob(j.id)))} />}
      {!j.filled && !db.apps.some(a => a.job === j.id) && <T mute>Waiting for workers to accept.</T>}
      {db.apps.filter(a => a.job === j.id).map(a => <Applicant key={a.id} a={a} db={db} run={run} />)}
    </Job>)}</View>;
  if (tab === 'My jobs') return <Page>{posts}</Page>;
  const form = <View>
    <Field label="Job title" value={f.title} onChangeText={title => set({ ...f, title })} />
    <Chips items={SKILLS} value={f.skill} onPick={skill => set({ ...f, skill })} />
    <Chips items={['Urgent today', 'Long term']} value={f.term} onPick={term => set({ ...f, term })} />
    <T>Timing (optional)</T><Chips items={TIMINGS} value={f.timing} onPick={timing => set({ ...f, timing: f.timing === timing ? null : timing })} />
    <Field label="Pay" placeholder="₹600 per day" value={f.pay} onChangeText={pay => set({ ...f, pay })} />
    <Field label="Details" multiline value={f.desc} onChangeText={desc => set({ ...f, desc })} />
    <Btn sun title="Post job" onPress={post} />
  </View>;
  return <Page><Split left={form} right={posts} /></Page>;
}
