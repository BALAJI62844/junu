import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as Location from 'expo-location';
import MapBox from './Map';
import { api, SKILLS } from './store';
import { Btn, C, Chips, Field, T } from './ui';

const web = Platform.OS === 'web';
const blank = { name: '', email: '', phone: '', password: '', again: '', adult: false, loc: null, area: '', address: '', type: 'Shop', skills: [], exp: '' };
const toSpot = ({ geometry, properties: p }) => ({
  label: [p.name, p.street, p.district || p.locality, p.city, p.postcode].filter(Boolean).join(', '),
  area: p.district || p.locality || p.city || p.name || 'Pinned location',
  loc: { lat: geometry.coordinates[1], lng: geometry.coordinates[0] },
});

function LocationBox({ f, set }) {
  const [place, setPlace] = useState('');
  const [list, setList] = useState([]);
  const [note, setNote] = useState('');
  const choose = s => { set(p => ({ ...p, loc: s.loc, area: s.area, address: s.label })); setList([]); setNote(''); };
  const find = async () => {
    if (!place.trim()) return;
    setNote('Searching…');
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(place)}&lat=13.0418&lon=80.2341&limit=10`);
      const found = (await r.json()).features.filter(x => x.properties.countrycode === 'IN').slice(0, 3).map(toSpot);
      setList(found); setNote(found.length ? '' : 'No match. Try a nearby landmark.');
    } catch { setNote('Search failed. Try again.'); }
  };
  const current = async () => {
    setNote('Finding you…');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setNote('Location is off. Type a place instead.');
      const { coords } = await Location.getCurrentPositionAsync({});
      choose({ loc: { lat: coords.latitude, lng: coords.longitude }, area: 'My location', label: 'My current location' });
    } catch { setNote('Could not get your location.'); }
  };
  return <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, marginVertical: 8 }}>
    <T style={{ fontWeight: '700' }}>📍 Location</T>
    <Field label="Place" value={place} onChangeText={setPlace} onSubmitEditing={find} placeholder="Landmark, shop or street" />
    <Btn small ghost title="Find place" onPress={find} />
    <Btn small title="Current location" onPress={current} />
    {list.map((s, i) => <Btn key={i} small ghost title={s.label} onPress={() => choose(s)} />)}
    {!!note && <T mute>{note}</T>}
    {!!f.loc && <View><T color={C.ok}>✓ {f.address}</T>
      <MapBox height={200} center={f.loc} selected={f.loc} onPick={loc => set(p => ({ ...p, loc, area: 'Pinned location', address: 'Pinned on map' }))} /></View>}
  </View>;
}

export default function Auth({ run }) {
  const [role, setRole] = useState(() => {
    const r = web ? new URLSearchParams(window.location.search).get('role') : '';
    return r === 'seeker' || r === 'giver' ? r : '';
  });
  const [login, setLogin] = useState(false);
  const [f, set] = useState(blank);
  const [busy, setBusy] = useState(false);
  const field = key => ({ value: f[key], onChangeText: v => set(p => ({ ...p, [key]: v })) });
  const work = role === 'seeker';
  const mismatch = !!f.again && f.again !== f.password;

  const submit = async () => {
    if (busy) return;
    if (!login) {
      const missing = !f.name.trim() ? 'your name' : !f.email.includes('@') ? 'a valid email' : f.phone.replace(/\D/g, '').length < 10 ? 'a 10-digit phone number'
        : !f.loc ? 'your location' : f.password.length < 8 ? 'a password of 8 or more characters' : f.again !== f.password ? 'the same password twice' : !f.adult ? 'a tick on the 18+ box' : '';
      if (missing) return Alert.alert('Almost there', `Please add ${missing}.`);
    }
    setBusy(true);
    await run(async () => {
      if (login) return api.logIn(f, role);
      const { session } = await api.signUp(f, role);
      if (!session) Alert.alert('Check your email', 'Confirm your address, then log in.');
    });
    setBusy(false);
  };

  const Tab = ({ title, on, onPress }) => <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, paddingVertical: 10, borderBottomWidth: 4, borderColor: on ? C.sun : C.line }}>
    <Text style={{ textAlign: 'center', fontSize: 18, fontWeight: on ? '800' : '500', color: C.ink }}>{title}</Text></Pressable>;

  return <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
    <View style={{ flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 14, marginVertical: 18 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, borderBottomLeftRadius: 0, backgroundColor: C.sun, transform: [{ rotate: '-45deg' }], alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ transform: [{ rotate: '45deg' }], fontSize: 22, fontWeight: '900', color: C.ink }}>J</Text></View>
      <Text style={{ fontSize: 34, fontWeight: '900', color: C.ink, letterSpacing: 2 }}>JUNU</Text>
    </View>
    <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, borderRadius: 24, padding: 22 }}>
      {!role ? <View>
        <Btn sun title="I need work" onPress={() => setRole('seeker')} />
        <Btn title="I need workers" onPress={() => setRole('giver')} />
      </View> : <View>
        <View style={{ flexDirection: 'row', marginBottom: 10 }}>
          <Tab title="Register" on={!login} onPress={() => setLogin(false)} />
          <Tab title="Login" on={login} onPress={() => setLogin(true)} />
        </View>
        <T mute style={{ textAlign: 'center' }}>{work ? 'Need work' : 'Need workers'}</T>
        {!login && <View>
          <Field label={work ? 'User name' : 'Business name'} {...field('name')} />
          <Field label="Phone" keyboardType="phone-pad" {...field('phone')} />
        </View>}
        <Field label="Email" autoCapitalize="none" keyboardType="email-address" {...field('email')} />
        {!login && <View>
          <LocationBox f={f} set={set} />
          {work ? <View><T>Skills</T>
            <Chips items={SKILLS} value={f.skills} onPick={s => set(p => ({ ...p, skills: p.skills.includes(s) ? p.skills.filter(x => x !== s) : [...p.skills, s] }))} />
            <Field label="Work experience" multiline {...field('exp')} /></View>
            : <View><T>Business type</T><Chips items={['Shop', 'Company', 'Organisation', 'Other']} value={f.type} onPick={type => set(p => ({ ...p, type }))} /></View>}
        </View>}
        <Field label={login ? 'Password' : 'Create password'} secureTextEntry {...field('password')} onSubmitEditing={login ? submit : undefined} />
        {!login && <View>
          <Field label="Re-enter password" secureTextEntry {...field('again')} />
          {!!f.again && <T color={mismatch ? C.bad : C.ok}>{mismatch ? 'Passwords do not match' : '✓ Passwords match'}</T>}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: f.adult }} onPress={() => set(p => ({ ...p, adult: !p.adult }))} style={{ paddingVertical: 10 }}>
            <T>{f.adult ? '☑' : '☐'} I am 18+ and agree to share my details</T></Pressable>
        </View>}
        <Btn sun title={busy ? 'Please wait…' : login ? 'Login' : 'Create account'} disabled={busy} onPress={submit} />
      </View>}
      {(web || !!role) && <View style={{ alignSelf: 'flex-start', marginTop: 8 }}>
        <Btn small ghost title="‹ Back" onPress={() => web ? window.location.assign('/welcome.html') : setRole('')} /></View>}
    </View>
  </ScrollView>;
}
