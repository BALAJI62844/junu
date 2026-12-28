import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import MapBox from './Map';
import { nav } from './agent';
import { Account, confirm } from './extras';
import { api, km, rating, suspendedUntil, SKILLS, TIMINGS } from './store';
import { Btn, C, Card, Chips, Field, Steps, T, useWide } from './ui';

const amount = pay => Number((String(pay).replace(/,/g, '').match(/\d+/) || [0])[0]);
const tick = (list, x) => list.includes(x) ? list.filter(y => y !== x) : [...list, x];

export function Drop({ children, style }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(a, { toValue: 1, useNativeDriver: true }).start(); }, []);
  return <Animated.View style={[{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }, style]}>{children}</Animated.View>;
}

export function Slider({ value, min, max, onChange }) {
  const [w, setW] = useState(1);
  const at = e => onChange(Math.round(min + Math.min(1, Math.max(0, e.nativeEvent.locationX / w)) * (max - min)));
  const pct = `${((value - min) / (max - min)) * 100}%`;
  return <View onLayout={e => setW(e.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
    onResponderGrant={at} onResponderMove={at} style={{ height: 34, justifyContent: 'center', marginHorizontal: 10 }}>
    <View pointerEvents="none">
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line }}><View style={{ width: pct, height: 8, borderRadius: 4, backgroundColor: C.sun }} /></View>
      <View style={{ position: 'absolute', left: pct, marginLeft: -12, top: -8, width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink }} />
    </View>
  </View>;
}

