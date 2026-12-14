import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { SELF_SIGNUP_ROLES, buildDonation, canAdvance, canCancelClaim, canClaim, canModerate, canRemoveDonation, canVerify, cleanText, LIMITS, passwordError, pickProfilePatch, recordFailure, throttle, validEmail } from './rules.js';

/*
 * Demo data layer. Shapes follow the MongoDB schema in the UI/UX plan
 * (users, donations, claims, notifications) so swapping these functions for
 * real API calls later is a drop-in change.
 */

const KEY = 'foodbridge-state-v1';
const HOUR = 3600 * 1000;
const iso = (offsetHours) => new Date(Date.now() + offsetHours * HOUR).toISOString();
/** Unguessable ids from the browser's cryptographic RNG (not Math.random). */
const uid = (p) => {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return p + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
};

function seed() {
  const users = [
    { id: 'u-donor', name: 'Karachi Bites Restaurant', email: 'donor@foodbridge.pk', password: 'donor123', role: 'donor', phone: '0300 1234567', address: 'Shahrah-e-Faisal, Karachi', registrationNo: 'NTN-4471209', isVerified: true, createdAt: iso(-500) },
    { id: 'u-donor2', name: 'Sunrise Hostel', email: 'sunrise@foodbridge.pk', password: 'donor123', role: 'donor', phone: '0321 5550101', address: 'Gulshan-e-Iqbal, Karachi', registrationNo: 'NTN-9921034', isVerified: true, createdAt: iso(-400) },
    { id: 'u-recv', name: 'Hope Welfare NGO', email: 'ngo@foodbridge.pk', password: 'ngo12345', role: 'receiver', phone: '0333 7771122', address: 'Saddar, Karachi', registrationNo: 'SECP-NGO-20341', isVerified: true, createdAt: iso(-450) },
    { id: 'u-admin', name: 'FoodBridge Admin', email: 'admin@foodbridge.pk', password: 'admin123', role: 'admin', phone: '0300 0000000', address: 'Lahore', registrationNo: '', isVerified: true, createdAt: iso(-900) },
    { id: 'u-p1', name: 'Al-Khidmat Volunteers', email: 'alkhidmat@example.pk', password: 'x', role: 'receiver', phone: '0345 2223344', address: 'North Nazimabad, Karachi', registrationNo: 'NGO-77120', isVerified: false, createdAt: iso(-20) },
    { id: 'u-p2', name: 'Zaiqa Catering', email: 'zaiqa@example.pk', password: 'x', role: 'donor', phone: '0311 8889900', address: 'Clifton, Karachi', registrationNo: 'NTN-5560011', isVerified: false, createdAt: iso(-10) },
  ];
  const d = (o) => ({ isFlagged: false, notes: '', createdAt: iso(-3), ...o });
  const donations = [
    d({ id: 'd1', donorId: 'u-donor', foodType: 'meal', foodName: 'Chicken biryani trays', servings: 40, expiryTime: iso(1.5), pickupAddress: 'Shahrah-e-Faisal, Karachi', pickupWindow: '6 PM to 8 PM', status: 'posted', distanceKm: 2.4, notes: 'Sealed in foil trays, still warm.' }),
    d({ id: 'd2', donorId: 'u-donor', foodType: 'bakery', foodName: 'Assorted bread & buns', servings: 25, expiryTime: iso(9), pickupAddress: 'Shahrah-e-Faisal, Karachi', pickupWindow: '8 PM to 10 PM', status: 'posted', distanceKm: 2.4 }),
    d({ id: 'd3', donorId: 'u-donor', foodType: 'fruit', foodName: 'Mixed seasonal fruit crates', servings: 60, expiryTime: iso(30), pickupAddress: 'Shahrah-e-Faisal, Karachi', pickupWindow: '10 AM to 1 PM', status: 'claimed', distanceKm: 2.4 }),
    d({ id: 'd4', donorId: 'u-donor', foodType: 'meal', foodName: 'Daal chawal portions', servings: 50, expiryTime: iso(-20), pickupAddress: 'Shahrah-e-Faisal, Karachi', pickupWindow: '1 PM to 3 PM', status: 'delivered', distanceKm: 2.4, createdAt: iso(-30) }),
    d({ id: 'd5', donorId: 'u-donor', foodType: 'packaged', foodName: 'Packed juice boxes', servings: 80, expiryTime: iso(-5), pickupAddress: 'Shahrah-e-Faisal, Karachi', pickupWindow: '3 PM to 5 PM', status: 'posted', distanceKm: 2.4, createdAt: iso(-12) }),
    d({ id: 'd6', donorId: 'u-donor2', foodType: 'meal', foodName: 'Hostel dinner leftovers (roti + curry)', servings: 35, expiryTime: iso(2.5), pickupAddress: 'Gulshan-e-Iqbal, Karachi', pickupWindow: '9 PM to 10 PM', status: 'posted', distanceKm: 5.1 }),
    d({ id: 'd7', donorId: 'u-donor2', foodType: 'packaged', foodName: 'Biscuit and snack cartons', servings: 120, expiryTime: iso(72), pickupAddress: 'Gulshan-e-Iqbal, Karachi', pickupWindow: '10 AM to 4 PM', status: 'posted', distanceKm: 5.1 }),
    d({ id: 'd8', donorId: 'u-donor2', foodType: 'meal', foodName: 'Vegetable pulao', servings: 45, expiryTime: iso(-40), pickupAddress: 'Gulshan-e-Iqbal, Karachi', pickupWindow: '12 PM to 2 PM', status: 'delivered', distanceKm: 5.1, createdAt: iso(-60) }),
  ];
  const claims = [
    { id: 'c1', donationId: 'd3', receiverId: 'u-recv', status: 'claimed', claimedAt: iso(-1), pickedUpAt: null, deliveredAt: null },
    { id: 'c2', donationId: 'd4', receiverId: 'u-recv', status: 'delivered', claimedAt: iso(-27), pickedUpAt: iso(-24), deliveredAt: iso(-22) },
    { id: 'c3', donationId: 'd8', receiverId: 'u-recv', status: 'delivered', claimedAt: iso(-55), pickedUpAt: iso(-52), deliveredAt: iso(-50) },
  ];
  const notifications = [
    { id: 'n1', userId: 'u-donor', message: 'Hope Welfare NGO claimed "Mixed seasonal fruit crates".', isRead: false, createdAt: iso(-1) },
    { id: 'n2', userId: 'u-donor', message: 'Your donation "Daal chawal portions" was delivered. 50 meals saved!', isRead: true, createdAt: iso(-22) },
    { id: 'n3', userId: 'u-recv', message: 'New donation near you: Chicken biryani trays (40 servings).', isRead: false, createdAt: iso(-2) },
    { id: 'n4', userId: 'u-recv', message: 'Reminder: pick up "Mixed seasonal fruit crates" tomorrow, 10 AM to 1 PM.', isRead: false, createdAt: iso(-0.5) },
    { id: 'n5', userId: 'u-admin', message: '2 accounts are waiting for verification.', isRead: false, createdAt: iso(-5) },
  ];
  return { users, donations, claims, notifications, sessionUserId: null };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore corrupt storage */
  }
  return seed();
}

