import { useMemo } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useMap } from './mapHtml';

export default function MapBox(props) {
  const { html, receive } = useMap(props);
  const source = useMemo(() => ({ html, baseUrl: 'https://localhost' }), [html]);
  return <View style={{ height: props.height || 280, borderRadius: 14, overflow: 'hidden', marginVertical: 8 }}>
    <WebView source={source} originWhitelist={['*']} nestedScrollEnabled onMessage={e => receive(e.nativeEvent.data)} />
  </View>;
}
