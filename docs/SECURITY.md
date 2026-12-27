# StudyBud security

This page lists the protections built into the app, the checks to run, and the
dashboard settings that code cannot turn on for you.

## 1. Browser security headers

`vercel.json` sends these headers on every route and response:

| Header | Purpose |
| --- | --- |
| `Content-Security-Policy` | Only StudyBud scripts may run. Blocks injected scripts and objects. |
| `Strict-Transport-Security` | Forces HTTPS for two years. |
| `X-Content-Type-Options: nosniff` | Stops MIME-type confusion attacks. |
| `X-Frame-Options: DENY` and `frame-ancestors 'none'` | Blocks clickjacking in iframes. |
| `Referrer-Policy` | Sends less URL data to other sites. |
| `Permissions-Policy` | Turns off camera, microphone, location and other unused APIs. |
| `Cross-Origin-Opener-Policy` / `Cross-Origin-Resource-Policy` | Isolates the page from other origins. |
| `X-Permitted-Cross-Domain-Policies: none` | Blocks Flash/PDF cross-domain policy files. |

The Content-Security-Policy allows only the sources the app needs:

- `script-src`: StudyBud itself only. No inline scripts, no `eval` (`unsafe-eval` is not used).
- `connect-src`: StudyBud, `https://*.supabase.co` and `wss://*.supabase.co`.
- `style-src` / `font-src`: StudyBud plus Google Fonts (`fonts.googleapis.com` and `fonts.gstatic.com`).
- `frame-src`: `https://open.spotify.com` only (focus music player).

The focus music page loads Spotify's ordinary embed iframe on the first play
click and controls it with `postMessage`. Spotify's iframe API script is not
loaded: it calls `eval()`, which the CSP blocks. Messages are accepted only
from Spotify's exact origin and from StudyBud's own player frame.
- `img-src`: StudyBud, `data:`, `blob:` and `https:` (for avatar URLs).

If you add a new external service or a custom Supabase domain, add its exact
origin to the matching directive in `vercel.json`. `npm run build && npm run
preview` reuses the same headers so you can check for blocked requests in the
browser console before you deploy.

## 2. API routes (`/api/*`)

All AI routes (`ai.js`, `study-pack.js`, `socratic-hint.js`, `mind-map.js`) share
the helpers in `api/security.js`:

- **Sign-in required.** Each request needs a Supabase access token. The token is
  checked with `supabase.auth.getUser` on the server. The Gemini key stays in
  server environment variables only.
- **Same-origin only.** Browser requests whose `Origin` is not StudyBud are
  rejected with 403. Extra allowed origins can be set in `STUDYBUD_ALLOWED_ORIGINS`
  (comma separated, HTTPS only).
- **JSON only, size limited.** Requests must use `Content-Type: application/json`
  and stay under the per-route body limit (24 KB for chat, 8 KB for clues).
- **Input validation.** Every field has type, allowlist and length checks before
  a provider call. Prompts treat user text as data, not instructions.
- **Rate limits.** Per-user limits (for example 20 AI requests per minute) plus a
  per-IP ceiling. Responses send `Retry-After` on 429.
- **No caching, no error leaks.** Responses use `Cache-Control: no-store`. Errors
  return safe messages only; logs contain status codes, not prompts or keys.

### Shared rate limiting (recommended next step)

The rate limiters in `api/security.js` live in serverless function memory. They
stop casual abuse, but each warm instance has its own counters. For hard limits
across all instances, put a shared store (for example Upstash Redis) behind
`createRateLimiter`, or enable Vercel Firewall / Bot Protection rules on
`/api/*`. Supabase Auth also has built-in rate limits you can lower in the
dashboard.

## 3. Account creation edge function

`supabase/functions/studybud-signup` creates confirmed accounts with the service
role key (kept inside Supabase, never in the browser). It now:

- accepts only StudyBud origins (same allowlist as above),
- requires JSON, caps the body at 10 KB, and validates email/name/password,
- rejects very weak passwords (common passwords, repeated characters, passwords
  that contain the email name),
- rate limits per real client IP (`cf-connecting-ip`) and per email,
- keeps its in-memory rate-limit map bounded,
- returns `Cache-Control: no-store` and `nosniff`.

Deploy it with `supabase functions deploy studybud-signup` and set the optional
`STUDYBUD_ALLOWED_ORIGINS` secret if you use a custom domain.

## 4. Database access (Row Level Security)

The browser uses the public Supabase key, so the database enforces access.

1. Apply the hardening migration in the Supabase SQL editor:
   `supabase/migrations/20261227090000_security_hardening.sql`.
   It removes broad `anon` grants (keeping public reads for `school_houses`,
   `study_techniques`, `study_subjects`), removes DDL-like privileges from
   signed-in users, re-checks RLS on every private table, and revokes direct
   function execution from browser roles.
2. Run the verification queries at the bottom of that migration file. Expected:
   no table without RLS, only three `anon` SELECT grants, no always-true
   policies except public content, and no client-executable functions.
3. Test with two real accounts: sign in as user A, try to read or change user
   B's rows with the browser console or `curl` against `/rest/v1/`. Expect empty
   results or a 42501 permission error, never user B's data.
4. Never put the `service_role` / `secret` key in the browser or any `VITE_*`
   variable. CI scans the built bundle for Gemini keys and SDKs.

## 5. Dashboard settings to enable

Supabase dashboard (Authentication):

- Enable **leaked password protection** and a minimum password length of 8+.
- Keep email rate limits and add CAPTCHA if sign-up abuse appears.
- Restrict **Redirect URLs** to the production domain (and localhost for dev).
- Turn on MFA for the Supabase and Vercel team accounts.
- Rotate the Gemini key and Supabase service role key if either was ever shared
  in chat, a screenshot or a commit. Save new values only in project settings.

Vercel dashboard (Project → Settings / Firewall):

- Add **Firewall** rate-limit rules for `/api/*` (for example 30 requests per
  minute per IP) and a managed challenge for clearly automated traffic.
- Enable **Deployment Protection** for preview URLs if previews should be
  private.
- Keep environment variables scoped to Production/Preview as needed; never
  commit `.env` files.

## 6. Client-side protections

- React escapes text, and the only HTML sink (AI markdown links) accepts
  `http(s)://` URLs only. External links use `rel="noopener noreferrer"`.
- PDF parsing runs with `isEvalSupported: false`, so it works under the strict
  CSP. Uploaded files stay in the browser for text extraction.
- Old local credentials (`studybud_password`) are removed at startup. Chat and
  flashcard local data are scoped by account ID so a shared browser does not mix
  users.
- The Supabase session is stored in browser storage by `supabase-js` (standard
  for a single-page app). Moving it to HttpOnly cookies needs a server-rendered
  front end; until then, the CSP and strict XSS habits protect that token.

## 7. Quick checks

```bash
node --check api/ai.js
node --check api/security.js
npm test
npm run lint
npm run build
```

After a deploy, check headers:

```bash
curl -sSI https://studybud-five-puce.vercel.app/ | grep -iE 'content-security|x-frame|strict-transport|referrer|permissions'
```

Report security problems privately to the project owner. Do not open a public
issue with exploit details.
