import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from './src/supabase';
import { api, load } from './src/store';
import { Home } from './src/screens';
import Auth from './src/AuthScreen';
import HelpAgent from './src/HelpAgent';
import { Btn, C, T } from './src/ui';

if (Platform.OS === 'web') Alert.alert = (title, message) => window.alert([title, message].filter(Boolean).join('\n'));

if (Platform.OS === 'web' && window.location.pathname === '/' && !window.location.search) window.location.replace('/welcome.html');

export default function App() {
  const [id, setId] = useState(undefined);
  const [db, setDb] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id || null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setId(s?.user.id || null));
    return () => data.subscription.unsubscribe();
  }, []);
  const refresh = useCallback(async () => {
    if (!id) return;
    try { setDb(await load(id)); setError(''); } catch (e) { setError(e.message); }
  }, [id]);
  useEffect(() => {
    setDb(null); setError('');
    if (!id) return;
    refresh();
    const ch = supabase.channel('live-' + id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'applications' }, refresh)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, refresh]);
  const run = async fn => {
    try { await fn(); await refresh(); } catch (e) { Alert.alert('Something went wrong', e.message); }
  };
  const ready = db && db.uid === id && db.users.some(u => u.id === id);
  return (
    <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="dark-content" />
      {id === null ? <Auth run={run} />
        : ready ? <Home key={id} db={db} run={run} />
        : <View style={{ padding: 30 }}><T>{error || 'Loading…'}</T>
          <Btn title="Retry" onPress={refresh} /><Btn ghost title="Log out" onPress={api.logOut} /></View>}
      {ready && id && <HelpAgent key={'help-' + id} db={db} me={db.users.find(u => u.id === id)} />}
    </SafeAreaView></SafeAreaProvider>
  );
}


