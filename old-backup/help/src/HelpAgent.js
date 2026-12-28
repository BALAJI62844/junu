import { useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { supabase } from './supabase';
import { Btn, C, Chips, Field, T } from './ui';

const IDEAS = { seeker: ['How do I find jobs?', 'How do I set my location?'], giver: ['How do I post a job?', 'How do I hire someone?'] };

export default function HelpAgent({ role }) {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState([{ me: false, text: 'Hi! Ask me anything about using Nearby Work. Please do not share passwords or personal details.' }]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef(null);
  const { width, height } = useWindowDimensions();

  const ask = async question => {
    const text = question.trim();
    if (!text || busy) return;
    const next = [...chat, { me: true, text }];
    setChat(next); setQ(''); setBusy(true);
    const { data, error } = await supabase.functions.invoke('help', { body: { messages: next.slice(1) } });
    setChat([...next, { me: false, text: error ? 'I cannot answer right now. Please try again in a minute.' : data.text }]);
    setBusy(false);
  };

  return <View style={{ position: 'absolute', right: 16, bottom: 16, alignItems: 'flex-end' }}>
    {open && <View style={{ width: Math.min(380, width - 32), height: Math.min(520, height - 180), backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 12, elevation: 8 }}>
      <T h>Help assistant</T>
      <ScrollView ref={scroll} style={{ flex: 1 }} onContentSizeChange={() => scroll.current?.scrollToEnd()}>
        {chat.map((m, i) => <View key={i} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', backgroundColor: m.me ? C.sun : C.card, borderRadius: 12, padding: 10, marginVertical: 4, maxWidth: '85%' }}><T color={C.ink}>{m.text}</T></View>)}
        {busy && <T mute>Typing…</T>}
        {chat.length === 1 && <Chips items={IDEAS[role]} value="" onPick={ask} />}
      </ScrollView>
      <Field label="Your question" value={q} maxLength={500} onChangeText={setQ} onSubmitEditing={() => ask(q)} />
      <Btn small title="Send" disabled={busy} onPress={() => ask(q)} />
    </View>}
    <Btn sun title={open ? 'Close' : '💬 Help'} onPress={() => setOpen(!open)} />
  </View>;
}
