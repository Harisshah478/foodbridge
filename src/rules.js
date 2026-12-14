/*
 * Pure validation and permission rules. No React, no storage, so they can be
 * unit-tested with `npm test` and moved to the Node/Express API unchanged.
 * The UI hides things; THESE rules decide what is allowed.
 */

export const SELF_SIGNUP_ROLES = ['donor', 'receiver']; // 'admin' can never be self-selected
export const FOOD_TYPE_IDS = ['meal', 'bakery', 'fruit', 'packaged'];
export const LIMITS = { name: 80, email: 120, password: 128, foodName: 80, notes: 300, address: 160, phone: 20, registrationNo: 40, servingsMax: 5000 };
export const PROFILE_FIELDS = ['name', 'phone', 'address', 'registrationNo']; // allowlist: never role, isVerified, email, id

/** Strip control characters, trim, cap length. React escapes on output; this keeps stored data clean. */
export const cleanText = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** Linear-time email check (no nested quantifiers, so no ReDoS) with a length cap. */
export function validEmail(e) {
  const s = String(e ?? '').trim();
  if (s.length < 5 || s.length > LIMITS.email) return false;
  const at = s.indexOf('@');
  if (at < 1 || at !== s.lastIndexOf('@')) return false;
  const domain = s.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1 && !/\s/.test(s);
}

export function passwordError(pw) {
  const s = String(pw ?? '');
  if (s.length < 8 || s.length > LIMITS.password) return 'Password must be 8 to 128 characters.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Password must contain at least one letter and one number.';
  return null;
}

export function pickProfilePatch(patch) {
  const out = {};
  for (const k of PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(patch ?? {}, k)) out[k] = cleanText(patch[k], k === 'name' ? LIMITS.name : LIMITS[k] ?? LIMITS.address);
  }
  if ('name' in out && out.name.length < 2) delete out.name;
  return out;
}

/** Builds a donation from untrusted input. Server-controlled fields are set here, never copied from input. */
export function buildDonation(input, donor, id, now = new Date()) {
  if (!donor || donor.role !== 'donor') return { ok: false, error: 'Only donors can post food.' };
  const foodName = cleanText(input?.foodName, LIMITS.foodName);
  const servings = Number(input?.servings);
  const expiry = new Date(input?.expiryTime);
  const pickupAddress = cleanText(input?.pickupAddress, LIMITS.address);
  const pickupWindow = cleanText(input?.pickupWindow, 40);
  if (foodName.length < 2) return { ok: false, error: 'Food name is too short.' };
  if (!FOOD_TYPE_IDS.includes(input?.foodType)) return { ok: false, error: 'Unknown food type.' };
  if (!Number.isInteger(servings) || servings < 1 || servings > LIMITS.servingsMax) return { ok: false, error: `Servings must be a whole number from 1 to ${LIMITS.servingsMax}.` };
  if (Number.isNaN(expiry.getTime()) || expiry <= now) return { ok: false, error: 'Expiry time must be in the future.' };
  if (!pickupAddress) return { ok: false, error: 'Pickup address is required.' };
  if (!pickupWindow) return { ok: false, error: 'Pickup window is required.' };
  return {
    ok: true,
    donation: {
      id, donorId: donor.id, foodType: input.foodType, foodName, servings, expiryTime: expiry.toISOString(),
      pickupAddress, pickupWindow, notes: cleanText(input?.notes, LIMITS.notes),
      status: 'posted', isFlagged: false, createdAt: now.toISOString(), distanceKm: 2.4,
    },
  };
}

export function canClaim(donation, user, now = new Date()) {
  if (!user || user.role !== 'receiver') return { ok: false, error: 'Only receivers can claim donations.' };
  if (!donation) return { ok: false, error: 'Donation not found.' };
  if (donation.status !== 'posted' || new Date(donation.expiryTime) <= now) return { ok: false, error: 'This donation is no longer available.' };
  if (donation.isFlagged) return { ok: false, error: 'This donation is under review.' };
  return { ok: true };
}

const NEXT = { claimed: 'picked_up', picked_up: 'delivered' };
export function canAdvance(claim, user, next) {
  if (!claim || !user || claim.receiverId !== user.id) return { ok: false, error: 'Not your pickup.' };
  if (NEXT[claim.status] !== next) return { ok: false, error: 'Invalid status change.' };
  return { ok: true };
}

export const canCancelClaim = (claim, user) => !!claim && !!user && claim.receiverId === user.id && claim.status === 'claimed';
export const canModerate = (user) => !!user && user.role === 'admin';
export const canRemoveDonation = (donation, user) => !!donation && !!user && (user.role === 'admin' || (user.role === 'donor' && donation.donorId === user.id && donation.status === 'posted'));
export const canVerify = (target, user) => !!user && user.role === 'admin' && !!target && target.role !== 'admin';

/** Login throttle: 5 failures in a row locks that email for 30 seconds. (UX only; the API must enforce it too.) */
export function throttle(record, now = Date.now()) {
  if (record?.lockedUntil && record.lockedUntil > now) return Math.ceil((record.lockedUntil - now) / 1000);
  return 0;
}
export function recordFailure(record, now = Date.now()) {
  const fails = (record?.fails || 0) + 1;
  return fails >= 5 ? { fails: 0, lockedUntil: now + 30000 } : { fails, lockedUntil: 0 };
}
