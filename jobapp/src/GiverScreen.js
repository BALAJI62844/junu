import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, Text, View } from 'react-native';
import * as Location from 'expo-location';
import MapBox from './Map';
import { nav } from './agent';
import { Account, confirm } from './extras';
import { Drop, Slider } from './SeekerScreen';
import { api, km, rating, suspendedUntil, SKILLS, TIMINGS } from './store';
import { Btn, C, Card, Chips, Field, Stars, Steps, T } from './ui';

function Place({ at, onChange }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const choose = (loc, area) => { onChange({ loc, area }); setList([]); setNote(''); setOpen(true); };
  const find = async () => {
    setOpen(true);
    if (!q.trim()) return;
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${at.loc.lat}&lon=${at.loc.lng}&limit=10`);
      const found = (await r.json()).features.filter(f => f.properties.countrycode === 'IN').slice(0, 3);
      setList(found); setNote(found.length ? 'Which one?' : 'No match. Try a nearby landmark.');
    } catch { setNote('Search failed. Try again.'); }
  };
  const current = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setNote('Location permission is off.');
      const { coords } = await Location.getCurrentPositionAsync({});
      choose({ lat: coords.latitude, lng: coords.longitude }, 'Current location');
    } catch { setNote('Could not get your location.'); }
  };
  return <Card>
    <T h>Location</T>
    <Field label="Enter location" placeholder="🔍 Landmark, shop or street" value={q} onChangeText={setQ} onFocus={() => setOpen(true)} onSubmitEditing={find} />
    <Btn small title="Find" onPress={find} />
    <Btn small ghost title="Current location" onPress={current} />
    {list.map((f, i) => {
      const p = f.properties, label = [p.name, p.street, p.district, p.city].filter(Boolean).join(', ');
      return <Btn key={i} small ghost title={label} onPress={() => choose({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }, label)} />;
    })}
    {!!note && <T mute>{note}</T>}
    <T color={C.ok}>✓ Job location: {at.area}</T>
    {open && <Drop><MapBox center={at.loc} selected={at.loc} onPick={loc => onChange({ loc, area: 'Pinned location' })} /></Drop>}
  </Card>;
}

function Applicant({ a, job, db, run }) {
  const w = db.users.find(u => u.id === a.worker);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [illegal, setIllegal] = useState(false);
  return <Card lit={a.status === 'applied'}>
    <T h>{w.name}</T>
    <T>{job.title} · {rating(w)} · {km(w.loc, job.loc).toFixed(1)} km away</T>
    <T mute>{w.skills.join(', ')}. {w.exp}</T>
    {w.reviews.map((r, i) => <T key={i} mute>{'★'.repeat(r.stars)} {r.text}</T>)}
    {a.status === 'rejected' ? <T>Declined</T> : <Steps status={a.status} />}
    {a.status === 'applied' && <View>
      <Btn sun title="Hire" disabled={job.filled || !!suspendedUntil(w)} onPress={() => run(() => api.decide(a.id, true))} />
      <Btn ghost title="Decline" onPress={() => run(() => api.decide(a.id, false))} /></View>}
    {a.status === 'hired' && <View><T>Call {w.phone}</T>
      <Stars value={stars} onPick={setStars} />
      <Field label="Review" value={text} onChangeText={setText} />
      <Chips items={['Report illegal activity']} value={illegal ? 'Report illegal activity' : ''} onPick={() => setIllegal(!illegal)} />
      <Btn title="Mark done and paid" disabled={!stars} onPress={() => run(() => api.finish(a.id, stars, text, illegal))} /></View>}
  </Card>;
}

const blank = { title: '', skill: 'Server', term: 'Urgent today', timing: null, pay: 500, per: 'per day', desc: '' };

export default function GiverScreen({ db, run }) {
  const me = db.users.find(u => u.id === db.uid);
  const [tab, setTab] = useState('Post');
  nav.go = setTab;
  const [f, set] = useState(blank);
  const [at, setAt] = useState({ loc: me.loc, area: me.area });
  const [p, setP] = useState(me);
  const jobs = db.jobs.filter(j => j.owner === me.id);
  const apps = db.apps.filter(a => jobs.some(j => j.id === a.job));
  const waiting = apps.filter(a => a.status === 'applied').length;
  const swing = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (waiting) Animated.sequence([1, -1, 1, -1, 0].map(toValue => Animated.timing(swing, { toValue, duration: 120, useNativeDriver: true }))).start();
  }, [waiting]);
  const put = k => v => set(x => ({ ...x, [k]: v }));

  const post = () => {
    if (!f.title.trim()) return Alert.alert('Almost there', 'Please enter the job title.');
    run(async () => {
      await api.postJob({ ...f, pay: `₹${f.pay} ${f.per}`, loc: at.loc, area: at.area });
      set(blank); setTab('My jobs');
    });
  };
  const pill = (id, label) => <Btn small sun={tab === id} ghost={tab !== id} title={`  ${label}  `} onPress={() => setTab(id)} />;

  return <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90, width: '100%', maxWidth: 760, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, borderBottomLeftRadius: 0, backgroundColor: C.sun, alignItems: 'center', justifyContent: 'center' }}><T h>J</T></View>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {pill('Post', 'Post')}{pill('My jobs', 'Posted jobs')}{pill('Accepted', 'Acceptance of job')}</View>
      <Pressable accessibilityLabel="Notifications" onPress={() => setTab('Accepted')}>
        <Animated.Text style={{ fontSize: 26, transform: [{ rotate: swing.interpolate({ inputRange: [-1, 1], outputRange: ['-20deg', '20deg'] }) }] }}>🔔</Animated.Text>
        {!!waiting && <Text style={{ position: 'absolute', right: -6, top: -4, backgroundColor: C.bad, color: '#fff', borderRadius: 9, paddingHorizontal: 6 }}>{waiting}</Text>}
      </Pressable>
      <Pressable accessibilityLabel="Profile" onPress={() => { setP(me); setTab('Profile'); }}><Text style={{ fontSize: 28 }}>👤</Text></Pressable>
    </View>

    {tab === 'Post' && <Drop>
      <Card>
        <Field label="Job title" placeholder="Enter your job need" value={f.title} onChangeText={put('title')} />
        <Chips items={SKILLS} value={f.skill} onPick={put('skill')} />
        <T h>Type of job</T>
        <Chips items={['Urgent today', 'Long term']} value={f.term} onPick={put('term')} />
        <T h>Timing (optional)</T>
        <Chips items={TIMINGS} value={f.timing} onPick={t => put('timing')(f.timing === t ? null : t)} />
        <T h>Pay scale: ₹{f.pay} {f.per}</T>
        <Slider value={f.pay} min={100} max={10000} onChange={v => put('pay')(Math.round(v / 100) * 100)} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T mute>100</T><T mute>10,000</T></View>
        <Chips items={['per day', 'per month']} value={f.per} onPick={put('per')} />
        <Field label="Details" multiline numberOfLines={4} value={f.desc} onChangeText={put('desc')} />
      </Card>
      <Place at={at} onChange={setAt} />
      <Btn sun title="Post job" onPress={post} />
    </Drop>}

    {tab === 'My jobs' && <Drop>
      {jobs.map(j => <Card key={j.id}>
        <T h>{j.title}</T>
        <T>{j.area}</T>
        <T color={C.ok}>{j.pay} · {j.term}{j.timing ? ' · ' + j.timing : ''}</T>
        <T mute>{j.desc}</T>
        <T>{apps.filter(a => a.job === j.id).length} acceptance(s)</T>
        {j.filled ? <T mute>Closed to new workers</T> : <Btn small ghost title="Close job" onPress={() => confirm('Close this job?', () => run(() => api.closeJob(j.id)))} />}
      </Card>)}
      {!jobs.length && <Card><T>No jobs posted yet.</T></Card>}
    </Drop>}

    {tab === 'Accepted' && <Drop>
      {apps.map(a => <Applicant key={a.id} a={a} job={jobs.find(j => j.id === a.job)} db={db} run={run} />)}
      {!apps.length && <Card><T>When someone accepts your job, they appear here.</T></Card>}
    </Drop>}

    {tab === 'Profile' && <Drop><Card>
      <T h>My profile</T>
      <Field label="Business name" value={p.name} onChangeText={name => setP({ ...p, name })} />
      <Field label="Phone" keyboardType="phone-pad" value={p.phone} onChangeText={phone => setP({ ...p, phone })} />
      <Chips items={['Shop', 'Company', 'Organisation', 'Other']} value={p.type} onPick={type => setP({ ...p, type })} />
      <Btn sun title="Save profile" onPress={() => run(() => api.saveProfile(me.id, { ...me, name: p.name, phone: p.phone, type: p.type }))} />
      <Btn ghost title="Log out" onPress={api.logOut} />
    </Card><Account run={run} /></Drop>}
  </ScrollView>;
}
