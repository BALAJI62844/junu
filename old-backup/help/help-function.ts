import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const GUIDE = `You are the help assistant of Nearby Work, a local jobs app and website in India.
Facts about the app:
- Two account types: job seeker and job giver. Log in with email and password.
- Location: Profile > Location Assistant. Search a landmark or use current location, check the pin, add an arrival detail, confirm, then press Save profile.
- Job giver: Post tab (title, skill, urgent today or long term, pay, details). The job takes the saved location. In My jobs, view applicants, Hire or Decline, then rate with stars and "Mark done and paid".
- Job seeker: Jobs tab shows open jobs matching your skills within 3, 5, 10 or 20 km. Press Accept job. My work shows progress. Skills are edited in Profile.
- Phone numbers are shared only after hiring. Wages are paid directly between people; the app does not handle money.
- Two bad ratings (1 or 2 stars) or illegal activity reports within a year suspend a worker for one year.
- Not available yet: password reset, alerts while the app is closed, in-app chat, payments, editing or deleting posted jobs.
Rules: answer only about this app, in the user's language, in at most 5 short lines. Never invent features. If unsure, say so.
Never ask for passwords, codes or ID numbers. You cannot see or change any account. If someone is in danger, tell them to call 112.`;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
    const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
    const { data } = await db.auth.getUser(token);
    if (!data.user) return reply({ error: 'Please log in' }, 401);
    const { messages } = await req.json();
    const contents = messages.slice(-7).map((m: { me: boolean; text: string }) => ({ role: m.me ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 500) }] }));
    if (contents[0]?.role === 'model') contents.shift();
    const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')! },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: GUIDE }] }, contents }),
    });
    if (!r.ok) { console.error(r.status, await r.text()); return reply({ error: 'The assistant is busy' }, 502); }
    const out = await r.json();
    const text = out.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
    return reply({ text: text || 'Sorry, I could not answer that.' });
  } catch (e) {
    console.error(e);
    return reply({ error: 'Something went wrong' }, 500);
  }
});
