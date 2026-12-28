import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
// On the web, "Need work" and "Need workers" each keep their own login
const side = typeof window !== 'undefined' && window.location?.search ? new URLSearchParams(window.location.search).get('role') : '';
export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_KEY, {
  auth: { storage: AsyncStorage, ...(side === 'seeker' || side === 'giver' ? { storageKey: 'junu-' + side } : {}), persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