function Place({ me, run, jobs, close }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [note, setNote] = useState('Search, use your position, or tap the map.');
  const save = (loc, area, address) => run(() => api.saveProfile(me.id, { ...me, loc, area, address }));
  const find = async () => {
    if (!q.trim()) return;
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${me.loc.lat}&lon=${me.loc.lng}&limit=10`);
      const found = (await r.json()).features.filter(f => f.properties.countrycode === 'IN').slice(0, 3);
      setList(found); setNote(found.length ? 'Which one?' : 'No match. Try a nearby landmark.');
    } catch { setNote('Search failed. Try again.'); }
  };
  const current = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setNote('Location permission is off.');
      const { coords } = await Location.getCurrentPositionAsync({});
      save({ lat: coords.latitude, lng: coords.longitude }, 'My location', 'My current location');
    } catch { setNote('Could not get your location.'); }
  };
  return <Drop><Card>
    <Field label="Search your location" value={q} onChangeText={setQ} onSubmitEditing={find} />
    <Btn small title="Find" onPress={find} /><Btn small ghost title="Use current location" onPress={current} />
    {list.map((f, i) => {
      const p = f.properties, label = [p.name, p.street, p.district, p.city].filter(Boolean).join(', ');
      return <Btn key={i} small ghost title={label} onPress={() => { setList([]); save({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }, p.district || p.city || p.name, label); }} />;
    })}
    <T mute>{note}</T>
    <MapBox center={me.loc} selected={me.loc} markers={jobs.map(j => ({ id: j.id, title: j.title, lat: j.loc.lat, lng: j.loc.lng }))} onPick={loc => save(loc, 'Pinned location', 'Pinned on map')} />
    <Btn sun title="Done" onPress={close} />
  </Card></Drop>;
}

export default function SeekerHome({ db, run }) {
  const me = db.users.find(u => u.id === db.uid);
  const wide = useWide();
  const [tab, setTab] = useState('Jobs');
  nav.go = setTab;
  const [map, setMap] = useState(false);
  const [filter, setFilter] = useState(false);
  const [radius, setRadius] = useState(10);
  const [q, setQ] = useState('');
  const [types, setTypes] = useState([]);
  const [minPay, setMinPay] = useState(100);
  const [times, setTimes] = useState([]);
  const [mySkills, setMySkills] = useState(true);
  const [byPay, setByPay] = useState(false);
  const [store, setStore] = useState({ saved: [], seen: [] });
  const [f, set] = useState(me);
  const key = 'seeker-' + me.id;
  useEffect(() => { AsyncStorage.getItem(key).then(v => v && setStore(JSON.parse(v))).catch(() => {}); }, []);
  const keep = next => { setStore(next); AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {}); };

  const mine = db.apps.filter(a => a.worker === me.id);
  const title = id => db.jobs.find(j => j.id === id)?.title;
  const notes = mine.filter(a => a.status !== 'applied').map(a => ({ id: a.id + a.status, text: { hired: 'You are hired: ', rejected: 'Not selected: ', done: 'Completed: ' }[a.status] + title(a.job) }));
  const unread = notes.filter(n => !store.seen.includes(n.id)).length;
  const swing = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!unread) return;
    Animated.sequence([1, -1, 1, -1, 0].map(toValue => Animated.timing(swing, { toValue, duration: 120, useNativeDriver: true }))).start();
  }, [unread]);

  const until = suspendedUntil(me);
  const list = db.jobs.filter(j => !j.filled && !mine.some(a => a.job === j.id)
    && km(me.loc, j.loc) <= radius && `${j.title} ${j.skill}`.toLowerCase().includes(q.toLowerCase())
    && (!mySkills || j.skill === 'Other' || me.skills.includes(j.skill))
    && (!types.length || types.includes(j.term)) && (minPay <= 100 || amount(j.pay) >= minPay)
    && (!times.length || times.includes(j.timing)))
    .sort((a, b) => byPay ? amount(b.pay) - amount(a.pay) : km(me.loc, a.loc) - km(me.loc, b.loc));

  const card = (j, children) => <Card key={j.id}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T h style={{ flex: 1 }}>{j.title}</T>
      <Pressable accessibilityLabel="Save job" onPress={() => keep({ ...store, saved: tick(store.saved, j.id) })}><Text style={{ fontSize: 26, color: C.bad }}>{store.saved.includes(j.id) ? '♥' : '♡'}</Text></Pressable></View>
    <T>{db.users.find(u => u.id === j.owner)?.name} · {j.area} · {km(me.loc, j.loc).toFixed(1)} km</T>
    <T color={j.term === 'Long term' ? C.ok : C.bad}>{j.pay} · {j.term}{j.timing ? ' · ' + j.timing : ''}</T>
    <T mute>{j.desc}</T>{children}
  </Card>;

  const pill = name => <Btn key={name} small sun={tab === name} ghost={tab !== name} title={`  ${name === 'My work' ? 'My works' : name}  `} onPress={() => setTab(name)} />;
  const filters = <Drop style={wide && { width: 300 }}><Card>
    <T h>Type of job</T><Chips items={['Long term', 'Urgent today']} value={types} onPick={x => setTypes(tick(types, x))} />
    <T h>Pay at least ₹{minPay}</T><Chips items={['1000', '2000']} value={String(minPay)} onPick={x => setMinPay(Number(x))} />
    <Slider value={minPay} min={100} max={10000} onChange={setMinPay} />
    <T h>Timing</T><Chips items={TIMINGS} value={times} onPick={x => setTimes(tick(times, x))} />
    <Chips items={['My skills only', 'Highest pay first']} value={[mySkills && 'My skills only', byPay && 'Highest pay first']} onPick={x => x === 'My skills only' ? setMySkills(!mySkills) : setByPay(!byPay)} />
    <Btn small ghost title="Clear filters" onPress={() => { setTypes([]); setTimes([]); setMinPay(100); setMySkills(true); setByPay(false); }} />
  </Card></Drop>;

  return <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90, width: '100%', maxWidth: 1100, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, borderBottomLeftRadius: 0, backgroundColor: C.sun, alignItems: 'center', justifyContent: 'center' }}><T h>J</T></View>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 16 }}>{pill('Jobs')}{pill('My work')}</View>
      <Pressable accessibilityLabel="Notifications" onPress={() => { setTab('Alerts'); keep({ ...store, seen: notes.map(n => n.id) }); }}>
        <Animated.Text style={{ fontSize: 26, transform: [{ rotate: swing.interpolate({ inputRange: [-1, 1], outputRange: ['-20deg', '20deg'] }) }] }}>🔔</Animated.Text>
        {!!unread && <Text style={{ position: 'absolute', right: -6, top: -4, backgroundColor: C.bad, color: '#fff', borderRadius: 9, paddingHorizontal: 6 }}>{unread}</Text>}
      </Pressable>
      <Pressable accessibilityLabel="Account" onPress={() => { set(me); setTab('Profile'); }}><Text style={{ fontSize: 28 }}>👤</Text></Pressable>
    </View>

    {tab === 'Jobs' && <Drop>
      {!!until && <T color={C.bad}>Suspended until {new Date(until).toDateString()}</T>}
      <T h>Location</T>
      {map ? <Place me={me} run={run} jobs={list} close={() => setMap(false)} />
        : <Btn ghost title={`🔍 ${me.address || me.area || 'Search your location'}`} onPress={() => setMap(true)} />}
      <T h>Distance: {radius} km</T>
      <Slider value={radius} min={0} max={100} onChange={setRadius} />
      <Field label="Search job" placeholder="🔍 Type job name" value={q} onChangeText={setQ} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T h>Jobs near you ({list.length})</T><Btn small ghost title="☰ Filter" onPress={() => setFilter(!filter)} /></View>
      <View style={{ flexDirection: wide ? 'row-reverse' : 'column', gap: 16, alignItems: wide ? 'flex-start' : 'stretch' }}>
        {filter && filters}
        <View style={wide && { flex: 1 }}>
          {list.map(j => card(j, <Btn title="Accept job" disabled={!!until} onPress={() => run(() => api.apply(j.id))} />))}
          {!list.length && <Card><T>No jobs match. Increase the distance or clear filters.</T></Card>}
        </View>
      </View>
    </Drop>}

    {tab === 'My work' && <Drop>
      {mine.map(a => {
        const j = db.jobs.find(x => x.id === a.job), boss = db.users.find(u => u.id === j.owner);
        return card(j, <View>
          {a.status === 'rejected' ? <T>Not selected</T> : <Steps status={a.status} />}
          {a.status === 'hired' && <T>Call {boss?.phone}. {boss?.address}</T>}
          {a.status === 'applied' && <Btn small ghost title="Withdraw" onPress={() => confirm('Withdraw this application?', () => run(() => api.withdraw(a.id)))} />}
        </View>);
      })}
      {!mine.length && <Card><T>Jobs you accept appear here.</T></Card>}
      {db.jobs.some(j => store.saved.includes(j.id) && !j.filled && !mine.some(a => a.job === j.id)) && <T h>Saved jobs</T>}
      {db.jobs.filter(j => store.saved.includes(j.id) && !j.filled && !mine.some(a => a.job === j.id)).map(j => card(j, <Btn title="Accept job" disabled={!!until} onPress={() => run(() => api.apply(j.id))} />))}
    </Drop>}

    {tab === 'Alerts' && <Drop><T h>Notifications</T>{notes.map(n => <Card key={n.id}><T>{n.text}</T></Card>)}{!notes.length && <Card><T>No notifications yet.</T></Card>}</Drop>}

    {tab === 'Profile' && <Drop><Card>
      <T h>My account</T><T>{rating(me)}</T>
      <Field label="User name" value={f.name} onChangeText={name => set({ ...f, name })} />
      <Field label="Phone" keyboardType="phone-pad" value={f.phone} onChangeText={phone => set({ ...f, phone })} />
      <T>Skills</T><Chips items={SKILLS} value={f.skills} onPick={s => set({ ...f, skills: tick(f.skills, s) })} />
      <Field label="Work experience" multiline value={f.exp} onChangeText={exp => set({ ...f, exp })} />
      <Btn sun title="Save profile" onPress={() => run(() => api.saveProfile(me.id, { ...me, name: f.name, phone: f.phone, skills: f.skills, exp: f.exp }))} />
      <Btn ghost title="Log out" onPress={api.logOut} />
    </Card><Account run={run} /></Drop>}
  </ScrollView>;
}
