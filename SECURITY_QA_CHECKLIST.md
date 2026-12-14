# FoodBridge front end: Security Audit Checklist (verified)

Checked on **6 December 2026** against the code in `frontend/`, using the "Ultimate Vibe Coding Security Audit Guide" (30 vulnerabilities) as the requirement list. Format follows the FlowPilot checklist.

**Legend:** ✅ Pass (with evidence) · 🟡 Partial (works, with a stated limit) · ❌ Not done (open item) · ➖ N/A (doesn't apply yet, with the reason)

## Read this first
FoodBridge is currently a **front end only**. Users, donations and the session live in the browser's `localStorage`, so **anyone with DevTools can edit that data**. Everything below that says "enforced" is enforced in the browser's data layer (`src/rules.js` + `src/store.jsx`). It stops accidental misuse, UI tampering and URL guessing, and it defines exactly what the API must enforce. **It is not real access control until the same rules run in the Node/Express API.** `rules.js` is pure JavaScript with no React, so it can be copied into the back end unchanged.

**How it was verified:** 14 unit tests (`npm test`), 31 browser security checks and 43 browser flow checks on the **production build** (Edge via Playwright, `e2e/`), `npm audit`, a bundle scan, and a code search for dangerous sinks. **Not done:** Lighthouse, axe/WAVE, real-device testing, ZAP scan (see §3).

## Fixes made while verifying
| Found during the check | Fix |
|---|---|
| `updateProfile` spread any object into the user, so `role: 'admin'` or `isVerified: true` could be written (mass assignment / privilege escalation) | Field allowlist (`name, phone, address, registrationNo`) in `pickProfilePatch` |
| `postDonation` spread input after server fields, so input could override `status`, `donorId`, `isFlagged` | `buildDonation` builds every server-controlled field itself |
| `claimDonation`, `advanceClaim`, `cancelClaim`, `verifyUser`, `toggleFlag`, `removeDonation` had no permission checks | Role + ownership + state-transition checks (`canClaim`, `canAdvance`, `canVerify`, …) |
| A flagged donation could still be claimed through `/receiver/claim/:id` | Flagged donations are unavailable in the data layer and the UI |
| Servings were validated only in the UI stepper | Integer 1–5000 enforced in `buildDonation` (negative, zero, fractional, `NaN`, 1e9 rejected) |
| Sign-up accepted a 6-character password and trusted the `role` value | 8–128 characters with a letter and a number; role must be `donor` or `receiver` |
| Ids from `Math.random()` plus a counter | `crypto.getRandomValues` |
| No limits on any text input | `maxLength` on every field and server-side caps in `cleanText` |
| Email regex on unbounded input | Linear-time validator with a length cap (tested on 100,000-character input) |
| No brute-force friction on login | 5 failures lock that email for 30 s (UX only, see #9) |
| `react-router` high-severity advisories (open redirect, ReDoS) and a Vite/esbuild advisory | Upgraded to react-router-dom 7.18.x and Vite 6.4.6: `npm audit` = **0 vulnerabilities** |
| No Content-Security-Policy | Strict CSP + referrer policy injected into the production build |
| Missing favicon request returned 404 (console error) | Inline icon |

## The 30 items
| # | Vulnerability | Status | Evidence / note |
|---|---|---|---|
| 1 | Broken Access Control | 🟡 | Route guards (`RequireRole`) plus data-layer checks. Browser test: a donor is redirected from 6 admin/receiver URLs, logged-out users from 4, a receiver from 3. **Client-side only**, so the API must repeat it (deny by default) |
| 2 | IDOR / BOLA | 🟡 | Donor pages only load the donor's own donations (opening another donor's id shows "not found"); claims/cancel/advance require the owning receiver (unit-tested). Needs server-side ownership checks |
| 3 | Exposed API keys | ✅ | No keys, tokens or env vars in `src` or the bundle (scanned). No third-party API is called |
| 4 | Price manipulation | ➖ | Nothing is sold |
| 5 | Negative quantity | ✅ | Servings must be an integer 1–5000 (unit test with 10 bad values). Add Mongoose `min/max` when the DB exists |
| 6 | Fake payment | ➖ | No payments |
| 7 | Coupon & reward abuse | ➖ | No coupons or rewards |
| 8 | Privilege escalation | 🟡 | Sign-up role allowlist, profile allowlist, no admin role in the UI, admins cannot be verified/rejected, only admins moderate. Roles must be assigned by the API, never taken from the client |
| 9 | Authentication & OTP bypass | 🟡 | Strong password rule on sign-up; same message for unknown email and wrong password; 5-strikes lockout (browser-tested). **No OTP/MFA, and the lockout can be bypassed by clearing storage**, so the API needs a real rate limiter. ❌ **Demo passwords are stored in plain text** in `localStorage` and appear in the bundle (seed accounts). The API must use bcrypt/argon2 |
| 10 | Prompt injection | ➖ | No AI features |
| 11 | Cross-site scripting | ✅ | React escapes all output; no `dangerouslySetInnerHTML`, `eval`, `innerHTML` (searched). Browser test stored `<script>` and `<img onerror>` payloads in a name and a food name: shown as text, nothing executed, no dialog. Production CSP: `script-src 'self'`, no inline scripts |
| 12 | Malicious file upload | ➖ | No uploads |
| 13 | Environment variable exposure | ✅ | No `.env` used; `.gitignore` now excludes `.env*`. ⚠ Seed demo credentials are in the bundle: remove the seed before production |
| 14 | SQL / NoSQL injection | ➖ | No database yet. Input is validated and length-capped. For the API: zod/Joi schemas, Mongoose casting, reject `$`-operators |
| 15 | JWT vulnerabilities | ➖ | No tokens yet (see #22) |
| 16 | Rate limit bypass & DoS | 🟡 | Login lockout (client) and capped inputs. No server limiter (needs the API) |
| 17 | Row-level security bypass | ➖ | MongoDB has no RLS; enforce ownership in queries |
| 18 | Predictable security tokens | ✅ | Ids use `crypto.getRandomValues`. No reset/OTP tokens exist yet |
| 19 | CSRF | ➖ | No cookies or server. If the API uses cookies: SameSite + CSRF token; with Bearer tokens it does not apply |
| 20 | CORS misconfiguration | ➖ | No API. Allow-list the exact front-end origin when it exists |
| 21 | SSRF | ➖ | The app never fetches a user-supplied URL |
| 22 | Insecure session management | ❌ | The "session" is a user id in `localStorage`: no expiry, no rotation, readable by any script. Replace with an API session (HttpOnly + Secure + SameSite cookie, or short-lived JWT with revocation) |
| 23 | OAuth / SSO | ➖ | None |
| 24 | Prototype pollution | ✅ | No deep merge; allowlisted patches; unit test with a `__proto__` payload leaves `Object.prototype` clean |
| 25 | ReDoS | ✅ | No backtracking-prone patterns; email check is linear (100k-character hostile input < 100 ms in a test); inputs have `maxLength` |
| 26 | WebSocket hijacking | ➖ | No sockets |
| 27 | Server-side template injection | ➖ | No server templates |
| 28 | Dependency vulnerabilities | ✅ | `npm audit`: 0 vulnerabilities (react-router-dom 7.18.x, Vite 6.4.6). Re-run monthly |
| 29 | Mass assignment | ✅ | Allowlists for profile and donations; unit tests inject `role`, `isVerified`, `status`, `donorId`, `id` and confirm they are ignored |
| 30 | Security misconfiguration | 🟡 | Production build has CSP + referrer policy, no source maps, no debug output. **Headers that cannot be set from HTML must be added at the host:** `frame-ancestors 'self'` / `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Permissions-Policy` |

## 2. Summary
| | Items |
|---|---|
| ✅ Pass | 3, 5, 11, 13, 18, 24, 25, 28, 29 |
| 🟡 Partial (client-side only, needs the API) | 1, 2, 8, 9, 16, 30 |
| ❌ Open | 22 (real sessions), plus plain-text demo passwords (#9) |
| ➖ N/A today | 4, 6, 7, 10, 12, 14, 15, 17, 19, 20, 21, 23, 26, 27 |

Several ➖ items become real the moment the MERN back end exists (14, 15, 17, 19, 20, 22). Re-run this checklist then, with the prompts from the guide, against the Express routes.

## 3. Still to do (not run in this session)
1. Lighthouse (Performance, Accessibility, Best practices) on Landing and Browse.
2. axe or WAVE on Login, Donor dashboard and Browse; keyboard-only walkthrough.
3. Device checks at 390 px and 768 px (layout is responsive in CSS but was only tested at 1440 px).
4. OWASP ZAP baseline scan once the API is running.
5. Add GitHub Actions: `npm ci && npm audit --audit-level=high && npm test && npm run build`.

## 4. How to re-run
```
cd frontend
npm test                                        # 14 unit tests (rules.js)
npm run build && npx vite preview --port 5198   # production build
# e2e (needs: npm i playwright-core, and Microsoft Edge installed)
BASE=http://localhost:5198 node e2e/security.e2e.mjs
BASE=http://localhost:5198 node e2e/flows.e2e.mjs
npm audit
```
