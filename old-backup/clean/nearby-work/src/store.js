// All data rules live here. Replace these with backend calls later.
import * as Crypto from 'expo-crypto';
export const AREAS = {
  Velachery: { lat: 12.9815, lng: 80.218 }, Guindy: { lat: 13.0067, lng: 80.2206 },
  Adyar: { lat: 13.0012, lng: 80.2565 }, 'T. Nagar': { lat: 13.0418, lng: 80.2341 },
  'Anna Nagar': { lat: 13.085, lng: 80.2101 }, Tambaram: { lat: 12.9249, lng: 80.1 },
};
export const SKILLS = ['Server', 'Cook', 'Shop helper', 'Cashier', 'Delivery', 'Cleaner', 'Electrician', 'Tutor', 'Data entry', 'Other'];
const YEAR = 365 * 864e5;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const hash = p => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, p);
export const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 108);
export const suspendedUntil = u => {
  const d = (u.reviews || []).filter(r => r.strike).map(r => r.at).sort((a, b) => a - b);
  let end = 0;
  for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] < YEAR) end = d[i] + YEAR;
  return end > Date.now() ? end : 0;
};
export const rating = u => u.reviews?.length
  ? `★ ${(u.reviews.reduce((s, r) => s + r.stars, 0) / u.reviews.length).toFixed(1)} (${u.reviews.length})` : 'New worker';
export const seed = () => ({ uid: '', users: [], jobs: [], apps: [] });
