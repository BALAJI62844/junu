import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
export const C = { bg: '#f4f6fb', card: '#fff', ink: '#191d45', mute: '#565b7a', line: '#d6dbea', sun: '#ffc21a', ok: '#0f7a56', bad: '#b3261e' };
export const T = ({ children, h, mute, color, style }) =>
  <Text style={[{ color: color || (mute ? C.mute : C.ink), fontSize: h ? 22 : 15, fontWeight: h ? '800' : '400', marginVertical: 3 }, style]}>{children}</Text>;

export function Btn({ title, onPress, sun, ghost, disabled, small }) {
  const s = useRef(new Animated.Value(1)).current;
  const to = v => Animated.spring(s, { toValue: v, useNativeDriver: true }).start();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} onPressIn={() => to(0.95)} onPressOut={() => to(1)}>
      <Animated.View style={{ transform: [{ scale: s }], opacity: disabled ? 0.4 : 1, backgroundColor: sun ? C.sun : ghost ? C.card : C.ink, borderColor: C.line, borderWidth: 1, borderRadius: 10, padding: small ? 8 : 14, marginVertical: 5, alignItems: 'center' }}>
        <Text style={{ color: sun || ghost ? C.ink : '#fff', fontWeight: '700' }}>{title}</Text>
      </Animated.View>
    </Pressable>
  );
}
export function Card({ children, lit }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 250, useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }], backgroundColor: C.card, borderRadius: 14, borderWidth: lit ? 3 : 1, borderColor: lit ? C.sun : C.line, padding: 14, marginVertical: 6 }}>{children}</Animated.View>;
}
export const Field = ({ label, ...p }) => (
  <View><T>{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={C.mute} {...p}
    style={{ backgroundColor: C.card, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, marginBottom: 6 }} /></View>
);
export const Chips = ({ items, value, onPick }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6 }}>
    {items.map(i => {
      const on = Array.isArray(value) ? value.includes(i) : value === i;
      return <Pressable key={i} accessibilityState={{ selected: on }} onPress={() => onPick(i)} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: on ? C.ink : C.card }}>
        <Text style={{ color: on ? '#fff' : C.ink }}>{i}</Text></Pressable>;
    })}
  </View>
);
export const Stars = ({ value, onPick }) => (
  <View style={{ flexDirection: 'row' }}>{[1, 2, 3, 4, 5].map(n =>
    <Pressable key={n} accessibilityLabel={`${n} stars`} onPress={() => onPick(n)}><Text style={{ fontSize: 34, color: n <= value ? C.sun : C.line }}>★</Text></Pressable>)}</View>
);
export const Steps = ({ status }) => (
  <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>{['Accepted', 'Hired', 'Completed'].map((x, i) =>
    <View key={x} style={{ flex: 1, borderTopWidth: 5, borderColor: i <= ['applied', 'hired', 'done'].indexOf(status) ? C.sun : C.line }}><T mute>{x}</T></View>)}</View>
);
export function Radar({ me, jobs, radius, onPick }) {
  const R = 130;
  const dot = (x, y, label, onPress, key) => <Pressable key={key} accessibilityLabel={`Map item ${label}`} onPress={onPress} style={{ position: 'absolute', left: R + x - 16, top: R - y - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: onPress ? C.sun : C.ink, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontWeight: '800', fontSize: 11, color: onPress ? C.ink : '#fff' }}>{label}</Text></Pressable>;
  return (
    <View style={{ width: R * 2, height: R * 2, borderRadius: R, borderWidth: 1, borderColor: C.line, alignSelf: 'center', marginVertical: 14 }}>
      {dot(0, 0, 'You')}
      {jobs.map((j, i) => dot((j.loc.lng - me.loc.lng) * 108 * 100 / radius + 30 * Math.cos(i * 2.4), (j.loc.lat - me.loc.lat) * 111 * 100 / radius + 30 * Math.sin(i * 2.4), i + 1, () => onPick(j.id), j.id))}
    </View>
  );
}

export const useWide = () => useWindowDimensions().width >= 1024;
// Two columns on a desktop screen, one column on a phone
export function Split({ left, right }) {
  const wide = useWide();
  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 32 : 0, alignItems: wide ? 'flex-start' : 'stretch' }}>
    <View style={wide && { width: 520 }}>{left}</View><View style={wide && { flex: 1 }}>{right}</View></View>;
}
