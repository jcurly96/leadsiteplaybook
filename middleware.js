// ─────────────────────────────────────────────────────────────
// Paywall for the course (Vercel Routing Middleware)
//
// /unlock?session_id=cs_...  Stripe sends buyers here after they pay.
//                            We ask Stripe whether that checkout was paid,
//                            then give the browser a signed access cookie.
// /course                    Only served to browsers with a valid cookie.
//                            Everyone else is sent to the pricing section.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   STRIPE_SECRET_KEY        Restricted key with "Checkout Sessions: Read" only
//   ACCESS_SECRET            Any long random string (signs the cookie)
//   STRIPE_PAYMENT_LINK_ID   Optional: plink_... so only the course purchase unlocks
// ─────────────────────────────────────────────────────────────

export const config = { matcher: ['/course', '/course.html', '/course/:path*', '/unlock'] };

const COOKIE = 'lsp_access';
const LINK_COOKIE = 'lsp_link';
const YEARS = 5;
const enc = new TextEncoder();

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function hmacKey() {
  return crypto.subtle.importKey('raw', enc.encode(process.env.ACCESS_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function readCookie(request, name) {
  const all = request.headers.get('cookie') || '';
  for (const part of all.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
}

function redirect(to, cookies = []) {
  const headers = new Headers({ Location: to.toString(), 'Cache-Control': 'no-store' });
  cookies.forEach(c => headers.append('Set-Cookie', c));
  return new Response(null, { status: 302, headers });
}

async function hasAccess(request) {
  if (!process.env.ACCESS_SECRET) return false;
  const [exp, sig] = readCookie(request, COOKIE).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  try {
    return await crypto.subtle.verify('HMAC', await hmacKey(), fromB64url(sig), enc.encode(exp));
  } catch {
    return false;
  }
}

async function unlock(url) {
  const fail = new URL('/?access=failed#enroll', url);
  const id = url.searchParams.get('session_id') || '';
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id) || !process.env.STRIPE_SECRET_KEY || !process.env.ACCESS_SECRET) return redirect(fail);

  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
  });
  if (!res.ok) return redirect(fail);
  const session = await res.json();

  const rightProduct = !process.env.STRIPE_PAYMENT_LINK_ID || session.payment_link === process.env.STRIPE_PAYMENT_LINK_ID;
  if (session.payment_status !== 'paid' || !rightProduct) return redirect(fail);

  const maxAge = 60 * 60 * 24 * 365 * YEARS;
  const exp = String(Math.floor(Date.now() / 1000) + maxAge);
  const sig = b64url(new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(exp))));

  return redirect(new URL('/course#start', url), [
    `${COOKIE}=${exp}.${sig}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`,
    // Not secret on its own: it only works because Stripe confirms the payment. Shown to the buyer so they can open the course on another device.
    `${LINK_COOKIE}=${id}; Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax`,
  ]);
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (url.pathname === '/unlock') return unlock(url);
  // paid: let the request through to the course (same as next() from @vercel/functions)
  if (await hasAccess(request)) return new Response(null, { headers: { 'x-middleware-next': '1' } });
  return redirect(new URL('/?access=locked#enroll', url));
}