/** A posted donation past its expiry time is shown as expired. */
export function effectiveStatus(donation) {
  if (donation.status === 'posted' && new Date(donation.expiryTime) < new Date()) return 'expired';
  return donation.status;
}

const StoreCtx = createContext(null);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const update = useCallback((fn) => setState((s) => fn(s)), []);

  const attempts = useRef({});

  const api = useMemo(() => {
    const notify = (s, userId, message) => ({
      ...s,
      notifications: [{ id: uid('n'), userId, message, isRead: false, createdAt: new Date().toISOString() }, ...s.notifications],
    });
    const actor = () => state.users.find((u) => u.id === state.sessionUserId) || null;
    const denied = (error) => ({ ok: false, error });

    return {
      login(email, password) {
        const key = String(email).trim().toLowerCase();
        const wait = throttle(attempts.current[key]);
        if (wait) return { ok: false, error: `Too many attempts. Try again in ${wait}s.` };
        const u = state.users.find((x) => x.email.toLowerCase() === key && x.password === password);
        if (!u) {
          attempts.current[key] = recordFailure(attempts.current[key]);
          return { ok: false, error: 'Incorrect email or password.' }; // same message for unknown email and wrong password
        }
        delete attempts.current[key];
        update((s) => ({ ...s, sessionUserId: u.id }));
        return { ok: true, user: u };
      },
      signup({ name, email, password, role }) {
        if (!SELF_SIGNUP_ROLES.includes(role)) return denied('Choose Donor or Receiver.'); // role is never taken on trust
        if (cleanText(name, LIMITS.name).length < 2) return denied('Please enter your name or organization.');
        if (!validEmail(email)) return denied('Enter a valid email address.');
        const pwErr = passwordError(password);
        if (pwErr) return denied(pwErr);
        if (state.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return denied('An account with this email already exists.');
        const user = { id: uid('u'), name: cleanText(name, LIMITS.name), email: email.trim(), password, role, phone: '', address: '', registrationNo: '', isVerified: false, createdAt: new Date().toISOString() };
        update((s) => notify({ ...s, users: [...s.users, user] }, 'u-admin', `New ${role} registered: ${user.name}.`));
        return { ok: true, user };
      },
      logout: () => update((s) => ({ ...s, sessionUserId: null })),
      updateProfile: (patch) => update((s) => ({ ...s, users: s.users.map((u) => (u.id === s.sessionUserId ? { ...u, ...pickProfilePatch(patch) } : u)) })),

      postDonation(data) {
        const r = buildDonation(data, actor(), uid('d'));
        if (!r.ok) return r;
        update((s) => ({ ...s, donations: [r.donation, ...s.donations] }));
        return { ok: true, donation: r.donation };
      },
      claimDonation(donationId) {
        const d = state.donations.find((x) => x.id === donationId);
        const user = actor();
        const chk = canClaim(d, user);
        if (!chk.ok) return chk;
        const claim = { id: uid('c'), donationId, receiverId: user.id, status: 'claimed', claimedAt: new Date().toISOString(), pickedUpAt: null, deliveredAt: null };
        update((s) => notify({ ...s, donations: s.donations.map((x) => (x.id === donationId ? { ...x, status: 'claimed' } : x)), claims: [claim, ...s.claims] }, d.donorId, `${user.name} claimed "${d.foodName}".`));
        return { ok: true, claim };
      },
      cancelClaim(claimId) {
        const c = state.claims.find((x) => x.id === claimId);
        if (!canCancelClaim(c, actor())) return denied('You cannot cancel this claim.');
        update((s) => ({ ...s, claims: s.claims.map((x) => (x.id === claimId ? { ...x, status: 'cancelled' } : x)), donations: s.donations.map((x) => (x.id === c.donationId ? { ...x, status: 'posted' } : x)) }));
        return { ok: true };
      },
      advanceClaim(claimId, next) {
        const c = state.claims.find((x) => x.id === claimId);
        const chk = canAdvance(c, actor(), next);
        if (!chk.ok) return chk;
        update((s) => {
          const d = s.donations.find((x) => x.id === c.donationId);
          const stamp = new Date().toISOString();
          const claim = next === 'picked_up' ? { ...c, status: 'picked_up', pickedUpAt: stamp } : { ...c, status: 'delivered', deliveredAt: stamp };
          const msg = next === 'picked_up' ? `"${d.foodName}" was picked up.` : `"${d.foodName}" was delivered. ${d.servings} meals saved!`;
          return notify({ ...s, claims: s.claims.map((x) => (x.id === claimId ? claim : x)), donations: s.donations.map((x) => (x.id === d.id ? { ...x, status: next } : x)) }, d.donorId, msg);
        });
        return { ok: true };
      },
      verifyUser(id, approve) {
        const target = state.users.find((x) => x.id === id);
        if (!canVerify(target, actor())) return denied('Only admins can verify users.');
        update((s) => {
          const users = approve ? s.users.map((x) => (x.id === id ? { ...x, isVerified: true } : x)) : s.users.filter((x) => x.id !== id);
          return notify({ ...s, users }, id, approve ? 'Your account has been verified. Welcome to FoodBridge!' : 'Your registration was rejected.');
        });
        return { ok: true };
      },
      toggleFlag(id) {
        if (!canModerate(actor())) return denied('Only admins can flag donations.');
        update((s) => ({ ...s, donations: s.donations.map((d) => (d.id === id ? { ...d, isFlagged: !d.isFlagged } : d)) }));
        return { ok: true };
      },
      removeDonation(id) {
        const d = state.donations.find((x) => x.id === id);
        if (!canRemoveDonation(d, actor())) return denied('You cannot remove this donation.');
        update((s) => ({ ...s, donations: s.donations.filter((x) => x.id !== id), claims: s.claims.filter((c) => c.donationId !== id) }));
        return { ok: true };
      },
      markAllRead: () => update((s) => ({ ...s, notifications: s.notifications.map((n) => (n.userId === s.sessionUserId ? { ...n, isRead: true } : n)) })),
      resetDemo: () => setState(seed()),
    };
  }, [state, update]);

  const user = state.users.find((u) => u.id === state.sessionUserId) || null;
  const value = { ...state, user, ...api };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
