import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { answer, nav } from './agent';
import { km, suspendedUntil } from './store';
import { Btn, C, Chips, Field, T } from './ui';

const IDEAS = { seeker: ['Find jobs for me', 'My status'], giver: ['How to post a job?', 'Any applicants?'] };

export default function HelpAgent({ db, me }) {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState([]);
  const [q, setQ] = useState('');
  const scroll = useRef(null);
  const { width, height } = useWindowDimensions();
  const key = 'help-chat-' + me.id;
  useEffect(() => { AsyncStorage.getItem(key).then(v => v && setChat(JSON.parse(v))).catch(() => {}); }, [key]);

  const save = list => { setChat(list); AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => {}); };
  const ask = text => {
    if (!text.trim()) return;
    const reply = answer(text, { db, me, km, suspendedUntil });
    save([...chat, { me: true, text: text.trim() }, reply].slice(-30));
    setQ('');
  };
  const bubble = (m, i) => <View key={i} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', backgroundColor: m.me ? C.sun : C.card, borderRadius: 12, padding: 10, marginVertical: 4, maxWidth: '85%' }}>
    <T>{m.text}</T>
    {!!m.tab && <Btn small ghost title={`Open ${m.tab}`} onPress={() => { nav.go?.(m.tab); setOpen(false); }} />}
  </View>;

  return <View style={{ position: 'absolute', right: 16, bottom: 16, alignItems: 'flex-end' }}>
    {open && <View style={{ width: Math.min(380, width - 32), height: Math.min(520, height - 180), backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 12, elevation: 8 }}>
      <T h>Help assistant</T>
      <ScrollView ref={scroll} style={{ flex: 1 }} onContentSizeChange={() => scroll.current?.scrollToEnd()}>
        {bubble({ text: 'Hi! Ask me how to use the app, or about your jobs.' }, 'hi')}
        {chat.map(bubble)}
        <Chips items={IDEAS[me.role]} value="" onPick={ask} />
      </ScrollView>
      <Field label="Your question" value={q} maxLength={200} onChangeText={setQ} onSubmitEditing={() => ask(q)} />
      <Btn small title="Send" onPress={() => ask(q)} />
      <Btn small ghost title="Clear chat" onPress={() => save([])} />
    </View>}
    <Btn sun title={open ? 'Close' : '💬 Help'} onPress={() => setOpen(!open)} />
  </View>;
}
