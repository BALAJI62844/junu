import { useEffect, useState } from 'react';
import { StatusBar, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { seed } from './src/store';
import { Auth, Home } from './src/screens';
import { C } from './src/ui';

const KEY = 'nearby-work-rn-v2';
export default function App() {
  const [db, setDb] = useState(null);
  useEffect(() => { AsyncStorage.getItem(KEY).then(v => setDb(v ? JSON.parse(v) : seed())).catch(() => setDb(seed())); }, []);
  useEffect(() => { if (db) AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {}); }, [db]);
  const update = fn => setDb(prev => { const d = JSON.parse(JSON.stringify(prev)); fn(d); return d; });
  if (!db) return <Text style={{ margin: 60 }}>Loading…</Text>;
  return (
    <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="dark-content" />
      {db.uid ? <Home key={db.uid} db={db} update={update} /> : <Auth db={db} update={update} />}
    </SafeAreaView></SafeAreaProvider>
  );
}
