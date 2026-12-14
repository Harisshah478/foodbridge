# FoodBridge: back-end hand-off (MERN)

The front end is complete and runs on demo data kept in the browser. This file says exactly what the Node/Express + MongoDB API must provide so the front end can be connected with minimal change.

## Where to connect
Everything the UI reads or writes goes through **`src/store.jsx`** (React context). Replace its functions with API calls, keeping the same names and return shapes:

| Store function | Suggested endpoint | Who | Notes |
|---|---|---|---|
| `login(email, password)` | `POST /api/auth/login` | public | Same generic error for unknown email and wrong password. Rate limit 10 / 15 min per email+IP |
| `signup({name,email,password,role})` | `POST /api/auth/register` | public | `role` only `donor` or `receiver`; user starts `isVerified:false` |
| `logout()` | `POST /api/auth/logout` | any | Revoke the session |
| `updateProfile(patch)` | `PATCH /api/users/me` | any | Allowlist `name, phone, address, registrationNo` only |
| `postDonation(data)` | `POST /api/donations` | donor | Server sets `donorId`, `status:'posted'`, `isFlagged:false` |
| `claimDonation(id)` | `POST /api/donations/:id/claim` | receiver | Atomic: only if still `posted`, not flagged, not expired (use `findOneAndUpdate` with a status filter) |
| `cancelClaim(claimId)` | `POST /api/claims/:id/cancel` | owning receiver | Only while `claimed` |
| `advanceClaim(claimId, next)` | `PATCH /api/claims/:id/status` | owning receiver | `claimed→picked_up→delivered` only, no skipping |
| `verifyUser(id, approve)` | `PATCH /api/admin/users/:id/verify` / `DELETE` | admin | Cannot act on admins |
| `toggleFlag(id)` | `PATCH /api/admin/donations/:id/flag` | admin | |
| `removeDonation(id)` | `DELETE /api/donations/:id` | admin, or owning donor while `posted` | Also remove its claims |
| `markAllRead()` | `PATCH /api/notifications/read-all` | any | |
| lists (`donations`, `claims`, `users`, `notifications`) | `GET` endpoints, scoped by role | | Receivers: only `posted` + not flagged. Donors: only their own. Notifications: own only |

The UI currently reads whole arrays from the store. With an API, load them with `fetch` on mount (or add React Query) and keep the same shapes below.

## Data shapes (match the MongoDB schema in the UI/UX plan)
- **users:** `name, email (unique), passwordHash, role (donor|receiver|admin), phone, address, registrationNo, isVerified, createdAt`
- **donations:** `donorId, foodType (meal|bakery|fruit|packaged), foodName, servings, expiryTime, pickupAddress, pickupWindow, notes, status (posted|claimed|picked_up|delivered|expired), isFlagged, createdAt`
- **claims:** `donationId, receiverId, status (claimed|picked_up|delivered|cancelled), claimedAt, pickedUpAt, deliveredAt`
- **notifications:** `userId, message, isRead, createdAt`
- **Meals saved** = sum of `servings` over donations with status `delivered`.
- The UI derives "expired" from `status==='posted'` and `expiryTime < now`; the API can do the same on read or with a scheduled job.
- `distanceKm` is a placeholder (fixed values). Replace with a real calculation (geocoded addresses + `$geoNear`), or drop the chip.

## Rules the API must enforce (copy `src/rules.js` as-is)
`rules.js` is plain JavaScript with no React. Import it in Express handlers: `buildDonation`, `canClaim`, `canAdvance`, `canCancelClaim`, `canVerify`, `canModerate`, `canRemoveDonation`, `pickProfilePatch`, `passwordError`, `validEmail`. It has 14 unit tests (`npm test`) to reuse as API tests.

## Must change when the API arrives (from `SECURITY_QA_CHECKLIST.md`)
1. **Remove the seed data** and plain-text demo passwords from `store.jsx`; hash passwords with bcrypt/argon2.
2. **Real sessions** (item #22): HttpOnly + Secure + SameSite cookie, or short-lived JWT with revocation. Stop keeping the session in `localStorage`.
3. **Server-side authorization on every route**, deny by default; derive the user from the session, never from the request body.
4. **Login rate limiter** on the server (the 5-strikes lockout in the browser is only friction).
5. **CORS** allow-list with the exact front-end origin. Add helmet-style headers: `frame-ancestors`, HSTS, `nosniff`, `Permissions-Policy`.
6. Validate every body with zod/Joi; Mongoose `min/max` on `servings`; reject `$`-operators in input.
7. Keep the production CSP in `vite.config.js`; add the API origin to `connect-src`.

## Run and test
```
cd frontend
npm install
npm run dev          # http://localhost:5173 (or the next free port)
npm test             # unit tests for rules.js
npm run build
# browser tests (need playwright-core + Microsoft Edge): see SECURITY_QA_CHECKLIST.md §4
```
Demo logins: `donor@foodbridge.pk / donor123`, `ngo@foodbridge.pk / ngo12345`, `admin@foodbridge.pk / admin123`.
