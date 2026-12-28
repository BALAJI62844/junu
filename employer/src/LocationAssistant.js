import { useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import MapBox from './Map';
import { Btn, C, Card, Field, T } from './ui';

// Photon: free OpenStreetMap search, fair use only
const API = 'https://photon.komoot.io';
const toSpot = ({ geometry, properties: p }) => ({
  name: p.name || p.street || 'Pinned spot',
  street: [p.street, p.district || p.locality, p.city].filter(Boolean).join(', '),
  area: p.district || p.locality || p.city || p.name || 'Pinned location',
  pin: p.postcode || '',
  loc: { lat: geometry.coordinates[1], lng: geometry.coordinates[0] },
});
const get = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('search failed');
  return (await r.json()).features;
};

export default function LocationAssistant({ value, onSave }) {
  const [step, setStep] = useState(value.loc ? 'done' : 'ask');
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [spot, setSpot] = useState(null);
  const [detail, setDetail] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const work = async fn => {
    setBusy(true); setNote('');
    try { await fn(); } catch { setNote('Could not reach location search. Try again.'); }
    setBusy(false);
  };
  const search = () => work(async () => {
    const text = q.replace(/\b(near|opposite|opp|behind|beside|the)\b/gi, ' ').trim();
    if (!text) return;
    const at = value.loc || { lat: 13.0418, lng: 80.2341 };
    const found = (await get(`${API}/api/?q=${encodeURIComponent(text)}&lat=${at.lat}&lon=${at.lng}&limit=10`))
      .filter(f => f.properties.countrycode === 'IN').map(toSpot);
    const unique = [...new Map(found.map(s => [s.name + s.street, s])).values()].slice(0, 3);
    setList(unique);
    if (unique.length) setStep('pick'); else setNote('No match. Try a shop name or area nearby.');
  });
  const at = async loc => {
    let found;
    try { found = (await get(`${API}/reverse?lat=${loc.lat}&lon=${loc.lng}`))[0]; } catch {}
    setSpot(found ? { ...toSpot(found), loc } : { name: 'Pinned spot', street: '', area: 'Pinned location', pin: '', loc });
    setStep('pin');
  };
  const gps = () => work(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return setNote('Location is off. Type a landmark instead.');
    const { coords } = await Location.getCurrentPositionAsync({});
    await at({ lat: coords.latitude, lng: coords.longitude });
  });
  const restart = () => { setStep('ask'); setQ(''); setDetail(''); setSpot(null); };
  const save = () => {
    onSave({ loc: spot.loc, area: spot.area, address: [spot.name, spot.street, detail, spot.pin].filter(Boolean).join(', ') });
    setStep('done');
  };

  return <Card>
    <T h>📍 Location Assistant</T>
    {step === 'ask' && <View>
      <T>Where is it? A landmark, business name or street is enough.</T>
      <Field label="Place" value={q} onChangeText={setQ} onSubmitEditing={search} placeholder="Central bus stand" />
      <Btn title={busy ? 'Searching…' : 'Find'} disabled={busy} onPress={search} />
      <Btn ghost title="Use my current location" disabled={busy} onPress={gps} />
    </View>}
    {step === 'pick' && <View>
      <T>Which one is it?</T>
      {list.map((s, i) => <Btn key={i} ghost title={`${s.name}\n${s.street} ${s.pin}`} onPress={() => { setSpot(s); setStep('pin'); }} />)}
      <Btn small ghost title="None of these" onPress={restart} />
    </View>}
    {step === 'pin' && <View>
      <T>{spot.name}. Tap the map to move the pin.</T>
      <MapBox center={spot.loc} selected={spot.loc} onPick={at} />
      <Btn sun title="Pin is correct" onPress={() => setStep('detail')} />
      <Btn small ghost title="Search again" onPress={restart} />
    </View>}
    {step === 'detail' && <View>
      <T>One last thing: how will people find the entrance?</T>
      <Field label="Floor, gate, landmark or parking (optional)" value={detail} onChangeText={setDetail} />
      <Btn title="Next" onPress={() => setStep('confirm')} />
    </View>}
    {step === 'confirm' && <View>
      <T>• Name/Building: {spot.name}</T>
      <T>• Street/Area: {spot.street || spot.area}</T>
      <T>• Landmark: {detail || 'Not given'}</T>
      <Field label="PIN code" keyboardType="number-pad" value={spot.pin} onChangeText={pin => setSpot({ ...spot, pin })} />
      <Btn sun title="Confirm location" onPress={save} />
      <Btn small ghost title="Start again" onPress={restart} />
    </View>}
    {step === 'done' && <View>
      <T color={C.ok}>✓ {value.address || value.area}</T>
      <Btn small ghost title="Change location" onPress={restart} />
    </View>}
    {!!note && <T color={C.bad}>{note}</T>}
  </Card>;
}
