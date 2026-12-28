import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { api } from './store';
import { Btn, Card, Field, T } from './ui';

export const confirm = (title, yes) => Platform.OS === 'web'
  ? window.confirm(title) && yes()
  : Alert.alert(title, '', [{ text: 'No', style: 'cancel' }, { text: 'Yes', onPress: yes }]);

export function Account({ run }) {
  const [text, setText] = useState('');
  return <View>
    <Card>
      <T h>Report a problem</T>
      <Field label="Unpaid work, fake job, unsafe place or app error" multiline maxLength={1000} value={text} onChangeText={setText} />
      <Btn title="Send report" disabled={text.trim().length < 5} onPress={() => run(async () => { await api.report(text.trim()); setText(''); Alert.alert('Report saved'); })} />
      <T mute>In immediate danger, call 112.</T>
    </Card>
    <Btn small ghost title="Delete my account" onPress={() => confirm('Delete your account permanently?', () => run(api.deleteAccount))} />
  </View>;
}
