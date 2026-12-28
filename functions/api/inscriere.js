// POST /api/inscriere - primește formularul de pe /inscriere/ și îl trimite la Google Apps Script,
// care adaugă un rând în Google Sheet și trimite emailurile (academiei + confirmare celui înscris).
//
// Variabile în Cloudflare Pages (Settings → Variables and Secrets):
//   INSCRIERI_SCRIPT_URL   adresa Web App-ului din Apps Script (se termină cu /exec)
//   INSCRIERI_SECRET       aceeași parolă ca proprietatea SECRET din Apps Script
//   TURNSTILE_SECRET_KEY   opțional; dacă îl setezi, pune și cheia publică în pagina /inscriere/
//
// Endpoint-ul e public, așa că totul se verifică aici, nu doar în browser.

const MAX_BODY = 10_000;
const MIN_FILL_MS = 3_000; // un om nu completează formularul în mai puțin de 3 secunde
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

const INSTRUMENTS = {
  canto: 'Canto muzică ușoară',
  tobe: 'Tobe',
  'chitara-clasica': 'Chitară clasică',
  'chitara-electrica': 'Chitară electrică',
  'chitara-acustica': 'Chitară acustică',
  pian: 'Pian',
};
const PLANS = {
  individual: 'Individual (4 × 50 min, 480 RON/lună)',
  junior: 'Junior (4 × 30 min, 360 RON/lună)',
  grup: 'Grup 2-3 pers. (4 × 50 min, 360 RON/lună/pers.)',
};

const text = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const multiline = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
// În Google Sheets, o valoare care începe cu = + - @ e interpretată ca formulă.
const sheetSafe = (v) => (/^[=+\-@]/.test(v) ? `'${v}` : v);
const env = (ctx, name) => (ctx.env[name] || '').trim();

function parse(d) {
  const s = {
    elev: text(d.elev, 120),
    varsta: text(d.varsta, 3),
    parinte: text(d.parinte, 120),
    telefon: text(d.telefon, 20),
    email: text(d.email, 200).toLowerCase(),
    instrument: text(d.instrument, 40),
    abonament: text(d.abonament, 40),
    observatii: multiline(d.observatii, 1000),
    acord: d.acord === 'da' || d.acord === true,
  };
  const age = Number(s.varsta);
  const phoneDigits = s.telefon.replace(/\D/g, '');
  if (s.elev.length < 3) return 'elev';
  if (!/^\d{1,2}$/.test(s.varsta) || age < 3 || age > 99) return 'varsta';
  if (age < 18 && s.parinte.length < 3) return 'parinte';
  if (phoneDigits.length < 9 || phoneDigits.length > 15 || !/^[+\d\s().\/-]+$/.test(s.telefon)) return 'telefon';
  if (!EMAIL.test(s.email)) return 'email';
  if (!INSTRUMENTS[s.instrument]) return 'instrument';
  if (!PLANS[s.abonament]) return 'abonament';
  if (!s.acord) return 'acord';
  return s;
}

async function turnstileOk(ctx, token) {
  const secret = env(ctx, 'TURNSTILE_SECRET_KEY');
  if (!secret) return true; // neconfigurat
  if (typeof token !== 'string' || !token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  const ip = ctx.request.headers.get('cf-connecting-ip');
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const json = await res.json().catch(() => ({}));
  return json.success === true;
}

export async function onRequestPost(ctx) {
  const { request } = ctx;
  const isForm = !(request.headers.get('content-type') || '').includes('application/json');
  const origin = new URL(request.url).origin;

  // Fără JavaScript, browserul trimite formularul clasic și primește o redirecționare.
  const done = (ok, error, status) =>
    isForm
      ? Response.redirect(origin + (ok ? '/inscriere/multumim/' : '/inscriere/?eroare=' + encodeURIComponent(error)), 303)
      : Response.json(ok ? { success: true } : { success: false, error }, { status: ok ? 200 : status });

  try {
    if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return done(false, 'prea_mare', 413);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return done(false, 'prea_mare', 413);

    let body;
    try {
      body = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw);
    } catch {
      return done(false, 'invalid', 400);
    }
    if (!body || typeof body !== 'object') return done(false, 'invalid', 400);

    // Capcana pentru boți: răspundem „ok”, dar nu trimitem nimic mai departe.
    if (text(body.website, 200)) return done(true);
    const loadedAt = Number(body.t);
    if (loadedAt && Date.now() - loadedAt < MIN_FILL_MS) return done(false, 'prea_repede', 400);

    if (!(await turnstileOk(ctx, body['cf-turnstile-response']))) return done(false, 'verification', 403);

    const data = parse(body);
    if (typeof data === 'string') return done(false, data, 400);

    const url = env(ctx, 'INSCRIERI_SCRIPT_URL');
    const secret = env(ctx, 'INSCRIERI_SECRET');
    if (!url || !secret) {
      console.error('[inscriere] lipsesc INSCRIERI_SCRIPT_URL sau INSCRIERI_SECRET');
      return done(false, 'neconfigurat', 503);
    }

    const payload = {
      secret,
      elev: sheetSafe(data.elev),
      varsta: data.varsta,
      parinte: sheetSafe(data.parinte),
      telefon: sheetSafe(data.telefon),
      email: sheetSafe(data.email),
      instrument: INSTRUMENTS[data.instrument],
      abonament: PLANS[data.abonament],
      observatii: sheetSafe(data.observatii),
    };

    // Apps Script răspunde cu o redirecționare (302) către rezultat; fetch o urmează singur.
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || result.ok !== true) {
      console.error('[inscriere] Apps Script a răspuns', res.status, JSON.stringify(result).slice(0, 300));
      return done(false, 'salvare', 502);
    }
    return done(true);
  } catch (err) {
    console.error('[inscriere]', err);
    return done(false, 'server', 500);
  }
}

export function onRequest() {
  return new Response('Metodă nepermisă', { status: 405, headers: { Allow: 'POST' } });
}
