# Lead Site Playbook — course website

Plain HTML, no build step, plus one small paywall file. Deploys exactly the way the course teaches.

| File | What it is | Who can see it |
|---|---|---|
| `index.html` | Sales page: curriculum titles, what you get, costs, about, pricing, FAQ | Everyone |
| `preview.html` | Free preview: module 1 in full + a locked list of modules 2–15 | Everyone |
| `course.html` | The full course: 15 modules, checklists, copy buttons | **Paid buyers only** |
| `middleware.js` | The paywall: checks Stripe, sets the access cookie, guards `/course` | Runs on Vercel |
| `css/style.css` | Brand styles (green, dark and lime + Barlow) | Everyone |
| `vercel.json` | Clean URLs (`/course` instead of `/course.html`) | — |
| `robots.txt` | Keeps the course and unlock pages out of Google | — |

## How the paywall works

```
Buyer clicks "Get the course"
   → Stripe Payment Link ($500)
   → pays
   → Stripe redirects to  yourdomain.com/unlock?session_id=cs_live_...
   → middleware.js asks Stripe "was this checkout paid?"
   → yes: browser gets a signed access cookie (5 years) → /course opens
   → no:  back to the pricing section with a message
Anyone opening /course without the cookie → sent to the pricing section.
```

The course page shows each buyer their **personal access link** (`/unlock?session_id=...`) once, with a Copy button,
so they can open the course on another phone or computer.

## Set up the paywall (about 20 minutes)

### 1. Stripe
1. Create an account at stripe.com and finish account activation (bank details) so you can take live payments.
2. **Product catalog → Add product**: "Lead Site Playbook", one-time price **$500**.
3. **Payment Links → New** → pick that product.
   - Open the **After payment** tab → choose **Don't show confirmation page** → redirect to:
     `https://YOUR-COURSE-DOMAIN.com/unlock?session_id={CHECKOUT_SESSION_ID}`
     (type `{CHECKOUT_SESSION_ID}` exactly like that; Stripe fills it in.)
   - Create the link. Copy its URL (`https://buy.stripe.com/...`) and its ID (`plink_...`, shown in the link's details).
4. **Developers → API keys → Create restricted key**: name it "Course paywall", set **Checkout Sessions → Read**, everything else None. Copy the key (`rk_live_...`).

### 2. Vercel
Project → **Settings → Environment Variables**, add for Production:

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | the restricted key `rk_live_...` |
| `ACCESS_SECRET` | a long random string (e.g. from a password generator, 40+ characters) |
| `STRIPE_PAYMENT_LINK_ID` | `plink_...` (so the $1,500 build payment or anything else can't unlock the course) |

Then redeploy (Deployments → ⋯ → Redeploy) so the variables take effect.
Never put these values in any file or commit them to GitHub.

### 3. The site
At the bottom of `index.html`:
```js
const COURSE_PRICE = '$500';
const BUILD_PRICE = '$1,500';
const BUY_URL = 'https://buy.stripe.com/...';   // your Payment Link
const HIRE_URL = 'https://jakehulsh.com';        // booking link, contact page or payment link for the $1,500 build
```
Replace `YOUR-COURSE-DOMAIN.com` in `index.html` (canonical tag) and `robots.txt`.

### 4. Test before launch
1. Use Stripe's **Test mode** first: make a test Payment Link and test restricted key (`rk_test_...`), put them in Vercel, redeploy.
2. In a private/incognito window open `/course` → you should land on the pricing section with a "members" message.
3. Buy with card `4242 4242 4242 4242`, any future date, any CVC → you should land in the course with the access-link bar.
4. Open the access link in a different browser → course opens.
5. Switch Stripe, the key, the plink ID and `BUY_URL` to live values and redeploy.

### Support situations
- **Buyer lost access / new device:** Stripe → Payments → open their payment → find the Checkout Session ID (`cs_live_...`) and send them `https://YOUR-COURSE-DOMAIN.com/unlock?session_id=cs_live_...`
- **Refund:** the access link keeps working after a refund (Stripe still marks the session paid). For a rare abuse case, change `ACCESS_SECRET` in Vercel and redeploy: that logs everyone out, and paying buyers get back in with their access link.

## Keep the content private
- The **GitHub repository must be private**: a public repo would show `course.html` to anyone.
- The Claude preview link of this site contains the whole course. Don't share it publicly; share your live domain instead.
- The sales page and `preview.html` only reveal module titles, one-line descriptions and module 1.
- Re-generating the preview after editing module 1: ask Claude to "rebuild preview.html from course.html module 1".

## Deploy (same as modules 7–9 of the course)
1. Open this folder in VS Code → Source Control → Publish to GitHub (**private**).
2. vercel.com → Add New → Project → Import the repo → Deploy (no settings to change).
3. Project → Settings → Domains → add your domain, then copy the DNS records into your registrar.
4. Add the environment variables above and redeploy.

## Previewing locally
Right-click `index.html` → Open with Live Server. The paywall only runs on Vercel, so locally `course.html` opens freely.
